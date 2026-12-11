-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ADD COLUMN goal integer NOT NULL DEFAULT 5;
ALTER TABLE players ADD COLUMN note text;
ALTER TABLE players
  ADD CONSTRAINT players_goal_check CHECK (goal BETWEEN 1 AND 50) NOT VALID;
-- Down Migration
SET LOCAL lock_timeout = '5s';
