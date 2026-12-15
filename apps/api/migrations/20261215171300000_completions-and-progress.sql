-- Up Migration
SET LOCAL lock_timeout = '5s';

-- What a completed session is credited with (ADR 0121). Each ledger's unique key is what makes a
-- retried or parallel completion count once, whatever the application does.
CREATE TABLE completions (
  -- One completion per session: the first to commit wins.
  session_id uuid CONSTRAINT completions_pkey PRIMARY KEY
    CONSTRAINT completions_session_id_fkey REFERENCES sessions (id),
  player_id uuid NOT NULL CONSTRAINT completions_player_id_fkey REFERENCES players (id),
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  engine_version integer NOT NULL,
  -- The instant the day was credited from: the device's, or the arrival when that can't be.
  completed_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL,
  credited_date date NOT NULL,
  -- The Global Daily's own date, for the percentile; null for any other source.
  daily_date date,
  total_points integer NOT NULL,
  -- False leaves it out of other players' percentile (SEC-05).
  ranked boolean NOT NULL,
  signals text[] NOT NULL CONSTRAINT completions_signals_check CHECK (signals <@ ARRAY[
    'timed_mismatch', 'unanswered_untimed', 'too_fast', 'clock_reversed',
    'completed_at_out_of_range', 'unknown_zone', 'offset_not_of_zone']),
  answers jsonb NOT NULL,
  result jsonb NOT NULL,
  CONSTRAINT completions_player_id_idempotency_key_key UNIQUE (player_id, idempotency_key)
);

-- The percentile counts one date's rows from the index alone (DLY-06).
CREATE INDEX completions_daily_date_total_points_idx ON completions (daily_date, total_points)
  WHERE ranked AND daily_date IS NOT NULL;

CREATE TABLE xp_events (
  id uuid CONSTRAINT xp_events_pkey PRIMARY KEY DEFAULT uuidv7(),
  player_id uuid NOT NULL CONSTRAINT xp_events_player_id_fkey REFERENCES players (id),
  session_id uuid NOT NULL CONSTRAINT xp_events_session_id_fkey REFERENCES sessions (id),
  local_date date NOT NULL,
  amount integer NOT NULL CONSTRAINT xp_events_amount_check CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT xp_events_session_id_key UNIQUE (session_id)
);

CREATE INDEX xp_events_player_id_local_date_idx ON xp_events (player_id, local_date);

CREATE TABLE streak_days (
  id uuid CONSTRAINT streak_days_pkey PRIMARY KEY DEFAULT uuidv7(),
  player_id uuid NOT NULL CONSTRAINT streak_days_player_id_fkey REFERENCES players (id),
  local_date date NOT NULL,
  session_id uuid NOT NULL CONSTRAINT streak_days_session_id_fkey REFERENCES sessions (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT streak_days_player_id_local_date_key UNIQUE (player_id, local_date),
  -- A session credits one day; also the index a deleted session's foreign-key check needs.
  CONSTRAINT streak_days_session_id_key UNIQUE (session_id)
);

CREATE TABLE player_progress (
  player_id uuid CONSTRAINT player_progress_pkey PRIMARY KEY
    CONSTRAINT player_progress_player_id_fkey REFERENCES players (id),
  xp_total integer NOT NULL,
  -- A high-water mark: it only rises (ADR 0004).
  best_streak integer NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON completions, xp_events, streak_days TO app_runtime;
GRANT SELECT, INSERT, UPDATE ON player_progress TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE player_progress;
DROP TABLE streak_days;
DROP TABLE xp_events;
DROP TABLE completions;
