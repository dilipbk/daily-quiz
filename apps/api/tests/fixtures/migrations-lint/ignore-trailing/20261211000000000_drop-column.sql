-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players DROP COLUMN nickname; -- squawk-ignore ban-drop-column

-- Down Migration
SET LOCAL lock_timeout = '5s';
