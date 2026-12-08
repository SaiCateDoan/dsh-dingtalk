import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { createDwsConsoleHandler, dwsEmployeePath } from '../lib/dws-console.js'
import { DigitalEmployeeMemory } from '../lib/digital-employee-memory.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'employee-memory-console-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const memory = new DigitalEmployeeMemory(root)
  const profiles = ['corp:supervisor', 'corp:viewer']
  const items = [
    {
      agentUuid: 'agent-a',
      channel: 'dsh',
      dwsProfile: 'corp:employee',
      bindingState: 'bound',
      runtimeState: 'running',
    },
    { agentUuid: 'agent-b', channel: 'dsh', dwsProfile: 'corp:employee', bindingState: 'unbound' },
    { agentUuid: 'agent-c', channel: 'other', dwsProfile: 'corp:employee', bindingState: 'bound' },
  ]
  const calls = []
  const handle = createDwsConsoleHandler(
    async (args) => {
      calls.push(args)
      if (args[0] === 'profile')
        return {
          success: true,
          profiles: profiles.map((profile) => ({ profile, corpId: 'corp', userId: profile.split(':')[1] })),
        }
      if (args[1] === 'connect') return { ok: true, data: { items } }
      if (args[1] === 'manage')
        return {
          success: true,
          data: {
            agentUuid: 'agent-a',
            type: 'local_agent',
            snapshot: 'published',
            supervisorUserId: 'supervisor',
            name: '示例员工',
            internal: 'not returned',
          },
        }
      assert.fail('unexpected CLI action')
    },
    undefined,
    undefined,
    memory,
  )
  const post = (action, fields = {}) =>
    handle(
      new Request(`https://fixture.invalid${dwsEmployeePath}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          action === 'listConnected'
            ? { action, ...fields }
            : { action, profile: 'corp:supervisor', agentUuid: 'agent-a', ...fields },
        ),
      }),
    )
  return { post, calls, memory }
}

test('connected roster contains only verified DSH bindings and projects safe fields', async (t) => {
  const { post, calls } = await fixture(t)
  const result = await post('listConnected')
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), {
    employees: [{ agentUuid: 'agent-a', profile: 'corp:supervisor', name: '示例员工', status: 'running' }],
  })
  assert.deepEqual(calls[0], ['dingtalk-tag', 'connect', 'list'])
  assert.ok(calls.every((args) => !args.includes('--agent-uuid=agent-b')))
})

test('memory console checks owner binding, validates payload and shares data with runtime', async (t) => {
  const { post, memory } = await fixture(t)
  assert.equal((await post('memory.list', { kind: 'user', profile: 'corp:viewer' })).status, 409)
  assert.equal((await post('memory.save', { kind: 'fact', text: 'example', scope: 'fake' })).status, 400)
  assert.equal((await post('memory.config', { kind: 'fact', limit: 3, confirm: true })).status, 400)
  assert.equal((await post('memory.config', { limit: 3 })).status, 400)
  assert.deepEqual(await (await post('memory.config', { limit: 3, confirm: true })).json(), { limit: 3 })
  const fact = await memory.save('agent-a', 'fact', { text: '会议改期' }, 'hidden-scope')
  const response = await post('memory.list', { kind: 'fact', query: '会议' })
  assert.deepEqual(await response.json(), { items: [fact], total: 1, pageSize: 10, limit: 3 })
  const saved = await (await post('memory.save', { kind: 'fact', id: fact.id, text: '会议改到下午' })).json()
  assert.equal(saved.text, '会议改到下午')
  assert.equal((await memory.list('agent-a', 'fact', '', 0, 'hidden-scope')).items[0].text, saved.text)
  assert.equal((await post('memory.delete', { kind: 'fact', id: fact.id })).status, 400)
  assert.deepEqual(await (await post('memory.delete', { kind: 'fact', id: fact.id, confirm: true })).json(), {
    deleted: true,
  })
})
