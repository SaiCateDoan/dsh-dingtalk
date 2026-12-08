import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { Config } from '../lib/config.js'
import { createSettingsHandler, registerDingTalkSettings, settingsPath, settingsSavePath } from '../lib/settings.js'

const address = `http://localhost${settingsPath}`

function fixture(raw = {}, options = {}) {
  const fiber = { effectiveConfig: Config(raw), resolveConfig: (value) => Config(structuredClone(value)) }
  const entry = { fiber }
  let writes = 0
  const editor = {
    entries: () => (options.unavailable ? [] : [entry]),
    async edit(target, edit) {
      assert.equal(target, entry)
      const result = edit(structuredClone(raw))
      if (options.reject) throw new Error('unredacted editor detail')
      if (options.reload) await options.reload()
      raw = result
      fiber.effectiveConfig = Config(structuredClone(result))
      ++writes
    },
  }
  const request = createSettingsHandler(entry, editor)
  return {
    entry,
    editor,
    request,
    read: async () => (await request(new Request(address))).json(),
    write: (data, headers = { 'content-type': 'application/json' }) =>
      request(new Request(address, { method: 'POST', headers, body: JSON.stringify(data) })),
    raw: () => raw,
    writes: () => writes,
  }
}

function patch(snapshot, values = {}, accounts = {}) {
  return { revision: snapshot.revision, values, accounts }
}

test('settings snapshots expose preferences but omit credentials, account binding and unlisted config', async () => {
  const raw = {
    clientId: 'opaque-root-app',
    clientSecret: 'opaque-root-password',
    ownerStaffId: 'opaque-root-owner',
    accounts: [
      {
        id: 'bot-a',
        enabled: false,
        clientId: 'opaque-account-app',
        clientSecret: 'opaque-account-password',
        clientSecretRef: 'opaque_reference',
        ownerStaffId: 'opaque-account-owner',
        allowedSenders: ['allowed-one'],
      },
    ],
    digitalEmployees: [{ agentUuid: 'opaque-uuid', dwsProfile: 'opaque-profile', operatorOpenDingTalkId: 'opaque-id' }],
    extra: { privateData: 'opaque-private' },
  }
  const f = fixture(raw)
  const response = await f.request(new Request(address))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const snapshot = await response.json()
  assert.doesNotMatch(JSON.stringify(snapshot), /opaque/)
  assert.equal(snapshot.legacyAccount, false)
  assert.doesNotMatch(JSON.stringify(Config.toJSON()), /"(?:outputMode|a2uiCharts)"/)
  assert.deepEqual(Config({}).digitalEmployeeFeatures, {
    maxSendAttemptsPerTask: 12,
    businessEvents: { todo: false, calendar: false, approval: false },
  })
  assert.equal(snapshot.values.interactionMode, 'auto')
  for (const key of ['todo', 'calendar', 'approval'])
    assert.equal(snapshot.values[`digitalEmployeeFeatures.businessEvents.${key}`], false)
  assert.equal(Object.hasOwn(snapshot.values, 'digitalEmployeeFeatures.outputMode'), false)
  assert.equal(Object.hasOwn(snapshot.values, 'digitalEmployeeFeatures.a2uiCharts'), false)
  assert.deepEqual(snapshot.accounts[0], {
    id: 'bot-a',
    values: {
      enabled: false,
      senderAccess: 'owner',
      allowedSenders: ['allowed-one'],
      groupAccess: 'none',
      groupAllowlist: [],
      sessionScope: 'chat',
    },
  })
})

test('per-task send limit defaults to 12 and persists only integers from 1 to 100', async () => {
  const f = fixture()
  const key = 'digitalEmployeeFeatures.maxSendAttemptsPerTask'
  assert.equal((await f.read()).values[key], 12)
  for (const invalid of [0, 101, 2.5, '12', '']) {
    assert.equal((await f.write(patch(await f.read(), { [key]: invalid }))).status, 400)
    assert.throws(() => Config({ digitalEmployeeFeatures: { maxSendAttemptsPerTask: invalid } }))
  }
  assert.equal(f.writes(), 0)
  for (const limit of [1, 100]) {
    assert.equal((await f.write(patch(await f.read(), { [key]: limit }))).status, 200)
    assert.equal((await f.read()).values[key], limit)
    assert.equal(f.raw().digitalEmployeeFeatures.maxSendAttemptsPerTask, limit)
  }
})

