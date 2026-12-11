-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers_copy (LIKE answers INCLUDING ALL);

-- Down Migration
SET LOCAL lock_timeout = '5s';
