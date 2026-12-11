-- Up Migration
SET LOCAL lock_timeout = '5s';

COMMENT ON TABLE players IS 'see squawk-ignore in ADR 0093';

-- Down Migration
SET LOCAL lock_timeout = '5s';
