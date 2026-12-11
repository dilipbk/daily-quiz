-- Up Migration
SET LOCAL lock_timeout = '5s';

DROP SCHEMA pgboss CASCADE;
-- Down Migration
SET LOCAL lock_timeout = '5s';
