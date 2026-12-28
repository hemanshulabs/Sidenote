import express from 'express'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { random } from './sessions.mjs'
import { Denied } from './firebase.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const valid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)

export function createApp({ origin, identity, store, proxies = 0 }) {
  const app = express()
  const secure = origin.startsWith('https://')
  const name = secure ? '__Host-sidenote' : 'sidenote-local'
  const options = { path: '/', secure, sameSite: 'lax', httpOnly: true }
  app.disable('x-powered-by')
  app.set('trust proxy', proxies)
  app.use(['/auth', '/login', '/signup'], (req, res, next) => {
    res.set({
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    })
    if (req.method === 'POST' && (!req.is('application/json') ||
        (req.get('origin') && req.get('origin') !== origin))) return res.sendStatus(403)
    next()
  })
  app.use('/auth', rateLimit({ windowMs: 60000, limit: 90, legacyHeaders: false }),
    express.json({ limit: '8kb' }), cookieParser(random()))
  app.use(['/auth/start', '/auth/google/start', '/auth/github/start'], (req, res, next) => {
    if (req.get('origin') !== origin) return res.sendStatus(403)
    next()
  }, rateLimit({ windowMs: 60000, limit: 15, legacyHeaders: false }))

  function flow(req) {
    const data = req.signedCookies[name]
    if (!data || !(data.until > Date.now())) throw new Denied()
    return data
  }

  function save(res, data) {
    res.cookie(name, data, { ...options, signed: true, maxAge: data.until - Date.now() })
  }

  async function finish(res, data, user) {
    const code = await store.authorize(user, data.challenge)
    res.clearCookie(name, options)
    return 'http://127.0.0.1:' + data.port + '/callback?code=' + code + '&state=' + data.state
  }

  // A reload or a switch between login and signup can reuse the signed request.
  // Never return the callback, state or PKCE values to the web page.
  app.get('/auth/request', (req, res) => {
    const data = req.signedCookies[name]
    res.json({ active: Boolean(data && data.until > Date.now()) })
  })
  app.post('/auth/start', (req, res) => {
    const { challenge, state, port } = req.body
    if (!valid(challenge) || !valid(state) || !Number.isInteger(port) || port < 1024 || port > 65535)
      return res.sendStatus(400)
    save(res, { challenge, state, port, until: Date.now() + 300000 })
    res.sendStatus(204)
  })
  for (const provider of ['google', 'github']) {
    app.post('/auth/' + provider + '/start', async (req, res) => {
      const data = flow(req)
      const { url, session, state } = await identity.start(provider)
      save(res, { ...data, provider, session, providerState: state })
      res.json({ url })
    })
    app.get('/auth/' + provider + '/callback', async (req, res) => {
      try {
        const data = flow(req)
        if (data.provider !== provider || !data.session || !data.providerState ||
            typeof req.query.code !== 'string' || !req.query.code || req.query.error ||
            req.query.state !== data.providerState) throw new Denied()
        const query = req.originalUrl.slice(req.originalUrl.indexOf('?'))
        const user = await identity.finish(provider, data.session, query)
        res.redirect(303, await finish(res, data, user))
      } catch {
        res.redirect(303, '/login?failed')
      }
    })
  }

  app.post('/auth/:action', async (req, res) => {
    const { code, verifier, refresh, all } = req.body
    let result
    switch (req.params.action) {
      case 'exchange':
        if (!valid(code) || !valid(verifier)) return res.sendStatus(400)
        result = await store.exchange(code, verifier)
        break
      case 'refresh':
        if (!valid(refresh)) return res.sendStatus(400)
        result = await store.refresh(refresh)
        break
      case 'logout':
        if (!valid(refresh) || typeof all !== 'boolean') return res.sendStatus(400)
        await store.logout(refresh, all)
        return res.sendStatus(204)
      default: return res.sendStatus(404)
    }
    if (!result) return res.sendStatus(401)
    res.json(result)
  })
  app.get('/auth/me', async (req, res) => {
    const value = req.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1]
    const user = value && await store.profile(value)
    if (!user) return res.sendStatus(401)
    res.json(user)
  })

  app.use('/auth', (_req, res) => res.sendStatus(404))
  // Only the auth server enables the account UI in the shared web build.
  app.get(['/login', '/signup'], async (_req, res) => {
    const html = await readFile(dist + 'index.html', 'utf8')
    res.type('html').send(html.replace('<body>', '<body data-desktop-auth>'))
  })
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(dist + 'index.html'))
  app.use((error, _req, res, _next) => {
    if (error instanceof Denied) return res.sendStatus(401)
    res.sendStatus(error?.type === 'entity.parse.failed' ? 400 : 503)
  })
  return app
}
