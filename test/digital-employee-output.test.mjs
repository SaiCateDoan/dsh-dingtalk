import assert from 'node:assert/strict'
import test from 'node:test'
import { DigitalEmployeeOutput } from '../lib/digital-employee-output.js'
import { DigitalEmployeeTextRenderer } from '../lib/digital-employee-renderer.js'

function fixture(maxSendAttemptsPerTask) {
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
  const output = new DigitalEmployeeOutput({
    sink,
    dwsProfile: 'corp:employee',
    operator: 'owner',
    maxSendAttemptsPerTask,
  })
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

test('only send attempts use the task quota; concurrent calls share it and a new task resets it', async () => {
  const { output, agent, tools, calls, sink } = fixture(1)
  const exec = { agent, signal: new AbortController().signal }
  const event = { eventId: 'event', conversationId: 'original' }
  output.bind(agent, { event })
  const text = tools.get('send_dingtalk_message')
  await assert.rejects(text.execute({ text: '' }, exec), /invalid_dingtalk_text/)
  await assert.rejects(tools.get('send_dingtalk_chart').execute({ type: 'bar', title: 'test', data: [] }, exec))
  await assert.rejects(tools.get('send_dingtalk_card').execute({ summary: 'test', messages: [] }, exec))
  assert.deepEqual(calls, [])
  const sent = text.execute({ text: 'first' }, exec)
  const blocked = assert.rejects(text.execute({ text: 'second' }, exec), /dingtalk_output_limit/)
  await Promise.all([sent, blocked])
  assert.deepEqual(
    calls.map((call) => call.at(-1)),
    ['message_tool_1', 'output_limit_notice'],
  )
  assert.equal(calls[1][1], event)
  assert.match(calls[1][3], /发送上限（1 次）/)
  await assert.rejects(text.execute({ text: 'blocked again' }, exec), /dingtalk_output_limit/)
  assert.equal(calls.length, 2)

  output.bind(agent, { event: { ...event, eventId: 'next-event' } })
  const originalReply = sink.reply
  sink.reply = async (...args) => {
    await originalReply(...args)
    throw new Error('transport failure')
  }
  await assert.rejects(text.execute({ text: 'failed attempt' }, exec), /dingtalk_output_failed_or_unknown/)
  await assert.rejects(text.execute({ text: 'blocked' }, exec), /dingtalk_output_limit/)
  assert.deepEqual(
    calls.slice(2).map((call) => call.at(-1)),
    ['message_tool_1', 'output_limit_notice'],
  )
  await output.close()
})

test('limit notice uses the bound supervisor for business tasks and its failure does not fail the last send', async () => {
  const { output, agent, tools, calls, sink } = fixture(1)
  const original = sink.operatorPrivate
  sink.operatorPrivate = async (...args) => {
    const result = await original(...args)
    if (args[1] === 'output_limit_notice') throw new Error('notice failed')
    return result
  }
  output.bind(agent, { businessEventId: 'test' })
  const tool = tools.get('send_dingtalk_message')
  const exec = { agent, signal: new AbortController().signal }
  assert.deepEqual(await tool.execute({ text: 'last' }, exec), { status: 'delivered' })
  await assert.rejects(tool.execute({ text: 'over' }, exec), /dingtalk_output_limit/)
  assert.deepEqual(
    calls.map((call) => [call[0], call[2]]),
    [
      ['private', 'business_notification'],
      ['private', 'output_limit_notice'],
    ],
  )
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
