import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, rm, symlink, truncate, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { employeeContinuation, employeeContinuationDigest } from '../lib/digital-employee-session-recovery.js'

const employee = 'test-employee'
const bound = 'bound-session'
const startTime = Date.parse('2026-12-07T09:02:51.894Z')
const endTime = Date.parse('2026-12-07T09:03:03.512Z')
const duration = endTime - startTime
const error = (failure) => {
  assert.equal(failure.message, 'employee_session_history_unverified')
  assert.equal(failure.cause, undefined)
  return true
}
const human = (id = 'ding-1') => ({ id, role: 'user', source: { kind: 'user' }, content: [] })
const event = (seq, type, time, data) => ({ seq, type, time: startTime + time, data })

function turn(seq = 0, offset = 0, number = 1, input = human()) {
  return [
    event(seq, 'agent/inbox/spliced', offset + 3, { target: 'next-turn', inserted: [input] }),
    event(seq + 1, 'turn/start', offset + 4, { turn: number }),
    event(seq + 2, 'agent/inbox/spliced', offset + 5, { target: 'next-turn', inserted: [], removedCount: 1 }),
    event(seq + 3, 'user/message', offset + 6, input),
    event(seq + 4, 'user/message', offset + 7, { source: { kind: 'runtime-context', form: 'snapshot' } }),
    event(seq + 5, 'assistant/message', offset + 8, {}),
    event(seq + 6, 'turn/end', offset + duration - 1, { turn: number, reason: { kind: 'completed' } }),
  ]
}

function auditPair(sessionId = bound, eventId = 'task-1', offset = 0) {
  return [
    {
      timestamp: new Date(startTime + offset).toISOString(),
      eventId,
      sessionId,
      operationType: 'task_start',
      status: 'started',
    },
    {
      timestamp: new Date(endTime + offset).toISOString(),
      eventId,
      sessionId,
      operationType: 'task_end',
      status: 'completed',
    },
  ]
}

async function fixture(t, rows = auditPair()) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'dsh-recovery-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = path.join(root, 'audit')
  await mkdir(directory, { mode: 0o700 })
  const file = path.join(directory, `${employee}.jsonl`)
  await writeFile(file, rows.map((row) => JSON.stringify(row) + '\n').join(''), { mode: 0o600 })
  return { root, directory, file }
}

function observe(events, overrides = {}) {
  const calls = { observed: 0, disposed: 0 }
  const query = {
    async observeSession(id, options) {
      assert.deepEqual([id, options], [bound, { projectionMode: 'none' }])
      calls.observed++
      return {
        header: { id },
        events,
        inheritedEventCount: 0,
        [Symbol.dispose]() {
          calls.disposed++
        },
        ...overrides,
      }
    },
  }
  return { query, calls }
}

test('copies the inclusive last audited turn, without its Web resume marker or Web tail', async (t) => {
  const { root } = await fixture(t, [...auditPair(), ...auditPair(bound, 'task-2', 20_000)])
  const prefix = [...turn(), ...turn(7, 20_000, 2, human('ding-2'))]
  const { query, calls } = observe([
    ...prefix,
    event(14, 'session/end-seed', 40_000, {}),
    event(15, 'agent/inbox/spliced', 40_001, { inserted: [human('web')] }),
    event(16, 'turn/start', 40_002, { turn: 3 }),
  ])
  assert.deepEqual(await employeeContinuation(query, root, employee, bound), {
    seed: prefix,
    inheritedEventCount: prefix.length,
  })
  assert.deepEqual(calls, { observed: 1, disposed: 1 })
})

test('rejects unproven input even before an otherwise eligible completed turn', async (t) => {
  const { root } = await fixture(t)
  const prefix = turn(1)
  const { query, calls } = observe([event(0, 'user/message', -1, human('web')), ...prefix])
  await assert.rejects(employeeContinuation(query, root, employee, bound), error)
  assert.equal(calls.disposed, 1)
})

test('checks exact source and rpcId, correlates admission by ID, and rejects extra in-window prompts', async (t) => {
  const { root } = await fixture(t)
  for (const mutate of [
    (events) => {
      events[0].data.inserted[0] = { ...human(), rpcId: null }
    },
    (events) => {
      events[0].data.inserted[0] = { ...human(), source: { kind: 'user', rpcId: null } }
    },
    (events) => {
      events[0].data.inserted[0] = { ...human(), source: { kind: 'user', lane: 'unknown' } }
    },
    (events) => {
      events[0].data.inserted[0] = { ...human(), source: { kind: 'time-context' } }
    },
    (events) => {
      events[0].data.inserted.push(human('web'))
    },
    (events) => {
      events[0].data.inserted = []
    },
    (events) => {
      events[3].data = human('web')
    },
    (events) => {
      events[3].data = { ...human(), rpcId: 'rpc' }
    },
    (events) => {
      events[4].data = { source: { kind: 'unrecognized' } }
    },
    (events) => {
      events[6].data.reason.kind = 'interrupted'
    },
    (events) => {
      events[6].data.turn = 2
    },
  ]) {
    const events = turn()
    mutate(events)
    const { query, calls } = observe(events)
    await assert.rejects(employeeContinuation(query, root, employee, bound), error)
    assert.equal(calls.disposed, 1)
  }
})

