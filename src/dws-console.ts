import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { delimiter, isAbsolute, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { digitalEmployeePluginId, type DigitalEmployeePluginSettings } from './digital-employee-plugins.js'
import {
  MemoryError,
  memoryKinds,
  isMemoryId,
  isMemoryText,
  isMemoryTitle,
  isMemoryQuery,
  isMemoryOffset,
  isFactLimit,
  type DigitalEmployeeMemory,
  type MemoryKind,
} from './digital-employee-memory.js'

const base = '/api/dsh-dingtalk/dws'
export const dwsStatusPath = `${base}/status`
export const dwsAccountsPath = `${base}/accounts`
export const dwsAuthStatusPath = `${base}/auth-status`
export const dwsEmployeePath = `${base}/employee`

const bodyLimit = 32 * 1024
const outputLimit = 2 * 1024 * 1024
const commandTimeoutMs = 35_000
const maxConcurrentRequests = 4
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?![\s\S])/
const unsafeText = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u
const sensitiveText =
  /(?:client[ _-]?secret|access[ _-]?token|refresh[ _-]?token|auth[ _-]?code|authorization|bearer|password|credential)\s*(?:[:=]|\s+\S)|(?:https?|file):\/\//i

type RecordValue = Record<string, unknown>
type Runner = (args: readonly string[], signal: AbortSignal) => Promise<unknown>
type Action =
  | 'list'
  | 'audience'
  | 'create'
  | 'visibility'
  | 'publish'
  | 'connect'
  | 'status'
  | 'stop'
  | 'restart'
  | 'listPlugins'
  | 'setPlugins'
  | 'memory.list'
  | 'memory.save'
  | 'memory.delete'
  | 'memory.config'
const isMutation = (action: Action) =>
  action !== 'list' &&
  action !== 'audience' &&
  action !== 'status' &&
  action !== 'listPlugins' &&
  action !== 'memory.list'
type Plan = {
  action: Action
  profile: string
  agentUuid?: string
  args: string[]
  pageSize?: number
  pluginIds?: string[]
  version?: string
  memory?: {
    kind?: MemoryKind
    id?: string
    text?: string
    title?: string
    query?: string
    offset?: number
    limit?: number
  }
}
type Account = { profile: string; corpName?: string; userName?: string; current?: boolean }

type ErrorCode =
  | 'invalid'
  | 'confirmation_required'
  | 'unavailable'
  | 'failed'
  | 'profile_not_found'
  | 'busy'
  | 'not_bound'
  | 'plugins_changed'
  | 'previous_host_release_unconfirmed'
  | 'outcome_unknown'
class Refusal extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
  ) {
    super(code)
  }
}
const invalid = () => new Refusal('invalid', 400)
const failed = () => new Refusal('failed', 502)

function json(status: number, data: unknown) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}

function record(value: unknown): RecordValue | undefined {
  if (value === null || typeof value !== 'object') return undefined
  const proto: unknown = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null ? (value as RecordValue) : undefined
}

function id(value: unknown): value is string {
  return typeof value === 'string' && idPattern.test(value)
}

function profile(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const parts = value.split(':')
  return parts.length === 2 && parts.every(id)
}

function inputText(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' &&
    value !== '' &&
    value === value.trim() &&
    !unsafeText.test(value) &&
    [...value].length <= max
  )
}

function displayText(value: unknown, max: number): string | undefined {
  return inputText(value, max) && !sensitiveText.test(value) ? value : undefined
}

function exactKeys(value: RecordValue, keys: readonly string[]): void {
  if (!Object.keys(value).every((key) => keys.includes(key))) throw invalid()
}

function idList(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 100 || !value.every(id) || new Set(value).size !== value.length)
    throw invalid()
  return value
}

function boundedInt(value: unknown, defaultValue: number, max: number): number {
  if (value === undefined) return defaultValue
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1 || value > max) throw invalid()
  return value
}

function confirm(value: unknown): void {
  if (value !== true) throw new Refusal('confirmation_required', 400)
}

async function readBody(request: Request): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
    throw new Refusal('invalid', 415)
  }
  const body = request.body?.getReader()
  if (!body) throw invalid()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let length = 0
  let result = ''
  try {
    for (;;) {
      const { done, value } = await body.read()
      if (done) return JSON.parse(result + decoder.decode())
      length += value.byteLength
      if (length > bodyLimit) throw new Refusal('invalid', 413)
      result += decoder.decode(value, { stream: true })
    }
  } catch (error) {
    if (error instanceof Refusal) throw error
    throw invalid()
  } finally {
    body.releaseLock()
  }
}

