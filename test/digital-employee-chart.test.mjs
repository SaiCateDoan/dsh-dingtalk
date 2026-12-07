import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  DIGITAL_EMPLOYEE_CHART_LIMITS,
  sendDigitalEmployeeChart,
  validateDigitalEmployeeChart,
} from '../lib/digital-employee-chart.js'

const chart = {
  type: 'bar',
  title: '合成数据 "标题"',
  data: [
    { label: '甲', value: 3 },
    { label: '乙', value: 1.25 },
  ],
}
const group = {
  kind: 'conversation',
  conversationType: 'group',
  conversationId: 'fixture-group',
  senderOpenDingTalkId: 'fixture-sender',
}

const fakeDws = `
  const fs = require('node:fs');
  const [log, behaviorJSON, ...args] = process.argv.slice(1);
  const behavior = JSON.parse(behaviorJSON);
  const payload = fs.readFileSync(0, 'utf8');
  fs.appendFileSync(log, JSON.stringify({args, payload}) + '\\n');
  const create = args[2] === 'send-a2ui-card';
  const response = create ? behavior.create : behavior.finish;
  if (response === 'large') process.stdout.write('a'.repeat(1024 * 1024));
  else if (response === 'bad JSON') process.stdout.write('{');
  else process.stdout.write(JSON.stringify(response ?? (create
    ? {success: true, result: {bizId: 'server-card', openTaskId: 'unrelated-task'}}
    : {success: true, result: {bizId: 'server-card'}})));
  process.exitCode = (create ? behavior.createCode : behavior.finishCode) ?? 0;
`

