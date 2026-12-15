-- Up Migration
SET LOCAL lock_timeout = '5s';

-- A player's session of a Global Daily (ADRs 0024, 0119). BE-13b and BE-18 widen `source`, and
-- relax local_date and content_version for a quiz. A completion is BE-06's own table.
CREATE TABLE sessions (
  id uuid CONSTRAINT sessions_pkey PRIMARY KEY DEFAULT uuidv7(),
  player_id uuid NOT NULL CONSTRAINT sessions_player_id_fkey REFERENCES players (id),
  source text NOT NULL CONSTRAINT sessions_source_check CHECK (source = 'global_daily'),
  mode text NOT NULL
    CONSTRAINT sessions_mode_check CHECK (mode IN ('standard', 'relaxed', 'practice')),
  local_date date NOT NULL,
  -- The token of the daily's body, which is served for it whatever is retired later.
  content_version text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  -- The get-or-create's guarantee, and the index of its lookup (roadmap §7).
  CONSTRAINT sessions_player_source_date_key UNIQUE (player_id, source, local_date)
);

GRANT SELECT, INSERT ON sessions TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE sessions;
