CREATE TABLE IF NOT EXISTS auth_users (
  id uuid PRIMARY KEY,
  firebase_uid text UNIQUE NOT NULL,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_codes (
  digest text PRIMARY KEY,
  challenge text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth_users ON DELETE CASCADE,
  expires timestamptz NOT NULL DEFAULT now() + interval '60 seconds'
);
ALTER TABLE auth_codes ADD COLUMN IF NOT EXISTS profile jsonb;

CREATE TABLE IF NOT EXISTS auth_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth_users ON DELETE CASCADE,
  access_digest text UNIQUE NOT NULL,
  access_until timestamptz NOT NULL,
  expires timestamptz NOT NULL DEFAULT now() + interval '30 days'
);
ALTER TABLE auth_sessions ADD COLUMN IF NOT EXISTS profile jsonb;
CREATE INDEX IF NOT EXISTS auth_sessions_user ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS auth_refresh (
  digest text PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES auth_sessions ON DELETE CASCADE,
  spent boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS auth_refresh_session ON auth_refresh(session_id);
