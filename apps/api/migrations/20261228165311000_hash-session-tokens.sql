-- Up Migration
SET LOCAL lock_timeout = '5s';

-- auth_sessions.token holds a session token's SHA-256 in hex, never the token (ADR 0140). A session
-- already open stays open. No release has run, so no running code reads the old shape.
UPDATE auth_sessions SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex');

-- Validated in the next migration.
ALTER TABLE auth_sessions ADD CONSTRAINT auth_sessions_token_check
  CHECK (token ~ '^[0-9a-f]{64}$') NOT VALID;

-- Down Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE auth_sessions DROP CONSTRAINT auth_sessions_token_check;
-- The code before this one would take a stored hash as a token. Each device starts a new session.
DELETE FROM auth_sessions;