// A request can select only one of these fixed argv templates. User values are never command or flag names.
function plan(input: unknown): Plan {
  const row = record(input)
  if (!row || !profile(row.profile)) throw invalid()
  const common = ['action', 'profile']
  const args = ['dingtalk-tag']
  const { action, profile: selector } = row
  const result = { profile: selector, args }
  switch (action) {
    case 'list': {
      exactKeys(row, [...common, 'page', 'pageSize'])
      const page = boundedInt(row.page, 1, 10_000)
      const pageSize = boundedInt(row.pageSize, 20, 100)
      args.push('manage', 'list', '--type=local_agent', `--page=${page}`, `--page-size=${pageSize}`)
      return { ...result, action, pageSize }
    }
    case 'create': {
      exactKeys(row, [...common, 'confirm', 'name', 'description'])
      if (!inputText(row.name, 30) || !inputText(row.description, 300)) throw invalid()
      confirm(row.confirm)
      args.push('manage', 'create', '--type=local_agent', `--name=${row.name}`, `--description=${row.description}`)
      return { ...result, action }
    }
    case 'visibility': {
      exactKeys(row, [...common, 'confirm', 'agentUuid', 'visibility', 'userIds', 'deptIds'])
      const { agentUuid, visibility } = row
      if (!id(agentUuid) || (visibility !== 'ALL' && visibility !== 'PARTIAL')) throw invalid()
      const users = idList(row.userIds)
      const departments = idList(row.deptIds)
      if ((visibility === 'PARTIAL') !== users.length + departments.length > 0) throw invalid()
      confirm(row.confirm)
      args.push('manage', 'set-visibility', `--agent-uuid=${agentUuid}`, `--visibility=${visibility}`)
      if (users.length) args.push(`--user-ids=${users.join(',')}`)
      if (departments.length) args.push(`--dept-ids=${departments.join(',')}`)
      return { ...result, action, agentUuid }
    }
    case 'memory.list':
    case 'memory.save':
    case 'memory.delete':
    case 'memory.config': {
      const keys = [...common, 'agentUuid']
      if (!id(row.agentUuid)) throw invalid()
      const base = { ...result, action, agentUuid: row.agentUuid }
      if (action === 'memory.config') {
        exactKeys(row, [...keys, 'limit', 'confirm'])
        confirm(row.confirm)
        if (!isFactLimit(row.limit)) throw invalid()
        return { ...base, memory: { limit: row.limit } }
      }
      if (!memoryKinds.has(row.kind)) throw invalid()
      const kind = row.kind as MemoryKind
      keys.push('kind')
      if (action === 'memory.list') {
        exactKeys(row, [...keys, 'query', 'offset'])
        if (
          (row.query !== undefined && !isMemoryQuery(row.query)) ||
          (row.offset !== undefined && !isMemoryOffset(row.offset))
        )
          throw invalid()
        return { ...base, memory: { kind, query: row.query, offset: row.offset } }
      }
      if (row.id !== undefined && !isMemoryId(row.id)) throw invalid()
      if (action === 'memory.delete') {
        exactKeys(row, [...keys, 'id', 'confirm'])
        confirm(row.confirm)
        if (!isMemoryId(row.id)) throw invalid()
        return { ...base, memory: { kind, id: row.id } }
      }
      exactKeys(row, [...keys, 'id', 'title', 'text'])
      if (
        !isMemoryText(row.text) ||
        (kind === 'user' && !row.id) ||
        (kind === 'business' ? !isMemoryTitle(row.title) : row.title !== undefined)
      )
        throw invalid()
      return { ...base, memory: { kind, id: row.id, title: row.title as string | undefined, text: row.text } }
    }
    case 'listPlugins':
    case 'setPlugins': {
      const mutation = action === 'setPlugins'
      exactKeys(row, [...common, 'agentUuid', ...(mutation ? ['pluginIds', 'confirm', 'version'] : [])])
      if (!id(row.agentUuid)) throw invalid()
      if (!mutation) return { ...result, action, agentUuid: row.agentUuid }
      confirm(row.confirm)
      const ids = row.pluginIds
      if (
        !Array.isArray(ids) ||
        ids.length > 100 ||
        !ids.every(digitalEmployeePluginId) ||
        new Set(ids).size !== ids.length
      )
        throw invalid()
      if (typeof row.version !== 'string' || !/^[a-f0-9]{64}(?![\s\S])/.test(row.version)) throw invalid()
      return { ...result, action, agentUuid: row.agentUuid, pluginIds: ids, version: row.version }
    }
    case 'audience':
    case 'publish':
    case 'connect':
    case 'status':
    case 'stop':
    case 'restart': {
      const mutation = isMutation(action)
      exactKeys(row, [...common, 'agentUuid', ...(mutation ? ['confirm'] : [])])
      if (!id(row.agentUuid)) throw invalid()
      if (mutation) confirm(row.confirm)
      if (action === 'audience') args.push('manage', 'detail', '--snapshot=draft')
      else if (action === 'publish') args.push('manage', 'publish')
      else if (action === 'connect') args.push('connect', '--channel=dsh')
      else args.push('connect', action)
      args.push(`--agent-uuid=${row.agentUuid}`)
      return { ...result, action, agentUuid: row.agentUuid }
    }
    default:
      throw invalid()
  }
}

