import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createDwsConsoleHandler,
  dwsAccountsPath,
  dwsAuthStatusPath,
  dwsEmployeePath,
  dwsStatusPath,
  registerDwsConsole,
} from '../lib/dws-console.js'

const profile = 'corp:owner'
const agentUuid = 'employee-1'
const sensitive = 'never-display-fixture-value'
const profiles = {
  success: true,
  profiles: [
    {
      profile,
      corpId: 'corp',
      userId: 'owner',
      corpName: '示例公司',
      userName: '主管',
      isCurrent: true,
      clientSecret: sensitive,
    },
    {
      profile: 'corp:other',
      corpId: 'corp',
      userId: 'other',
      userName: `refreshToken=${sensitive}`,
      clientId: sensitive,
    },
    { profile: 'corp:name', corpId: 'corp', userId: 'not-name' },
  ],
}

function req(pathname, body, init = {}) {
  return new Request(
    `https://example.invalid${pathname}`,
    body === undefined
      ? init
      : {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
          ...init,
        },
  )
}
function employee(action, more) {
  return req(dwsEmployeePath, { action, profile, ...more })
}
function fake(handler) {
  const calls = []
  const fetch = createDwsConsoleHandler(async (args, signal) => {
    signal.throwIfAborted()
    calls.push([...args])
    if (args.join(' ') === 'profile list') return profiles
    return handler(args, signal)
  })
  return { calls, fetch }
}

async function check(response, status, data) {
  assert.equal(response.status, status)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(await response.json(), data)
}

test('only mounts exact scoped Connection fetch routes with correct body modes', () => {
  const routes = []
  const effects = []
  const ctx = {
    fiber: { entry: {} },
    inject(services, install) {
      assert.deepEqual(services, ['connection'])
      install({
        connection: { fetch: { register: (route) => routes.push(route) } },
        effect: (effect) => effects.push(effect()),
      })
    },
  }
  registerDwsConsole({ inject: () => assert.fail('unmounted context must not inject') })
  registerDwsConsole(ctx)
  assert.deepEqual(
    routes.map(({ path, methods, requestBody }) => [path, methods, requestBody]),
    [
      [dwsStatusPath, ['GET'], 'buffered'],
      [dwsAccountsPath, ['GET'], 'buffered'],
      [dwsAuthStatusPath, ['POST'], 'streaming'],
      [dwsEmployeePath, ['POST'], 'streaming'],
    ],
  )
  assert.equal(effects.length, 1)
  effects[0]()
})

test('read-only version, default auth, account list, and explicit profile auth project safe fields only', async () => {
  const { calls, fetch } = fake((args) => {
    if (args[0] === 'version') return { version: 'v1.0.71', internal: sensitive }
    return {
      success: true,
      authenticated: true,
      corp_id: 'corp',
      user_id: 'owner',
      token_valid: true,
      refresh_token_valid: true,
      expires_at: '2026-12-07T17:00:00+08:00',
      refresh_expires_at: sensitive,
      access_token: sensitive,
      scopes: [sensitive],
    }
  })
  await check(await fetch(req(dwsStatusPath)), 200, { installed: true, version: 'v1.0.71', authenticated: true })
  await check(await fetch(req(dwsAccountsPath)), 200, {
    accounts: [{ profile, corpName: '示例公司', userName: '主管', current: true }, { profile: 'corp:other' }],
  })
  await check(await fetch(req(dwsAuthStatusPath, { profile })), 200, {
    profile,
    authenticated: true,
    tokenValid: true,
    refreshTokenValid: true,
    expiresAt: '2026-12-07T17:00:00+08:00',
  })
  assert.deepEqual(calls, [
    ['version'],
    ['auth', 'status', '--readonly'],
    ['profile', 'list'],
    ['profile', 'list'],
    ['auth', 'status', '--readonly', `--profile=${profile}`],
  ])
  await check(await fetch(req(dwsAuthStatusPath, { profile: 'corp:other' })), 502, { error: 'failed' })
})

