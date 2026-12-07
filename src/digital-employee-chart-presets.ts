import { spawn } from 'node:child_process'
import { constants } from 'node:fs'
import { mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { sanitizedDwsEnvironment } from './digital-employee-reply-sink.js'

const PUBLIC_CATALOG = 'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json'
const FALLBACK_MARKDOWN = '图表结果（使用支持 A2UI 的钉钉客户端查看）'
const TIMEOUT_MS = 15_000
const MAX_RECEIPT_BYTES = 256 * 1024
const MAX_FILE_BYTES = 1024 * 1024
const SELECTOR = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/u
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u

export const DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS = Object.freeze({
  specBytes: 128 * 1024,
  contentBytes: 128 * 1024,
  annotationBytes: 1024,
  title: 100,
})

export interface DigitalEmployeeChartPresetOptions {
  signal?: AbortSignal
  /** Trusted host overrides, not model arguments. */
  dwsCommand?: string
  dwsArgsPrefix?: readonly string[]
}

export interface DigitalEmployeeChartPreset {
  id: string
  alias: string
  family: string
  seriesTypes: string[]
  useWhen: string
  rendererVerified: boolean
  sourceSha256: string
}

export interface DigitalEmployeeChartPresetExplanation {
  preset: DigitalEmployeeChartPreset
  chartSpecExample: {
    specVersion: string
    presetId: string
    title: string
    data: Record<string, unknown>
  }
}

export interface DigitalEmployeeBuiltChartCard {
  initial: string
  finish: string
  annotations: string
}

type JsonRecord = Record<string, unknown>

function object(value: unknown): JsonRecord | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null ? (value as JsonRecord) : undefined
}

function exact(value: unknown, keys: readonly string[]): JsonRecord | undefined {
  const raw = object(value)
  if (!raw || Reflect.ownKeys(raw).length !== keys.length) return undefined
  const fields = keys.map((key) => Object.getOwnPropertyDescriptor(raw, key))
  if (fields.some((field) => !field?.enumerable || !Object.hasOwn(field, 'value'))) return undefined
  return Object.fromEntries(keys.map((key, i) => [key, fields[i]!.value]))
}

function text(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max && value.trim() !== '' && !CONTROL.test(value)
}

function selector(value: unknown): value is string {
  return typeof value === 'string' && SELECTOR.test(value)
}

function abortCheck(signal?: AbortSignal): void {
  if (signal?.aborted) throw new Error('chart_preset_aborted')
}

/** Copy only JSON fact data, without invoking model-provided accessors or serialization hooks. */
function copyFacts(input: unknown): JsonRecord {
  let nodes = 0
  let textBytes = 0
  const invalid = () => new Error('invalid_chart_preset_data')
  const countString = (value: string) => {
    textBytes += Buffer.byteLength(value)
    if (textBytes > DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.specBytes) throw new Error('chart_preset_spec_too_large')
  }
  const copy = (value: unknown, depth: number): unknown => {
    if (++nodes > 16_384 || depth > 12) throw invalid()
    if (typeof value === 'string') {
      countString(value)
      if (CONTROL.test(value)) throw invalid()
      return value
    }
    if (typeof value === 'boolean' || value === null) return value
    if (typeof value === 'number' && Number.isFinite(value)) return value
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || value.length > 4096) throw invalid()
      if (Reflect.ownKeys(value).length !== value.length + 1) throw invalid()
      const result: unknown[] = []
      for (let i = 0; i < value.length; i++) {
        const item = Object.getOwnPropertyDescriptor(value, String(i))
        if (!item?.enumerable || !Object.hasOwn(item, 'value')) throw invalid()
        result.push(copy(item.value, depth + 1))
      }
      return result
    }
    const raw = object(value)
    if (!raw) throw invalid()
    const keys = Reflect.ownKeys(raw)
    if (keys.length > 32) throw invalid()
    const result: JsonRecord = Object.create(null)
    for (const key of keys) {
      if (typeof key !== 'string' || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/u.test(key)) throw invalid()
      if (key === 'constructor' || key === 'prototype' || key === 'toJSON') throw invalid()
      const field = Object.getOwnPropertyDescriptor(raw, key)
      if (!field?.enumerable || !Object.hasOwn(field, 'value')) throw invalid()
      countString(key)
      result[key] = copy(field.value, depth + 1)
    }
    return result
  }
  if (!object(input)) throw invalid()
  return copy(input, 0) as JsonRecord
}

