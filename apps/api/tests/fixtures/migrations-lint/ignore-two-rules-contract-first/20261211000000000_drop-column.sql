-- Up Migration
SET LOCAL lock_timeout = '5s';

-- contract: last reader gone in #142
-- reason: players is empty when this runs
-- squawk-ignore ban-drop-column, require-concurrent-index-creation
ALTER TABLE players DROP COLUMN nickname;

-- Down Migration
SET LOCAL lock_timeout = '5s';
