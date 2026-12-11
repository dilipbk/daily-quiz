-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players DROP COLUMN nickname;
-- squawk-ignore-file

-- Down Migration
SET LOCAL lock_timeout = '5s';
