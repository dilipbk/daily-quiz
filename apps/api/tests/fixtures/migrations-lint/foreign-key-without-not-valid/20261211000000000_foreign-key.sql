-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE answers
  ADD CONSTRAINT answers_player_id_fkey FOREIGN KEY (player_id) REFERENCES players (id);
-- Down Migration
SET LOCAL lock_timeout = '5s';