test('list uses the chosen account without switching global profile; strips unexpected nested fields', async () => {
  const { calls, fetch } = fake(() => ({
    success: true,
    data: [
      {
        agentUuid,
        type: 'local_agent',
        name: '值班助手',
        description: '处理问题',
        status: 'dev',
        token: sensitive,
        avatarUrl: `https://example.invalid/${sensitive}`,
      },
      { agentUuid: 'employee-2', description: `https://example.invalid/?access_token=${sensitive}`, status: sensitive },
    ],
  }))
  await check(await fetch(employee('list', { page: 2, pageSize: 2, profile: 'corp:other' })), 200, {
    employees: [
      { agentUuid, name: '值班助手', description: '处理问题', type: 'local_agent', status: 'dev' },
      { agentUuid: 'employee-2' },
    ],
    hasMore: true,
  })
  assert.deepEqual(calls, [
    ['profile', 'list'],
    ['dingtalk-tag', 'manage', 'list', '--type=local_agent', '--page=2', '--page-size=2', '--profile=corp:other'],
  ])
  await check(await fetch(employee('list', { profile: 'corp:missing' })), 409, { error: 'profile_not_found' })
  assert.equal(calls.length, 3)
})

test('rejects off-contract routes, bodies, flags, and implicit confirmation before invoking DWS', async () => {
  const { calls, fetch } = fake(() => assert.fail('must not run'))
  for (const input of [
    req(dwsEmployeePath),
    req(`${dwsAccountsPath}?profile=corp:name`),
    req('/not-here'),
    req(dwsEmployeePath, {}, { headers: { 'content-type': 'text/plain' } }),
    new Request(`https://example.invalid${dwsEmployeePath}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    }),
    employee('delete', { agentUuid, confirm: true }),
    employee('restart', { agentUuid, channel: 'custom', confirm: true }),
    employee('list', { profile: 'corp:owner,corp:other' }),
    employee('list', { profile: 'corp:owner\n' }),
    employee('list', { profile: 'corp' }),
    employee('list', { page: 0 }),
    employee('list', { pageSize: 101 }),
    employee('list', { pageSize: '20' }),
    employee('stop', { agentUuid: '--help', confirm: true }),
    employee('connect', { agentUuid, channel: 'custom', agentCmd: 'fixture', confirm: true }),
    employee('create', { name: 'bad\u0000name', description: 'example', confirm: true }),
    employee('create', { name: '员'.repeat(31), description: 'example', confirm: true }),
    employee('create', { name: '员', description: 'example', confirm: true, avatarUrl: '/some/local/file' }),
    employee('visibility', { agentUuid, visibility: 'ALL', userIds: ['user'], confirm: true }),
    employee('visibility', { agentUuid, visibility: 'PARTIAL', confirm: true }),
    employee('visibility', { agentUuid, visibility: 'PARTIAL', userIds: ['user,other'], confirm: true }),
    employee('status', { agentUuid, confirm: true }),
    req(dwsAuthStatusPath, { profile, authCode: sensitive }),
  ]) {
    const response = await fetch(input)
    assert.ok(response.status >= 400)
    assert.deepEqual(await response.json(), { error: 'invalid' })
  }
  await check(
    await fetch(employee('create', { name: '助手', description: 'example'.repeat(5000), confirm: true })),
    413,
    { error: 'invalid' },
  )
  for (const request of [
    employee('create', { name: '助手', description: 'example' }),
    employee('visibility', { agentUuid, visibility: 'ALL', confirm: 'true' }),
    employee('publish', { agentUuid }),
    employee('connect', { agentUuid }),
    employee('stop', { agentUuid }),
  ])
    await check(await fetch(request), 400, { error: 'confirmation_required' })
  assert.deepEqual(calls, [])
})

test('mutations require a valid dry run and execute only the leaf argv allowed by DWS schema', async () => {
  const { calls, fetch } = fake((args) => {
    if (args.includes('--dry-run')) return { dry_run: true, executed: false, arguments: { token: sensitive } }
    if (args[2] === 'create') return { success: true, data: { agentUuid, authCode: sensitive } }
    if (args[1] === 'connect')
      return {
        ok: true,
        outcome: 'success',
        data: {
          agentUuid,
          channel: 'dsh',
          restartRequired: true,
          runtimeState: 'unknown',
          dwsProfile: sensitive,
          deviceId: sensitive,
        },
      }
    return { success: true, data: { agentUuid, status: 'online', raw: sensitive } }
  })
  await check(await fetch(employee('create', { name: '--help', description: '示例', confirm: true })), 200, {
    agentUuid,
  })
  await check(
    await fetch(
      employee('visibility', {
        agentUuid,
        visibility: 'PARTIAL',
        userIds: ['user-1'],
        deptIds: ['100'],
        confirm: true,
      }),
    ),
    200,
    { agentUuid, status: 'online' },
  )
  await check(await fetch(employee('publish', { agentUuid, confirm: true })), 200, { agentUuid, status: 'online' })
  await check(await fetch(employee('connect', { agentUuid, confirm: true })), 200, {
    agentUuid,
    status: 'registered',
    restartRequired: true,
  })
  for (const [i, [leaf, flags, yes]] of [
    [['manage', 'create'], ['--type=local_agent', '--name=--help', '--description=示例'], false],
    [
      ['manage', 'set-visibility'],
      [`--agent-uuid=${agentUuid}`, '--visibility=PARTIAL', '--user-ids=user-1', '--dept-ids=100'],
      true,
    ],
    [['manage', 'publish'], [`--agent-uuid=${agentUuid}`], true],
    [['connect'], ['--channel=dsh', `--agent-uuid=${agentUuid}`], true],
  ].entries()) {
    const base = ['dingtalk-tag', ...leaf, ...flags, `--profile=${profile}`]
    assert.deepEqual(calls.slice(i * 3, i * 3 + 3), [
      ['profile', 'list'],
      [...base, '--dry-run'],
      yes ? [...base, '--yes'] : base,
    ])
  }
})

test('status and stop only address matching DSH bindings, and stop verifies supervisor ownership', async () => {
  const binding = { agentUuid, channel: 'dsh', dwsProfile: 'corp:employee-slot', runtimeBindingId: sensitive }
  let items = [binding]
  let supervisorUserId = 'owner'
  const { calls, fetch } = fake((args) => {
    if (args[2] === 'list') return { ok: true, outcome: 'success', data: { items } }
    if (args[2] === 'detail')
      return { success: true, data: { agentUuid, supervisorUserId, type: 'local_agent', snapshot: 'published' } }
    if (args.includes('--dry-run')) return { ok: true, outcome: 'success', dry_run: true, data: { executed: false } }
    return {
      ok: true,
      outcome: 'success',
      data: { ...binding, runtimeState: args[2] === 'stop' ? 'stopped' : 'running', status: sensitive },
    }
  })
  await check(await fetch(employee('status', { agentUuid })), 200, { agentUuid, status: 'running' })
  await check(await fetch(employee('stop', { agentUuid, confirm: true })), 200, { agentUuid, status: 'stopped' })
  assert.deepEqual(calls.slice(3), [
    ['profile', 'list'],
    ['dingtalk-tag', 'connect', 'list', `--profile=${profile}`],
    ['dingtalk-tag', 'manage', 'detail', '--snapshot=published', `--agent-uuid=${agentUuid}`, `--profile=${profile}`],
    ['dingtalk-tag', 'connect', 'stop', `--agent-uuid=${agentUuid}`, `--profile=${profile}`, '--dry-run'],
    ['dingtalk-tag', 'connect', 'stop', `--agent-uuid=${agentUuid}`, `--profile=${profile}`],
  ])
  for (const invalid of [
    [],
    [binding, binding],
    [{ ...binding, channel: 'codex' }],
    [{ ...binding, dwsProfile: 'other:employee-slot' }],
  ]) {
    items = invalid
    await check(await fetch(employee('stop', { agentUuid, confirm: true })), 409, { error: 'not_bound' })
    assert.equal(calls.at(-1)[2], 'list')
  }
  items = []
  await check(await fetch(employee('status', { agentUuid })), 200, { agentUuid, status: 'unbound' })
  assert.equal(calls.at(-1)[2], 'list')
  items = [{ ...binding, channel: 'codex' }]
  await check(await fetch(employee('status', { agentUuid })), 409, { error: 'not_bound' })
  items = [binding]
  await check(await fetch(employee('restart', { agentUuid })), 400, { error: 'confirmation_required' })
  await check(await fetch(employee('restart', { agentUuid, confirm: true })), 200, { agentUuid, status: 'running' })
  assert.deepEqual(
    calls.slice(-3).map((args) => args[2]),
    ['detail', 'restart', 'restart'],
  )
  assert.equal(calls.at(-2).at(-1), '--dry-run')
  assert.ok(!calls.at(-1).includes('--yes'))
  supervisorUserId = 'other'
  await check(await fetch(employee('stop', { agentUuid, confirm: true })), 409, { error: 'not_bound' })
  assert.equal(calls.at(-1)[2], 'detail')
})

test('restart reports the known lease rejection without retrying or forwarding CLI errors', async () => {
  const message = '旧宿主实例未精确确认释放，保留隔离标记'
  let failure = { ok: false, error: { type: 'internal', message, detail: sensitive } }
  const { calls, fetch } = fake((args) => {
    if (args[2] === 'list') {
      return { ok: true, data: { items: [{ agentUuid, channel: 'dsh', dwsProfile: 'corp:employee-slot' }] } }
    }
    if (args[2] === 'detail') {
      return {
        success: true,
        data: { agentUuid, supervisorUserId: 'owner', type: 'local_agent', snapshot: 'published' },
      }
    }
    if (args.includes('--dry-run')) return { ok: true, dry_run: true }
    return failure
  })
  const restart = () => fetch(employee('restart', { agentUuid, confirm: true }))
  await check(await restart(), 409, { error: 'previous_host_release_unconfirmed' })
  assert.deepEqual(
    calls.slice(1).map((args) => args[2]),
    ['list', 'detail', 'restart', 'restart'],
  )
  for (const error of [
    { type: 'internal', message: `${message}: ${sensitive}` },
    { type: 'network', message },
  ]) {
    failure = { ok: false, error }
    await check(await restart(), 502, { error: 'outcome_unknown' })
  }
})

test('failed previews and DWS command errors never leak raw JSON or run a later write', async () => {
  for (const preview of [
    undefined,
    {},
    { ok: false, error: { message: sensitive }, dry_run: true },
    { success: true, executed: true },
  ]) {
    const { calls, fetch } = fake(() => preview)
    await check(await fetch(employee('publish', { agentUuid, confirm: true })), 502, { error: 'failed' })
    assert.equal(calls.length, 2)
    assert.equal(calls.at(-1).at(-1), '--dry-run')
  }
  const { fetch } = fake(() => {
    throw new Error(sensitive)
  })
  await check(await fetch(req(dwsStatusPath)), 502, { error: 'failed' })
})

test('draft audience returns only counts; post-submission failures return outcome_unknown', async () => {
  const { calls, fetch } = fake((args) => {
    if (args[2] === 'detail')
      return {
        success: true,
        data: {
          agentUuid,
          snapshot: 'draft',
          visibility: 'PARTIAL',
          staffIds: [sensitive],
          deptIds: [],
          prompt: sensitive,
        },
      }
    if (args.includes('--dry-run')) return { dry_run: true, executed: false }
    throw new Error(sensitive)
  })
  await check(await fetch(employee('audience', { agentUuid })), 200, {
    agentUuid,
    visibility: 'PARTIAL',
    userCount: 1,
    deptCount: 0,
  })
  assert.deepEqual(calls.at(-1), [
    'dingtalk-tag',
    'manage',
    'detail',
    '--snapshot=draft',
    `--agent-uuid=${agentUuid}`,
    `--profile=${profile}`,
  ])
  await check(await fetch(employee('publish', { agentUuid, confirm: true })), 502, { error: 'outcome_unknown' })
})

test('writes are rejected while one is in flight, and an aborted preview cannot execute', async () => {
  let previewStarted
  const started = new Promise((resolve) => {
    previewStarted = resolve
  })
  let finishPreview
  const preview = new Promise((resolve) => {
    finishPreview = resolve
  })
  const { calls, fetch } = fake(() => {
    previewStarted()
    return preview
  })
  const ctrl = new AbortController()
  const first = fetch(
    req(dwsEmployeePath, { action: 'publish', profile, agentUuid, confirm: true }, { signal: ctrl.signal }),
  )
  await started
  await check(await fetch(employee('publish', { agentUuid, confirm: true })), 409, { error: 'busy' })
  ctrl.abort()
  finishPreview({ dry_run: true })
  await check(await first, 502, { error: 'failed' })
  assert.equal(calls.length, 2)
})
