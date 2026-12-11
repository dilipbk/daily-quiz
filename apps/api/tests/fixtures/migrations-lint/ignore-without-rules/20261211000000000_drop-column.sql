-- Up Migration
SET LOCAL lock_timeout = '5s';

-- squawk-ignore
ALTER TABLE players DROP COLUMN nickname;

-- Down Migration
SET LOCAL lock_timeout = '5s';
