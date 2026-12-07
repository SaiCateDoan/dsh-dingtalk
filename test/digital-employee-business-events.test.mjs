import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import {
  businessEventConsumerArgs,
  enabledBusinessEventKinds,
  normalizeBusinessEvent,
} from '../lib/digital-employee-business-events.js'
import { DwsDigitalEmployeeSource } from '../lib/digital-employee-runtime.js'

const todo = {
  type: 'user_todo_task_create',
  event_id: 'fixture-todo-event',
  subscribe_id: 'fixture-todo-subscription',
  task_id: 'fixture-todo-task',
  subject: 'fixture hidden todo text',
  description: 'fixture hidden todo description',
  conversation_id: 'fixture-fake-group',
}
const calendar = {
  type: 'user_calendar_event_changed',
  event_id: 'fixture-calendar-event',
  subscribe_id: 'fixture-calendar-subscription',
  biz_id: 'fixture-calendar-delivery',
  calendar_id: 'primary',
  calendar_event_id: 'fixture-calendar-resource',
  change_type: 'eventUpdated',
  operator_uid: 'fixture-hidden-operator',
}
const approval = {
  type: 'user_oa_approval_task_created',
  event_id: 'fixture-approval-event',
  task_id: '123456',
  process_instance_id: 'fixture-approval-instance',
  title: 'fixture hidden approval text',
  staff_id: 'fixture-hidden-staff',
  status: 'RUNNING',
}

test('只选择显式开启的固定个人业务订阅和最小过滤范围', () => {
  assert.deepEqual(enabledBusinessEventKinds(), [])
  assert.deepEqual(enabledBusinessEventKinds({ todo: true, calendar: false, approval: 1, custom: true }), ['todo'])
  assert.deepEqual(businessEventConsumerArgs('todo'), [
    'event',
    'consume',
    todo.type,
    '--role-types',
    'executor',
    '--flatten',
    '--format',
    'ndjson',
  ])
  assert.deepEqual(businessEventConsumerArgs('calendar'), [
    'event',
    'consume',
    calendar.type,
    '--calendar-ids',
    'primary',
    '--change-types',
    'eventCreated,eventUpdated,eventCancelled',
    '--flatten',
    '--format',
    'ndjson',
  ])
  assert.deepEqual(businessEventConsumerArgs('approval'), [
    'event',
    'consume',
    approval.type,
    '--flatten',
    '--format',
    'ndjson',
  ])
})

test('按 DWS flatten 契约规范化为固定路由，仅保留业务标识和允许的元数据', () => {
  assert.deepEqual(normalizeBusinessEvent('todo', todo), {
    schemaVersion: 1,
    kind: 'todo',
    topic: todo.type,
    eventId: todo.event_id,
    deliveryId: todo.event_id,
    resourceId: todo.task_id,
    title: todo.subject,
  })
  for (const changeType of ['eventCreated', 'eventUpdated', 'eventCancelled']) {
    assert.deepEqual(normalizeBusinessEvent('calendar', { ...calendar, change_type: changeType }), {
      schemaVersion: 1,
      kind: 'calendar',
      topic: calendar.type,
      changeType,
      eventId: calendar.event_id,
      deliveryId: calendar.biz_id,
      resourceId: calendar.calendar_event_id,
    })
  }
  assert.deepEqual(normalizeBusinessEvent('approval', approval), {
    schemaVersion: 1,
    kind: 'approval',
    topic: approval.type,
    processInstanceId: approval.process_instance_id,
    eventId: approval.event_id,
    deliveryId: approval.event_id,
    resourceId: approval.task_id,
    title: approval.title,
  })
  const projected = normalizeBusinessEvent('todo', {
    ...todo,
    subject: `\u202E任务\n${'📝'.repeat(161)}`,
    timestamp: 1_785_000_000_000,
    plan_finish_date: 1_785_000_000_001,
    priority: 0,
  })
  assert.equal(projected.title, `任务 ${'📝'.repeat(157)}`)
  assert.equal(projected.occurredAt, 1_785_000_000_000)
  assert.equal(projected.dueAt, 1_785_000_000_001)
  assert.equal(projected.priority, 0)
  const invalid = normalizeBusinessEvent('todo', {
    ...todo,
    subject: '\n',
    timestamp: '1785000000000',
    plan_finish_date: Infinity,
    priority: -1,
  })
  for (const field of ['title', 'occurredAt', 'dueAt', 'priority']) assert.equal(field in invalid, false)
})

