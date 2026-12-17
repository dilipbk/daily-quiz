-- Up Migration
SET LOCAL lock_timeout = '5s';

-- A player's session of a quiz (ADR 0124). It names no date and no daily's body: it pins its
-- questions instead. Validated, and the old check dropped, in the next migration.
ALTER TABLE sessions ALTER COLUMN local_date DROP NOT NULL;
ALTER TABLE sessions ALTER COLUMN content_version DROP NOT NULL;
-- Counts a player's sessions of one quiz, from 1. A daily has one session, so it stays 1.
ALTER TABLE sessions ADD COLUMN attempt integer NOT NULL DEFAULT 1;
ALTER TABLE sessions ADD COLUMN quiz_id text;
ALTER TABLE sessions ADD COLUMN quiz_version integer;
-- The rules and each question's version, multiplier and limit, frozen when the session was made.
ALTER TABLE sessions ADD COLUMN question_pins jsonb;
ALTER TABLE sessions ADD CONSTRAINT sessions_source_columns_check CHECK (CASE source
  WHEN 'global_daily' THEN num_nulls(local_date, content_version) = 0
    AND num_nonnulls(quiz_id, quiz_version, question_pins) = 0
  WHEN 'quiz' THEN num_nulls(quiz_id, quiz_version, question_pins) = 0
    AND num_nonnulls(local_date, content_version) = 0
  ELSE false END) NOT VALID;

-- Down Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE sessions DROP CONSTRAINT sessions_source_columns_check;
ALTER TABLE sessions DROP COLUMN question_pins;
ALTER TABLE sessions DROP COLUMN quiz_version;
ALTER TABLE sessions DROP COLUMN quiz_id;
ALTER TABLE sessions DROP COLUMN attempt;
ALTER TABLE sessions ALTER COLUMN content_version SET NOT NULL;
ALTER TABLE sessions ALTER COLUMN local_date SET NOT NULL;
