-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers (
  id bigint CONSTRAINT pk PRIMARY KEY,
  player_id uuid CONSTRAINT answers_player_id_fkey REFERENCES players (id),
  points integer NOT NULL CONSTRAINT answers_points_key CHECK (points >= 0)
);
CREATE INDEX answers_by_player ON answers (player_id);

-- Down Migration
SET LOCAL lock_timeout = '5s';
