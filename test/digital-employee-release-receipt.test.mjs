import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { employeeReleaseReceipts } from '../lib/digital-employee-release-receipt.js'

test(
  'only an exact persisted stop receipt can reconcile the DWS guard',
  { skip: process.platform === 'win32' },
  async (t) => {
    const root = await mkdtemp(path.join(tmpdir(), 'employee-receipt-'))
    t.after(() => rm(root, { recursive: true, force: true }))
    const state = path.join(root, 'state')
    const config = path.join(root, 'dws')
    const identity = { agentUuid: 'employee', dwsProfile: 'corp:user', bindingRevision: 1 }
    const id = randomUUID()
    const digest = createHash('sha256').update(identity.dwsProfile).digest('hex')
    const guard = path.join(config, 'digital-employees', `employee-${digest}`, 'lease-guard.json')
    await mkdir(path.dirname(guard), { recursive: true, mode: 0o700 })
    const saveGuard = (instance) =>
      writeFile(guard, JSON.stringify({ ...identity, runtimeInstanceId: instance }), { mode: 0o600 })
    await saveGuard(id)
    const receipts = employeeReleaseReceipts(state, config)
    assert.equal(receipts.matching(identity), undefined, 'a legacy guard is not proof')
    assert.throws(() => receipts.record(identity, randomUUID()), /lease_guard_mismatch/)
    receipts.record(identity, id)
    const restarted = employeeReleaseReceipts(state, config)
    assert.equal(restarted.matching(identity), id)
    assert.equal(restarted.matching({ ...identity, bindingRevision: 2 }), undefined)
    assert.equal(restarted.matching({ ...identity, agentUuid: 'another' }), undefined)
    await saveGuard(randomUUID())
    assert.equal(restarted.matching(identity), undefined, 'a newer guard is never cleared by an old receipt')
    await saveGuard(id)
    await chmod(guard, 0o644)
    assert.equal(restarted.matching(identity), undefined, 'unsafe file permissions do not prove release')
  },
)
