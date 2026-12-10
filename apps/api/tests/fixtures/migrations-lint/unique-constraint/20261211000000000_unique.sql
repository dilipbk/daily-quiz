-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ADD CONSTRAINT players_created_at_key UNIQUE (created_at);

-- Down Migration
SET LOCAL lock_timeout = '5s';
