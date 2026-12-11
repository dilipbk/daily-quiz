-- Up Migration
SET LOCAL lock_timeout = '5s';

DROP TABLE players;
-- Down Migration
SET LOCAL lock_timeout = '5s';