test('allowlisted edits preserve unrelated raw config and reject stale drafts inside Host edit', async () => {
  const f = fixture({
    accounts: [{ id: 'bot-a', clientSecret: 'opaque-account-password' }],
    digitalEmployeeFeatures: { outputMode: 'text', a2uiCharts: false, businessEvents: { calendar: true } },
    replyMode: { group: 'markdown' },
    attachImages: false,
    unknownExpression: { __jsExpr: '1 + 2' },
  })
  const snapshot = await f.read()
  assert.equal(snapshot.values.imageMode, 'never')
  assert.deepEqual(
    snapshot,
    await fixture({
      ...f.raw(),
      digitalEmployeeFeatures: { businessEvents: { calendar: true } },
    }).read(),
  )
  const data = patch(
    snapshot,
    {
      'digitalEmployeeFeatures.businessEvents.todo': true,
      'replyMode.direct': 'text',
      imageMode: 'auto',
    },
    { 'bot-a': { groupAccess: 'allowlist', groupAllowlist: ['group-one'] } },
  )
  const response = await f.write(data)
  assert.equal(response.status, 200)
  const accepted = await response.json()
  assert.deepEqual(accepted, await f.read())
  assert.equal(accepted.values.imageMode, 'auto')
  assert.equal(accepted.values['digitalEmployeeFeatures.businessEvents.calendar'], true)
  assert.deepEqual(f.raw(), {
    accounts: [
      { id: 'bot-a', clientSecret: 'opaque-account-password', groupAccess: 'allowlist', groupAllowlist: ['group-one'] },
    ],
    digitalEmployeeFeatures: { outputMode: 'text', a2uiCharts: false, businessEvents: { calendar: true, todo: true } },
    replyMode: { group: 'markdown', direct: 'text' },
    imageMode: 'auto',
    unknownExpression: { __jsExpr: '1 + 2' },
  })
  const conflict = await f.write(data)
  assert.equal(conflict.status, 409)
  assert.deepEqual(await conflict.json(), { error: 'conflict' })
  assert.equal(f.writes(), 1)
})

test('legacy settings edit access at root without migrating credentials or enabling/disabling legacy robot', async () => {
  const f = fixture({ clientSecret: 'opaque-root-password' })
  const current = await f.read()
  assert.equal(current.legacyAccount, true)
  assert.equal((await f.write(patch(current, {}, { default: { enabled: false } }))).status, 400)
  assert.equal(
    (await f.write(patch(current, {}, { default: { senderAccess: 'allowlist', allowedSenders: ['id-a'] } }))).status,
    200,
  )
  assert.deepEqual(f.raw(), {
    clientSecret: 'opaque-root-password',
    senderAccess: 'allowlist',
    allowedSenders: ['id-a'],
  })
})

test('forbidden keys, invalid values and oversized requests are rejected before persistence', async () => {
  const f = fixture({ accounts: [{ id: 'bot-a' }] })
  const current = await f.read()
  for (const data of [
    patch(current, { clientSecret: 'ignored' }),
    patch(current, { digitalEmployees: [] }),
    patch(current, { 'digitalEmployeeFeatures.outputMode': 'text' }),
    patch(current, { 'digitalEmployeeFeatures.a2uiCharts': false }),
    patch(current, { 'streaming.throttleMs': -5 }),
    patch(current, {}, { 'bot-a': { clientSecretRef: 'ignored' } }),
    patch(current, {}, { 'does-not-exist': { enabled: true } }),
    patch(current, {}, { 'bot-a': { allowedSenders: Array(500).fill('a'.repeat(256)) } }),
    JSON.parse(`{"revision":"${current.revision}","values":{"__proto__":true},"accounts":{}}`),
  ])
    assert.equal((await f.write(data)).status, 400)
  assert.equal((await f.write(patch(current), { 'content-type': 'text/plain' })).status, 415)
  assert.equal(f.writes(), 0)
})

test('editor refusal stays generic, and missing editor entries cannot leak snapshots', async () => {
  const f = fixture({}, { reject: true })
  const response = await f.write(patch(await f.read(), { asyncMode: true }))
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { error: 'unavailable' })
  assert.equal(f.writes(), 0)
  const hidden = fixture({}, { unavailable: true })
  assert.deepEqual(await hidden.read(), { error: 'unavailable' })
})

