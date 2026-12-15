-- Up Migration
SET LOCAL lock_timeout = '5s';

-- A run commits its migrations together (migrate.ts), so this scan's locks are held until then.
ALTER TABLE content_items VALIDATE CONSTRAINT content_items_kind_daily_check;
-- The wider check has taken its place: nothing is narrowed.
ALTER TABLE content_items DROP CONSTRAINT content_items_kind_in_check;

-- Down Migration
ALTER TABLE content_items ADD CONSTRAINT content_items_kind_in_check
  CHECK (kind IN ('question', 'quiz', 'collection')) NOT VALID;