function invalidResult(): Error {
  return new Error('invalid_chart_preset_dws_result')
}

async function workspace<T>(signal: AbortSignal | undefined, use: (dir: string) => Promise<T>): Promise<T> {
  abortCheck(signal)
  let dir: string
  try {
    dir = await mkdtemp(join(resolve(tmpdir()), 'dsh-dws-chart-'))
  } catch {
    throw new Error('chart_preset_temp_failed')
  }
  try {
    abortCheck(signal)
    return await use(dir)
  } finally {
    // Only delete the path returned by mkdtemp, never a path from input or the DWS receipt.
    try {
      await rm(dir, { recursive: true, force: true })
    } catch {
      throw new Error('chart_preset_temp_cleanup_failed')
    }
  }
}

async function runDws(
  operation: 'list' | 'explain' | 'build',
  args: string[],
  dir: string,
  options: DigitalEmployeeChartPresetOptions,
  input?: string,
): Promise<JsonRecord> {
  const signal = options.signal
  abortCheck(signal)
  const failed = () => new Error(`chart_preset_${operation}_failed`)
  const stdout = await new Promise<string>((accept, reject) => {
    const child = spawn(
      options.dwsCommand ?? 'dws',
      [...(options.dwsArgsPrefix ?? []), 'aicard', 'chart', operation, ...args, '--format', 'json'],
      {
        env: { ...sanitizedDwsEnvironment(process.env), DWS_CONFIG_DIR: join(dir, 'config'), DWS_NO_UPDATE_CHECK: '1' },
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true,
      },
    )
    const chunks: Buffer[] = []
    let bytes = 0
    let error: Error | undefined
    let forceStop: NodeJS.Timeout | undefined
    const stop = (cause: Error) => {
      error ??= cause
      if (forceStop) return
      // The npm wrapper forwards SIGTERM to the vendor process group.
      child.kill('SIGTERM')
      forceStop = setTimeout(() => {
        child.kill('SIGKILL')
        child.stdin.destroy()
        child.stdout.destroy()
      }, 1_000)
    }
    const onAbort = () => stop(new Error('chart_preset_aborted'))
    const timer = setTimeout(() => stop(new Error('chart_preset_dws_timeout')), TIMEOUT_MS)
    signal?.addEventListener('abort', onAbort, { once: true })
    child.once('error', () => {
      error ??= failed()
    })
    child.stdin.on('error', () => {
      error ??= failed()
    })
    child.stdout.on('data', (chunk: Buffer) => {
      if (error) return
      bytes += chunk.length
      if (bytes > MAX_RECEIPT_BYTES) stop(new Error('chart_preset_dws_output_too_large'))
      else chunks.push(chunk)
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      if (forceStop) clearTimeout(forceStop)
      signal?.removeEventListener('abort', onAbort)
      if (signal?.aborted) reject(new Error('chart_preset_aborted'))
      else if (error) reject(error)
      else if (code !== 0) reject(failed())
      else accept(Buffer.concat(chunks).toString('utf8'))
    })
    child.stdin.end(input)
  })
  try {
    const envelope = object(JSON.parse(stdout))
    const data = object(envelope?.data)
    if (envelope?.ok !== true || envelope.outcome !== 'success' || envelope.error || !data) throw invalidResult()
    return data
  } catch {
    throw invalidResult()
  }
}

function readPreset(value: unknown): DigitalEmployeeChartPreset {
  const raw = object(value)
  if (!raw) throw invalidResult()
  const { id, alias, family, seriesTypes, useWhen, rendererVerified, sourceSha256 } = raw
  if (
    !selector(id) ||
    !selector(alias) ||
    !selector(family) ||
    !Array.isArray(seriesTypes) ||
    !seriesTypes.length ||
    seriesTypes.length > 32 ||
    !seriesTypes.every(selector) ||
    !text(useWhen, 512) ||
    typeof rendererVerified !== 'boolean' ||
    typeof sourceSha256 !== 'string' ||
    !/^[a-f0-9]{64}$/u.test(sourceSha256)
  )
    throw invalidResult()
  return { id, alias, family, seriesTypes, useWhen, rendererVerified, sourceSha256 }
}

/** Discover installed presets without reading a chat profile or making a network request. */
export async function listDigitalEmployeeChartPresets(
  options: DigitalEmployeeChartPresetOptions = {},
): Promise<readonly DigitalEmployeeChartPreset[]> {
  return workspace(options.signal, async (dir) => {
    const { presets } = await runDws('list', [], dir, options)
    if (!Array.isArray(presets) || !presets.length) throw invalidResult()
    const result = presets.map(readPreset)
    const selections = new Set<string>()
    for (const { id, alias } of result) {
      for (const selection of new Set([id.toLowerCase(), alias.toLowerCase()])) {
        if (selections.has(selection)) throw invalidResult()
        selections.add(selection)
      }
    }
    return result
  })
}

