-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE sessions VALIDATE CONSTRAINT sessions_source_columns_check;
-- The new check names every source it allows: nothing is narrowed.
ALTER TABLE sessions DROP CONSTRAINT sessions_source_check;

-- Down Migration
ALTER TABLE sessions ADD CONSTRAINT sessions_source_check
  CHECK (source = 'global_daily') NOT VALID;
