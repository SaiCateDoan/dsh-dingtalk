import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { configuredAccountSpecs } from './accounts.js'
import { DEFAULT_SEND_ATTEMPT_LIMIT, MAX_SEND_ATTEMPT_LIMIT, type Config } from './config.js'

export const settingsPath = '/api/dsh-dingtalk/settings'
export const settingsSavePath = `${settingsPath}/save`
const bodyLimit = 64 * 1024

type RecordValue = Record<string, unknown>
type Field = (value: unknown) => boolean
const oneOf =
  (...options: string[]): Field =>
  (value) =>
    typeof value === 'string' && options.includes(value)
const bool: Field = (value) => typeof value === 'boolean'
const text: Field = (value) => typeof value === 'string' && value.length <= 4096
const positiveInt: Field = (value) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0
const nonnegativeInt: Field = (value) => value === 0 || positiveInt(value)
const list: Field = (value) =>
  Array.isArray(value) &&
  value.length <= 500 &&
  value.every((item) => typeof item === 'string' && item.length > 0 && item.length <= 256)
const reply = oneOf('aicard', 'markdown', 'text')

// Deliberately not inferred from Config: a new schema field never becomes browser-visible by accident.
const fields: Record<string, Field> = {
  'digitalEmployeeFeatures.maxSendAttemptsPerTask': (value) =>
    typeof value === 'number' && positiveInt(value) && value <= MAX_SEND_ATTEMPT_LIMIT,
  'digitalEmployeeFeatures.businessEvents.todo': bool,
  'digitalEmployeeFeatures.businessEvents.calendar': bool,
  'digitalEmployeeFeatures.businessEvents.approval': bool,
  interactionMode: oneOf('auto', 'text'),
  workspace: text,
  markdownTitle: text,
  interactionCardTemplateId: text,
  'replyMode.direct': reply,
  'replyMode.group': reply,
  'streaming.enabled': bool,
  'streaming.throttleMs': nonnegativeInt,
  'streaming.maxCardChars': positiveInt,
  asyncMode: bool,
  ackText: text,
  queueAckText: text,
  questionTimeoutMs: positiveInt,
  approvalTimeoutMs: positiveInt,
  'tools.enabled': bool,
  imageMode: oneOf('auto', 'always', 'never'),
  emotionFirstResponse: bool,
  rejectNotice: bool,
  debug: bool,
}

const accountFields: Record<string, Field> = {
  enabled: bool,
  senderAccess: oneOf('all', 'owner', 'allowlist'),
  allowedSenders: list,
  groupAccess: oneOf('all', 'none', 'allowlist'),
  groupAllowlist: list,
  sessionScope: oneOf('chat', 'chat-sender'),
}

function record(value: unknown): value is RecordValue {
  return (
    value !== null &&
    typeof value === 'object' &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  )
}

function get(value: unknown, path: string): unknown {
  for (const segment of path.split('.'))
    value = record(value) && Object.hasOwn(value, segment) ? value[segment] : undefined
  return value
}

function project(value: unknown, rules: Record<string, Field>): RecordValue {
  const output: RecordValue = {}
  for (const key of Object.keys(rules)) output[key] = get(value, key)
  return output
}

export function settingsSnapshot(config: Config) {
  const values = project(config, fields)
  values['digitalEmployeeFeatures.maxSendAttemptsPerTask'] ??= DEFAULT_SEND_ATTEMPT_LIMIT
  if (config.attachImages !== undefined) values.imageMode = config.attachImages ? 'always' : 'never'
  const legacyAccount = config.accounts.length === 0
  // Use the same effective fallbacks as the connector, including for a disabled configured account.
  const accounts = legacyAccount
    ? configuredAccountSpecs(config).map((account) => ({ id: account.id, values: project(account, accountFields) }))
    : config.accounts.map((account) => {
        const [spec] = configuredAccountSpecs({ ...config, accounts: [{ ...account, enabled: true }] })
        return { id: spec.id, values: { ...project(spec, accountFields), enabled: account.enabled } }
      })
  const snapshot = { values, legacyAccount, accounts }
  const revision = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')
  return { ...snapshot, revision }
}

type Snapshot = ReturnType<typeof settingsSnapshot>
type EditRequest = { revision: string; values: RecordValue; accounts: Record<string, RecordValue> }

function validated(value: unknown, rules: Record<string, Field>): value is RecordValue {
  return record(value) && Object.entries(value).every(([key, item]) => Object.hasOwn(rules, key) && rules[key](item))
}

function editRequest(value: unknown): EditRequest | undefined {
  if (
    !record(value) ||
    Object.keys(value).length !== 3 ||
    typeof value.revision !== 'string' ||
    !/^[a-f0-9]{64}$/.test(value.revision) ||
    !validated(value.values, fields) ||
    !record(value.accounts)
  )
    return undefined
  if (
    !Object.entries(value.accounts).every(
      ([id, changes]) => /^[a-z][a-z0-9-]{0,31}$/.test(id) && validated(changes, accountFields),
    )
  )
    return undefined
  return { revision: value.revision, values: value.values, accounts: value.accounts as Record<string, RecordValue> }
}

class EditRefusal extends Error {
  constructor(readonly code: 'conflict' | 'unsupported' | 'invalid') {
    super(code)
  }
}

function editable(value: unknown): value is RecordValue {
  return record(value) && !Object.hasOwn(value, '__jsExpr')
}

