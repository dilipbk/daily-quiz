-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE INDEX players_created_at_idx ON players (created_at);
-- Down Migration
SET LOCAL lock_timeout = '5s';
