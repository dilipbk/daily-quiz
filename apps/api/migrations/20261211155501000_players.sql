-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- The row every game table hangs from (D1, ADR 0092, BE-02). A player's kind, daily goal and
-- anything personal arrive with the tickets that own them.
CREATE TABLE players (
  id uuid CONSTRAINT players_pkey PRIMARY KEY DEFAULT uuidv7(),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A player is never changed or removed through the API's role; erasure arrives with its ticket.
GRANT SELECT, INSERT ON players TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE players;
