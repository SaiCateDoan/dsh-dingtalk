import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { sanitizedDwsEnvironment } from './digital-employee-reply-sink.js'
import type { DigitalEmployeeEvent } from './digital-employee-types.js'

const PUBLIC_CATALOG = 'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json'
const SUMMARY = '图表结果（使用支持 A2UI 的钉钉客户端查看）'
const TIMEOUT_MS = 35_000
const MAX_RECEIPT_BYTES = 256 * 1024

export const DIGITAL_EMPLOYEE_CHART_LIMITS = Object.freeze({ title: 100, label: 60, data: 80, pie: 24 })

export interface DigitalEmployeeChart {
  type: 'bar' | 'line' | 'pie'
  title: string
  data: Array<{ label: string; value: number }>
}

/** Host-owned values only. Construct from the authorized inbound event or configured operator, never tool args. */
export type DigitalEmployeeChartRoute =
  | ({ kind: 'conversation' } & Pick<
      DigitalEmployeeEvent,
      'conversationType' | 'conversationId' | 'senderOpenDingTalkId'
    >)
  | { kind: 'operator'; userId: string }

export interface DigitalEmployeeChartSendOptions {
  dwsProfile: string
  signal?: AbortSignal
  /** Trusted host overrides, for tests and deployments with a custom DWS executable. */
  dwsCommand?: string
  dwsArgsPrefix?: readonly string[]
}

function object(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return undefined
  return value as Record<string, unknown>
}

function exact(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
  const raw = object(value)
  if (!raw || Reflect.ownKeys(raw).length !== keys.length) return undefined
  const entries = keys.map((key) => Object.getOwnPropertyDescriptor(raw, key))
  if (entries.some((entry) => !entry?.enumerable || !Object.hasOwn(entry, 'value'))) return undefined
  return Object.fromEntries(keys.map((key, index) => [key, entries[index]!.value]))
}

function text(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string' || value.length > maxLength || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(value))
    return undefined
  return value.trim() || undefined
}

/** Accept business data only. Return a fresh JSON-safe value without extra fields or hooks. */
export function validateDigitalEmployeeChart(input: unknown): DigitalEmployeeChart {
  const raw = exact(input, ['type', 'title', 'data'])
  const type = raw?.type
  if (type !== 'bar' && type !== 'line' && type !== 'pie') throw new Error('invalid_chart_type_or_fields')
  const { title: titleLimit, label: labelLimit, data: maxData, pie: maxPie } = DIGITAL_EMPLOYEE_CHART_LIMITS
  const title = text(raw?.title, titleLimit)
  if (!title) throw new Error('invalid_chart_title')
  const rows = raw?.data
  if (!Array.isArray(rows) || !rows.length || rows.length > (type === 'pie' ? maxPie : maxData))
    throw new Error('invalid_chart_data_length')
  if (Reflect.ownKeys(rows).length !== rows.length + 1) throw new Error('invalid_chart_data_fields')

  const data: DigitalEmployeeChart['data'] = []
  const labels = new Set<string>()
  for (let index = 0; index < rows.length; index++) {
    // Do not use model-provided array methods or accessors.
    const descriptor = Object.getOwnPropertyDescriptor(rows, String(index))
    const row = exact(descriptor?.value, ['label', 'value'])
    const label = text(row?.label, labelLimit)
    const value = row?.value
    if (!label || labels.has(label)) throw new Error('invalid_or_duplicate_chart_label')
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)
      throw new Error('invalid_chart_value')
    if (type === 'pie' && value < 0) throw new Error('invalid_chart_pie_value')
    labels.add(label)
    data.push({ label, value })
  }
  if (type === 'pie' && !data.some(({ value }) => value > 0)) throw new Error('invalid_chart_pie_total')
  return { type, title, data }
}

function content(messages: object[]): string {
  return JSON.stringify(messages.map((message) => JSON.stringify(message)))
}

function buildCard(chart: DigitalEmployeeChart) {
  const surfaceId = `dsh-chart-${randomUUID()}`
  const { type, title, data } = chart
  // Fixed public Chart series options, following the shape emitted by `dws aicard chart build`.
  // User strings are data only; no Markdown, resource URLs, tooltip formatters, actions or events.
  const chartData =
    type === 'pie'
      ? { animation: false, series: [{ type, data: data.map(({ label, value }) => ({ name: label, value })) }] }
      : {
          animation: false,
          xAxis: { type: 'category', data: data.map(({ label }) => label) },
          yAxis: { type: 'value' },
          series: [{ type, data: data.map(({ value }) => value) }],
        }
  const examples = data
    .slice(0, 3)
    .map(({ label, value }) => `${label}: ${value}`)
    .join('；')
  const summary = `${title}（${data.length} 项）：${examples}${data.length > 3 ? '；…' : ''}`
  return {
    initial: content([
      {
        version: 'v1.0',
        createSurface: {
          surfaceId,
          catalogId: PUBLIC_CATALOG,
          dataModel: { chart: chartData, summary },
          components: [
            { id: 'root', component: 'Column', children: ['title', 'chart', 'summary'] },
            { id: 'title', component: 'Text', text: title, bold: true },
            { id: 'chart', component: 'Chart', data: { path: '/chart' }, fallbackMarkdown: SUMMARY },
            { id: 'summary', component: 'Text', text: { path: '/summary' }, maxLine: 8 },
          ],
        },
      },
    ]),
    finish: content([{ version: 'v1.0', updateDataModel: { surfaceId, path: '/summary', value: summary } }]),
    annotations: JSON.stringify([{ surfaceId, componentId: 'summary', type: 'artifact' }]),
  }
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && /^[^\s\x00-\x1f\x7f,]+$/u.test(value)
}

