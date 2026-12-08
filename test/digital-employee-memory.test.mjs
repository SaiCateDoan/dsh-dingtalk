import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { DigitalEmployeeMemory } from '../lib/digital-employee-memory.js'
import { installEmployeeMemory } from '../lib/digital-employee-memory-tools.js'

async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'employee-memory-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  return { root, memory: new DigitalEmployeeMemory(root) }
}

test('global user memories remain one editable record, including across store instances', async (t) => {
  const { root, memory } = await fixture(t)
  const other = new DigitalEmployeeMemory(root)
  const id = 'dt-sender-1'
  const first = await memory.save('employee-a', 'user', { id, text: '喜欢合同摘要' })
  assert.deepEqual(await other.get('employee-b', 'user', id), first)
  await other.save('employee-b', 'user', { id, text: '喜欢简短合同摘要' })
  assert.equal((await memory.list('employee-a', 'user', '简短 摘要')).total, 1)
  assert.equal((await memory.get('employee-a', 'user', id)).createdAt, first.createdAt)
  assert.equal((await stat(path.join(root, 'memory', 'users.json'))).mode & 0o777, 0o600)
  assert.deepEqual(await other.delete('employee-a', 'user', id), { deleted: true })
  assert.equal(await memory.get('employee-b', 'user', id), undefined)
})

test('facts evict oldest in insertion order and never expose chat handles', async (t) => {
  const { root, memory } = await fixture(t)
  await memory.configure('employee-a', 2)
  const oldest = await memory.save('employee-a', 'fact', { text: 'a' }, 'chat-a')
  const next = await memory.save('employee-a', 'fact', { text: 'b' }, 'chat-b')
  await memory.save('employee-a', 'fact', { id: oldest.id, text: 'edited a' }, 'chat-a')
  const newest = await memory.save('employee-a', 'fact', { text: 'c' }, 'chat-a')
  assert.deepEqual((await memory.list('employee-a', 'fact')).items, [newest, next])
  assert.deepEqual((await memory.list('employee-a', 'fact', '', 0, 'chat-a')).items, [newest])
  assert.equal((await memory.list('employee-b', 'fact')).total, 0)
  await assert.rejects(
    memory.save('employee-a', 'fact', { id: next.id, text: 'wrong chat' }, 'chat-a'),
    /memory_not_found/,
  )
  await memory.configure('employee-a', 1)
  assert.deepEqual((await memory.list('employee-a', 'fact')).items, [newest])
  assert.equal(
    (await stat(path.join(root, 'digital-employees', 'employee-a', 'memory', 'fact.json'))).mode & 0o777,
    0o600,
  )
})

test('simultaneous changes across store instances do not drop facts', async (t) => {
  const { root, memory } = await fixture(t)
  await Promise.all(
    Array.from({ length: 13 }, (_, i) =>
      new DigitalEmployeeMemory(root).save('employee-a', 'fact', { text: `fact ${i}` }),
    ),
  )
  const page = await memory.list('employee-a', 'fact', 'fact', 10)
  assert.equal(page.total, 13)
  assert.equal(page.items.length, 3)
  const disk = JSON.parse(
    await readFile(path.join(root, 'digital-employees', 'employee-a', 'memory', 'fact.json'), 'utf8'),
  )
  assert.equal(new Set(disk.items.map((item) => item.id)).size, 13)
})

test('employee tool checks live sender and supervisor; business skill rereads edits and is disposed', async (t) => {
  const { memory } = await fixture(t)
  let tool,
    provider,
    sender,
    invalidations = 0
  const agent = {
    ctx: {
      tools: {
        register(definition) {
          tool = definition
          return () => {
            tool = undefined
          }
        },
      },
      skills: {
        registerProvider(create) {
          provider = create({
            invalidate: () => {
              invalidations++
            },
          })
          return () => {
            provider = undefined
          }
        },
      },
    },
  }
  const install = (canEditWorkflow) =>
    installEmployeeMemory({
      agent,
      agentUuid: 'employee-a',
      memory,
      currentUserId: () => sender,
      factScope: 'chat-a',
      canEditWorkflow,
    })
  const call = (args) => tool.execute(args, { signal: new AbortController().signal })
  let release = install(false)
  assert.deepEqual(await call({ kind: 'user', action: 'read' }), { error: 'no_active_dingtalk_sender' })
  sender = 'dt-sender-1'
  assert.deepEqual(await call({ kind: 'user', action: 'save', id: 'dt-another', text: 'x' }), {
    error: 'sender_mismatch',
  })
  assert.deepEqual(await call({ kind: 'business', action: 'save', title: '审批', text: 'x' }), {
    error: 'workflow_write_requires_operator_direct_chat',
  })
  release()
  release = install(true)
  const saved = await call({ kind: 'business', action: 'save', title: '审批', text: '先核对材料' })
  const [entry] = await provider.list()
  assert.equal(entry.name, saved.skill)
  assert.match((await provider.get(entry)).content, /先核对材料/)
  await call({ kind: 'business', action: 'save', id: saved.item.id, title: '审批', text: '请复核文档' })
  assert.equal(invalidations, 2)
  assert.match((await provider.get(entry)).content, /请复核文档/)
  assert.equal((await memory.workflows('employee-b')).length, 0)
  release()
  assert.equal(tool, undefined)
  assert.equal(provider, undefined)
})
