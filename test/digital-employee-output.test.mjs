import assert from 'node:assert/strict'
import test from 'node:test'
import { DigitalEmployeeOutput } from '../lib/digital-employee-output.js'
import { DigitalEmployeeTextRenderer } from '../lib/digital-employee-renderer.js'

function fixture() {
  const tools = new Map()
  const calls = []
  const agent = {
    id: 'session',
    ctx: {
      tools: {
        register(tool) {
          tools.set(tool.name, tool)
          return () => tools.delete(tool.name)
        },
      },
    },
  }
  const delivered = { deliveryStatus: 'delivered' }
  const sink = {
    async audit() {},
    async reply(...args) {
      calls.push(['reply', ...args])
      return delivered
    },
    async operatorPrivate(...args) {
      calls.push(['private', ...args])
      return delivered
    },
    async assertBindingRunning() {},
  }
  const output = new DigitalEmployeeOutput({ sink, dwsProfile: 'corp:employee', operator: 'owner' })
  return { output, agent, tools, calls, sink }
}

test('message tool sends multiple replies only on the active trusted route', async () => {
  const { output, agent, tools, calls } = fixture()
  const event = { eventId: 'event', conversationId: 'original' }
  const unbind = output.bind(agent, { event })
  const tool = tools.get('send_dingtalk_message')
  const exec = { agent, signal: new AbortController().signal }
  await assert.rejects(tool.execute({ text: 'spoof', to: 'another' }, exec), /invalid_dingtalk_text/)
  await assert.rejects(tool.execute({ text: 'spoof' }, { ...exec, agent: {} }), /route_unavailable/)
  await tool.execute({ text: 'progress' }, exec)
  await tool.execute({ text: 'done' }, exec)
  assert.deepEqual(calls, [
    ['reply', event, agent.id, 'progress', 'message_tool_1'],
    ['reply', event, agent.id, 'done', 'message_tool_2'],
  ])
  unbind()
  await assert.rejects(tool.execute({ text: 'late' }, exec), /route_unavailable/)
  output.bind(agent, { businessEventId: 'business:event' })
  await tool.execute({ text: 'notification' }, exec)
  assert.deepEqual(calls.at(-1), ['private', 'notification', 'business_notification', 'business:business:event:1'])
  await output.close()
})

test('card tools are always offered and invalid cards do not block subsequent text', async () => {
  const { output, agent, tools, calls } = fixture()
  const event = { eventId: 'event', conversationId: 'original' }
  output.bind(agent, { event })
  const exec = { agent, signal: new AbortController().signal }
  const help = await tools.get('dingtalk_card_help').execute({ topic: 'custom' }, exec)
  assert.match(help.guide, /createSurface/)
  assert.ok(tools.has('send_dingtalk_chart'))
  await assert.rejects(tools.get('send_dingtalk_card').execute({ summary: '测试', messages: [] }, exec))
  assert.equal(calls.length, 0)
  await tools.get('send_dingtalk_message').execute({ text: 'fallback' }, exec)
  assert.equal(calls[0][0], 'reply')
  await output.close()
})

test('tool-driven final assistant output remains in DSH and is not sent', async () => {
  const { calls, sink } = fixture()
  const renderer = new DigitalEmployeeTextRenderer(sink, () => {}, true)
  const session = { id: 'session' },
    message = { msgId: 'msg' }
  renderer.accept({ event: { eventId: 'event' }, message })
  const done = renderer.onInbound(session.id, message)
  renderer.onSessionEvent(session, {
    type: 'assistant/chunk',
    data: { chunk: { type: 'text-delta', text: 'private' } },
  })
  renderer.onSessionEvent(session, { type: 'turn/end', data: { reason: { kind: 'done' } } })
  await done
  assert.deepEqual(calls, [])
})
