import { DEFAULT_SEND_ATTEMPT_LIMIT } from './config.js'
import type { HostAgent, HostToolDefinition } from './host.js'
import { isReplyLookupLimited, type DwsDigitalEmployeeReplySink } from './digital-employee-reply-sink.js'
import type { DigitalEmployeeEvent } from './digital-employee-types.js'
import { buildDigitalEmployeeChart, sendBuiltDigitalEmployeeCard } from './digital-employee-chart.js'
import {
  buildDigitalEmployeePresetChart,
  explainDigitalEmployeeChartPreset,
  listDigitalEmployeeChartPresets,
} from './digital-employee-chart-presets.js'
import { buildDigitalEmployeeCustomCard, DIGITAL_EMPLOYEE_CUSTOM_CARD_GUIDE } from './digital-employee-custom-card.js'
import { digitalEmployeeCardPresets, type DigitalEmployeeCardPresetProvider } from './digital-employee-card-provider.js'

export type EmployeeOutputRoute = { event: DigitalEmployeeEvent } | { businessEventId: string }
const names = ['send_dingtalk_message', 'send_dingtalk_chart', 'send_dingtalk_card', 'dingtalk_card_help'] as const
const businessCard = 'send_dingtalk_business_card'
export const DIGITAL_EMPLOYEE_OUTPUT_TOOLS: ReadonlySet<string> = new Set([...names, businessCard])
type OutputTool = (typeof names)[number] | typeof businessCard
const titleSchema = { type: 'string', minLength: 1, maxLength: 100 }
const shape = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})
const parameters = {
  send_dingtalk_message: shape({ text: { type: 'string', minLength: 1, maxLength: 4000 } }, ['text']),
  send_dingtalk_chart: shape(
    {
      type: { type: 'string', enum: ['bar', 'line', 'pie'], description: 'Simple chart; omit when using a preset.' },
      preset: { type: 'string', description: 'DWS preset ID or alias; omit when using type.' },
      title: titleSchema,
      data: {
        description: 'For type, array of {label,value}; for preset, use the exact data shape from dingtalk_card_help.',
      },
    },
    ['title', 'data'],
  ),
  send_dingtalk_card: shape(
    {
      summary: { type: 'string', description: 'Plain text fallback summary.' },
      messages: {
        type: 'array',
        items: { type: 'object' },
        description:
          'Public-catalog A2UI v1.0 envelopes, without surface IDs. Use dingtalk_card_help for the supported static card dialect.',
      },
    },
    ['summary', 'messages'],
  ),
  [businessCard]: shape(
    {
      preset: { type: 'string', description: '企业模板 ID。' },
      data: { type: 'object', additionalProperties: true, description: '业务字段；按模板帮助返回的 schema 填写。' },
    },
    ['preset', 'data'],
  ),
  dingtalk_card_help: shape(
    {
      topic: { type: 'string', enum: ['presets', 'preset', 'custom', 'business', 'business_preset'] },
      preset: { type: 'string', description: 'Required when topic is preset or business_preset.' },
    },
    ['topic'],
  ),
}
const descriptions = {
  send_dingtalk_message: '立即向当前钉钉会话发送文字，可多次调用发送进度和结果。最终正文不会自动转发。',
  send_dingtalk_chart:
    '发送 A2UI 图表。用 type 发送简易图，或用 preset 调用 DWS 图表预设。用 dingtalk_card_help 查找预设和数据示例。',
  send_dingtalk_card:
    '发送模型编写的复杂 A2UI 展示卡片。先用 dingtalk_card_help(topic=custom) 获取格式。只支持静态展示，不接受收件人或任意操作。',
  [businessCard]:
    '用企业模板发送卡片。查看 dingtalk_card_help 的 business 和 business_preset 后只填已知事实；必填事实缺失时用 send_dingtalk_message 询问。投递结果不明时不重发或改发。',
  dingtalk_card_help: '只读：presets/preset 查 DWS 图表，business/business_preset 查企业卡片，custom 查自定义 A2UI。',
}

export class DigitalEmployeeOutput {
  private readonly installed = new WeakSet<HostAgent>()
  private readonly routes = new Map<
    HostAgent,
    {
      route: EmployeeOutputRoute
      count: number
      uncertain: boolean
      tail: Promise<unknown>
      disposeBusiness?: () => void
    }
  >()
  private readonly pending = new Set<Promise<unknown>>()
  private readonly abort = new AbortController()