test('Host registration uses owner-authenticated Connection seat; a route can reply after it is replaced', async () => {
  const routes = new Map()
  const f = fixture(
    {},
    {
      reload: async () => {
        routes.clear()
        register()
      },
    },
  )
  function register() {
    registerDingTalkSettings({
      fiber: { entry: f.entry },
      inject(keys, callback) {
        assert.deepEqual(keys, ['connection', 'configEditor'])
        callback({
          configEditor: f.editor,
          connection: {
            fetch: {
              register(next) {
                routes.set(next.path, next)
              },
            },
          },
        })
      },
    })
  }
  register()
  const readRoute = routes.get(settingsPath)
  const before = routes.get(settingsSavePath)
  assert.equal(readRoute.requestBody, 'buffered')
  assert.deepEqual(readRoute.methods, ['GET'])
  assert.equal(before.requestBody, 'streaming')
  assert.deepEqual(before.methods, ['POST'])
  const result = await before.fetch(
    new Request(`http://localhost${settingsSavePath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch(await f.read(), { debug: true })),
    }),
  )
  assert.notEqual(routes.get(settingsSavePath), before)
  assert.equal((await result.json()).values.debug, true)
})

test('employee plugin reads distinguish an older Host from an empty catalog and an invalid save', async () => {
  const source = await readFile(new URL('../assets/settings-client.js', import.meta.url), 'utf8')
  const start = source.indexOf('    async function consoleRequest(')
  const end = source.indexOf('    // Per-tab memory only.', start)
  assert.ok(start >= 0 && end > start)
  let response
  const request = runInNewContext(`${source.slice(start, end)}\nconsoleRequest`, {
    URL,
    document: { baseURI: 'http://localhost/' },
    fetch: async () => response,
  })
  const load = () => request('dws/employee', undefined, { action: 'listPlugins' })
  for (const status of [400, 404]) {
    response = Response.json({ error: 'invalid' }, { status })
    await assert.rejects(load(), { message: 'unavailable' })
  }
  response = Response.json({ error: 'invalid' }, { status: 400 })
  await assert.rejects(request('dws/employee', undefined, { action: 'setPlugins' }), { message: 'invalid' })
  response = Response.json({ error: 'not_bound' }, { status: 409 })
  await assert.rejects(load(), { message: 'not_bound' })
  const empty = { agentUuid: 'fixture', plugins: [], version: 'a'.repeat(64) }
  response = Response.json(empty)
  assert.deepEqual(await load(), empty)
})

test('connected employee memory requests preserve scope and reject unverified mutation results', async () => {
  const source = await readFile(new URL('../assets/settings-client.js', import.meta.url), 'utf8')
  const requestStart = source.indexOf('    async function consoleRequest(')
  const requestEnd = source.indexOf('    // Per-tab memory only.', requestStart)
  const connectedStart = source.indexOf('    const connectedKey =')
  const connectedEnd = source.indexOf('    function ConnectedEmployeesPage', connectedStart)
  const memoryStart = source.indexOf('    const memoryRecordLabel =')
  const memoryEnd = source.indexOf('    function EmployeeMemory', memoryStart)
  assert.ok(requestStart >= 0 && requestEnd > requestStart)
  assert.ok(connectedStart >= 0 && connectedEnd > connectedStart)
  assert.ok(memoryStart >= 0 && memoryEnd > memoryStart)
  let reply
  let request
  const { listConnectedEmployees, employeeMemoryRequest, memoryRecordLabel } = runInNewContext(
    `${source.slice(requestStart, requestEnd)}\n${source.slice(connectedStart, connectedEnd)}\n${source.slice(memoryStart, memoryEnd)}\n({ listConnectedEmployees, employeeMemoryRequest, memoryRecordLabel })`,
    {
      URL,
      document: { baseURI: 'http://localhost/' },
      fetch: async (url, init) => {
        request = { url: url.href, payload: JSON.parse(init.body), cache: init.cache, credentials: init.credentials }
        if (reply instanceof Error) throw reply
        return Response.json(reply)
      },
    },
  )
  const employee = { agentUuid: 'employee-a', profile: 'fixture:supervisor' }
  reply = { employees: [employee] }
  assert.deepEqual(await listConnectedEmployees(), [employee])
  assert.deepEqual(request, {
    url: 'http://localhost/api/dsh-dingtalk/dws/employee',
    payload: { action: 'listConnected' },
    cache: 'no-store',
    credentials: 'same-origin',
  })
  reply = { employees: [employee, employee] }
  await assert.rejects(listConnectedEmployees(), { message: 'failed' })

  const record = { id: 'fact-a', text: 'fixture text', updatedAt: '2026-12-08T00:00:00.000Z' }
  assert.equal(memoryRecordLabel({ ...record, title: 'Workflow title' }), 'Workflow title')
  assert.equal(memoryRecordLabel({ ...record, text: '  Line one\nLine two  ' }), 'Line one Line two')
  assert.equal(memoryRecordLabel({ ...record, text: '写'.repeat(73) }), `${'写'.repeat(72)}…`)
  const list = () =>
    employeeMemoryRequest(undefined, employee, 'memory.list', { kind: 'fact', offset: 10, query: 'needle' })
  reply = { items: [record], total: 11, pageSize: 10, limit: 200 }
  assert.deepEqual(await list(), reply)
  assert.deepEqual(request.payload, { ...employee, action: 'memory.list', kind: 'fact', offset: 10, query: 'needle' })
  reply = { ...reply, limit: 0 }
  await assert.rejects(list(), { message: 'failed' })

  const save = () =>
    employeeMemoryRequest(undefined, employee, 'memory.save', { kind: 'fact', id: record.id, text: 'updated' })
  reply = { ...record, id: 'unexpected-id' }
  await assert.rejects(save(), { message: 'outcome_unknown' })
  reply = new Error('Network disconnected')
  await assert.rejects(save(), { message: 'outcome_unknown' })
  const remove = () =>
    employeeMemoryRequest(undefined, employee, 'memory.delete', { kind: 'fact', id: record.id, confirm: true })
  reply = { deleted: false }
  assert.deepEqual(await remove(), reply)
  assert.deepEqual(request.payload, {
    ...employee,
    action: 'memory.delete',
    kind: 'fact',
    id: record.id,
    confirm: true,
  })
  const configure = () => employeeMemoryRequest(undefined, employee, 'memory.config', { limit: 25, confirm: true })
  reply = { limit: 25 }
  assert.deepEqual(await configure(), reply)
  assert.deepEqual(request.payload, { ...employee, action: 'memory.config', limit: 25, confirm: true })
})

test('packaged web factory registers separate localized pages and Settings without Client runtime imports', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const web = pkg.dsh.client
  assert.equal(web.platform, 'web')
  assert.ok(web.inject.includes('@deepseek-ai/dsh-client-ui-settings-general'))
  const source = await readFile(new URL(`../${pkg.exports['./client']}`, import.meta.url), 'utf8')
  assert.doesNotMatch(source, /\b(?:outputMode|a2uiCharts)\b/)
  let module
  runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(value) {
          module = value
        },
      },
    },
  })
  assert.equal(module.id, pkg.name)
  const client = module.factory((module) => {
    assert.equal(module, 'react')
    return {
      createElement() {
        throw new Error('components must not render during registration')
      },
    }
  })
  const dictionaries = new Map()
  const entries = new Map()
  let locale = 'en'
  let injecting
  client.apply({
    effect: (setup) => setup(),
    locale: {
      register(ns, data) {
        dictionaries.set(ns, data)
      },
      bind: (ns) => (key) => dictionaries.get(ns)[locale][key],
    },
    slots: {
      inject(name, setup) {
        injecting = name
        setup()
      },
      register(options, component) {
        assert.equal(options.name, injecting)
        entries.set(`${options.name}:${options.id ?? options.key}`, { ...options, component })
        assert.equal(typeof component, 'function')
      },
    },
  })
  const section = entries.get('settings.section:dsh-dingtalk')
  assert.equal(section.id, 'dsh-dingtalk')
  assert.equal(section.label(), 'DingTalk')
  locale = 'zh'
  assert.equal(section.label(), '钉钉')
  assert.deepEqual(
    Object.keys(dictionaries.get(section.locale).zh).sort(),
    Object.keys(dictionaries.get(section.locale).en).sort(),
  )
  const nav = entries.get('sidebar.panellist:dsh-dingtalk')
  const main = entries.get('main:dsh-dingtalk')
  assert.equal(nav.id, 'dsh-dingtalk')
  assert.equal(main.key, nav.id)
  assert.equal(nav.locale, main.locale)
  assert.equal(nav.label(), '钉钉')
  locale = 'en'
  assert.equal(nav.label(), 'DingTalk')
  const connectedId = 'dsh-dingtalk-connected-employees'
  const connectedNav = entries.get(`sidebar.panellist:${connectedId}`)
  const connectedMain = entries.get(`main:${connectedId}`)
  assert.equal(connectedMain.key, connectedNav.id)
  assert.equal(connectedMain.locale, connectedNav.locale)
  assert.notEqual(connectedMain.component, main.component)
  assert.equal(connectedNav.label(), 'Connected employees')
  locale = 'zh'
  assert.equal(connectedNav.label(), '已连接的数字员工')
  assert.deepEqual(
    Object.keys(dictionaries.get(main.locale).zh).sort(),
    Object.keys(dictionaries.get(main.locale).en).sort(),
  )
})
