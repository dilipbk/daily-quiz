-- squawk-ignore-file
-- vendor: pg-boss 12.41.0
-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players DROP COLUMN nickname;

-- Down Migration
SET LOCAL lock_timeout = '5s';
