-- Up Migration
SET LOCAL lock_timeout = '5s';

/* outer /* inner */ ' */
CREATE TABLE hidden (id bigint PRIMARY KEY);
SELECT 'y';

-- Down Migration
SET LOCAL lock_timeout = '5s';
