-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players DROP COLUMN created_at;
-- Down Migration
SET LOCAL lock_timeout = '5s';
