-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players RENAME COLUMN owner TO proprietor;
-- Down Migration
SET LOCAL lock_timeout = '5s';
