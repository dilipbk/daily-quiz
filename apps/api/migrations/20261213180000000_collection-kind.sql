-- Up Migration
SET LOCAL lock_timeout = '5s';

-- A collection is a third kind of item (ADRs 0108, 0114). Validated, and the old check dropped,
-- in the next migration.
ALTER TABLE content_items ADD CONSTRAINT content_items_kind_in_check
  CHECK (kind IN ('question', 'quiz', 'collection')) NOT VALID;

-- Down Migration
ALTER TABLE content_items DROP CONSTRAINT content_items_kind_in_check;