function set(value: RecordValue, path: string, replacement: unknown): RecordValue {
  if (!editable(value)) throw new EditRefusal('unsupported')
  const [key, ...rest] = path.split('.')
  const current = value[key]
  if (record(current) && !editable(current)) throw new EditRefusal('unsupported')
  if (!rest.length) return { ...value, [key]: replacement }
  if (current !== undefined && !editable(current)) throw new EditRefusal('unsupported')
  return { ...value, [key]: set(current ?? {}, rest.join('.'), replacement) }
}

function mergeChanges(current: RecordValue, changes: EditRequest, snapshot: Snapshot): RecordValue {
  let next = current
  for (const [key, value] of Object.entries(changes.values)) {
    next = set(next, key, value)
    // Once explicitly selected in the UI, the new image mode must win over its legacy alias.
    if (key === 'imageMode' && Object.hasOwn(next, 'attachImages')) delete next.attachImages
  }
  for (const [id, edits] of Object.entries(changes.accounts)) {
    if (!snapshot.accounts.some((account) => account.id === id)) throw new EditRefusal('invalid')
    if (snapshot.legacyAccount) {
      if (Object.hasOwn(edits, 'enabled')) throw new EditRefusal('invalid')
      for (const [key, value] of Object.entries(edits)) next = set(next, key, value)
    } else {
      if (!Array.isArray(next.accounts) || next.accounts.some((row) => !editable(row)))
        throw new EditRefusal('unsupported')
      const index = next.accounts.findIndex((row) => typeof row.id === 'string' && row.id.trim() === id)
      if (index < 0) throw new EditRefusal('unsupported')
      const accounts = [...next.accounts]
      let account = accounts[index]
      for (const [key, value] of Object.entries(edits)) account = set(account, key, value)
      accounts[index] = account
      next = { ...next, accounts }
    }
  }
  return next
}

// These minimal interfaces mirror installed dsh-client-connection and dsh-config-editor; no runtime imports.
interface Entry {
  fiber?: { effectiveConfig: unknown; resolveConfig(raw: RecordValue): unknown }
}
interface Editor {
  entries(): readonly Entry[]
  edit(entry: Entry, change: (current: RecordValue) => RecordValue): Promise<void>
}
interface Connection {
  fetch: {
    register(route: {
      path: string
      methods: readonly ('GET' | 'POST')[]
      requestBody: 'buffered' | 'streaming'
      fetch: (request: Request) => Promise<Response>
    }): () => Promise<void>
  }
}

function json(status: number, value: unknown) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}

async function readBody(request: Request): Promise<unknown> {
  const body = request.body?.getReader()
  if (!body) throw new EditRefusal('invalid')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let length = 0
  let result = ''
  try {
    for (;;) {
      const { done, value } = await body.read()
      if (done) return JSON.parse(result + decoder.decode())
      length += value.byteLength
      if (length > bodyLimit) throw new EditRefusal('invalid')
      result += decoder.decode(value, { stream: true })
    }
  } finally {
    body.releaseLock()
  }
}

export function createSettingsHandler(entry: Entry, editor: Editor) {
  return async (request: Request): Promise<Response> => {
    try {
      const fiber = entry.fiber
      if (!editor.entries().includes(entry) || !fiber?.effectiveConfig) return json(503, { error: 'unavailable' })
      if (request.method === 'GET') return json(200, settingsSnapshot(fiber.effectiveConfig as Config))
      if (request.method !== 'POST') return json(405, { error: 'invalid' })
      if (request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
        return json(415, { error: 'invalid' })
      }
      const changes = editRequest(await readBody(request).catch(() => undefined))
      if (!changes || request.signal.aborted) return json(400, { error: 'invalid' })
      let saved: Snapshot | undefined
      await editor.edit(entry, (current) => {
        const active = entry.fiber
        if (!active) throw new EditRefusal('conflict')
        const before = settingsSnapshot(active.resolveConfig(current) as Config)
        if (before.revision !== changes.revision || request.signal.aborted) throw new EditRefusal('conflict')
        const next = mergeChanges(current, changes, before)
        saved = settingsSnapshot(active.resolveConfig(next) as Config)
        return next
      })
      return saved ? json(200, saved) : json(503, { error: 'unavailable' })
    } catch (error) {
      if (error instanceof EditRefusal)
        return json(error.code === 'conflict' ? 409 : error.code === 'invalid' ? 400 : 422, { error: error.code })
      // Editor/schema failures may interpolate raw values. Do not log or return them.
      return json(503, { error: 'unavailable' })
    }
  }
}

export function registerDingTalkSettings(ctx: Context, _config: Config): void {
  const entry = (ctx.fiber as unknown as { entry?: Entry } | undefined)?.entry
  if (!entry) return
  void ctx.inject(['connection', 'configEditor'], (settingsCtx) => {
    const services = settingsCtx as unknown as { connection: Connection; configEditor: Editor }
    // `connection.fetch` checks authenticated owner admission and scopes the registration to this child.
    const fetch = createSettingsHandler(entry, services.configEditor)
    // Connection's bridge supplies a body for streaming routes, which Fetch rejects on GET.
    services.connection.fetch.register({ path: settingsPath, methods: ['GET'], requestBody: 'buffered', fetch })
    services.connection.fetch.register({ path: settingsSavePath, methods: ['POST'], requestBody: 'streaming', fetch })
  })
}
