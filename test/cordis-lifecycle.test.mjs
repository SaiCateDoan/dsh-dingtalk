import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const execute = promisify(execFile)
async function runFixture(t, mode) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'dsh-cordis-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const args = [fileURLToPath(new URL('./fixtures/cordis-lifecycle-host.mjs', import.meta.url)), dir, mode]
  const env = { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR }
  const result = mode.startsWith('group-')
    ? await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, { detached: true, stdio: ['ignore', 'ignore', 'pipe'], env })
        let stderr = ''
        const timeout = setTimeout(() => child.kill('SIGKILL'), 15000)
        child.stderr.setEncoding('utf8').on('data', (chunk) => (stderr += chunk))
        child.once('error', reject)
        child.once('close', (code, signal) => {
          clearTimeout(timeout)
          if (code === 0) resolve({ stderr })
          else reject(new Error(`fixture crashed (${code ?? signal}): ${stderr}`))
        })
      })
    : await execute(process.execPath, args, { timeout: 15000, env })
  assert.equal(result.stderr, '')
}

for (const [mode, title] of [
  ['root', '真实 Cordis 根卸载释放插件控制入口，允许同目录重新初始化'],
  ['reload', '真实 Cordis 重载等待双员工下行完成并释放租约，再启动无重叠'],
  ['SIGTERM', 'SIGTERM 退出等待双员工严格 released 确认'],
  ['SIGINT', 'SIGINT 退出等待双员工严格 released 确认'],
  ['group-SIGINT', '终端进程组 SIGINT 不提前中断租约和在途下行'],
  ['group-SIGTERM', '进程组 SIGTERM 不提前中断租约和在途下行'],
  ['owned-SIGTERM', 'SIGTERM 在宿主先销毁双员工 Agent 后仍完成严格租约释放'],
  ['owned-SIGINT', 'SIGINT 在宿主先销毁双员工 Agent 后仍完成严格租约释放'],
  ['slow-control', '控制入口尚在获取时卸载，不留下新的控制锁'],
  ['slow-robot', '机器人连接尚未完成时卸载，等待连接完成且仅清理一次'],
]) {
  test(title, { skip: process.platform === 'win32' }, (t) => runFixture(t, mode))
}
