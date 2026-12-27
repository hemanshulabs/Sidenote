// Run manually after building web/. No external identity provider or real credentials.
import { chromium } from '@playwright/test'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createApp } from '../web/server/app.mjs'
import { hash, random } from '../web/server/sessions.mjs'

const host = '127.0.0.1'
const verifier = random()
const state = random()
const code = random()
let connected = false
let browser
let stage = 'launch'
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
  identity: {
    async start(name) {
      return { url: origin + '/auth/' + name + '/callback?code=example&state=demo',
        session: 'synthetic', state: 'demo' }
    },
    async finish(name, session) {
      if (session !== 'synthetic' || !['google', 'github'].includes(name)) throw new Error()
      return { uid: 'synthetic' }
    },
  },
  store: { async authorize(user, challenge) {
    if (challenge !== hash(verifier) || user.uid !== 'synthetic') throw new Error()
    return code
  } },
}))
try {
  browser = await chromium.launch({ channel: 'msedge' })
  for (const name of ['Google', 'GitHub']) {
    stage = name + '_page'
    const page = await browser.newPage()
    page.setDefaultTimeout(8000)
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      return url.hostname === host ? route.continue() : route.abort()
    })
    connected = false
    await page.goto(origin + '/login#port=' + loopback.address().port + '&state=' + state + '&challenge=' + hash(verifier))
    await page.getByRole('heading', { name: 'Log in to Sidenote' }).waitFor()
    await page.getByRole('button', { name: 'Switch to light theme' }).click()
    await page.getByRole('link', { name: 'Sign up' }).click()
    await page.getByRole('heading', { name: 'Create your Sidenote account' }).waitFor()
    await page.getByRole('button', { name: 'Switch to dark theme' }).click()
    if (name === 'Google') await page.getByRole('link', { name: 'Log in' }).click()
    const label = name === 'Google' ? 'Continue with Google' : 'Sign up with GitHub'
    const button = page.getByRole('button', { name: label, exact: true })
    await button.waitFor()
    stage = name + '_choices'
    if (await page.locator('input, form').count() || await page.locator('fieldset button').count() !== 2)
      throw new Error()
    await button.click()
    stage = name + '_callback'
    await page.getByText(/You’re signed in/).waitFor()
    if (!connected) throw new Error()
    await page.close()
  }
  console.log('browser_handoff_passed')
} catch {
  console.error('browser_handoff_failed', stage)
  process.exitCode = 1
} finally {
  await browser?.close()
  site.close()
  loopback.close()
}
