-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ALTER COLUMN goal SET NOT NULL;
-- Down Migration
SET LOCAL lock_timeout = '5s';
