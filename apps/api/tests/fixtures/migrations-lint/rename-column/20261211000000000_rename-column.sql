-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players RENAME COLUMN created_at TO joined_at;
-- Down Migration
SET LOCAL lock_timeout = '5s';