async function explain(
  selection: string,
  dir: string,
  options: DigitalEmployeeChartPresetOptions,
): Promise<DigitalEmployeeChartPresetExplanation> {
  const result = await runDws('explain', [selection], dir, options)
  const preset = readPreset(result.preset)
  const example = exact(result.chartSpecExample, ['specVersion', 'presetId', 'title', 'data'])
  const data = object(example?.data)
  if (
    ![preset.id.toLowerCase(), preset.alias.toLowerCase()].includes(selection.toLowerCase()) ||
    !example ||
    example.specVersion !== '1.0' ||
    result.specVersion !== example.specVersion ||
    example.presetId !== preset.id ||
    !text(example.title, DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.title) ||
    !data ||
    data.kind !== preset.family
  )
    throw invalidResult()
  return {
    preset,
    chartSpecExample: { specVersion: example.specVersion, presetId: preset.id, title: example.title, data },
  }
}

export async function explainDigitalEmployeeChartPreset(
  input: unknown,
  options: DigitalEmployeeChartPresetOptions = {},
): Promise<DigitalEmployeeChartPresetExplanation> {
  if (!selector(input)) throw new Error('invalid_chart_preset_selector')
  return workspace(options.signal, (dir) => explain(input, dir, options))
}

async function readArtifact(path: string): Promise<unknown> {
  try {
    const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
    try {
      const stat = await file.stat()
      if (!stat.isFile() || stat.nlink !== 1 || stat.size > MAX_FILE_BYTES) throw invalidResult()
      const bytes = Buffer.alloc(MAX_FILE_BYTES + 1)
      let length = 0
      while (length < bytes.length) {
        const { bytesRead } = await file.read(bytes, length, bytes.length - length, null)
        if (!bytesRead) break
        length += bytesRead
      }
      if (length > MAX_FILE_BYTES) throw invalidResult()
      return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)))
    } finally {
      await file.close()
    }
  } catch {
    throw invalidResult()
  }
}

function bounded(content: string, max: number): string {
  if (Buffer.byteLength(content) > max) throw new Error('chart_preset_payload_too_large')
  return content
}

function encodeMessages(messages: unknown[]): string {
  return JSON.stringify(messages.map((message) => JSON.stringify(message)))
}

function sameMessages(content: unknown, expected: unknown[]): boolean {
  try {
    if (typeof content !== 'string') return false
    const messages: unknown = JSON.parse(content)
    return (
      Array.isArray(messages) &&
      messages.every((item) => typeof item === 'string') &&
      isDeepStrictEqual(
        messages.map((message) => JSON.parse(message)),
        expected,
      )
    )
  } catch {
    return false
  }
}

