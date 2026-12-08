import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { EmployeeIdentity } from './digital-employee-lifecycle.js'
import { sanitizedDwsEnvironment } from './digital-employee-reply-sink.js'

/** DWS 持有跨 Adapter 的 Profile 锁；宿主必须最后释放此进程。 */
export class EmployeeLease {
  private child?: ChildProcessWithoutNullStreams
  private closing = false
  private acquired = false
  private exited?: Promise<number | null>
  private stopping?: Promise<void>
  lost = false
  constructor(
    private readonly employee: EmployeeIdentity,
    private readonly runtimeInstanceId: string,
    private readonly onLost: () => void,
  ) {}

  async start(): Promise<void> {
    if (this.closing || this.child) throw new Error('employee_lease_unavailable')
    const child = spawn(
      'dws',
      [
        '--profile',
        this.employee.dwsProfile,
        'dingtalk-tag',
        'connect',
        '--agent-uuid',
        this.employee.agentUuid,
        '--channel',
        'dsh',
        '--local-lease',
        '--binding-revision',
        String(this.employee.bindingRevision ?? 0),
        '--runtime-instance-id',
        this.runtimeInstanceId,
        '--yes',
        '--format',
        'json',
      ],
      {
        shell: false,
        // Ctrl+C / process-group SIGTERM must stop DSH first, not the lease wrapper.
        // Keep the process and its pipes referenced; stdin EOF still fences a crashed host.
        detached: process.platform !== 'win32',
        stdio: ['pipe', 'pipe', 'pipe'],
        env: sanitizedDwsEnvironment(process.env),
      },
    )
    this.child = child
    this.exited = new Promise((resolve) => child.once('close', (code) => resolve(code)))
    await new Promise<void>((resolve, reject) => {
      let bytes = 0,
        buffer = '',
        ready = false
      const timer = setTimeout(() => {
        // A slow acquisition may still have written its guard. Let the normal
        // stop path send the receipt instead of interrupting the wrapper here.
        reject(new Error('employee_lease_timeout'))
      }, 12_000)
      const fail = (error = new Error('employee_lease_unavailable')) => {
        clearTimeout(timer)
        if (!ready) reject(error)
        if (!this.closing && !this.lost) {
          this.lost = true
          this.onLost()
        }
      }
      child.once('error', () => fail())
      child.once('close', () => fail())
      child.stdout.on('data', (chunk) => {
        bytes += chunk.length
        if (bytes > 65536 && !ready) fail()
      })
      child.stderr.on('data', (chunk) => {
        bytes += chunk.length
        if (ready) return
        if (bytes > 65536) {
          fail()
          return
        }
        buffer += chunk.toString('utf8')
        if (/^\[employee\] leased\r?\n/m.test(buffer)) {
          ready = true
          this.acquired = true
          clearTimeout(timer)
          resolve()
        }
      })
      child.stdin.on('error', () => undefined)
    })
  }

  get wasAcquired(): boolean {
    return this.acquired
  }

  stop(): Promise<void> {
    return (this.stopping ??= this.release())
  }

  private async release(): Promise<void> {
    this.closing = true
    const child = this.child
    const exited = this.exited
    if (!child || !exited) return
    // Send the receipt even during acquisition: DWS may have written its guard
    // but not yet delivered the ready line. No Consumer has started in that case.
    const receipt = !child.stdin.destroyed && !child.stdin.writableEnded
    if (receipt) child.stdin.end('released\n')
    const code = await exited
    if (this.acquired && (!receipt || code !== 0)) throw new Error('employee_lease_release_unconfirmed')
  }
}
