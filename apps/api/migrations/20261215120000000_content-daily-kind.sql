-- Up Migration
SET LOCAL lock_timeout = '5s';

-- A daily is a fourth kind of item (ADRs 0108, 0119). Validated, and the old check dropped, in
-- the next migration.
ALTER TABLE content_items ADD CONSTRAINT content_items_kind_daily_check
  CHECK (kind IN ('question', 'quiz', 'collection', 'daily')) NOT VALID;

-- Down Migration
ALTER TABLE content_items DROP CONSTRAINT content_items_kind_daily_check;