  constructor(
    private readonly options: {
      sink: Pick<DwsDigitalEmployeeReplySink, 'reply' | 'operatorPrivate' | 'audit' | 'assertBindingRunning'>
      dwsProfile: string
      operator: string
      maxSendAttemptsPerTask?: number
      cardPresets?: () => DigitalEmployeeCardPresetProvider | undefined
      cardTransport?: typeof sendBuiltDigitalEmployeeCard
    },
  ) {}

  bind(agent: HostAgent, route: EmployeeOutputRoute): () => void {
    this.abort.signal.throwIfAborted()
    if (!this.installed.has(agent)) {
      const dispose: Array<() => void> = []
      try {
        for (const name of names) dispose.push(agent.ctx.tools.register(this.definition(agent, name)))
      } catch (error) {
        for (const unregister of dispose.reverse()) unregister()
        throw error
      }
      this.installed.add(agent)
    }
    const previous = this.routes.get(agent)
    this.routes.delete(agent)
    previous?.disposeBusiness?.()
    const disposeBusiness = this.presets().length
      ? agent.ctx.tools.register(this.definition(agent, businessCard))
      : undefined
    const active = { route, count: 0, uncertain: false, tail: Promise.resolve() as Promise<unknown>, disposeBusiness }
    this.routes.set(agent, active)
    return () => {
      if (this.routes.get(agent) !== active) return
      this.routes.delete(agent)
      disposeBusiness?.()
    }
  }

  private presets() {
    return digitalEmployeeCardPresets(this.options.cardPresets?.())
  }

  private businessPreset(id: unknown) {
    if (typeof id !== 'string' || !/^[a-z][a-z0-9_]{0,63}$/u.test(id)) throw new Error('invalid_business_card_preset')
    const presets = this.presets()
    if (!presets.length) throw new Error('dingtalk_business_card_provider_unavailable')
    const preset = presets.find((entry) => entry.id === id)
    if (!preset) throw new Error('unknown_business_card_preset')
    return preset
  }

  async close(): Promise<void> {
    const routes = [...this.routes.values()]
    this.routes.clear()
    for (const route of routes) route.disposeBusiness?.()
    this.abort.abort()
    await Promise.allSettled([...this.pending])
  }

