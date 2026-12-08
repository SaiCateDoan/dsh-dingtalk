import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDwsConsoleHandler, dwsEmployeePath } from '../lib/dws-console.js'

const profile = 'corp:owner'
const agentUuid = 'employee-1'
const dwsProfile = 'corp:employee-slot'
const binding = { agentUuid, channel: 'dsh', dwsProfile }
const published = { agentUuid, supervisorUserId: 'owner', type: 'local_agent', snapshot: 'published' }
const pluginIds = ['fixture-tools']
const setInput = { pluginIds, confirm: true, version: '0'.repeat(64) }
const listed = [
  { id: 'fixture-tools', name: 'Fixture tools', description: 'Example tools', enabled: false },
  { id: 'fixture-notes', enabled: true },
]
const updated = listed.map((row) => ({ ...row, enabled: pluginIds.includes(row.id) }))
const expectedCalls = [
  ['profile', 'list'],
  ['dingtalk-tag', 'connect', 'list', `--profile=${profile}`],
  ['dingtalk-tag', 'manage', 'detail', '--snapshot=published', `--agent-uuid=${agentUuid}`, `--profile=${profile}`],
]

function fake({ items = [binding], detail = published, selected = updated } = {}) {
  const cliCalls = []
  const pluginCalls = []
  const identity = ({ agentUuid, dwsProfile, bindingRevision }) => ({ agentUuid, dwsProfile, bindingRevision })
  const fetch = createDwsConsoleHandler(
    async (args, signal) => {
      signal.throwIfAborted()
      cliCalls.push([...args])
      switch (args.slice(0, 3).join(' ')) {
        case 'profile list':
          return { success: true, profiles: [{ profile, corpId: 'corp', userId: 'owner' }] }
        case 'dingtalk-tag connect list':
          return { ok: true, outcome: 'success', data: { items } }
        case 'dingtalk-tag manage detail':
          return { success: true, data: detail }
        default:
          assert.fail(`unexpected CLI command: ${args.join(' ')}`)
      }
    },
    new AbortController().signal,
    {
      list(target) {
        pluginCalls.push(['list', identity(target)])
        return listed
      },
      set(target, ids) {
        pluginCalls.push(['set', identity(target), ids])
        return selected
      },
    },
  )
  const employee = (action, extra) =>
    fetch(
      new Request(`https://example.invalid${dwsEmployeePath}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, profile, agentUuid, ...extra }),
      }),
    )
  return { employee, cliCalls, pluginCalls }
}

async function check(response, status, data) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  const actual = await response.json()
  if (status === 200) {
    assert.match(actual.version, /^[a-f0-9]{64}(?![\s\S])/)
    assert.deepEqual(actual, { ...data, version: actual.version })
  } else {
    assert.deepEqual(actual, data)
  }
  return actual
}

test('listPlugins reads only the verified DSH binding and defaults an omitted binding revision to zero', async () => {
  const { employee, cliCalls, pluginCalls } = fake({ items: [{ ...binding, agentUuid: 'unrelated' }, binding] })
  await check(await employee('listPlugins'), 200, { agentUuid, plugins: listed })
  assert.deepEqual(cliCalls, expectedCalls)
  assert.deepEqual(pluginCalls, [['list', { agentUuid, dwsProfile, bindingRevision: 0 }]])
})

test('setPlugins forwards the exact selection to the verified binding without CLI writes', async () => {
  const { employee, cliCalls, pluginCalls } = fake({ items: [{ ...binding, bindingRevision: 7 }] })
  const { version } = await check(await employee('listPlugins'), 200, { agentUuid, plugins: listed })
  const result = await check(await employee('setPlugins', { ...setInput, version }), 200, {
    agentUuid,
    plugins: updated,
  })
  assert.notEqual(result.version, version)
  assert.deepEqual(cliCalls, [...expectedCalls, ...expectedCalls])
  assert.deepEqual(pluginCalls, [
    ['list', { agentUuid, dwsProfile, bindingRevision: 7 }],
    ['list', { agentUuid, dwsProfile, bindingRevision: 7 }],
    ['set', { agentUuid, dwsProfile, bindingRevision: 7 }, pluginIds],
  ])
})

test('setPlugins accepts an explicitly empty selection to disable all plugins', async () => {
  const disabled = listed.map((row) => ({ ...row, enabled: false }))
  const { employee, cliCalls, pluginCalls } = fake({ selected: disabled })
  const { version } = await check(await employee('listPlugins'), 200, { agentUuid, plugins: listed })
  await check(await employee('setPlugins', { ...setInput, pluginIds: [], version }), 200, {
    agentUuid,
    plugins: disabled,
  })
  assert.deepEqual(cliCalls, [...expectedCalls, ...expectedCalls])
  assert.deepEqual(pluginCalls, [
    ['list', { agentUuid, dwsProfile, bindingRevision: 0 }],
    ['list', { agentUuid, dwsProfile, bindingRevision: 0 }],
    ['set', { agentUuid, dwsProfile, bindingRevision: 0 }, []],
  ])
})

test('setPlugins refuses a version issued before rebinding even when the catalog is unchanged', async () => {
  const items = [{ ...binding, bindingRevision: 7, runtimeBindingId: 'fixture-binding-1' }]
  const { employee, cliCalls, pluginCalls } = fake({ items })
  const { version } = await check(await employee('listPlugins'), 200, { agentUuid, plugins: listed })
  // A changed runtime binding ID alone must invalidate the previous selection.
  items[0] = { ...items[0], runtimeBindingId: 'fixture-binding-2' }
  await check(await employee('setPlugins', { ...setInput, version }), 409, { error: 'plugins_changed' })
  assert.deepEqual(cliCalls, [...expectedCalls, ...expectedCalls])
  assert.deepEqual(pluginCalls, [
    ['list', { agentUuid, dwsProfile, bindingRevision: 7 }],
    ['list', { agentUuid, dwsProfile, bindingRevision: 7 }],
  ])
})

for (const [action, input] of [
  ['listPlugins', undefined],
  ['setPlugins', setInput],
]) {
  test(`${action} rejects missing, foreign-company, non-DSH, or ambiguous bindings before querying ownership`, async (t) => {
    for (const [label, items] of [
      ['missing', []],
      ['different employee', [{ ...binding, agentUuid: 'unrelated' }]],
      ['wrong company', [{ ...binding, dwsProfile: 'other:employee-slot' }]],
      ['wrong channel', [{ ...binding, channel: 'codex' }]],
      ['duplicate', [binding, { ...binding, bindingRevision: 7 }]],
    ]) {
      await t.test(label, async () => {
        const { employee, cliCalls, pluginCalls } = fake({ items })
        await check(await employee(action, input), 409, { error: 'not_bound' })
        assert.deepEqual(cliCalls, expectedCalls.slice(0, 2))
        assert.deepEqual(pluginCalls, [])
      })
    }
  })

  test(`${action} requires the selected account to supervise the published local employee`, async (t) => {
    for (const [label, detail] of [
      ['different supervisor', { ...published, supervisorUserId: 'other' }],
      ['wrong employee', { ...published, agentUuid: 'unrelated' }],
      ['draft snapshot', { ...published, snapshot: 'draft' }],
      ['wrong employee type', { ...published, type: 'qwenwork' }],
    ]) {
      await t.test(label, async () => {
        const { employee, cliCalls, pluginCalls } = fake({ detail })
        await check(await employee(action, input), 409, { error: 'not_bound' })
        assert.deepEqual(cliCalls, expectedCalls)
        assert.deepEqual(pluginCalls, [])
      })
    }
  })
}

test('plugin actions reject stale binding state and unregistered capability assignments', async () => {
  for (const invalidBinding of [
    { ...binding, bindingState: 'unbound' },
    { ...binding, bindingState: 'bound', serverBindingState: 'unbound' },
    { ...binding, bindingRevision: -1 },
  ]) {
    const { employee, pluginCalls } = fake({ items: [invalidBinding] })
    await check(await employee('setPlugins', setInput), 409, { error: 'not_bound' })
    assert.deepEqual(pluginCalls, [])
  }
  const { employee, pluginCalls } = fake()
  const { version } = await check(await employee('listPlugins'), 200, { agentUuid, plugins: listed })
  await check(await employee('setPlugins', { ...setInput, pluginIds: ['removed-plugin'], version }), 400, {
    error: 'invalid',
  })
  assert.deepEqual(pluginCalls, [
    ['list', { agentUuid, dwsProfile, bindingRevision: 0 }],
    ['list', { agentUuid, dwsProfile, bindingRevision: 0 }],
  ])
})

test('plugin actions reject malformed or extra fields before invoking the CLI or plugin store', async () => {
  const { employee, cliCalls, pluginCalls } = fake()
  for (const pluginIds of [
    undefined,
    null,
    'fixture-tools',
    [1],
    [''],
    ['--help'],
    ['fixture-tools\n'],
    ['Fixture-Tools'],
    ['@scope/package'],
    ['a,b'],
    ['a', 'a'],
  ]) {
    await check(await employee('setPlugins', { ...setInput, pluginIds }), 400, { error: 'invalid' })
  }
  for (const confirm of [undefined, false, 'true']) {
    await check(await employee('setPlugins', { ...setInput, confirm }), 400, { error: 'confirmation_required' })
  }
  for (const version of [undefined, null, 'a'.repeat(63), 'A'.repeat(64), `${setInput.version}\n`]) {
    await check(await employee('setPlugins', { ...setInput, version }), 400, { error: 'invalid' })
  }
  await check(await employee('listPlugins', { pluginIds }), 400, { error: 'invalid' })
  await check(await employee('setPlugins', { ...setInput, dwsProfile }), 400, { error: 'invalid' })
  assert.deepEqual(cliCalls, [])
  assert.deepEqual(pluginCalls, [])
})
