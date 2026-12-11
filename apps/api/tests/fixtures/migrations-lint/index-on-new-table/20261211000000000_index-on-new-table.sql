-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers (
  id bigint CONSTRAINT answers_pkey PRIMARY KEY,
  player_id uuid NOT NULL,
  CONSTRAINT answers_player_id_fkey FOREIGN KEY (player_id) REFERENCES players (id)
);
CREATE INDEX answers_player_id_idx ON answers (player_id);
GRANT SELECT, INSERT ON answers TO app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
