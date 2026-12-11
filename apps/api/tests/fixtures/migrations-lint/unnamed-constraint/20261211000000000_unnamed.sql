-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers (
  id bigint PRIMARY KEY,
  player_id uuid CONSTRAINT answers_player_id_fkey REFERENCES players (id),
  points integer NOT NULL CHECK (points >= 0)
);
CREATE INDEX ON answers (player_id);
-- Down Migration
SET LOCAL lock_timeout = '5s';