function isReleaseRefusal(value: unknown): boolean {
  const row = record(value)
  const error = record(row?.error)
  // v1.0.71 lacks a dedicated error code. Match only the exact known failure, never expose CLI text.
  return row?.ok === false && error?.type === 'internal' && error.message === '旧宿主实例未精确确认释放，保留隔离标记'
}

function runDws(args: readonly string[], signal: AbortSignal): Promise<unknown> {
  // Include only process/host directory settings required by the installed CLI and DSH child.
  // In particular, tools.ts can set DWS_CLIENT_ID/SECRET process-wide for a bot: do not inherit those.
  const env: NodeJS.ProcessEnv = { DWS_NO_UPDATE_CHECK: '1' }
  for (const key of [
    'PATH',
    'HOME',
    'USERPROFILE',
    'APPDATA',
    'LOCALAPPDATA',
    'XDG_CONFIG_HOME',
    'XDG_DATA_HOME',
    'XDG_RUNTIME_DIR',
    'DBUS_SESSION_BUS_ADDRESS',
    'SYSTEMROOT',
    'TMPDIR',
    'TEMP',
    'TMP',
    'LANG',
    'LC_ALL',
    'DWS_CONFIG_DIR',
    'DSH_HOME',
    'DSH_PROFILE',
    'DSH_PROFILE_DIR',
    'DSH_DINGTALK_STATE_DIR',
  ]) {
    if (process.env[key] !== undefined) env[key] = process.env[key]
  }
  // DWS invokes the DSH registrar by name. Support plugins installed into a Harness
  // profile even if that profile's executable directory is absent from the host PATH.
  if (args[0] === 'dingtalk-tag' && args[1] === 'connect' && env.DSH_PROFILE_DIR && isAbsolute(env.DSH_PROFILE_DIR)) {
    env.PATH = [env.PATH, join(env.DSH_PROFILE_DIR, 'node_modules', '.bin')].filter(Boolean).join(delimiter)
  }
  return new Promise((resolve, reject) => {
    execFile(
      'dws',
      [...args, '--format=json'],
      {
        env,
        signal,
        timeout: commandTimeoutMs,
        maxBuffer: outputLimit,
        windowsHide: true,
        shell: false,
      },
      (error, stdout, stderr) => {
        // Never surface raw CLI output or spawn errors: they may contain credentials or argv.
        if (error) {
          // DWS v1.0.71 uses exit 5 for this refusal, without a machine-readable subcode.
          if (error.code === 5 && args[0] === 'dingtalk-tag' && args[1] === 'connect' && args[2] === 'restart') {
            for (const output of [stdout, stderr]) {
              try {
                const result: unknown = JSON.parse(output)
                if (isReleaseRefusal(result)) {
                  resolve(result)
                  return
                }
              } catch {
                // Non-JSON or incomplete output does not establish the result.
              }
            }
          }
          reject(error.code === 'ENOENT' ? new Refusal('unavailable', 503) : failed())
          return
        }
        try {
          resolve(JSON.parse(stdout))
        } catch {
          reject(failed())
        }
      },
    )
  })
}

function resultRecord(value: unknown): RecordValue {
  const row = record(value)
  if (
    !row ||
    row.ok === false ||
    row.success === false ||
    (row.outcome !== undefined && row.outcome !== 'success') ||
    row.error != null
  )
    throw failed()
  return row
}

