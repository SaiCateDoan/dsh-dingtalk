import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { createHash } from 'node:crypto'
import { StringDecoder } from 'node:string_decoder'
import { DigitalEmployeeLedger } from './digital-employee-ledger.js'
import { sanitizedDwsEnvironment } from './digital-employee-reply-sink.js'

// Sources: DWS `event consume --help`, `event schema <key> --flatten`, and
// https://github.com/DingTalk-Real-AI/dingtalk-workspace-cli/tree/main/skills/multi/dingtalk-event/references
const CALENDAR_CHANGES = ['eventCreated', 'eventUpdated', 'eventCancelled'] as const
const SUBSCRIPTIONS = {
  todo: { topic: 'user_todo_task_create', filters: ['--role-types', 'executor'] },
  calendar: {
    topic: 'user_calendar_event_changed',
    filters: ['--calendar-ids', 'primary', '--change-types', CALENDAR_CHANGES.join(',')],
  },
  approval: { topic: 'user_oa_approval_task_created', filters: [] },
} as const

export type DigitalEmployeeBusinessEventKind = keyof typeof SUBSCRIPTIONS
export type DigitalEmployeeBusinessEventFeatures = Record<DigitalEmployeeBusinessEventKind, boolean>

interface BusinessEventIdentity {
  schemaVersion: 1
  eventId: string
  deliveryId: string
  resourceId: string
  occurredAt?: number
}

export type DigitalEmployeeBusinessEvent = BusinessEventIdentity &
  (
    | { kind: 'todo'; topic: typeof SUBSCRIPTIONS.todo.topic; title?: string; dueAt?: number; priority?: number }
    | { kind: 'calendar'; topic: typeof SUBSCRIPTIONS.calendar.topic; changeType: (typeof CALENDAR_CHANGES)[number] }
    | { kind: 'approval'; topic: typeof SUBSCRIPTIONS.approval.topic; processInstanceId: string; title?: string }
  )

export interface BusinessEventSubscriptionStatus {
  state: 'connecting' | 'ready' | 'failed' | 'stopped'
  topic: DigitalEmployeeBusinessEvent['topic']
  failureCode?: string
  lastEventAt?: number
}

export function enabledBusinessEventKinds(
  features?: Partial<DigitalEmployeeBusinessEventFeatures>,
): DigitalEmployeeBusinessEventKind[] {
  return (Object.keys(SUBSCRIPTIONS) as DigitalEmployeeBusinessEventKind[]).filter((kind) => features?.[kind] === true)
}

export function businessEventTopic(kind: DigitalEmployeeBusinessEventKind): DigitalEmployeeBusinessEvent['topic'] {
  return SUBSCRIPTIONS[kind].topic
}

export function businessEventConsumerArgs(kind: DigitalEmployeeBusinessEventKind): string[] {
  const { topic, filters } = SUBSCRIPTIONS[kind]
  return ['event', 'consume', topic, ...filters, '--flatten', '--format', 'ndjson']
}

function stableId(value: unknown): string | undefined {
  // Opaque IDs, not free text, paths, switches, or URLs. Allow base64-like and compound IDs.
  return typeof value === 'string' &&
    value === value.trim() &&
    !value.includes('://') &&
    /^[A-Za-z0-9_+][A-Za-z0-9_+./:=-]{0,511}$/.test(value)
    ? value
    : undefined
}

function eventTitle(value: unknown): string | undefined {
  if (typeof value !== 'string') return
  // This remains untrusted display text; it cannot select the route or supply arguments.
  const text = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim()
  if (text) return Array.from(text).slice(0, 160).join('')
}

function timestamp(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 8.64e15 ? value : undefined
}