function routeArgs(route: DigitalEmployeeChartRoute): string[] {
  if (route?.kind === 'operator' && validId(route.userId)) return [`--open-dingtalk-id=${route.userId}`]
  if (route?.kind === 'conversation' && validId(route.conversationId)) {
    if (route.conversationType === 'group') return [`--conversation-id=${route.conversationId}`]
    if (route.conversationType === 'direct' && validId(route.senderOpenDingTalkId))
      return [`--open-dingtalk-id=${route.senderOpenDingTalkId}`]
  }
  throw new Error('invalid_chart_trusted_route')
}

async function runDws(
  operation: 'create' | 'finish',
  args: string[],
  payload: string,
  options: DigitalEmployeeChartSendOptions,
): Promise<Record<string, unknown>> {
  const uncertain = () => new Error(`chart_${operation}_unknown_no_retry`)
  const signal = options.signal
  if (signal?.aborted) throw operation === 'create' ? new Error('chart_aborted_before_create') : uncertain()
  const stdout = await new Promise<string>((resolve, reject) => {
    const child = spawn(options.dwsCommand ?? 'dws', [...(options.dwsArgsPrefix ?? []), ...args], {
      env: { ...sanitizedDwsEnvironment(process.env), DWS_NO_UPDATE_CHECK: '1' },
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    })
    const chunks: Buffer[] = []
    let bytes = 0
    let failed = false
    let forceStop: NodeJS.Timeout | undefined
    const stop = () => {
      if (forceStop) return
      failed = true
      // DWS's npm wrapper forwards SIGTERM to its detached vendor process group, not SIGKILL.
      child.kill('SIGTERM')
      forceStop = setTimeout(() => {
        child.kill('SIGKILL')
        child.stdin.destroy()
        child.stdout.destroy()
        reject(uncertain())
      }, 1_000)
    }
    const timeout = setTimeout(stop, TIMEOUT_MS)
    signal?.addEventListener('abort', stop, { once: true })
    child.once('error', () => {
      failed = true
    })
    child.stdin.on('error', () => {
      failed = true
    })
    child.stdout.on('data', (chunk: Buffer) => {
      if (failed) return
      bytes += chunk.length
      if (bytes > MAX_RECEIPT_BYTES) stop()
      else chunks.push(chunk)
    })
    child.once('close', (code) => {
      clearTimeout(timeout)
      if (forceStop) clearTimeout(forceStop)
      signal?.removeEventListener('abort', stop)
      if (failed || code !== 0 || signal?.aborted) reject(uncertain())
      else resolve(Buffer.concat(chunks).toString('utf8'))
    })
    child.stdin.end(payload)
  }).catch(() => {
    throw uncertain()
  })

  try {
    const response = object(JSON.parse(stdout))
    if (!response || response.dry_run || response.executed === false || response.error) throw uncertain()
    // v1.0.71's direct chat command uses the legacy MCP receipt, unlike aicard preview.
    // Also accept DWS's versioned success envelope, without traversing arbitrary nested fields.
    const envelope = Object.hasOwn(response, 'ok') || Object.hasOwn(response, 'outcome')
    if (envelope ? response.ok !== true || response.outcome !== 'success' : response.success !== true) throw uncertain()
    const accepted = envelope ? object(response.data) : response
    if (!accepted || accepted.success === false || accepted.executed === false || accepted.error) throw uncertain()
    const result = object(accepted.result)
    if (result && accepted.success === true) {
      if (accepted.bizId !== undefined && accepted.bizId !== result.bizId) throw uncertain()
      return result
    }
    return accepted
  } catch {
    throw uncertain()
  }
}

export interface BuiltDigitalEmployeeCard {
  initial: string
  finish: string
  annotations: string
  summary?: string
}

export function buildDigitalEmployeeChart(input: unknown): BuiltDigitalEmployeeCard {
  return buildCard(validateDigitalEmployeeChart(input))
}

export async function sendDigitalEmployeeChart(
  input: unknown,
  route: DigitalEmployeeChartRoute,
  options: DigitalEmployeeChartSendOptions,
): Promise<void> {
  await sendBuiltDigitalEmployeeCard(buildDigitalEmployeeChart(input), route, options)
}

/** Only call with a card produced by a trusted builder, never model-supplied transport fields. */
export async function sendBuiltDigitalEmployeeCard(
  card: BuiltDigitalEmployeeCard,
  route: DigitalEmployeeChartRoute,
  options: DigitalEmployeeChartSendOptions,
): Promise<void> {
  const target = routeArgs(route)
  const profile = options?.dwsProfile
  if (
    typeof profile !== 'string' ||
    profile.length > 256 ||
    !/^[^\s:,\x00-\x1f\x7f]+:[^\s:,\x00-\x1f\x7f]+$/u.test(profile)
  )
    throw new Error('invalid_chart_dws_profile')
  const common = ['--content', '-', '--profile', profile, '--format', 'json']
  const created = await runDws(
    'create',
    [
      'chat',
      'message',
      'send-a2ui-card',
      ...target,
      '--support-forward=false',
      `--summary=${card.summary ?? SUMMARY}`,
      ...common,
    ],
    card.initial,
    options,
  )
  if (!validId(created.bizId) || created.success === false || created.error)
    throw new Error('chart_create_unknown_no_retry')
  const finished = await runDws(
    'finish',
    [
      'chat',
      'message',
      'update-a2ui-card',
      `--biz-id=${created.bizId}`,
      '--flow-status',
      'FINISH',
      '--a2ui-annotations',
      card.annotations,
      ...common,
    ],
    card.finish,
    options,
  )
  if (
    finished.success === false ||
    finished.error ||
    (finished.bizId !== undefined && finished.bizId !== created.bizId)
  )
    throw new Error('chart_finish_unknown_no_retry')
}
