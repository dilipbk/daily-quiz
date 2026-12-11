-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ADD COLUMN token uuid DEFAULT gen_random_uuid();

-- Down Migration
SET LOCAL lock_timeout = '5s';
