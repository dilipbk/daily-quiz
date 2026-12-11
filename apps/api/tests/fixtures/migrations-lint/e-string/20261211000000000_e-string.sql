-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER TABLE players ADD COLUMN note text DEFAULT E'it\'s UNIQUE';

-- Down Migration
SET LOCAL lock_timeout = '5s';
