import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { withRecoverableFileLock } from './file-lock.js'

export type MemoryKind = 'user' | 'fact' | 'business'
export interface MemoryRecord {
  readonly id: string
  readonly text: string
  readonly title?: string
  readonly createdAt: string
  readonly updatedAt: string
}
interface StoredRecord extends MemoryRecord {
  /** Opaque chat partition, never returned by the tools or console. */
  scope?: string
}
interface State {
  version: 1
  items: StoredRecord[]
  limit?: number
}

export const defaultFactLimit = 200
export const maxFactLimit = 1000
export const memoryPageSize = 10
export const memoryKinds = new Set<unknown>(['user', 'fact', 'business'])
export const isMemoryId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/u.test(value) && value === value.trim()
const plainText = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && [...value].length <= maxLength && !/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(value)
export const isMemoryText = (value: unknown): value is string => plainText(value, 4000) && !!value.trim()
export const isMemoryTitle = (value: unknown): value is string =>
  plainText(value, 80) && !!value.trim() && !/[\r\n\t]/u.test(value)
export const isMemoryQuery = (value: unknown): value is string => plainText(value, 120)
export const isFactLimit = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 1 && Number(value) <= maxFactLimit
export const isMemoryOffset = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0

export class MemoryError extends Error {
  constructor(readonly code: 'invalid' | 'memory_not_found') {
    super(code)
  }
}

function project({ id, text, title, createdAt, updatedAt }: StoredRecord): MemoryRecord {
  return { id, text, ...(title === undefined ? {} : { title }), createdAt, updatedAt }
}

/** The same atomic store serves the owner console and the live employee tools. */
export class DigitalEmployeeMemory {
  constructor(private readonly stateDir: string) {}

  private file(agentUuid: string, kind: MemoryKind) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?![\s\S])/u.test(agentUuid) || !memoryKinds.has(kind))
      throw new MemoryError('invalid')
    return kind === 'user'
      ? path.join(this.stateDir, 'memory', 'users.json')
      : path.join(this.stateDir, 'digital-employees', agentUuid, 'memory', `${kind}.json`)
  }

  private async read(file: string): Promise<State> {
    try {
      const state = JSON.parse(await readFile(file, 'utf8')) as State
      if (
        state?.version !== 1 ||
        !Array.isArray(state.items) ||
        (state.limit !== undefined && !isFactLimit(state.limit))
      )
        throw new Error('employee_memory_corrupt')
      return state
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: 1, items: [] }
      // Do not overwrite or echo malformed stored records.
      throw new Error('employee_memory_unavailable')
    }
  }

  private change<T>(file: string, update: (state: State) => T): Promise<T> {
    return withRecoverableFileLock(`${file}.lock`, async () => {
      const state = await this.read(file)
      const result = update(state)
      const temp = `${file}.${randomUUID()}.tmp`
      try {
        await writeFile(temp, JSON.stringify(state), { mode: 0o600, flag: 'wx' })
        await rename(temp, file)
      } finally {
        await rm(temp, { force: true })
      }
      return result
    })
  }

  async list(agentUuid: string, kind: MemoryKind, query = '', offset = 0, scope?: string) {
    if (!isMemoryQuery(query) || !isMemoryOffset(offset)) throw new MemoryError('invalid')
    const state = await this.read(this.file(agentUuid, kind))
    const terms = query.toLowerCase().trim().split(/\s+/u).filter(Boolean)
    const items = state.items.filter((entry) => {
      if (scope !== undefined && entry.scope !== undefined && entry.scope !== scope) return false
      if (!terms.length) return true
      const haystack = `${entry.id}\n${entry.title ?? ''}\n${entry.text}`.toLowerCase()
      return terms.every((term) => haystack.includes(term))
    })
    return {
      items: items
        .reverse()
        .slice(offset, offset + memoryPageSize)
        .map(project),
      total: items.length,
      pageSize: memoryPageSize,
      ...(kind === 'fact' ? { limit: state.limit ?? defaultFactLimit } : {}),
    }
  }

  async get(agentUuid: string, kind: MemoryKind, id: string): Promise<MemoryRecord | undefined> {
    if (!isMemoryId(id)) throw new MemoryError('invalid')
    const entry = (await this.read(this.file(agentUuid, kind))).items.find((item) => item.id === id)
    return entry && project(entry)
  }

  save(agentUuid: string, kind: MemoryKind, input: { id?: string; title?: string; text: string }, scope?: string) {
    if (
      !isMemoryText(input.text) ||
      (kind === 'user' && input.id === undefined) ||
      (input.id !== undefined && !isMemoryId(input.id)) ||
      (kind === 'business' && !isMemoryTitle(input.title)) ||
      (kind !== 'business' && input.title !== undefined) ||
      (kind !== 'fact' && scope !== undefined)
    )
      throw new MemoryError('invalid')
    return this.change(this.file(agentUuid, kind), (state) => {
      const index = input.id === undefined ? -1 : state.items.findIndex((item) => item.id === input.id)
      const previous = state.items[index]
      if (
        (input.id !== undefined && !previous && kind !== 'user') ||
        (previous && scope !== undefined && previous.scope !== scope)
      )
        throw new MemoryError('memory_not_found')
      const now = new Date().toISOString()
      const record: StoredRecord = {
        id: input.id ?? randomUUID(),
        ...(input.title === undefined ? {} : { title: input.title.trim() }),
        text: input.text.trim(),
        createdAt: previous?.createdAt ?? now,
        updatedAt: now,
      }
      const partition = previous?.scope ?? scope
      if (partition !== undefined) record.scope = partition
      if (previous) state.items[index] = record
      else state.items.push(record)
      // Insertion order defines oldest, independently of edits or wall clock changes.
      if (kind === 'fact') state.items.splice(0, Math.max(0, state.items.length - (state.limit ?? defaultFactLimit)))
      return project(record)
    })
  }

  delete(agentUuid: string, kind: MemoryKind, id: string) {
    if (!isMemoryId(id)) throw new MemoryError('invalid')
    return this.change(this.file(agentUuid, kind), (state) => {
      const index = state.items.findIndex((item) => item.id === id)
      if (index !== -1) state.items.splice(index, 1)
      return { deleted: index !== -1 }
    })
  }

  configure(agentUuid: string, limit: number) {
    if (!isFactLimit(limit)) throw new MemoryError('invalid')
    return this.change(this.file(agentUuid, 'fact'), (state) => {
      state.limit = limit
      state.items.splice(0, Math.max(0, state.items.length - limit))
      return { limit }
    })
  }

  async workflows(agentUuid: string): Promise<MemoryRecord[]> {
    return (await this.read(this.file(agentUuid, 'business'))).items.map(project)
  }
}