async function accounts(run: Runner, signal: AbortSignal): Promise<Account[]> {
  const row = resultRecord(await run(['profile', 'list'], signal))
  if (row.success !== true || !Array.isArray(row.profiles) || row.profiles.length > 1000) throw failed()
  const seen = new Set<string>()
  return row.profiles.flatMap((item): Account[] => {
    const itemRow = record(item)
    const selector = itemRow?.profile
    if (
      !itemRow ||
      !id(itemRow.corpId) ||
      !id(itemRow.userId) ||
      !profile(selector) ||
      selector !== `${itemRow.corpId}:${itemRow.userId}`
    )
      return []
    if (seen.has(selector)) throw failed()
    seen.add(selector)
    return [
      {
        profile: selector,
        corpName: displayText(itemRow.corpName, 128),
        userName: displayText(itemRow.userName, 128),
        current: typeof itemRow.isCurrent === 'boolean' ? itemRow.isCurrent : undefined,
      },
    ]
  })
}

async function requireAccount(run: Runner, selector: string, signal: AbortSignal): Promise<void> {
  if (!(await accounts(run, signal)).some((account) => account.profile === selector))
    throw new Refusal('profile_not_found', 409)
}

async function authStatus(run: Runner, signal: AbortSignal, selector?: string) {
  const result = resultRecord(
    await run(['auth', 'status', '--readonly', ...(selector ? [`--profile=${selector}`] : [])], signal),
  )
  if (result.success !== true || typeof result.authenticated !== 'boolean') throw failed()
  const timestamp = (value: unknown) =>
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
    Number.isFinite(Date.parse(value))
      ? value
      : undefined
  // An unauthenticated readonly response can omit identity. Never accept an authenticated mismatch.
  if (selector && result.authenticated && selector !== `${result.corp_id}:${result.user_id}`) throw failed()
  return {
    authenticated: result.authenticated,
    tokenValid: typeof result.token_valid === 'boolean' ? result.token_valid : undefined,
    refreshTokenValid: typeof result.refresh_token_valid === 'boolean' ? result.refresh_token_valid : undefined,
    expiresAt: timestamp(result.expires_at),
    refreshExpiresAt: timestamp(result.refresh_expires_at),
  }
}

function allowedStatus(value: unknown): string | undefined {
  return typeof value === 'string' &&
    [
      'dev',
      'draft',
      'published',
      'publishing',
      'unpublished',
      'online',
      'offline',
      'running',
      'stopped',
      'starting',
      'stopping',
      'registered',
      'unknown',
      'failed',
      'blocked',
      'degraded',
    ].includes(value)
    ? value
    : undefined
}

function employeeList(raw: RecordValue, pageSize: number) {
  const payload = raw.data ?? raw.result ?? raw
  const page = record(payload)
  const items = Array.isArray(payload) ? payload : (page?.items ?? page?.list ?? page?.records)
  if (!Array.isArray(items) || items.length > pageSize) throw failed()
  const employees = items.map((item) => {
    const row = record(item)
    if (!row || !id(row.agentUuid)) throw failed()
    const details = record(row.digitalTagEmployeeProfile)
    const type = row.type ?? details?.type
    return {
      agentUuid: row.agentUuid,
      name: displayText(row.name ?? details?.name, 30),
      description: displayText(row.description ?? details?.description, 300),
      type: type === 'local_agent' || type === 'qwenwork' ? type : undefined,
      status: allowedStatus(row.status),
    }
  })
  return { employees, hasMore: typeof page?.hasMore === 'boolean' ? page.hasMore : items.length === pageSize }
}

async function requireLocalBinding(run: Runner, plan: Plan, signal: AbortSignal) {
  // DWS status/stop/restart select by UUID in the local binding store, not by the supervisor profile.
  // Before allowing them, require exactly one matching local DSH binding in the selected organization.
  const row = resultRecord(await run(['dingtalk-tag', 'connect', 'list', `--profile=${plan.profile}`], signal))
  const items = record(row.data)?.items
  if (row.ok !== true || !Array.isArray(items)) throw failed()
  const matching = items.map(record).filter((item) => item?.agentUuid === plan.agentUuid)
  if (matching.length === 0 && plan.action === 'status') return undefined
  const binding = matching[0]
  const bindingProfile = binding?.dwsProfile
  if (
    matching.length !== 1 ||
    binding?.channel !== 'dsh' ||
    !profile(bindingProfile) ||
    bindingProfile.split(':')[0] !== plan.profile.split(':')[0]
  )
    throw new Refusal('not_bound', 409)
  if (['stop', 'restart', 'listPlugins', 'setPlugins'].includes(plan.action) || plan.memory) {
    if (!(await publishedSupervisor(run, plan.profile, plan.agentUuid!, signal))) throw new Refusal('not_bound', 409)
  }
  return binding
}

