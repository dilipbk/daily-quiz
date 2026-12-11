-- Up Migration
SET LOCAL lock_timeout = '5s';

DO $$ BEGIN EXECUTE 'ALTER TABLE players DROP COLUMN created_at'; END $$;
-- Down Migration
SET LOCAL lock_timeout = '5s';
