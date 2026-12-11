-- Up Migration
SET LOCAL lock_timeout = '5s';

TRUNCATE players;
-- Down Migration
SET LOCAL lock_timeout = '5s';