function safeCard(
  receipt: JsonRecord,
  card: unknown,
  artifact: unknown,
  explanation: DigitalEmployeeChartPresetExplanation,
): DigitalEmployeeBuiltChartCard {
  const { surfaceId, summary } = receipt
  const artifactData = object(artifact)
  if (
    receipt.presetId !== explanation.preset.id ||
    receipt.presetAlias !== explanation.preset.alias ||
    typeof surfaceId !== 'string' ||
    !/^chart-[a-f0-9]{32}$/u.test(surfaceId) ||
    !text(summary, 4096) ||
    !artifactData ||
    artifactData.specVersion !== explanation.chartSpecExample.specVersion ||
    artifactData.presetId !== receipt.presetId ||
    artifactData.presetAlias !== receipt.presetAlias ||
    artifactData.surfaceId !== surfaceId ||
    artifactData.summary !== summary ||
    !Array.isArray(card) ||
    card.length !== 1 ||
    !isDeepStrictEqual(artifactData.createMessages, card) ||
    !sameMessages(artifactData.createContent, card)
  )
    throw invalidResult()
  const message = exact(card[0], ['version', 'createSurface'])
  const surface = exact(message?.createSurface, ['surfaceId', 'catalogId', 'components', 'dataModel'])
  const model = exact(surface?.dataModel, ['chart', 'summary'])
  const chart = object(model?.chart)
  const components = surface?.components
  if (
    message?.version !== 'v1.0' ||
    surface?.surfaceId !== surfaceId ||
    surface.catalogId !== PUBLIC_CATALOG ||
    model?.summary !== summary ||
    !chart ||
    !Array.isArray(chart.series) ||
    !isDeepStrictEqual(
      chart.series.map((series) => object(series)?.type),
      explanation.preset.seriesTypes,
    ) ||
    !Array.isArray(components) ||
    components.length !== 3
  )
    throw invalidResult()
  const chartComponent = exact(components[1], ['id', 'component', 'data', 'fallbackMarkdown', 'height'])
  const height = chartComponent?.height
  if (
    !isDeepStrictEqual(components[0], { id: 'root', component: 'Column', children: ['chart', 'summary'] }) ||
    chartComponent?.id !== 'chart' ||
    chartComponent.component !== 'Chart' ||
    !isDeepStrictEqual(chartComponent.data, { path: '/chart' }) ||
    !text(chartComponent.fallbackMarkdown, 8192) ||
    typeof height !== 'number' ||
    !Number.isInteger(height) ||
    height < 1 ||
    height > 2048 ||
    !isDeepStrictEqual(components[2], { id: 'summary', component: 'Text', maxLine: 8, text: { path: '/summary' } })
  )
    throw invalidResult()
  const finish = [{ version: 'v1.0', updateDataModel: { surfaceId, path: '/summary', value: summary } }]
  const annotations = [{ surfaceId, componentId: 'summary', type: 'artifact' }]
  if (
    !isDeepStrictEqual(artifactData.finishMessages, finish) ||
    !sameMessages(artifactData.finishContent, finish) ||
    !isDeepStrictEqual(artifactData.finishAnnotations, annotations)
  )
    throw invalidResult()

  // Only the installed builder may generate chart options; never accept them from tool args.
  // Replace DWS's data-derived Markdown with fixed text. Facts remain only in the chart and Text summary.
  const initial = encodeMessages([
    {
      version: 'v1.0',
      createSurface: {
        surfaceId,
        catalogId: PUBLIC_CATALOG,
        components: [components[0], { ...chartComponent, fallbackMarkdown: FALLBACK_MARKDOWN }, components[2]],
        dataModel: { chart, summary },
      },
    },
  ])
  return {
    initial: bounded(initial, DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.contentBytes),
    finish: bounded(encodeMessages(finish), DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.contentBytes),
    annotations: bounded(JSON.stringify(annotations), DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.annotationBytes),
  }
}

/** Build a card offline from business facts only. No route, profile, card messages or renderer options are accepted. */
export async function buildDigitalEmployeePresetChart(
  input: unknown,
  options: DigitalEmployeeChartPresetOptions = {},
): Promise<DigitalEmployeeBuiltChartCard> {
  const spec = exact(input, ['preset', 'title', 'data'])
  if (!spec || !selector(spec.preset) || !text(spec.title, DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.title))
    throw new Error('invalid_chart_preset_input')
  const preset = spec.preset
  const title = spec.title.trim()
  const data = copyFacts(spec.data)
  // Bound before even invoking explain, including escaping overhead and future canonical values.
  bounded(
    JSON.stringify({ specVersion: '1.0', presetId: preset, title, data }),
    DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.specBytes,
  )
  return workspace(options.signal, async (dir) => {
    const explanation = await explain(preset, dir, options)
    if (data.kind !== explanation.preset.family) throw new Error('invalid_chart_preset_data_kind')
    const { specVersion, presetId } = explanation.chartSpecExample
    const serialized = bounded(
      JSON.stringify({ specVersion, presetId, title, data }),
      DIGITAL_EMPLOYEE_CHART_PRESET_LIMITS.specBytes,
    )
    const cardPath = join(dir, 'card.json')
    const artifactPath = `${cardPath}.artifact.json`
    const receipt = await runDws('build', ['--file', '-', '--out', cardPath], dir, options, serialized)
    const preflight = object(receipt.preflight)
    const validation = object(preflight?.chartValidation)
    if (
      receipt.cardPath !== cardPath ||
      receipt.artifactPath !== artifactPath ||
      receipt.written !== true ||
      receipt.sent !== false ||
      preflight?.valid !== true ||
      validation?.valid !== true ||
      validation.status !== 'valid'
    )
      throw invalidResult()
    abortCheck(options.signal)
    const card = await readArtifact(cardPath)
    const artifact = await readArtifact(artifactPath)
    abortCheck(options.signal)
    return safeCard(receipt, card, artifact, explanation)
  })
}
