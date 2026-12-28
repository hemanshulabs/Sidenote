import { randomBytes, randomUUID, createHash } from 'node:crypto'

export const random = () => randomBytes(32).toString('base64url')
export const hash = value => createHash('sha256').update(value).digest('base64url')

// Do not accept pre-migration credentials issued through password login.
// PKCE challenges still use the unmodified SHA-256 function.
const digestFor = token => hash('firebase-social-v1:' + token)

// Each device keeps the provider it actually used, even for linked Firebase accounts.
function publicProfile({ email, profile }) {
  return {
    email: profile?.email ?? email,
    provider: profile?.provider ?? null,
    displayName: profile?.displayName ?? null,
    photoUrl: profile?.photoUrl ?? null,
  }
}

export function sessions(pool) {
  async function transaction(work) {
    const db = await pool.connect()
    try {
      await db.query('BEGIN')
      const result = await work(db)
      await db.query('COMMIT')
      return result
    } catch (error) {
      await db.query('ROLLBACK')
      throw error
    } finally {
      db.release()
    }
  }

  async function issue(db, user, sessionId) {
    const access = random()
    const refresh = random()
    const id = sessionId ?? randomUUID()
    if (sessionId) {
      await db.query(`UPDATE auth_sessions SET access_digest=$2,
        access_until=now()+interval '15 minutes' WHERE id=$1`, [id, digestFor(access)])
    } else {
      await db.query(`INSERT INTO auth_sessions(id,user_id,access_digest,access_until,profile)
        VALUES ($1,$2,$3,now()+interval '15 minutes',$4)`, [id, user.id, digestFor(access), JSON.stringify(user.profile)])
    }
    await db.query('INSERT INTO auth_refresh(digest,session_id) VALUES($1,$2)', [digestFor(refresh), id])
    return { access, refresh, ...publicProfile(user) }
  }

  return {
    async authorize({ uid, email, provider, displayName, photoUrl }, challenge) {
      return transaction(async db => {
        const { rows } = await db.query(`INSERT INTO auth_users(id,firebase_uid,email) VALUES($1,$2,$3)
          ON CONFLICT(firebase_uid) DO UPDATE SET email=excluded.email RETURNING id`,
          [randomUUID(), uid, email])
        const code = random()
        await db.query('INSERT INTO auth_codes(digest,challenge,user_id,profile) VALUES($1,$2,$3,$4)',
          [digestFor(code), challenge, rows[0].id, JSON.stringify({ email, provider, displayName, photoUrl })])
        return code
      })
    },

    exchange(code, verifier) {
      return transaction(async db => {
        const { rows } = await db.query(`DELETE FROM auth_codes c USING auth_users u
          WHERE c.user_id=u.id AND c.digest=$1 AND c.challenge=$2 AND c.expires>now()
          RETURNING u.id,u.email,c.profile`, [digestFor(code), hash(verifier)])
        return rows.length ? issue(db, rows[0]) : null
      })
    },

    refresh(token) {
      return transaction(async db => {
        const digest = digestFor(token)
        const { rows } = await db.query(`SELECT s.id,u.email,s.profile,r.spent FROM auth_refresh r
          JOIN auth_sessions s ON s.id=r.session_id JOIN auth_users u ON u.id=s.user_id
          WHERE r.digest=$1 AND s.expires>now() FOR UPDATE OF s,r`, [digest])
        const current = rows[0]
        if (!current) return null
        if (current.spent) {
          // Commit revocation even though this request will return 401.
          await db.query('DELETE FROM auth_sessions WHERE id=$1', [current.id])
          return null
        }
        await db.query('UPDATE auth_refresh SET spent=true WHERE digest=$1', [digest])
        return issue(db, current, current.id)
      })
    },

    async profile(access) {
      const { rows } = await pool.query(`SELECT u.email,s.profile FROM auth_sessions s
        JOIN auth_users u ON u.id=s.user_id WHERE s.access_digest=$1
        AND s.access_until>now() AND s.expires>now()`, [digestFor(access)])
      return rows[0] && publicProfile(rows[0])
    },

    async logout(refresh, all) {
      const field = all ? 'user_id' : 'id'
      await pool.query(`DELETE FROM auth_sessions WHERE ${field} IN
        (SELECT s.${field} FROM auth_sessions s JOIN auth_refresh r ON r.session_id=s.id
        WHERE r.digest=$1 AND NOT r.spent AND s.expires>now())`, [digestFor(refresh)])
    },

    async clean() {
      await pool.query('DELETE FROM auth_codes WHERE expires<=now()')
      await pool.query('DELETE FROM auth_sessions WHERE expires<=now()')
    },
  }
}
