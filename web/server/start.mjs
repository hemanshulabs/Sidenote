import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import pg from 'pg'
import { createApp } from './app.mjs'
import { sessions } from './sessions.mjs'
import { firebase } from './firebase.mjs'

async function start() {
  const env = process.env
  // Altare assigns the public origin and offers database linking after creation.
  // Keep sign-in unavailable until the operator supplies the runtime settings.
  if (!env.AUTH_ORIGIN || !env.DATABASE_URL || !env.FIREBASE_API_KEY) {
    createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.statusCode = req.method === 'GET' && req.url === '/' ? 200 : 503
      res.end('Sidenote sign-in is awaiting configuration.')
    }).listen(Number(env.PORT || 8080), '0.0.0.0')
      .on('error', () => { console.error('listen_failed'); process.exit(1) })
    return
  }
  const origin = env.AUTH_ORIGIN
  const local = /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) && env.NODE_ENV !== 'production'
  if ((!local && !origin?.startsWith('https://')) || new URL(origin).origin !== origin)
    throw new Error()
  const url = new URL(env.DATABASE_URL)
  // Altare adds sslmode to linked apps. Let our verified CA settings take
  // precedence instead of allowing pg to replace them with URI options.
  if (url.search === '?sslmode=require' || url.search === '?sslmode=verify-full') url.search = ''
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || url.search || url.hash) throw new Error()
  const plain = local && url.hostname === '127.0.0.1'
  const pool = new pg.Pool({
    connectionString: url.href, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 8000,
    ssl: plain ? false : { rejectUnauthorized: true, ca: env.PG_CA_PEM?.replaceAll('\\n', '\n') },
  })
  pool.on('error', () => console.error('database_unavailable'))
  const store = sessions(pool)
  const identity = firebase(env.FIREBASE_API_KEY, origin)
  const proxies = Number(env.TRUST_PROXY_HOPS || 0)
  if (![0, 1, 2].includes(proxies)) throw new Error()
  await pool.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
  await store.clean()
  setInterval(() => store.clean().catch(() => console.error('cleanup_failed')), 3600000).unref()
  const app = createApp({ origin, identity, store, proxies, google: env.ENABLE_GOOGLE === 'true' })
  app.listen(Number(env.PORT || 8080), local ? '127.0.0.1' : '0.0.0.0')
    .on('error', () => { console.error('listen_failed'); process.exit(1) })
}

start().catch(() => { console.error('auth_start_failed'); process.exit(1) })
