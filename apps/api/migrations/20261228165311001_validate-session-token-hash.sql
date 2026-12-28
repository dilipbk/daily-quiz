-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE auth_sessions VALIDATE CONSTRAINT auth_sessions_token_check;

-- Down Migration
