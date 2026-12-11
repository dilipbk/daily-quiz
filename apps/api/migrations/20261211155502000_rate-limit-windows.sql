-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- The rate limiter's counters, shared by every machine (D7, ADR 0094, BE-02). One row per caller
-- per window, swept as requests arrive, not on a timer. Unlogged: counters worth a minute skip
-- the write-ahead log, so the write on every request is cheaper and the hashes never reach
-- recovery history or a replica (a dump still copies them unless it is told not to). A crash or a
-- compute restart empties the table, which resets the counts once.
-- key_hash is HMAC-SHA256 under RATE_LIMIT_HASH_KEY, which the database never holds: no address
-- or player id is stored as it is. It is pseudonymised personal data all the same, kept here by
-- the exception ADR 0092 records (decision 6).
CREATE UNLOGGED TABLE rate_limit_windows (
  key_hash bytea NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  hits integer NOT NULL,
  CONSTRAINT rate_limit_windows_pkey PRIMARY KEY (key_hash, window_start),
  CONSTRAINT rate_limit_windows_key_hash_check CHECK (octet_length(key_hash) = 32)
);

-- A hit inserts or updates its row; the sweep deletes ended windows.
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limit_windows TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE rate_limit_windows;
