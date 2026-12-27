import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import pg from 'pg'
import { createApp } from './app.mjs'
import { sessions } from './sessions.mjs'
import { firebase } from './firebase.mjs'
import { certificate, databaseOptions, failure, linked, readOrigin } from './config.mjs'

let stage = 'server_config'
let hasCA = false

async function start() {
  const env = process.env
  // Altare assigns the public origin and offers database linking after creation.
  // Keep sign-in unavailable until the operator supplies the runtime settings.
  if (!env.AUTH_ORIGIN || (!env.DATABASE_URL && !linked(env)) || !env.FIREBASE_API_KEY) {
    createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.statusCode = req.method === 'GET' && req.url === '/' ? 200 : 503
      res.end('Sidenote sign-in is awaiting configuration.')
    }).listen(Number(env.PORT || 8080), '0.0.0.0')
      .on('error', () => { console.error('listen_failed'); process.exit(1) })
    return
  }
  stage = 'auth_origin_invalid'
  const { origin, local } = readOrigin(env.AUTH_ORIGIN, env.NODE_ENV === 'production')
  stage = 'database_ca_invalid'
  const ca = certificate(env.PG_CA_PEM)
  hasCA = Boolean(ca)
  stage = 'database_config_invalid'
  const pool = new pg.Pool(databaseOptions(env, local, ca))
  pool.on('error', () => console.error('database_unavailable'))
  const store = sessions(pool)
  const identity = firebase(env.FIREBASE_API_KEY, origin)
  stage = 'proxy_config_invalid'
  const proxies = Number(env.TRUST_PROXY_HOPS || 0)
  if (![0, 1, 2].includes(proxies)) throw new Error()
  stage = 'database_connect'
  await pool.query('SELECT 1')
  stage = 'database_schema'
  await pool.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'))
  stage = 'database_cleanup'
  await store.clean()
  setInterval(() => store.clean().catch(() => console.error('cleanup_failed')), 3600000).unref()
  stage = 'http_config'
  const app = createApp({ origin, identity, store, proxies, google: env.ENABLE_GOOGLE === 'true' })
  app.listen(Number(env.PORT || 8080), local ? '127.0.0.1' : '0.0.0.0')
    .on('listening', () => console.log('auth_ready'))
    .on('error', () => { console.error('listen_failed'); process.exit(1) })
}

start().catch(error => { console.error('auth_start_failed', failure(stage, error, hasCA)); process.exit(1) })