export function normalizeBusinessEvent(
  kind: DigitalEmployeeBusinessEventKind,
  value: unknown,
): DigitalEmployeeBusinessEvent | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const raw = value as Record<string, unknown>
  const { topic } = SUBSCRIPTIONS[kind]
  // Only the documented flat projection on the already selected personal consumer is trusted.
  // A fallback envelope or a different topic never acquires a route from fields in its payload.
  if (raw.type !== topic || (raw.event_type !== undefined && raw.event_type !== topic)) return
  const eventId = stableId(raw.event_id)
  const resourceId = stableId(kind === 'calendar' ? raw.calendar_event_id : raw.task_id)
  if (!eventId || !resourceId) return
  const occurredAt = timestamp(raw.event_time) ?? timestamp(raw.timestamp)
  const identity = {
    schemaVersion: 1 as const,
    eventId,
    resourceId,
    deliveryId: eventId,
    ...(occurredAt !== undefined ? { occurredAt } : {}),
  }
  if (kind === 'todo') {
    const title = eventTitle(raw.subject)
    const dueAt = timestamp(raw.plan_finish_date)
    const priority = raw.priority
    return {
      ...identity,
      kind,
      topic: SUBSCRIPTIONS.todo.topic,
      ...(title !== undefined ? { title } : {}),
      ...(dueAt !== undefined ? { dueAt } : {}),
      ...(typeof priority === 'number' && Number.isInteger(priority) && priority >= 0 && priority <= 999
        ? { priority }
        : {}),
    }
  }
  if (kind === 'approval') {
    const processInstanceId = stableId(raw.process_instance_id)
    if (!processInstanceId) return
    const title = eventTitle(raw.title)
    return {
      ...identity,
      kind,
      topic: SUBSCRIPTIONS.approval.topic,
      processInstanceId,
      ...(title !== undefined ? { title } : {}),
    }
  }
  const deliveryId = stableId(raw.biz_id)
  const changeType = CALENDAR_CHANGES.find((change) => change === raw.change_type)
  // `primary` is the upstream filter alias. DWS projects the server's `body.calendarId`
  // verbatim, which can be an opaque OpenAPI ID rather than the filter alias.
  if (!deliveryId || !changeType || !stableId(raw.calendar_id)) return
  return { ...identity, deliveryId, kind, topic: SUBSCRIPTIONS.calendar.topic, changeType }
}

interface BusinessEventSubscriptionOptions {
  kind: DigitalEmployeeBusinessEventKind
  command: string
  argsPrefix?: readonly string[]
  profile: string
  ledger: DigitalEmployeeLedger
  readyTimeoutMs?: number
  log(line: string): void
  onEvent(event: DigitalEmployeeBusinessEvent): void | Promise<void>
  onStatus(status: BusinessEventSubscriptionStatus): void
}

const MAX_LINE_BYTES = 1024 * 1024

/** Feed a bounded per-stream line decoder; oversized malformed lines never reach the logger. */
function lineReader(onLine: (line: string) => void, onOverflow: () => void): (chunk: Buffer) => void {
  const decoder = new StringDecoder('utf8')
  let pending = ''
  let discarding = false
  return (chunk) => {
    const lines = decoder.write(chunk).split('\n')
    for (let i = 0; i < lines.length; i++) {
      const complete = i < lines.length - 1
      if (!discarding) {
        pending += lines[i]
        if (Buffer.byteLength(pending) > MAX_LINE_BYTES) {
          onOverflow()
          discarding = true
          pending = ''
        } else if (complete) {
          onLine(pending.replace(/\r$/, ''))
          pending = ''
        }
      }
      if (complete) discarding = false
    }
  }
}

function interruptibleDelay(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve()
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal.addEventListener('abort', done, { once: true })
  })
}

/** One independently supervised DWS consumer for one fixed, personal subscription. */
export class BusinessEventSubscription {
  private readonly abort = new AbortController()
  private loop?: Promise<void>
  private lastEventAt?: number

  constructor(private readonly options: BusinessEventSubscriptionOptions) {}

  start(): void {
    this.loop ??= this.run()
  }

  async stop(): Promise<void> {
    this.abort.abort()
    await this.loop
    this.setStatus('stopped')
  }

  private setStatus(state: BusinessEventSubscriptionStatus['state'], failureCode?: string): void {
    try {
      this.options.onStatus({
        state,
        topic: SUBSCRIPTIONS[this.options.kind].topic,
        ...(failureCode ? { failureCode } : {}),
        ...(this.lastEventAt !== undefined ? { lastEventAt: this.lastEventAt } : {}),
      })
    } catch {
      this.options.log(`business event ${this.options.kind} status update failed`)
    }
  }

  private async run(): Promise<void> {
    const { signal } = this.abort
    for (let attempt = 0; !signal.aborted; attempt++) {
      this.setStatus('connecting')
      if (signal.aborted) return
      const result = await this.consume()
      if (signal.aborted) return
      this.setStatus('failed', result.code)
      this.options.log(`business event ${this.options.kind} consumer failed (${result.code})`)
      const budget = result.retryable === false ? 0 : result.retryable === true ? 2 : 1
      if (attempt >= budget) return
      // Honor explicit backoff. If DWS asks for more than a minute, leave this optional consumer
      // failed instead of holding an unattended retry; never attempt before the server's deadline.
      const delay = Math.max(1_000, result.retryAt - Date.now())
      if (delay > 60_000) return
      await interruptibleDelay(delay, signal)
    }
  }

