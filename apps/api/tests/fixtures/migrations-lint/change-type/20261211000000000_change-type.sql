-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ALTER COLUMN created_at TYPE timestamp;
-- Down Migration
SET LOCAL lock_timeout = '5s';