async function setup(t, behavior = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'employee-chart-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const log = join(dir, 'calls.ndjson')
  await writeFile(log, '')
  return {
    dir,
    options: {
      dwsProfile: 'fixture-corp:fixture-user',
      dwsCommand: process.execPath,
      dwsArgsPrefix: ['-e', fakeDws, '--', log, JSON.stringify(behavior)],
    },
    async calls() {
      return (await readFile(log, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse)
    },
  }
}

function messages(payload) {
  const outer = JSON.parse(payload)
  assert(outer.every((message) => typeof message === 'string'))
  return outer.map((message) => JSON.parse(message))
}

function flag(args, name) {
  const equal = args.find((arg) => arg.startsWith(`${name}=`))
  if (equal) return equal.slice(name.length + 1)
  const index = args.indexOf(name)
  return index < 0 ? undefined : args[index + 1]
}

test('accepts and copies only typed chart facts', () => {
  const input = { ...chart, title: ` ${chart.title} ` }
  const validated = validateDigitalEmployeeChart(input)
  assert.deepEqual(validated, chart)
  assert.notEqual(validated.data, chart.data)
  assert.notEqual(validated.data[0], chart.data[0])
  assert.equal(
    validateDigitalEmployeeChart({ ...chart, type: 'line', data: [{ label: '下行', value: -1 }] }).type,
    'line',
  )
})

test('rejects raw protocol, routing, invalid labels, invalid values and oversized input before spawn', async (t) => {
  const fixture = await setup(t)
  const validRow = chart.data[0]
  const makeData = (count) => Array.from({ length: count }, (_, index) => ({ label: `项${index}`, value: 1 }))
  const getTitle = {
    ...chart,
    get title() {
      assert.fail('must not invoke accessors')
    },
  }
  for (const invalid of [
    [],
    {},
    null,
    { ...chart, type: 'unknown' },
    { ...chart, route: group },
    { ...chart, recipient: 'fixture-user' },
    { ...chart, createSurface: {} },
    { ...chart, data: [{ ...validRow, action: {} }] },
    { ...chart, title: '' },
    { ...chart, title: 'a\nb' },
    { ...chart, title: 'a'.repeat(DIGITAL_EMPLOYEE_CHART_LIMITS.title + 1) },
    { ...chart, data: [] },
    { ...chart, data: new Array(2) },
    { ...chart, data: makeData(DIGITAL_EMPLOYEE_CHART_LIMITS.data + 1) },
    { ...chart, data: [validRow, { ...validRow, label: ` ${validRow.label}` }] },
    { ...chart, data: [{ ...validRow, label: 'a'.repeat(DIGITAL_EMPLOYEE_CHART_LIMITS.label + 1) }] },
    ...[NaN, Infinity, '2', null, Number.MAX_VALUE].map((value) => ({ ...chart, data: [{ ...validRow, value }] })),
    { ...chart, type: 'pie', data: makeData(DIGITAL_EMPLOYEE_CHART_LIMITS.pie + 1) },
    { ...chart, type: 'pie', data: [{ ...validRow, value: -1 }, chart.data[1]] },
    { ...chart, type: 'pie', data: [{ ...validRow, value: 0 }] },
    getTitle,
  ])
    await assert.rejects(sendDigitalEmployeeChart(invalid, group, fixture.options), /^Error: invalid_.*chart/)
  assert.deepEqual(await fixture.calls(), [])
})

test('fixed trusted targets drive the actual DWS flags; create and FINISH share the same surface and profile', async (t) => {
  for (const [type, route, flagName, target] of [
    ['bar', group, '--conversation-id', group.conversationId],
    ['line', { ...group, conversationType: 'direct' }, '--open-dingtalk-id', group.senderOpenDingTalkId],
    ['pie', { kind: 'operator', userId: 'fixture-operator' }, '--open-dingtalk-id', 'fixture-operator'],
  ]) {
    const fixture = await setup(t)
    await sendDigitalEmployeeChart({ ...chart, type }, route, fixture.options)
    const [create, finish, ...extras] = await fixture.calls()
    assert.deepEqual(extras, [])
    assert.deepEqual(create.args.slice(0, 3), ['chat', 'message', 'send-a2ui-card'])
    assert.equal(flag(create.args, flagName), target)
    assert.equal(
      flag(create.args, flagName === '--conversation-id' ? '--open-dingtalk-id' : '--conversation-id'),
      undefined,
    )
    assert.equal(flag(create.args, '--support-forward'), 'false')
    assert(!create.args.some((arg) => arg.includes(chart.title) || /--at-|--yes|--mock|--dry-run/.test(arg)))
    assert.deepEqual(finish.args.slice(0, 3), ['chat', 'message', 'update-a2ui-card'])
    assert.equal(flag(finish.args, '--flow-status'), 'FINISH')
    assert.equal(flag(finish.args, '--biz-id'), 'server-card')
    for (const call of [create, finish]) {
      assert.equal(flag(call.args, '--profile'), fixture.options.dwsProfile)
      assert.equal(flag(call.args, '--content'), '-')
    }
    const [{ version, createSurface }] = messages(create.payload)
    assert.equal(version, 'v1.0')
    assert.equal(createSurface.catalogId, 'https://dingtalk.com/card/a2ui/catalogs/public/catalog.json')
    assert.deepEqual(
      createSurface.components.map(({ component }) => component),
      ['Column', 'Text', 'Chart', 'Text'],
    )
    assert.deepEqual(createSurface.components[2].data, { path: '/chart' })
    assert.deepEqual(createSurface.dataModel.chart.series, [
      {
        type,
        data:
          type === 'pie'
            ? chart.data.map(({ label, value }) => ({ name: label, value }))
            : chart.data.map(({ value }) => value),
      },
    ])
    assert.deepEqual(messages(finish.payload), [
      {
        version: 'v1.0',
        updateDataModel: {
          path: '/summary',
          value: createSurface.dataModel.summary,
          surfaceId: createSurface.surfaceId,
        },
      },
    ])
    assert.deepEqual(JSON.parse(flag(finish.args, '--a2ui-annotations')), [
      {
        componentId: 'summary',
        type: 'artifact',
        surfaceId: createSurface.surfaceId,
      },
    ])

    if (process.env.DIGITAL_EMPLOYEE_CHART_NATIVE_CHECK === '1') {
      const cardFile = join(fixture.dir, 'card.json')
      await writeFile(cardFile, JSON.stringify(messages(create.payload)))
      // Strictly offline: lint is never a preview or send.
      const lint = spawnSync(
        'dws',
        ['aicard', 'lint', '--file', cardFile, '--preflight', 'new-card', '--format', 'json'],
        {
          encoding: 'utf8',
          env: { ...process.env, DWS_NO_UPDATE_CHECK: '1' },
          timeout: 15_000,
        },
      )
      assert.equal(lint.status, 0, lint.stdout || lint.stderr)
      const { data } = JSON.parse(lint.stdout)
      assert.equal(data.valid, true)
      assert.equal(data.preflight.valid, true)
      assert.deepEqual(data.preflight.chartValidation, { checked: 1, status: 'valid', unverified: 0, valid: true })
    }
  }
})

test('fail closed without a trusted route, exact profile or active signal', async (t) => {
  const fixture = await setup(t)
  const options = fixture.options
  await assert.rejects(
    sendDigitalEmployeeChart(chart, { kind: 'recipient', id: 'fixture-user' }, options),
    /trusted_route/,
  )
  await assert.rejects(
    sendDigitalEmployeeChart(chart, { ...group, conversationType: 'other' }, options),
    /trusted_route/,
  )
  await assert.rejects(
    sendDigitalEmployeeChart(chart, group, { ...options, dwsProfile: 'corp:one,corp:two' }),
    /dws_profile/,
  )
  await assert.rejects(
    sendDigitalEmployeeChart(chart, group, { ...options, signal: AbortSignal.abort() }),
    /aborted_before_create/,
  )
  assert.deepEqual(await fixture.calls(), [])
})

test('unknown create results never update or retry; unknown FINISH never recreates', async (t) => {
  for (const behavior of [
    { create: 'bad JSON' },
    { create: 'large' },
    { create: { success: false, result: { bizId: 'server-card' } } },
    { create: { success: true, result: { bizCardId: 'request-card', openTaskId: 'unrelated-task' } } },
    { create: { success: true, bizId: 'different-card', result: { bizId: 'server-card' } } },
    { create: { dry_run: true, success: true, result: { bizId: 'server-card' } } },
    { createCode: 8 },
  ]) {
    const fixture = await setup(t, behavior)
    await assert.rejects(sendDigitalEmployeeChart(chart, group, fixture.options), /chart_create_unknown_no_retry/)
    assert.deepEqual(
      (await fixture.calls()).map(({ args }) => args[2]),
      ['send-a2ui-card'],
    )
  }
  const fixture = await setup(t, {
    create: { ok: true, outcome: 'success', data: { bizId: 'server-card' } },
    finish: { success: true, result: { bizId: 'different-card' } },
  })
  await assert.rejects(sendDigitalEmployeeChart(chart, group, fixture.options), /chart_finish_unknown_no_retry/)
  assert.deepEqual(
    (await fixture.calls()).map(({ args }) => args[2]),
    ['send-a2ui-card', 'update-a2ui-card'],
  )
})