  private consume(): Promise<{ code: string; retryable?: boolean; retryAt: number }> {
    const { kind, command, argsPrefix, profile, readyTimeoutMs } = this.options
    const { topic } = SUBSCRIPTIONS[kind]
    const { signal } = this.abort
    let child: ChildProcessWithoutNullStreams
    try {
      child = spawn(command, [...(argsPrefix ?? []), '--profile', profile, ...businessEventConsumerArgs(kind)], {
        shell: false,
        detached: process.platform !== 'win32',
        stdio: ['pipe', 'pipe', 'pipe'],
        env: sanitizedDwsEnvironment(process.env),
      })
    } catch {
      return Promise.resolve({ code: 'dws_spawn_failed', retryAt: 0 })
    }

    return new Promise((resolve) => {
      let subscriptionId: string | undefined
      let shuttingDown = false
      let code = 'consumer_exited_before_ready'
      let retryable: boolean | undefined
      let retryAt = 0
      let protectedAttempt = false
      let terminateTimer: ReturnType<typeof setTimeout> | undefined
      // The ready marker and first event can be delivered in either order across OS pipes.
      // Buffer only normalized metadata, with a tight bound, and dispatch once the IDs match.
      const pending: Array<{ subscriptionId: string; event: DigitalEmployeeBusinessEvent }> = []
      const terminate = () => {
        if (shuttingDown) return
        shuttingDown = true
        child.stdin.end()
        terminateTimer = setTimeout(() => child.kill('SIGTERM'), 1_000)
      }
      const readyTimer = setTimeout(() => {
        code = 'ready_timeout'
        terminate()
      }, readyTimeoutMs ?? 15_000)
      signal.addEventListener('abort', terminate, { once: true })
      child.stdin.on('error', () => {}) // stdin EOF can race with child exit.
      child.once('error', () => {
        code = 'dws_spawn_failed'
      })
      child.once('close', () => {
        clearTimeout(readyTimer)
        clearTimeout(terminateTimer)
        signal.removeEventListener('abort', terminate)
        resolve({ code, retryable: protectedAttempt ? false : retryable, retryAt })
      })
      child.stderr.on(
        'data',
        lineReader(
          (line) => {
            const marker = /^\[event\] ready event_key=([^\s]+) bus_pid=\d+ subscribe_id=([^\s]+)(?:\s|$)/.exec(line)
            const readyId = marker?.[1] === topic ? stableId(marker[2]) : undefined
            if (readyId && !subscriptionId && !shuttingDown) {
              subscriptionId = readyId
              code = 'consumer_exited'
              clearTimeout(readyTimer)
              this.setStatus('ready')
              for (const item of pending.splice(0)) {
                if (item.subscriptionId === subscriptionId) this.dispatch(item.event)
              }
              return
            }
            const hint = /\bretryable["']?\s*[:=]\s*(true|false)\b/i.exec(line)
            if (hint) retryable = hint[1].toLowerCase() === 'true'
            if (/\b(?:in_flight|cooldown|terminal_hold)\b/i.test(line)) protectedAttempt = true
            const seconds = /\bretry_after_seconds["']?\s*[:=]\s*["']?(\d+)/i.exec(line)
            if (seconds) retryAt = Math.max(retryAt, Date.now() + Number(seconds[1]) * 1_000)
            const next = /\bnext_retry_at["']?\s*[:=]\s*["']?([^\s,"'}]+)/i.exec(line)
            const timestamp = next ? Date.parse(next[1]) : Number.NaN
            if (Number.isFinite(timestamp)) retryAt = Math.max(retryAt, timestamp)
          },
          () => {
            protectedAttempt = true
          },
        ),
      )
      child.stdout.on(
        'data',
        lineReader(
          (line) => {
            if (shuttingDown) return
            let event: DigitalEmployeeBusinessEvent | undefined
            let deliverySubscriptionId: string | undefined
            try {
              const value = JSON.parse(line)
              event = normalizeBusinessEvent(kind, value)
              deliverySubscriptionId = event && stableId(value.subscribe_id)
            } catch {
              // No raw stdout, parser exception, or platform payload in logs.
            }
            if (!event || !deliverySubscriptionId) return
            if (subscriptionId) {
              if (deliverySubscriptionId === subscriptionId) this.dispatch(event)
            } else if (pending.length < 32) {
              pending.push({ subscriptionId: deliverySubscriptionId, event })
            }
          },
          () => {},
        ),
      )
    })
  }

  private dispatch(event: DigitalEmployeeBusinessEvent): void {
    if (this.abort.signal.aborted) return
    const { kind, ledger } = this.options
    const key = createHash('sha256')
      .update(`${this.options.profile}\0${event.topic}\0${event.deliveryId}`)
      .digest('hex')
    try {
      if (ledger.hasEvent(key)) return
      // Claim before handing off; repeated notifications must not launch duplicate automated tasks.
      ledger.markEvent(key)
    } catch {
      this.options.log(`business event ${kind} deduplication failed`)
      return
    }
    this.lastEventAt = Date.now()
    this.setStatus('ready')
    void Promise.resolve()
      .then(() => {
        if (!this.abort.signal.aborted) return this.options.onEvent(event)
      })
      .catch(() => this.options.log(`business event ${kind} callback failed`))
  }
}