async function publishedSupervisor(run: Runner, selector: string, agentUuid: string, signal: AbortSignal) {
  // The local binding identifies the employee account, not the supervisor.
  const detail = resultRecord(
    await run(
      [
        'dingtalk-tag',
        'manage',
        'detail',
        '--snapshot=published',
        `--agent-uuid=${agentUuid}`,
        `--profile=${selector}`,
      ],
      signal,
    ),
  )
  const data = record(detail.data)
  return detail.success === true &&
    data?.agentUuid === agentUuid &&
    data?.snapshot === 'published' &&
    data?.type === 'local_agent' &&
    data?.supervisorUserId === selector.split(':')[1]
    ? data
    : undefined
}

function boundState(row: RecordValue) {
  return (
    profile(row.dwsProfile) &&
    Number.isSafeInteger(row.bindingRevision ?? 0) &&
    Number(row.bindingRevision ?? 0) >= 0 &&
    (row.bindingState === undefined || row.bindingState === 'bound') &&
    (row.serverBindingState === undefined || row.serverBindingState === 'bound')
  )
}

async function listConnected(run: Runner, signal: AbortSignal) {
  const result = resultRecord(await run(['dingtalk-tag', 'connect', 'list'], signal))
  const items = record(result.data)?.items
  if (result.ok !== true || !Array.isArray(items)) throw failed()
  const byId = new Map<string, RecordValue | null>()
  for (const value of items) {
    const row = record(value)
    if (row && id(row.agentUuid)) byId.set(row.agentUuid, byId.has(row.agentUuid) ? null : row)
  }
  const next = byId.entries()
  const bindings = [...byId.values()].some((row) => row?.channel === 'dsh' && boundState(row))
  if (!bindings) return { employees: [] }
  const roster = await accounts(run, signal)
  const employees: { agentUuid: string; profile: string; name?: string; status?: string }[] = []
  await Promise.all(
    Array.from({ length: Math.min(byId.size, 4) }, async () => {
      for (const [agentUuid, row] of next) {
        if (row?.channel !== 'dsh' || !boundState(row) || !profile(row.dwsProfile)) continue
        const tenant = row.dwsProfile.split(':')[0]
        for (const account of roster) {
          signal.throwIfAborted()
          if (account.profile.split(':')[0] !== tenant) continue
          const data = await publishedSupervisor(run, account.profile, agentUuid, signal).catch(() => undefined)
          signal.throwIfAborted()
          if (!data) continue
          employees.push({
            agentUuid,
            profile: account.profile,
            name: displayText(data.name ?? record(data.digitalTagEmployeeProfile)?.name, 30),
            status: allowedStatus(row.runtimeState ?? row.status),
          })
          break
        }
      }
    }),
  )
  employees.sort((a, b) => a.agentUuid.localeCompare(b.agentUuid))
  return { employees }
}

async function employee(run: Runner, plan: Plan, signal: AbortSignal) {
  await requireAccount(run, plan.profile, signal)

  const { action, agentUuid } = plan
  if (action === 'status' || action === 'stop' || action === 'restart') {
    if (!(await requireLocalBinding(run, plan, signal))) return { agentUuid, status: 'unbound' }
  }
  const args = [...plan.args, `--profile=${plan.profile}`]
  if (isMutation(action)) {
    // These CLI-local dry runs have no side effects. Require DWS's preview marker before executing.
    const preview = resultRecord(await run([...args, '--dry-run'], signal))
    if (preview.dry_run !== true && preview.dryRun !== true) throw failed()
    if (action === 'visibility' || action === 'publish' || action === 'connect') args.push('--yes')
  }

  signal.throwIfAborted()
  // Once submitted, don't interrupt a mutation on a browser disconnect. The runner still
  // enforces a process timeout, and unverified writes are explicitly reported as unknown.
  let raw: RecordValue
  try {
    const result = await run(args, isMutation(action) ? new AbortController().signal : signal)
    if (action === 'restart' && isReleaseRefusal(result)) throw new Refusal('previous_host_release_unconfirmed', 409)
    raw = resultRecord(result)
    return projectEmployeeResult(raw, plan)
  } catch (error) {
    if (
      !isMutation(action) ||
      (error instanceof Refusal && (error.code === 'unavailable' || error.code === 'previous_host_release_unconfirmed'))
    )
      throw error
    throw new Refusal('outcome_unknown', 502)
  }
}