test('requires exact completed audit pairs for the bound session and rejects ambiguity', async (t) => {
  for (const rows of [
    auditPair('elsewhere'),
    [auditPair()[0]],
    [auditPair()[1], auditPair()[0]],
    [auditPair()[0], { ...auditPair()[1], eventId: 'unrelated' }],
    [auditPair()[0], { ...auditPair()[1], status: 'failed' }],
    [auditPair()[0], auditPair('elsewhere')[1]],
    [auditPair()[0], ...auditPair(bound, 'task-2', 2)],
  ]) {
    const { root } = await fixture(t, rows)
    const { query } = observe(turn())
    await assert.rejects(employeeContinuation(query, root, employee, bound), error)
  }
})

test('requires private, complete, bounded JSONL and avoids symbolic links', async (t) => {
  const { query } = observe(turn())
  const { root, file, directory } = await fixture(t)
  await assert.rejects(employeeContinuation(query, root, '../test-employee', bound), error)
  if (process.platform !== 'win32') {
    await chmod(directory, 0o755)
    await assert.rejects(employeeContinuation(query, root, employee, bound), error)
    await chmod(directory, 0o700)
    await chmod(file, 0o644)
    await assert.rejects(employeeContinuation(query, root, employee, bound), error)
    await chmod(file, 0o600)
  }
  await truncate(file, 5 * 1024 * 1024)
  await assert.rejects(employeeContinuation(query, root, employee, bound), error)
  await writeFile(file, JSON.stringify(auditPair()[0]))
  await assert.rejects(employeeContinuation(query, root, employee, bound), error)
  if (process.platform !== 'win32') {
    await rm(file)
    const target = path.join(root, 'target.jsonl')
    await writeFile(
      target,
      auditPair()
        .map((row) => JSON.stringify(row) + '\n')
        .join(''),
      { mode: 0o600 },
    )
    await symlink(target, file)
    await assert.rejects(employeeContinuation(query, root, employee, bound), error)
  }
})

test('masks observer and disposal errors and disposes an observation for the wrong session', async (t) => {
  const { root } = await fixture(t)
  await assert.rejects(employeeContinuation(undefined, root, employee, bound), error)
  await assert.rejects(
    employeeContinuation(
      {
        async observeSession() {
          throw Error('private')
        },
      },
      root,
      employee,
      bound,
    ),
    error,
  )
  const wrong = observe(turn(), { header: { id: 'wrong' } })
  await assert.rejects(employeeContinuation(wrong.query, root, employee, bound), error)
  assert.equal(wrong.calls.disposed, 1)
  const badDispose = observe(turn(), {
    [Symbol.dispose]() {
      throw Error('private')
    },
  })
  await assert.rejects(employeeContinuation(badDispose.query, root, employee, bound), error)
})

test('allows re-fork only with an exact bound-prefix witness and an own completed turn', async (t) => {
  const inherited = turn()
  inherited[0].surface = { nested: { z: 2, a: 1 } }
  const witness = {
    sessionId: bound,
    status: 'verified',
    operationType: 'session_continuation',
    traceId: employeeContinuationDigest(inherited),
  }
  const checkpoint = await fixture(t, [witness, ...auditPair(bound, 'task-3', 20_000)])
  const unwitnessed = await fixture(t, auditPair(bound, 'task-3', 20_000))
  const marker = event(7, 'session/end-seed', 18_000, { inherited: true })
  const prefix = [...inherited, marker, ...turn(8, 20_000, 2, human('ding-2'))]
  inherited[0].surface.nested = { a: 1, z: 2 }
  const fork = observe(prefix, { inheritedEventCount: inherited.length })
  assert.deepEqual(await employeeContinuation(fork.query, checkpoint.root, employee, bound), {
    seed: prefix,
    inheritedEventCount: prefix.length,
  })
  await assert.rejects(employeeContinuation(fork.query, unwitnessed.root, employee, bound), error)
  const noOwn = observe([...inherited, marker], { inheritedEventCount: inherited.length })
  await assert.rejects(employeeContinuation(noOwn.query, checkpoint.root, employee, bound), error)
  inherited[0].surface.nested.a++
  await assert.rejects(employeeContinuation(fork.query, checkpoint.root, employee, bound), error)
})
