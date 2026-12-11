-- Up Migration
SET LOCAL lock_timeout = '5s';

-- squawk-ignore require-concurrent-index-creation
CREATE INDEX players_created_at_idx ON players (created_at);

-- Down Migration
SET LOCAL lock_timeout = '5s';
