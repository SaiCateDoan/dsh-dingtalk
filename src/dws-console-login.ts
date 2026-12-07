import { spawn } from 'node:child_process'
import type { Context } from '@deepseek-ai/cordis'
import { sanitizedDwsEnvironment } from './digital-employee-reply-sink.js'

const base = '/api/dsh-dingtalk/login'
type Region = 'cn' | 'intl'
type State = {
  state: 'idle' | 'starting' | 'awaiting_authorization' | 'succeeded' | 'failed' | 'cancelled'
  verificationUrl?: string
  userCode?: string
  reason?: string
}
const limit = 600_000

export function deviceLoginParser(onAuthorization: (url: string, code: string) => void, onRestart = () => {}) {
  let pending = ''
  let code: string | undefined
  let manual = false
  return (chunk: string) => {
    pending += chunk
    if (pending.length > 8192) {
      pending = ''
      manual = false
      code = undefined
      return
    }
    let end: number
    while ((end = pending.indexOf('\n')) >= 0) {
      const line = pending
        .slice(0, end)
        .replace(/\x1b\[[0-9;]*m/g, '')
        .trim()
      pending = pending.slice(end + 1)
      if (manual && code) {
        try {
          const u = new URL(line)
          if (
            u.protocol === 'https:' &&
            !u.username &&
            !u.password &&
            !u.port &&
            !u.hash &&
            line.length <= 2048 &&
            /^login\.dingtalk\.(?:com|io)$/i.test(u.hostname) &&
            u.pathname === '/oauth2/device/verify.htm' &&
            [...u.searchParams.keys()].every((key) => key === 'caller' || key === 'callerUmt')
          ) {
            onAuthorization(u.href, code)
          }
        } catch {
          /* not a supported verification link */
        }
      }
      manual = /^(?:Link for entering the code manually:|手动输入授权码的链接：)$/.test(line)
      const next = /^(?:authorization code:|授权码:)\s*([a-z0-9-]{4,24})$/i.exec(line)
      if (next) {
        code = next[1]
        onRestart()
      }
    }
  }
}

export function createDwsLogin(command = 'dws', prefix: readonly string[] = [], timeout = limit) {
  let state: State = { state: 'idle' }
  let active: { close: Promise<void>; stop: (next: State) => void } | undefined
  let disposed = false
  return {
    status: () => state,
    start(region: Region) {
      if (active || disposed) return false
      state = { state: 'starting' }
      const env = sanitizedDwsEnvironment(process.env)
      delete env.DWS_DEBUG
      delete env.DWS_CLIENT_ID
      const child = spawn(
        command,
        [...prefix, 'auth', 'login', '--device', '--no-browser', ...(region === 'intl' ? ['--intl'] : [])],
        {
          shell: false,
          windowsHide: true,
          stdio: ['ignore', 'ignore', 'pipe'],
          env: { ...env, DWS_LANG: 'en', NO_COLOR: '1', DWS_NO_UPDATE_CHECK: '1' },
        },
      )
      let ended = false
      let stopping = false
      let spawnFailed = false
      let killTimer: NodeJS.Timeout | undefined
      const close = new Promise<void>((resolve) => {
        child.once('error', () => {
          spawnFailed = true
        })
        child.once('close', (code) => {
          ended = true
          clearTimeout(timer)
          clearTimeout(killTimer)
          if (!stopping)
            state =
              code === 0
                ? { state: 'succeeded' }
                : {
                    state: 'failed',
                    reason: spawnFailed
                      ? 'cli_unavailable'
                      : state.state === 'starting'
                        ? 'unsupported_output'
                        : 'authorization_failed',
                  }
          active = undefined
          resolve()
        })
      })
      const stop = (next: State) => {
        if (ended || stopping) return
        stopping = true
        state = next
        child.kill('SIGTERM')
        killTimer = setTimeout(() => child.kill('SIGKILL'), 1500)
        killTimer.unref()
      }
      const timer = setTimeout(() => stop({ state: 'failed', reason: 'timeout' }), timeout)
      timer.unref()
      active = { close, stop }
      child.stderr.setEncoding('utf8')
      child.stderr.on(
        'data',
        deviceLoginParser(
          (verificationUrl, userCode) => {
            if (!stopping && !ended) state = { state: 'awaiting_authorization', verificationUrl, userCode }
          },
          () => {
            if (!stopping && !ended) state = { state: 'starting' }
          },
        ),
      )
      return true
    },
    cancel() {
      active?.stop({ state: 'cancelled' })
    },
    async dispose() {
      disposed = true
      const pending = active
      pending?.stop({ state: 'cancelled' })
      await pending?.close
    },
  }
}

function response(value: unknown, status = 200) {
  return Response.json(value, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })
}
async function smallJson(request: Request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') throw new Error('invalid')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('invalid')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let text = ''
  try {
    for (;;) {
      const piece = await reader.read()
      if (piece.done) return JSON.parse(text + decoder.decode())
      bytes += piece.value.byteLength
      if (bytes > 256) throw new Error('invalid')
      text += decoder.decode(piece.value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

export function dwsLoginHandler(login: ReturnType<typeof createDwsLogin>, action: 'status' | 'start' | 'cancel') {
  return async (request: Request) => {
    if (action === 'status') return response(login.status())
    // The Connection layer admits the owner; JSON-only requests also prevent a cross-site form POST.
    const body = await smallJson(request).catch(() => undefined)
    if (request.signal.aborted || !body || typeof body !== 'object' || Array.isArray(body))
      return response({ error: 'invalid' }, 400)
    if (action === 'start') {
      if (Object.keys(body).length !== 1 || (body.region !== 'cn' && body.region !== 'intl'))
        return response({ error: 'invalid' }, 400)
      if (!login.start(body.region)) return response({ error: 'busy' }, 409)
    } else {
      if (Object.keys(body).length !== 0) return response({ error: 'invalid' }, 400)
      login.cancel()
    }
    return response(login.status())
  }
}

export function registerDwsConsoleLogin(ctx: Context) {
  if (!(ctx.fiber as unknown as { entry?: unknown } | undefined)?.entry) return
  void ctx.inject(['connection'], (loginCtx) => {
    const connection = (
      loginCtx as unknown as {
        connection: {
          fetch: {
            register(route: {
              path: string
              methods: string[]
              requestBody: string
              fetch(request: Request): Promise<Response>
            }): unknown
          }
        }
      }
    ).connection
    const login = createDwsLogin()
    loginCtx.effect(() => () => login.dispose(), 'DWS device login')
    for (const action of ['status', 'start', 'cancel'] as const) {
      const read = action === 'status'
      connection.fetch.register({
        path: read ? base : `${base}/${action}`,
        methods: [read ? 'GET' : 'POST'],
        requestBody: read ? 'buffered' : 'streaming',
        fetch: dwsLoginHandler(login, action),
      })
    }
  })
}
