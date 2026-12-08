import assert from 'node:assert/strict'
import test from 'node:test'
import { DigitalEmployeeOutput } from '../lib/digital-employee-output.js'
import { DigitalEmployeeTextRenderer } from '../lib/digital-employee-renderer.js'

function fixture(maxSendAttemptsPerTask, cardPresets, transport) {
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
    cardPresets,
    cardTransport: transport,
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
  assert.deepEqual(
    calls.map((call) => call.slice(0, 5)),
    [
      ['reply', event, agent.id, 'progress', 'message_tool_1'],
      ['reply', event, agent.id, 'done', 'message_tool_2'],
    ],
  )
  assert.ok(calls.every((call) => call[5] instanceof AbortSignal && !call[5].aborted))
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
    calls.map((call) => call[4]),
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
    calls.slice(2).map((call) => call[4]),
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

test('business presets are optional, discoverable and validated before the existing card send boundary', async () => {
  const definition = {
    id: 'fixture_brief',
    title: '测试简报',
    description: '合成测试数据',
    schema: { type: 'object' },
    example: { text: '示例' },
    render({ text }) {
      return {
        summary: '测试简报',
        messages: [{ version: 'v1.0', createSurface: { components: [{ id: 'root', component: 'Text', text }] } }],
      }
    },
  }
  let provider
  const audit = []
  const sent = []
  const { output, agent, tools, sink } = fixture(
    1,
    () => provider,
    async (...args) => sent.push(args),
  )
  sink.audit = async (entry) => audit.push(entry)
  const event = {
    eventId: 'event',
    conversationType: 'group',
    conversationId: 'original',
    senderOpenDingTalkId: 'user',
  }
  const exec = { agent, signal: new AbortController().signal }
  output.bind(agent, { event })()
  assert.ok(!tools.has('send_dingtalk_business_card'))
  provider = { version: 1, presets: [definition] }
  const unbind = output.bind(agent, { event })
  const tool = tools.get('send_dingtalk_business_card')
  const help = tools.get('dingtalk_card_help')
  assert.deepEqual(await help.execute({ topic: 'business' }, exec), {
    presets: [{ id: definition.id, title: definition.title, description: definition.description }],
  })
  assert.deepEqual(
    (await help.execute({ topic: 'business_preset', preset: definition.id }, exec)).example,
    definition.example,
  )
  await assert.rejects(
    tool.execute({ preset: definition.id, data: {}, recipient: 'elsewhere' }, exec),
    /invalid_business_card/,
  )
  await assert.rejects(tool.execute({ preset: 'unknown', data: {} }, exec), /unknown_business_card/)
  await assert.rejects(
    tool.execute({ preset: definition.id, data: { text: 'https://example.org' } }, exec),
    /invalid_custom_card/,
  )
  assert.deepEqual(audit, [])
  assert.deepEqual(sent, [])
  assert.deepEqual(await tool.execute({ preset: definition.id, data: { text: '早上好' } }, exec), {
    status: 'accepted',
  })
  assert.equal(sent.length, 1)
  assert.deepEqual(sent[0][1], {
    kind: 'conversation',
    conversationType: 'group',
    conversationId: 'original',
    senderOpenDingTalkId: 'user',
  })
  assert.match(sent[0][0].initial, /早上好/)
  assert.deepEqual(
    audit.filter(({ operationType }) => operationType === 'business_card_tool').map(({ status }) => status),
    ['started', 'accepted'],
  )
  await assert.rejects(tool.execute({ preset: definition.id, data: { text: '重发' } }, exec), /dingtalk_output_limit/)
  unbind()
  assert.ok(!tools.has('send_dingtalk_business_card'))
  const stop = output.bind(agent, { businessEventId: 'biz' })
  await tools.get('send_dingtalk_business_card').execute({ preset: definition.id, data: { text: '通知' } }, exec)
  assert.deepEqual(sent[1][1], { kind: 'operator', userId: 'owner' })
  stop()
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