function projectEmployeeResult(raw: RecordValue, { action, agentUuid, pageSize }: Plan) {
  if (action === 'list') return employeeList(raw, pageSize!)
  const data = record(raw.data ?? raw.result ?? raw)
  if (action === 'create') {
    if (!id(data?.agentUuid)) throw failed()
    return { agentUuid: data.agentUuid }
  }
  if (action === 'audience') {
    if (raw.success !== true || !data || data.agentUuid !== agentUuid || data.snapshot !== 'draft') throw failed()
    const visibility = data.visibility === 'ALL' || data.visibility === 'PARTIAL' ? data.visibility : undefined
    const count = (value: unknown) => (Array.isArray(value) && value.every(id) ? value.length : undefined)
    return { agentUuid, visibility, userCount: count(data.staffIds), deptCount: count(data.deptIds) }
  }
  if (action === 'connect' || action === 'status' || action === 'stop' || action === 'restart') {
    if (raw.ok !== true || !data || data.agentUuid !== agentUuid || data.channel !== 'dsh') throw failed()
    return {
      agentUuid,
      status: data.restartRequired === true ? 'registered' : allowedStatus(data.runtimeState ?? data.status),
      bindingState: data.bindingState === 'bound' || data.bindingState === 'unbound' ? data.bindingState : undefined,
      desiredState: data.desiredState === 'running' || data.desiredState === 'stopped' ? data.desiredState : undefined,
      transportReady: typeof data.transportReady === 'boolean' ? data.transportReady : undefined,
      executorReady: typeof data.executorReady === 'boolean' ? data.executorReady : undefined,
      restartRequired: typeof data.restartRequired === 'boolean' ? data.restartRequired : undefined,
    }
  }
  if (raw.ok !== true && raw.success !== true && data?.agentUuid !== agentUuid) throw failed()
  return { agentUuid, status: allowedStatus(data?.status) }
}

