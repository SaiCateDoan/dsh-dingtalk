import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, openSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { atomicPrivateJsonWrite } from './digital-employee-ledger.js'
import type { EmployeeIdentity } from './digital-employee-lifecycle.js'
import { resolveStateDir } from './paths.js'

const instancePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u

function readPrivateJson(file: string): Record<string, unknown> {
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const s = fstatSync(fd)
    if (!s.isFile() || s.uid !== process.getuid?.() || s.mode & 0o077 || s.size > 8192) throw Error('unsafe_receipt')
    const raw = JSON.parse(readFileSync(fd, 'utf8'))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('invalid_receipt')
    return raw
  } finally {
    closeSync(fd)
  }
}

export function employeeReleaseReceipts(
  stateDir = resolveStateDir(),
  configDir = process.env.DWS_CONFIG_DIR || path.join(homedir(), '.dws'),
) {
  const digest = (value: string) => createHash('sha256').update(value).digest('hex')
  const file = (identity: EmployeeIdentity) =>
    path.join(
      stateDir,
      'employee-release-receipts',
      `${digest(JSON.stringify([identity.agentUuid, identity.dwsProfile, identity.bindingRevision ?? 0]))}.json`,
    )
  const key = (identity: EmployeeIdentity, id: string, configRoot: string) => ({
    agentUuid: identity.agentUuid,
    dwsProfile: identity.dwsProfile,
    bindingRevision: identity.bindingRevision ?? 0,
    runtimeInstanceId: id,
    configRoot,
  })
  const guardInstance = (identity: EmployeeIdentity, configRoot: string): string | undefined => {
    const dir = path.join(configRoot, 'digital-employees', `employee-${digest(identity.dwsProfile)}`)
    if (realpathSync(dir) !== dir) return
    const guard = readPrivateJson(path.join(dir, 'lease-guard.json'))
    const id = guard.runtimeInstanceId
    if (
      typeof id === 'string' &&
      instancePattern.test(id) &&
      guard.agentUuid === identity.agentUuid &&
      guard.bindingRevision === (identity.bindingRevision ?? 0)
    )
      return id
  }
  return {
    // Record only after the owned consumers, handlers and outbound calls have drained.
    record(identity: EmployeeIdentity, id: string): void {
      if (!instancePattern.test(id)) throw Error('invalid_runtime_instance')
      const root = realpathSync(configDir)
      if (guardInstance(identity, root) !== id) throw Error('lease_guard_mismatch')
      atomicPrivateJsonWrite(file(identity), key(identity, id, root))
    },
    matching(identity: EmployeeIdentity): string | undefined {
      try {
        const root = realpathSync(configDir)
        const id = guardInstance(identity, root)
        if (!id) return
        const receipt = readPrivateJson(file(identity))
        if (Object.entries(key(identity, id, root)).every(([field, value]) => receipt[field] === value)) return id
      } catch {
        // Missing, corrupt, untrusted, or incompatible state never proves release.
      }
    },
  }
}
