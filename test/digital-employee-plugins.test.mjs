import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { DigitalEmployeePlugins } from '../lib/digital-employee-plugins.js'

const first = { agentUuid: 'first', dwsProfile: 'corp:first', bindingRevision: 3 }
const second = { agentUuid: 'second', dwsProfile: 'corp:second', bindingRevision: 3 }

async function fixture(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'dsh-employee-plugins-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const registry = new DigitalEmployeePlugins(directory)
  const trace = []
  const register = (id) =>
    registry.register({
      id,
      plugin: {
        apply(ctx, config) {
          ctx.effect(() => {
            trace.push(`on:${config}`)
            return () => {
              trace.push(`off:${config}`)
            }
          })
        },
      },
      config: id,
    })
  const host = new Context()
  const alice = await host.plugin(() => {})
  const bob = await host.plugin(() => {})
  t.after(() => host.fiber.dispose())
  return { directory, registry, trace, register, alice: alice.ctx, bob: bob.ctx }
}

test('two employees get independent Cordis task leases; a save applies on the next task, including a reused Agent', async (t) => {
  const { registry, trace, register, alice, bob } = await fixture(t)
  register('reports')
  register('calendar')
  await (
    await registry.mount(first, alice)
  )()
  assert.deepEqual(trace, [])
  registry.set(first, ['reports'])
  registry.set(second, ['calendar'])
  const releaseA = await registry.mount(first, alice)
  const releaseB = await registry.mount(second, bob)
  registry.set(first, ['calendar'])
  assert.deepEqual(trace, ['on:reports', 'on:calendar'])
  await releaseA()
  assert.deepEqual(trace, ['on:reports', 'on:calendar', 'off:reports'])
  await releaseB()
  await (
    await registry.mount(first, alice)
  )()
  assert.deepEqual(trace, ['on:reports', 'on:calendar', 'off:reports', 'off:calendar', 'on:calendar', 'off:calendar'])
})

test('assignment persists for the exact binding only; replaced or removed catalog entries do not leak', async (t) => {
  const { directory, registry, register } = await fixture(t)
  register('reports')
  registry.set(first, ['reports'])
  const reloaded = new DigitalEmployeePlugins(directory)
  const entry = { id: 'reports', plugin: () => {} }
  const unregister = reloaded.register(entry)
  assert.equal(reloaded.list(first)[0].enabled, true)
  assert.equal(reloaded.list(second)[0].enabled, false)
  assert.equal(reloaded.list({ ...first, bindingRevision: 4 })[0].enabled, false)
  assert.equal(reloaded.list({ ...first, dwsProfile: 'other:first' })[0].enabled, false)
  assert.throws(() => reloaded.set(first, ['missing']), /invalid_employee_plugins/)
  unregister()
  assert.deepEqual(reloaded.list(first), [])
  reloaded.register(entry)
  unregister()
  assert.equal(reloaded.list(first)[0].enabled, true)
  reloaded.set(first, [])
  assert.equal(reloaded.list(first)[0].enabled, false)
})

test('failed capability activation cleans up the plugins that already mounted', async (t) => {
  const { registry, trace, register, alice } = await fixture(t)
  register('reports')
  registry.register({ id: 'unavailable', plugin: { inject: ['missingFixtureService'], apply() {} } })
  registry.set(first, ['reports', 'unavailable'])
  await assert.rejects(registry.mount(first, alice), /employee_plugin_unavailable/)
  assert.deepEqual(trace, ['on:reports', 'off:reports'])
})
