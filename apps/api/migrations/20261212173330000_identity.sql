-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- Better Auth's user (ADR 0057), under our names. player_id is the link to the player all game
-- data keys to (ADR 0106); a guest's email is a placeholder.
CREATE TABLE auth_users (
  id uuid CONSTRAINT auth_users_pkey PRIMARY KEY DEFAULT uuidv7(),
  name text NOT NULL,
  email text NOT NULL CONSTRAINT auth_users_email_key UNIQUE,
  email_verified boolean NOT NULL,
  image text,
  is_anonymous boolean NOT NULL,
  player_id uuid NOT NULL
    CONSTRAINT auth_users_player_id_key UNIQUE
    CONSTRAINT auth_users_player_id_fkey REFERENCES players (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON auth_users TO app_runtime;

-- Better Auth's session. The token is held in clear, so a dump leaves these rows out.
CREATE TABLE auth_sessions (
  id uuid CONSTRAINT auth_sessions_pkey PRIMARY KEY DEFAULT uuidv7(),
  token text NOT NULL CONSTRAINT auth_sessions_token_key UNIQUE,
  user_id uuid NOT NULL
    CONSTRAINT auth_sessions_user_id_fkey REFERENCES auth_users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- DELETE is how a session is revoked.
CREATE INDEX auth_sessions_user_id_idx ON auth_sessions (user_id);
GRANT SELECT, INSERT, DELETE ON auth_sessions TO app_runtime;

-- What lets a device start a session for its player: the SHA-256 of the secret it holds.
CREATE TABLE device_credentials (
  device_id text CONSTRAINT device_credentials_pkey PRIMARY KEY,
  player_id uuid NOT NULL CONSTRAINT device_credentials_player_id_fkey REFERENCES players (id),
  secret_hash bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT device_credentials_secret_hash_check CHECK (octet_length(secret_hash) = 32)
);

GRANT SELECT, INSERT ON device_credentials TO app_runtime;

-- What a device last told us about itself (PUT /devices/:deviceId).
CREATE TABLE devices (
  id text CONSTRAINT devices_pkey PRIMARY KEY
    CONSTRAINT devices_id_fkey REFERENCES device_credentials (device_id) ON DELETE CASCADE,
  player_id uuid NOT NULL CONSTRAINT devices_player_id_fkey REFERENCES players (id),
  platform text NOT NULL,
  app_version text NOT NULL,
  locale text NOT NULL,
  time_zone text NOT NULL,
  push_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT devices_platform_check CHECK (platform IN ('ios', 'android', 'web'))
);

GRANT SELECT, INSERT, UPDATE ON devices TO app_runtime;

CREATE TABLE profiles (
  player_id uuid CONSTRAINT profiles_pkey PRIMARY KEY
    CONSTRAINT profiles_player_id_fkey REFERENCES players (id),
  daily_goal text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_daily_goal_check CHECK (daily_goal IN ('casual', 'regular', 'serious'))
);

GRANT SELECT, INSERT, UPDATE ON profiles TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE profiles;
DROP TABLE devices;
DROP TABLE device_credentials;
DROP TABLE auth_sessions;
DROP TABLE auth_users;
