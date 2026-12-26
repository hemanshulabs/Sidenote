// Run manually after building web/. No external identity provider or real credentials.
import { chromium } from '@playwright/test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp } from '../web/server/app.mjs'
import { hash, random } from '../web/server/sessions.mjs'
import { VerifyEmail } from '../web/server/firebase.mjs'

const host = '127.0.0.1'
const verifier = random()
const state = random()
const code = random()
let connected = false
let browser
const site = createServer()
const loopback = createServer((req, res) => {
  const url = new URL(req.url, origin)
  connected = url.pathname === '/callback' && url.searchParams.get('code') === code &&
    url.searchParams.get('state') === state
  res.writeHead(303, { location: origin + '/login?' + (connected ? 'complete' : 'failed') })
  res.end()
})
site.listen(0,host)
loopback.listen(0,host)
await Promise.all([once(site,'listening'),once(loopback,'listening')])
const origin = 'http://' + host + ':' + site.address().port
site.on('request', createApp({
  origin,
  identity: { async email(mode) {
    if (mode === 'signup') throw new VerifyEmail()
    return { uid: 'synthetic' }
  } },
  store: { async authorize(user, challenge) {
    if (challenge !== hash(verifier) || user.uid !== 'synthetic') throw new Error()
    return code
  } },
}))
try {
  browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.hostname === host ? route.continue() : route.abort()
  })
  await page.goto(origin + '/login#port=' + loopback.address().port + '&state=' + state + '&challenge=' + hash(verifier))
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByLabel('Email', { exact: true }).fill('example@example.invalid')
  await page.getByLabel('Password').fill(random())
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByText(/Check your inbox/).waitFor()
  await page.getByLabel('Password').fill(random())
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByText(/You’re signed in/).waitFor()
  if (!connected) throw new Error()
  console.log('browser_handoff_passed')
} catch {
  console.error('browser_handoff_failed')
  process.exitCode = 1
} finally {
  await browser?.close()
  site.close()
  loopback.close()
}
