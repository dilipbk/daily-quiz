-- Up Migration
SET LOCAL lock_timeout = '5s';

-- contract: last reader gone in #142
-- the nickname moved to profiles
-- squawk-ignore ban-drop-column
ALTER TABLE players DROP COLUMN nickname;

-- Down Migration
SET LOCAL lock_timeout = '5s';
