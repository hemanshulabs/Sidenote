import express from 'express'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { fileURLToPath } from 'node:url'
import { random } from './sessions.mjs'
import { Denied, VerifyEmail } from './firebase.mjs'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const valid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)

export function createApp({ origin, identity, store, proxies = 0, google = false }) {
  const app = express()
  const secure = origin.startsWith('https://')
  const name = secure ? '__Host-sidenote' : 'sidenote-local'
  const options = { path: '/', secure, sameSite: 'lax', httpOnly: true }
  app.disable('x-powered-by')
  app.set('trust proxy', proxies)
  app.use(['/auth', '/login'], (req, res, next) => {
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
  app.use(['/auth/start', '/auth/email', '/auth/google/start'], (req, res, next) => {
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

  app.post('/auth/start', (req, res) => {
    const { challenge, state, port } = req.body
    if (!valid(challenge) || !valid(state) || !Number.isInteger(port) || port < 1024 || port > 65535)
      return res.sendStatus(400)
    save(res, { challenge, state, port, until: Date.now() + 300000 })
    res.json({ google })
  })
  app.post('/auth/google/start', async (req, res) => {
    if (!google) return res.sendStatus(404)
    const data = flow(req)
    const { url, session, state } = await identity.googleStart()
    save(res, { ...data, session, googleState: state })
    res.json({ url })
  })
  app.get('/auth/google/callback', async (req, res) => {
    try {
      const data = flow(req)
      if (!google || !data.session || !req.query.code || req.query.state !== data.googleState) throw new Denied()
      const user = await identity.googleFinish(data.session, req.originalUrl.slice(req.originalUrl.indexOf('?')))
      res.redirect(303, await finish(res, data, user))
    } catch {
      res.redirect(303, '/login?failed')
    }
  })
  app.post('/auth/email', async (req, res) => {
    const data = flow(req)
    const { mode, email, password } = req.body
    if (!['login', 'signup', 'reset'].includes(mode) || typeof email !== 'string' ||
        email.length > 254 || !/^\S+@\S+\.\S+$/.test(email) ||
        (mode !== 'reset' && (typeof password !== 'string' || password.length > 256 ||
          password.length < (mode === 'signup' ? 12 : 1)))) return res.sendStatus(400)
    const user = await identity.email(mode, email, password)
    if (!user) return res.json({ status: 'reset' })
    res.json({ url: await finish(res, data, user) })
  })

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
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(dist + 'index.html'))
  app.use((error, _req, res, _next) => {
    if (error instanceof VerifyEmail) return res.json({ status: 'verify' })
    if (error instanceof Denied) return res.sendStatus(401)
    res.sendStatus(error?.type === 'entity.parse.failed' ? 400 : 503)
  })
  return app
}