/** Only mount via the owner-authenticated connection fetch registry, never a public web route. */
export function createDwsConsoleHandler(
  run: Runner = runDws,
  lifetime?: AbortSignal,
  employeePlugins?: DigitalEmployeePluginSettings,
  employeeMemory?: DigitalEmployeeMemory,
) {
  let active = 0
  let writing = false
  return async (request: Request): Promise<Response> => {
    const { pathname, search } = new URL(request.url)
    const method =
      pathname === dwsEmployeePath || pathname === dwsAuthStatusPath
        ? 'POST'
        : pathname === dwsStatusPath || pathname === dwsAccountsPath
          ? 'GET'
          : undefined
    if (!method) return json(404, { error: 'invalid' })
    if (method !== request.method) return json(405, { error: 'invalid' })
    if (search) return json(400, { error: 'invalid' })
    if (active >= maxConcurrentRequests) return json(429, { error: 'busy' })
    const signal = lifetime ? AbortSignal.any([request.signal, lifetime]) : request.signal
    ++active
    let writeHeld = false
    try {
      signal.throwIfAborted()
      if (pathname === dwsStatusPath) {
        let version: string | undefined
        try {
          const result = resultRecord(await run(['version'], signal))
          if (
            typeof result.version === 'string' &&
            /^v?\d{1,6}\.\d{1,6}\.\d{1,6}(?:-[a-zA-Z0-9.-]{1,32})?$/.test(result.version)
          )
            version = result.version
        } catch (error) {
          if (error instanceof Refusal && error.code === 'unavailable') return json(200, { installed: false })
          throw error
        }
        const { authenticated } = await authStatus(run, signal)
        return json(200, { installed: true, version, authenticated })
      }
      if (pathname === dwsAccountsPath) return json(200, { accounts: await accounts(run, signal) })
      const body = await readBody(request)
      if (pathname === dwsAuthStatusPath) {
        const row = record(body)
        if (!row || !profile(row.profile)) throw invalid()
        exactKeys(row, ['profile'])
        await requireAccount(run, row.profile, signal)
        return json(200, { profile: row.profile, ...(await authStatus(run, signal, row.profile)) })
      }
      const row = record(body)
      if (row?.action === 'listConnected') {
        exactKeys(row, ['action'])
        return json(200, await listConnected(run, signal))
      }
      const command = plan(body)
      signal.throwIfAborted()
      if (isMutation(command.action)) {
        if (writing) throw new Refusal('busy', 409)
        // Do not queue mutations or automatically repeat writes with an unknown outcome.
        writing = writeHeld = true
      }
      if (command.memory) {
        if (!employeeMemory) throw new Refusal('unavailable', 503)
        await requireAccount(run, command.profile, signal)
        const binding = await requireLocalBinding(run, command, signal)
        if (!binding || !boundState(binding)) throw new Refusal('not_bound', 409)
        signal.throwIfAborted()
        const uuid = command.agentUuid!
        const { kind, id, title, text, query, offset, limit } = command.memory
        switch (command.action) {
          case 'memory.list':
            return json(200, await employeeMemory.list(uuid, kind!, query, offset))
          case 'memory.save':
            return json(200, await employeeMemory.save(uuid, kind!, { id, title, text: text! }))
          case 'memory.delete':
            return json(200, await employeeMemory.delete(uuid, kind!, id!))
          case 'memory.config':
            return json(200, await employeeMemory.configure(uuid, limit!))
        }
      }
      if (command.action === 'listPlugins' || command.action === 'setPlugins') {
        await requireAccount(run, command.profile, signal)
        const row = await requireLocalBinding(run, command, signal)
        const revision = row?.bindingRevision ?? 0
        if (
          !row ||
          !profile(row.dwsProfile) ||
          !Number.isSafeInteger(revision) ||
          Number(revision) < 0 ||
          (row.bindingState !== undefined && row.bindingState !== 'bound') ||
          (row.serverBindingState !== undefined && row.serverBindingState !== 'bound')
        )
          throw new Refusal('not_bound', 409)
        if (!employeePlugins) throw new Refusal('unavailable', 503)
        signal.throwIfAborted()
        const binding = { agentUuid: command.agentUuid!, dwsProfile: row.dwsProfile, bindingRevision: Number(revision) }
        const versionOf = (plugins: ReturnType<DigitalEmployeePluginSettings['list']>) =>
          createHash('sha256')
            .update(JSON.stringify([binding, row.runtimeBindingId, plugins]))
            .digest('hex')
        const catalog = employeePlugins.list(binding)
        if (command.version !== undefined && command.version !== versionOf(catalog))
          throw new Refusal('plugins_changed', 409)
        if (command.pluginIds?.some((id) => !catalog.some((plugin) => plugin.id === id))) throw invalid()
        const plugins = command.pluginIds ? employeePlugins.set(binding, command.pluginIds) : catalog
        return json(200, { agentUuid: binding.agentUuid, plugins, version: versionOf(plugins) })
      }
      return json(200, await employee(run, command, signal))
    } catch (error) {
      if (error instanceof MemoryError) return json(error.code === 'invalid' ? 400 : 404, { error: error.code })
      const failure = error instanceof Refusal ? error : failed()
      return json(failure.status, { error: failure.code })
    } finally {
      if (writeHeld) writing = false
      --active
    }
  }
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

export function registerDwsConsole(
  ctx: Context,
  employeePlugins?: DigitalEmployeePluginSettings,
  employeeMemory?: DigitalEmployeeMemory,
): void {
  const entry = (ctx.fiber as unknown as { entry?: unknown } | undefined)?.entry
  if (!entry) return
  void ctx.inject(['connection'], (consoleCtx) => {
    const { connection } = consoleCtx as unknown as { connection: Connection }
    const lifetime = new AbortController()
    consoleCtx.effect(() => () => lifetime.abort(), 'dingtalk dws console requests')
    const fetch = createDwsConsoleHandler(undefined, lifetime.signal, employeePlugins, employeeMemory)
    connection.fetch.register({ path: dwsStatusPath, methods: ['GET'], requestBody: 'buffered', fetch })
    connection.fetch.register({ path: dwsAccountsPath, methods: ['GET'], requestBody: 'buffered', fetch })
    connection.fetch.register({ path: dwsAuthStatusPath, methods: ['POST'], requestBody: 'streaming', fetch })
    connection.fetch.register({ path: dwsEmployeePath, methods: ['POST'], requestBody: 'streaming', fetch })
  })
}
