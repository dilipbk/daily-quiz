-- Up Migration
SET LOCAL lock_timeout = '5s';

-- squawk-ignore ban-drop-column
ALTER TABLE players DROP COLUMN created_at;
-- Down Migration
SET LOCAL lock_timeout = '5s';
