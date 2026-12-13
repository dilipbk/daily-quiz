-- Up Migration
SET LOCAL lock_timeout = '5s';

-- Apart from the migration that added it, so the scan holds no lock that blocks a write.
ALTER TABLE content_items VALIDATE CONSTRAINT content_items_kind_in_check;
-- The wider check has taken its place: nothing is narrowed.
ALTER TABLE content_items DROP CONSTRAINT content_items_kind_check;

-- Down Migration
ALTER TABLE content_items ADD CONSTRAINT content_items_kind_check
  CHECK (kind IN ('question', 'quiz')) NOT VALID;
