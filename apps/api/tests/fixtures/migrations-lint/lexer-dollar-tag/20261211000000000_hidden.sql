-- Up Migration
SET LOCAL lock_timeout = '5s';

SELECT $€$'$€$;
CREATE TABLE hidden (id bigint PRIMARY KEY);
SELECT 'y';

-- Down Migration
SET LOCAL lock_timeout = '5s';
