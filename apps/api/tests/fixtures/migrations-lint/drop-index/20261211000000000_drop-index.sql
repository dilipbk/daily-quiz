-- Up Migration
SET LOCAL lock_timeout = '5s';

DROP INDEX players_created_at_idx;
-- Down Migration
SET LOCAL lock_timeout = '5s';
