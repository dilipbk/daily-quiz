-- Up Migration
SET LOCAL lock_timeout = '5s';

-- reason: players is empty when this runs, in the release that creates it
-- squawk-ignore require-concurrent-index-creation
CREATE INDEX players_created_at_idx ON players (created_at);

-- Down Migration
SET LOCAL lock_timeout = '5s';