test('拒绝非投影、跨主题、超出日历范围或缺少稳定关联 ID 的事件', () => {
  assert.equal(
    normalizeBusinessEvent('todo', { type: 'event', event_type: todo.type, data: JSON.stringify(todo) }),
    undefined,
  )
  assert.equal(normalizeBusinessEvent('todo', { ...todo, event_type: approval.type }), undefined)
  assert.equal(normalizeBusinessEvent('todo', approval), undefined)
  assert.equal(normalizeBusinessEvent('todo', { ...todo, event_id: '__proto__\n' }), undefined)
  assert.equal(normalizeBusinessEvent('todo', { ...todo, task_id: 'https://example.invalid/todo' }), undefined)
  assert.ok(normalizeBusinessEvent('calendar', { ...calendar, calendar_id: 'opaque-primary-calendar-id' }))
  assert.equal(normalizeBusinessEvent('calendar', { ...calendar, calendar_id: '' }), undefined)
  assert.equal(normalizeBusinessEvent('calendar', { ...calendar, change_type: 'eventDeleted' }), undefined)
  assert.equal(normalizeBusinessEvent('calendar', { ...calendar, biz_id: null }), undefined)
  assert.equal(normalizeBusinessEvent('approval', { ...approval, process_instance_id: '' }), undefined)
})

async function waitFor(check) {
  for (let attempt = 0; attempt < 300; attempt++) {
    if (check()) return
    await delay(10)
  }
  assert.fail('等待业务订阅夹具超时')
}

async function setup(t, businessEvents, onBusinessEvent) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-business-events-'))
  const script = path.join(root, 'fake-dws.cjs')
  const invocationsFile = path.join(root, 'invocations')
  const stateDir = path.join(root, 'state')
  await writeFile(
    script,
    `
const { appendFileSync } = require('node:fs')
const [invocations, ...args] = process.argv.slice(2)
appendFileSync(invocations, JSON.stringify(args) + '\\n')
const topic = args[args.indexOf('consume') + 1]
const todo = ${JSON.stringify(todo)}
const calendar = ${JSON.stringify(calendar)}
const approval = ${JSON.stringify(approval)}
const ready = () => process.stderr.write('[event] ready event_key=' + topic + ' bus_pid=1 subscribe_id=fixture-' + (topic === todo.type ? 'todo' : 'calendar') + '-subscription\\n')
const output = event => process.stdout.write(JSON.stringify(event) + '\\n')
if (topic === approval.type) {
  output(approval)
  process.stderr.write('retryable=false fixture hidden error contents\\n', () => process.exit(1))
} else if (topic === todo.type) {
  output({ ...approval, subscribe_id: todo.subscribe_id })
  output({ ...todo, event_id: 'fixture-foreign-todo-event', subscribe_id: 'fixture-foreign-subscription' })
  output(todo)
  ready()
  output(todo)
  output({ ...todo, event_id: 'fixture-missing-sub-todo-event', subscribe_id: undefined })
} else if (topic === calendar.type) {
  ready()
  output(calendar)
  output({ ...calendar, event_id: 'fixture-calendar-replay' })
  output({ ...calendar, event_id: 'fixture-calendar-new-event', biz_id: 'fixture-calendar-new-delivery', change_type: 'eventCancelled' })
} else {
  ready()
  output({ type: 'user_im_message_receive_o2o_all', content: 'fixture message', event_id: 'fixture-im-event', message_id: 'fixture-im-message', conversation_id: 'fixture-direct', sender_open_dingtalk_id: 'fixture-operator' })
}
process.stdin.resume()
process.stdin.on('end', () => process.exit(0))
`,
  )
  const messages = []
  const logs = []
  const runtime = new DwsDigitalEmployeeSource({
    employee: {
      agentUuid: 'fixture-employee',
      enabled: true,
      name: 'fixture employee',
      dwsProfile: 'fixture-corp:fixture-user',
      allowedDirectSenders: [],
      allowedGroups: [],
      operatorOpenDingTalkId: 'fixture-operator',
      sessionScope: 'chat',
      protocolVersion: 1,
    },
    stateDir,
    dwsCommand: process.execPath,
    dwsArgsPrefix: [script, invocationsFile],
    readyTimeoutMs: 3_000,
    log: (line) => logs.push(line),
    onMessage: (entry) => {
      messages.push(entry)
    },
    businessEvents,
    onBusinessEvent,
  })
  runtime.prepare = async () => {}
  runtime.replySink.bindingAccessPolicy = () => 'local_allowlist'
  t.after(async () => {
    await runtime.stop()
    await rm(root, { recursive: true, force: true })
  })
  return { runtime, stateDir, messages, logs, invocationsFile }
}

