-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ALTER COLUMN id DROP DEFAULT;
-- Down Migration
SET LOCAL lock_timeout = '5s';
