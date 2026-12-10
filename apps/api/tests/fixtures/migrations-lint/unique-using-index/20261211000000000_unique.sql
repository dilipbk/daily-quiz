-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players
  ADD CONSTRAINT players_created_at_key UNIQUE USING INDEX players_created_at_key;

-- Down Migration
SET LOCAL lock_timeout = '5s';
