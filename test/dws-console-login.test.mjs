import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createDwsLogin, deviceLoginParser, dwsLoginHandler } from '../lib/dws-console-login.js'

test('device flow parser exposes only manual DingTalk URL and user code', () => {
  const found = []
  const parse = deviceLoginParser((...args) => found.push(args))
  parse(
    '  authorization code: \x1b[33mABCD-EFGH\x1b[0m\nAuthorization link (code included):\nhttps://login.dingtalk.com/?deviceCode=not-public\n',
  )
  parse('Link for entering the code manually:\nhttps://login.dingtalk.com.evil.test/\n')
  parse('Link for entering the code manually:\nhttps://login.dingtalk.com/?access_token=not-public\n')
  parse('Link for entering the code manually:\nhttps://login.ding')
  parse('talk.com/oauth2/device/verify.htm\n')
  assert.deepEqual(found, [['https://login.dingtalk.com/oauth2/device/verify.htm', 'ABCD-EFGH']])
})

test('login routes reject arbitrary flags, share one attempt, and clear OAuth data on cancellation', async () => {
  const script = `console.error('  authorization code: ABCD-EFGH\\nLink for entering the code manually:\\nhttps://login.dingtalk.com/oauth2/device/verify.htm'); setInterval(() => {}, 1000)`
  const login = createDwsLogin(process.execPath, ['-e', script, '--'])
  try {
    const start = dwsLoginHandler(login, 'start')
    const request = (body) =>
      new Request('http://localhost/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    assert.equal((await start(request({ region: 'cn', args: ['--token'] }))).status, 400)
    assert.equal((await start(request({ region: 'cn' }))).status, 200)
    assert.equal((await start(request({ region: 'intl' }))).status, 409)
    for (let i = 0; i < 100 && login.status().state === 'starting'; i++) await delay(10)
    assert.equal(login.status().state, 'awaiting_authorization')
    assert.equal((await dwsLoginHandler(login, 'cancel')(request({}))).status, 200)
    assert.deepEqual(login.status(), { state: 'cancelled' })
  } finally {
    await login.dispose()
  }
})