  private definition(agent: HostAgent, name: OutputTool): HostToolDefinition {
    return {
      name,
      description: descriptions[name],
      parameters: parameters[name],
      output: {
        schema:
          name === 'dingtalk_card_help'
            ? { type: 'object' }
            : shape({ status: { type: 'string', enum: ['delivered', 'accepted'] } }, ['status']),
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      timeoutMs: 120_000,
      execute: async (args, exec) => {
        const signal = AbortSignal.any([exec.signal, this.abort.signal])
        signal.throwIfAborted()
        const active = this.routes.get(agent)
        if (exec.agent !== agent || !active) throw new Error('dingtalk_output_route_unavailable')
        const raw = args as Record<string, unknown> | null
        if (name === 'dingtalk_card_help') {
          if (raw?.topic === 'presets') {
            const presets = await listDigitalEmployeeChartPresets({ signal })
            return { presets: presets.map(({ id, alias, family, useWhen }) => ({ id, alias, family, useWhen })) }
          }
          if (raw?.topic === 'preset') return await explainDigitalEmployeeChartPreset(raw.preset, { signal })
          if (raw?.topic === 'custom') return { guide: DIGITAL_EMPLOYEE_CUSTOM_CARD_GUIDE }
          if (raw?.topic === 'business') {
            const presets = this.presets().map(({ id, title, description }) => ({ id, title, description }))
            return presets.length ? { presets } : { presets, hint: '同一 Web profile 中没有启用兼容的企业卡片插件。' }
          }
          if (raw?.topic === 'business_preset') {
            const { id, title, description, schema, example } = this.businessPreset(raw.preset)
            return { id, title, description, schema, example }
          }
          throw new Error('invalid_dingtalk_card_help_topic')
        }
        const text = raw?.text
        if (
          name === 'send_dingtalk_message' &&
          (typeof text !== 'string' || !text.trim() || text.length > 4000 || Object.keys(raw ?? {}).length !== 1)
        )
          throw new Error('invalid_dingtalk_text')
        const { route } = active
        const event = 'event' in route ? route.event : undefined
        const eventId = 'event' in route ? route.event.eventId : route.businessEventId
        const operationType =
          name === businessCard
            ? 'business_card_tool'
            : name === 'send_dingtalk_chart'
              ? 'chart_tool'
              : name === 'send_dingtalk_card'
                ? 'card_tool'
                : 'message_tool'
        const task = active.tail.then(async () => {
          if (this.routes.get(agent) !== active) throw new Error('dingtalk_output_route_unavailable')
          signal.throwIfAborted()
          const limit = this.options.maxSendAttemptsPerTask ?? DEFAULT_SEND_ATTEMPT_LIMIT
          if (active.count >= limit) throw new Error('dingtalk_output_limit')
          if (active.uncertain) throw new Error('dingtalk_output_previous_delivery_unknown')
          // Validation and offline construction happen before any write boundary. Invalid input can be corrected.
          if (
            name === businessCard &&
            (!raw || Object.keys(raw).length !== 2 || !Object.hasOwn(raw, 'preset') || !Object.hasOwn(raw, 'data'))
          )
            throw new Error('invalid_business_card_input')
          const card =
            name === businessCard
              ? buildDigitalEmployeeCustomCard(this.businessPreset(raw?.preset).render(raw?.data))
              : name === 'send_dingtalk_card'
                ? buildDigitalEmployeeCustomCard(args)
                : name === 'send_dingtalk_chart'
                  ? raw && Object.hasOwn(raw, 'preset')
                    ? await buildDigitalEmployeePresetChart(args, { signal })
                    : buildDigitalEmployeeChart(args)
                  : undefined
          if (this.routes.get(agent) !== active) throw new Error('dingtalk_output_route_unavailable')
          signal.throwIfAborted()
          if (card) await this.options.sink.assertBindingRunning()
          const audit = (status: string) =>
            this.options.sink.audit({ eventId, sessionId: agent.id, operationType, status })
          await audit('started')
          signal.throwIfAborted()
          if (this.routes.get(agent) !== active) throw new Error('dingtalk_output_route_unavailable')
          // Charge once when entering the send path, after validation, binding checks, and audit.
          const sequence = ++active.count
          let status: 'accepted' | 'delivered'
          try {
            if (card) {
              await (this.options.cardTransport ?? sendBuiltDigitalEmployeeCard)(
                card,
                event
                  ? {
                      kind: 'conversation',
                      conversationType: event.conversationType,
                      conversationId: event.conversationId,
                      senderOpenDingTalkId: event.senderOpenDingTalkId,
                    }
                  : { kind: 'operator', userId: this.options.operator },
                { dwsProfile: this.options.dwsProfile, signal },
              )
              status = 'accepted'
            } else {
              const result = event
                ? await this.options.sink.reply(event, agent.id, text as string, `message_tool_${sequence}`, signal)
                : await this.options.sink.operatorPrivate(
                    text as string,
                    'business_notification',
                    `business:${eventId}:${sequence}`,
                  )
              if (result.deliveryStatus !== 'delivered') throw new Error('delivery_unknown')
              status = 'delivered'
            }
          } catch (error) {
            active.uncertain = true
            await audit('failed')
            if (isReplyLookupLimited(error)) throw new Error('dingtalk_reply_lookup_rate_limited_not_sent')
            throw new Error('dingtalk_output_failed_or_unknown_no_retry')
          } finally {
            // The serialized send that consumes the last slot owns the notice, even if that send fails.
            if (sequence === limit) {
              const purpose = 'output_limit_notice'
              const notice = `本次任务已达到钉钉发送上限（${limit} 次）。本轮不再发送；如需继续，请发一条新消息。`
              const canNotify = () => !this.abort.signal.aborted && this.routes.get(agent) === active
              if (canNotify()) {
                try {
                  await this.options.sink.audit({
                    eventId,
                    sessionId: agent.id,
                    operationType: purpose,
                    status: 'started',
                  })
                  if (canNotify()) {
                    const result = event
                      ? await this.options.sink.reply(event, agent.id, notice, purpose)
                      : await this.options.sink.operatorPrivate(notice, purpose, `business:${eventId}:limit`)
                    if (!event)
                      await this.options.sink.audit({
                        eventId,
                        sessionId: agent.id,
                        operationType: purpose,
                        status: result.deliveryStatus,
                      })
                  }
                } catch {
                  // Never retry the notice or replace the original tool result with a notice failure.
                  await this.options.sink
                    .audit({ eventId, sessionId: agent.id, operationType: purpose, status: 'failed' })
                    .catch(() => undefined)
                }
              }
            }
          }
          try {
            await audit(status)
          } catch {
            active.uncertain = true
            throw new Error('dingtalk_output_audit_failed_no_retry')
          }
          return { status }
        })
        active.tail = task.catch(() => undefined)
        this.pending.add(task)
        try {
          return await task
        } finally {
          this.pending.delete(task)
        }
      },
    }
  }
}
