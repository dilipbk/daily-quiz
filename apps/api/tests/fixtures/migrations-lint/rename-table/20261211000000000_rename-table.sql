-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players RENAME TO people;
-- Down Migration
SET LOCAL lock_timeout = '5s';
