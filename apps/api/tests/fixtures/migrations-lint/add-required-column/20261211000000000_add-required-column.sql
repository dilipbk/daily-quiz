-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ADD COLUMN goal integer NOT NULL;
-- Down Migration
SET LOCAL lock_timeout = '5s';
