import path from 'node:path'
import { FiberState, type Context, type Plugin } from '@deepseek-ai/cordis'
import type { EmployeeIdentity } from './digital-employee-lifecycle.js'
import type { HostAgentContext } from './host.js'
import { JsonStore } from './jsonstore.js'

export const digitalEmployeePluginId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9-]{0,63}(?![\s\S])/.test(value)

export interface DigitalEmployeePlugin {
  readonly id: string
  readonly name?: string
  readonly description?: string
  /** A trusted Agent-scoped Cordis plugin; do not publish Host-wide services or capabilities. */
  readonly plugin: Plugin
  readonly config?: unknown
}

export interface DigitalEmployeePluginRow {
  id: string
  name?: string
  description?: string
  enabled: boolean
}

export interface DigitalEmployeePluginSettings {
  list(binding: EmployeeIdentity): DigitalEmployeePluginRow[]
  set(binding: EmployeeIdentity, ids: string[]): DigitalEmployeePluginRow[]
}

/** Profile-installed bundles register capabilities; the console only assigns their stable IDs. */
export interface DigitalEmployeePluginRegistry {
  register(plugin: DigitalEmployeePlugin): () => void
}

export const DIGITAL_EMPLOYEE_PLUGIN_SERVICE = 'dingtalkEmployeePlugins'

declare module '@deepseek-ai/cordis' {
  interface Context {
    dingtalkEmployeePlugins: DigitalEmployeePluginRegistry
  }
}

export class DigitalEmployeePlugins implements DigitalEmployeePluginRegistry, DigitalEmployeePluginSettings {
  private readonly entries = new Map<string, DigitalEmployeePlugin>()

  constructor(private readonly stateDir: string) {}

  register(entry: DigitalEmployeePlugin): () => void {
    if (!digitalEmployeePluginId(entry.id) || this.entries.has(entry.id) || !entry.plugin)
      throw new Error('invalid_or_duplicate_employee_plugin')
    const id = entry.id
    this.entries.set(id, { ...entry })
    const registered = this.entries.get(id)
    return () => {
      if (this.entries.get(id) === registered) this.entries.delete(id)
    }
  }

  private store(binding: EmployeeIdentity) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}(?![\s\S])/.test(binding.agentUuid)) throw new Error('invalid_agent_uuid')
    // Fresh reads let an already-running employee see saved changes without a restart.
    return new JsonStore<unknown>(
      path.join(this.stateDir, 'digital-employees', binding.agentUuid, 'plugins.json'),
      () => {},
    )
  }

  private key(binding: EmployeeIdentity) {
    return JSON.stringify([binding.dwsProfile, binding.bindingRevision ?? 0])
  }

  private selected(binding: EmployeeIdentity): string[] {
    const raw = this.store(binding).get(this.key(binding))
    return Array.isArray(raw) && raw.every(digitalEmployeePluginId) ? [...new Set(raw)] : []
  }

  list(binding: EmployeeIdentity): DigitalEmployeePluginRow[] {
    const enabled = new Set(this.selected(binding))
    return [...this.entries.values()].map(({ id, name, description }) => ({
      id,
      name,
      description,
      enabled: enabled.has(id),
    }))
  }

  set(binding: EmployeeIdentity, ids: string[]): DigitalEmployeePluginRow[] {
    if (ids.some((id) => !this.entries.has(id))) throw new Error('invalid_employee_plugins')
    this.store(binding).set(this.key(binding), ids)
    return this.list(binding)
  }

  /** One task leases the selected capabilities on its Agent, never on the Host or Web roster. */
  async mount(binding: EmployeeIdentity, agentCtx: HostAgentContext): Promise<() => Promise<void>> {
    const entries = this.selected(binding).flatMap((id) => {
      const entry = this.entries.get(id)
      return entry ? [entry] : []
    })
    const ctx = agentCtx as unknown as Context
    const dispose: Array<() => Promise<void>> = []
    const close = async () => {
      const errors: unknown[] = []
      for (const release of dispose.splice(0).reverse()) {
        try {
          await release()
        } catch (error) {
          errors.push(error)
        }
      }
      if (errors.length) throw new AggregateError(errors, 'employee_plugin_cleanup_failed')
    }
    try {
      for (const entry of entries) {
        const fiber = ctx.plugin(entry.plugin, entry.config)
        dispose.push(async () => {
          await fiber.dispose()
        })
        await fiber
        if (fiber.state !== FiberState.ACTIVE) throw new Error('employee_plugin_unavailable')
      }
      return close
    } catch {
      await close()
      // Do not forward plugin-provided error messages to the employee route or its task log.
      throw new Error('employee_plugin_unavailable')
    }
  }
}
