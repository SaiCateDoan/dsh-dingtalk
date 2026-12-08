import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, open } from 'node:fs/promises'
import path from 'node:path'
import type { HostSessionLogEvent, HostSessionQuery, SessionId } from './host.js'

const MAX_AUDIT_BYTES = 4 * 1024 * 1024
const UNVERIFIED = 'employee_session_history_unverified'
const SYNTHETIC_SOURCES = new Set(['runtime-context', 'skill-catalog', 'time-context'])

type TaskWindow = { start: number; end: number }

function unverified(): never {
  throw new Error(UNVERIFIED)
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function isPrivate(stat: { mode: number; uid: number }): boolean {
  const uid = process.getuid?.()
  return uid === undefined || (stat.uid === uid && (stat.mode & 0o077) === 0)
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  const object = record(value)
  if (!object) unverified()
  return `{${Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(object[key])}`)
    .join(',')}}`
}

/** Digest the complete event envelopes, including fields outside our narrow host type. */
export function employeeContinuationDigest(seed: readonly HostSessionLogEvent[]): string {
  try {
    const hash = createHash('sha256').update('dsh-dingtalk:verified-continuation:v1\n')
    for (const event of seed) hash.update(canonicalJson(event)).update('\n')
    return hash.digest('hex')
  } catch {
    unverified()
  }
}

async function readAudit(stateDir: string, agentUuid: string): Promise<string> {
  if (!/^[A-Za-z0-9_-]+$/.test(agentUuid)) unverified()
  const directory = path.join(stateDir, 'audit')
  const before = await lstat(directory)
  if (!before.isDirectory() || !isPrivate(before)) unverified()
  const filePath = path.join(directory, `${agentUuid}.jsonl`)
  const entry = await lstat(filePath)
  if (!entry.isFile() || !isPrivate(entry)) unverified()
  const file = await open(filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const stat = await file.stat()
    const after = await lstat(directory)
    if (
      !stat.isFile() ||
      !isPrivate(stat) ||
      stat.nlink !== 1 ||
      stat.dev !== entry.dev ||
      stat.ino !== entry.ino ||
      stat.size === 0 ||
      stat.size > MAX_AUDIT_BYTES ||
      before.dev !== after.dev ||
      before.ino !== after.ino ||
      !isPrivate(after)
    ) {
      unverified()
    }
    // Read only the captured length, even if the append-only log grows concurrently.
    const bytes = Buffer.alloc(stat.size)
    for (let offset = 0; offset < bytes.length;) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset)
      if (bytesRead === 0) unverified()
      offset += bytesRead
    }
    if (bytes.at(-1) !== 0x0a) unverified()
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } finally {
    await file.close()
  }
}

function auditEvidence(audit: string, bound: SessionId): { windows: TaskWindow[]; digest?: string } {
  const windows: TaskWindow[] = []
  let digest: string | undefined
  const seen = new Set<string>()
  let active: { id: string; start: number } | undefined
  let lastTime = -1
  for (const line of audit.slice(0, -1).split('\n')) {
    const row = record(JSON.parse(line))
    if (!row) unverified()
    if (row.sessionId !== bound) continue
    if (row.operationType === 'session_continuation') {
      if (
        digest ||
        seen.size ||
        row.status !== 'verified' ||
        typeof row.traceId !== 'string' ||
        !/^[a-f0-9]{64}$/.test(row.traceId)
      )
        unverified()
      digest = row.traceId
      continue
    }
    if (row.operationType !== 'task_start' && row.operationType !== 'task_end') continue
    const id = row.eventId
    const stamp = row.timestamp
    if (typeof id !== 'string' || !id || typeof stamp !== 'string') unverified()
    const time = Date.parse(stamp)
    if (!Number.isFinite(time) || new Date(time).toISOString() !== stamp || time < lastTime) unverified()
    lastTime = time
    if (row.operationType === 'task_start') {
      if (row.status !== 'started' || active || seen.has(id)) unverified()
      active = { id, start: time }
      seen.add(id)
      continue
    }
    // Resume/ownership failures can be audited before a task start, but cannot prove a turn.
    if (row.status === 'failed' && !active && !seen.has(id)) continue
    if (!active || active.id !== id || (row.status !== 'completed' && row.status !== 'failed')) unverified()
    if (row.status === 'completed') {
      const previous = windows.at(-1)
      if (previous && previous.end >= active.start) unverified()
      windows.push({ start: active.start, end: time })
    }
    active = undefined
  }
  return { windows, digest }
}

function windowAt(windows: readonly TaskWindow[], time: number): TaskWindow | undefined {
  let low = 0
  let high = windows.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (windows[mid]!.end < time) low = mid + 1
    else high = mid
  }
  const window = windows[low]
  return window && window.start <= time ? window : undefined
}

/** Prove the last closed cut before checking the entire prefix for foreign input. */
function seedPrefix(
  events: readonly HostSessionLogEvent[],
  windows: readonly TaskWindow[],
  firstOwnIndex: number,
): HostSessionLogEvent[] {
  let opened: HostSessionLogEvent | undefined
  let cut = -1
  const proven = new Set<TaskWindow>()
  for (let index = firstOwnIndex; index < events.length; index++) {
    const event = events[index]!
    if (event.type === 'turn/start') {
      if (opened) unverified()
      opened = event
    } else if (event.type === 'turn/end') {
      const start = record(opened?.data)
      const end = record(event.data)
      if (!opened || !start || !end || !Number.isSafeInteger(start.turn) || start.turn !== end.turn) unverified()
      const window = windowAt(windows, opened.time)
      if (window && window === windowAt(windows, event.time) && record(end.reason)?.kind === 'completed') {
        if (proven.has(window)) unverified()
        proven.add(window)
        cut = index
      }
      opened = undefined
    }
  }
  if (cut === -1) unverified()

  // Bridge enqueues exactly one direct human followup per task. Correlate its
  // splice with the admitted message by ID, and don't admit a second input even
  // if it happened to arrive during the same audit window.
  const inputs = new Map<TaskWindow, { id: string; admitted: boolean }>()
  const admittedSeqs = new Set<number>()
  for (let i = 0; i < firstOwnIndex - 1; i++) {
    const event = events[i]!
    if (event.type === 'user/message' && record(record(event.data)?.source)?.kind === 'user') {
      admittedSeqs.add(event.seq)
    }
  }
  let activeWindow: TaskWindow | undefined
  let lastTime = -1
  for (let i = firstOwnIndex; i <= cut; i++) {
    const event = events[i]!
    if (event.seq !== i || !Number.isSafeInteger(event.time) || event.time < lastTime) unverified()
    lastTime = event.time
    const window = windowAt(windows, event.time)
    const data = record(event.data)
    if (event.type === 'turn/start') {
      if (!window || !proven.has(window)) unverified()
      activeWindow = window
    } else if (event.type === 'turn/end') {
      if (!window || window !== activeWindow || !inputs.get(window)?.admitted) unverified()
      activeWindow = undefined
    } else if (event.type === 'session/end-seed' && data?.inherited === true) {
      // A metadata mismatch is not evidence of lineage, either.
      unverified()
    } else if (event.type === 'command/run') {
      // Host commands are human UI input; connector commands never enter this log.
      unverified()
    } else if (event.type === 'session/title-llm-request') {
      // The auxiliary title request also embeds a copy of human input.
      if (!Array.isArray(data?.messageSeqs) || !data.messageSeqs.every((seq) => admittedSeqs.has(seq))) unverified()
    }
    if (event.type !== 'user/message' && event.type !== 'agent/inbox/spliced') continue
    if (!data || 'rpcId' in event || 'rpcId' in data) unverified()
    const splice = event.type === 'agent/inbox/spliced'
    const messages = splice ? data.inserted : [data]
    if (!Array.isArray(messages)) unverified()
    for (const value of messages) {
      const message = record(value)
      const source = record(message?.source)
      if (!message || !source || 'rpcId' in message || 'rpcId' in source) unverified()
      if (!splice && typeof source.kind === 'string' && SYNTHETIC_SOURCES.has(source.kind)) continue
      const id = message.id
      if (
        source.kind !== 'user' ||
        Reflect.ownKeys(source).length !== 1 ||
        typeof id !== 'string' ||
        !id ||
        !window ||
        !proven.has(window)
      ) {
        unverified()
      }
      const input = inputs.get(window)
      if (splice) {
        if (input) unverified()
        inputs.set(window, { id, admitted: false })
      } else {
        if (window !== activeWindow || input?.id !== id || input.admitted) unverified()
        input.admitted = true
        admittedSeqs.add(event.seq)
      }
    }
  }
  return events.slice(0, cut + 1)
}

/** Return an inclusive, proven employee prefix; absence of evidence must not reset a binding. */
export async function employeeContinuation(
  query: HostSessionQuery | undefined,
  stateDir: string,
  agentUuid: string,
  bound: SessionId,
): Promise<{ seed: readonly HostSessionLogEvent[]; inheritedEventCount: number }> {
  try {
    if (!query) unverified()
    const { windows, digest } = auditEvidence(await readAudit(stateDir, agentUuid), bound)
    if (windows.length === 0) unverified()
    const observation = await query.observeSession(bound, { projectionMode: 'none' })
    try {
      if (observation.header.id !== bound) unverified()
      const { events, inheritedEventCount } = observation
      if (!Number.isSafeInteger(inheritedEventCount) || inheritedEventCount < 0) unverified()
      let firstOwnIndex = 0
      if (inheritedEventCount > 0) {
        const marker = events[inheritedEventCount]
        if (
          !digest ||
          marker?.type !== 'session/end-seed' ||
          marker.seq !== inheritedEventCount ||
          record(marker.data)?.inherited !== true ||
          events[inheritedEventCount - 1]?.type !== 'turn/end' ||
          employeeContinuationDigest(events.slice(0, inheritedEventCount)) !== digest
        ) {
          unverified()
        }
        firstOwnIndex = inheritedEventCount + 1
      } else if (digest) unverified()
      const seed = seedPrefix(events, windows, firstOwnIndex)
      return { seed, inheritedEventCount: seed.length }
    } finally {
      observation[Symbol.dispose]()
    }
  } catch {
    unverified()
  }
}
