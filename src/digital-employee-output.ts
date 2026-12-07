import type { HostAgent, HostToolDefinition } from './host.js'
import type { DwsDigitalEmployeeReplySink } from './digital-employee-reply-sink.js'
import type { DigitalEmployeeEvent } from './digital-employee-types.js'
import { sendDigitalEmployeeChart } from './digital-employee-chart.js'

export type EmployeeOutputRoute = { event: DigitalEmployeeEvent } | { businessEventId: string }

export class DigitalEmployeeOutput {
  private readonly installed = new WeakMap<HostAgent, boolean>()
  private readonly routes = new Map<
    HostAgent,
    { route: EmployeeOutputRoute; count: number; uncertain: boolean; tail: Promise<unknown> }
  >()
  private readonly pending = new Set<Promise<unknown>>()
  private readonly abort = new AbortController()

  constructor(
    private readonly options: {
      sink: Pick<DwsDigitalEmployeeReplySink, 'reply' | 'operatorPrivate' | 'audit' | 'assertBindingRunning'>
      dwsProfile: string
      operator: string
      charts: boolean
    },
  ) {}

  bind(agent: HostAgent, route: EmployeeOutputRoute, messageTool = true): () => void {
    this.abort.signal.throwIfAborted()
    if (!this.installed.has(agent)) {
      const dispose = messageTool ? agent.ctx.tools.register(this.definition(agent, false)) : undefined
      try {
        if (this.options.charts) agent.ctx.tools.register(this.definition(agent, true))
      } catch (error) {
        dispose?.()
        throw error
      }
      this.installed.set(agent, messageTool)
    } else if (this.installed.get(agent) !== messageTool) {
      throw new Error('dingtalk_output_mode_mismatch')
    }
    const active = { route, count: 0, uncertain: false, tail: Promise.resolve() as Promise<unknown> }
    this.routes.set(agent, active)
    return () => {
      if (this.routes.get(agent) === active) this.routes.delete(agent)
    }
  }

  async close(): Promise<void> {
    this.routes.clear()
    this.abort.abort()
    await Promise.allSettled([...this.pending])
  }

  private definition(agent: HostAgent, chart: boolean): HostToolDefinition {
    return {
      name: chart ? 'send_dingtalk_chart' : 'send_dingtalk_message',
      description: chart
        ? '向当前钉钉对话发送结构化 A2UI 图表（业务事件仅发给绑定主管）。不要在投递结果不明时重试。'
        : '将文字立即发送至当前钉钉对话；业务事件仅发给绑定主管。可多次调用发送进度和结果。最终回复不会转发到钉钉。投递结果不明时不要重试。',
      parameters: chart
        ? {
            type: 'object',
            additionalProperties: false,
            required: ['type', 'title', 'data'],
            properties: {
              type: { type: 'string', enum: ['bar', 'line', 'pie'] },
              title: { type: 'string', minLength: 1, maxLength: 100 },
              data: {
                type: 'array',
                minItems: 1,
                maxItems: 80,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['label', 'value'],
                  properties: { label: { type: 'string', minLength: 1, maxLength: 60 }, value: { type: 'number' } },
                },
              },
            },
          }
        : {
            type: 'object',
            additionalProperties: false,
            required: ['text'],
            properties: { text: { type: 'string', minLength: 1, maxLength: 4000 } },
          },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          required: ['status'],
          properties: { status: { type: 'string', enum: ['delivered', 'accepted'] } },
        },
        render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
      },
      timeoutMs: 90_000,
      execute: async (args, exec) => {
        const signal = AbortSignal.any([exec.signal, this.abort.signal])
        signal.throwIfAborted()
        const active = this.routes.get(agent)
        if (exec.agent !== agent || !active) throw new Error('dingtalk_output_route_unavailable')
        if (active.count >= 12) throw new Error('dingtalk_output_limit')
        const text = (args as { text?: unknown } | null)?.text
        if (
          !chart &&
          (typeof text !== 'string' || !text.trim() || text.length > 4000 || Object.keys(args as object).length !== 1)
        )
          throw new Error('invalid_dingtalk_text')
        const sequence = ++active.count
        const { route } = active
        const event = 'event' in route ? route.event : undefined
        const eventId = 'event' in route ? route.event.eventId : route.businessEventId
        const operationType = chart ? 'chart_tool' : 'message_tool'
        const task = active.tail.then(async () => {
          if (active.uncertain) throw new Error('dingtalk_output_previous_delivery_unknown')
          if (this.routes.get(agent) !== active) throw new Error('dingtalk_output_route_unavailable')
          signal.throwIfAborted()
          const audit = (status: string) =>
            this.options.sink.audit({ eventId, sessionId: agent.id, operationType, status })
          await audit('started')
          signal.throwIfAborted()
          let status: 'accepted' | 'delivered'
          try {
            if (chart) {
              await this.options.sink.assertBindingRunning()
              signal.throwIfAborted()
              await sendDigitalEmployeeChart(
                args,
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
                ? await this.options.sink.reply(event, agent.id, text as string, `message_tool_${sequence}`)
                : await this.options.sink.operatorPrivate(
                    text as string,
                    'business_notification',
                    `business:${eventId}:${sequence}`,
                  )
              if (result.deliveryStatus !== 'delivered') throw new Error('delivery_unknown')
              status = 'delivered'
            }
          } catch {
            active.uncertain = true
            await audit('failed')
            throw new Error('dingtalk_output_failed_or_unknown_no_retry')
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
