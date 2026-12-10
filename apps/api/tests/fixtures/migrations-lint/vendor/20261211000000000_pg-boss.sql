-- squawk-ignore-file
-- vendor: pg-boss 12.41.0
-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE SCHEMA pgboss;
CREATE TABLE pgboss.job (id uuid PRIMARY KEY, name text NOT NULL);
CREATE INDEX ON pgboss.job (name);

-- Down Migration
DROP SCHEMA pgboss CASCADE;