test('业务订阅默认关闭，不启动额外子进程', async (t) => {
  const { runtime, messages, invocationsFile } = await setup(t, undefined, () => assert.fail('默认关闭'))
  await runtime.start()
  await waitFor(() => messages.length === 1)
  assert.equal(runtime.currentStatus().businessEventSubscriptions, undefined)
  assert.equal((await readFile(invocationsFile, 'utf8')).trim().split('\n').length, 1)
})

test('业务消费者隔离失败、按 biz_id 去重，且不把业务内容写入日志或状态', async (t) => {
  const received = []
  const { runtime, stateDir, messages, logs, invocationsFile } = await setup(
    t,
    { todo: true, calendar: true, approval: true },
    (event) => {
      received.push(event)
      if (event.kind === 'todo') throw new Error('fixture hidden callback details')
      // Business shutdown must not depend on an in-flight Harness turn finishing.
      if (event.changeType === 'eventCancelled') return new Promise(() => {})
    },
  )
  await runtime.start()
  await waitFor(
    () =>
      messages.length === 1 &&
      received.length === 3 &&
      runtime.currentStatus().businessEventSubscriptions.approval.state === 'failed',
  )
  const status = runtime.currentStatus()
  assert.equal(status.state, 'ready')
  assert.deepEqual(status.subscriptionTopics, ['user_im_message_receive_o2o_all', 'user_im_message_receive_group_all'])
  assert.equal(status.businessEventSubscriptions.todo.state, 'ready')
  assert.equal(status.businessEventSubscriptions.calendar.state, 'ready')
  assert.equal(status.businessEventSubscriptions.approval.failureCode, 'consumer_exited_before_ready')
  assert.deepEqual(
    received.filter(({ kind }) => kind === 'todo').map(({ eventId }) => eventId),
    [todo.event_id],
  )
  assert.deepEqual(
    received.filter(({ kind }) => kind === 'calendar').map(({ changeType }) => changeType),
    ['eventUpdated', 'eventCancelled'],
  )
  const invocations = (await readFile(invocationsFile, 'utf8')).trim().split('\n').map(JSON.parse)
  assert.equal(invocations.length, 4)
  for (const kind of ['todo', 'calendar', 'approval']) {
    assert.ok(
      invocations.some(
        (argv) =>
          JSON.stringify(argv) ===
          JSON.stringify(['--profile', 'fixture-corp:fixture-user', ...businessEventConsumerArgs(kind)]),
      ),
    )
  }
  const files = await Promise.all(
    ['runtime.json', 'business-ledger.json', 'ledger.json'].map((name) => readFile(path.join(stateDir, name), 'utf8')),
  )
  assert.doesNotMatch(
    [...logs, ...files].join('\n'),
    /fixture hidden|fixture-calendar-delivery|fixture-todo-task|fixture-approval-instance/,
  )
  assert.match(logs.join('\n'), /business event todo callback failed/)
  await runtime.stop()
  assert.ok(Object.values(runtime.currentStatus().businessEventSubscriptions).every(({ state }) => state === 'stopped'))
})
