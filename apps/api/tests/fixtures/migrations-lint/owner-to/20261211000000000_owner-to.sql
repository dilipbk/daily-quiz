-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players OWNER TO app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
