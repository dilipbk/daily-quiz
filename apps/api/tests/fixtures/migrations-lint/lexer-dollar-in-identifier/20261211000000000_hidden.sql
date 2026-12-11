-- Up Migration
SET LOCAL lock_timeout = '5s';

SELECT 1 AS a$b$;
CREATE TABLE hidden (id bigint PRIMARY KEY);
SELECT 2 AS c$b$;

-- Down Migration
SET LOCAL lock_timeout = '5s';
