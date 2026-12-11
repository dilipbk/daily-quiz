-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- Only the roles a migration names may use the schema. app_runtime is given its use here and a
-- table's rights in the migration that creates the table; nobody but the owner may create in it
-- (D2, BE-02).
-- contract: last reader gone in none: no release has run before this, the first migration
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

REVOKE USAGE ON SCHEMA public FROM app_runtime;
-- Postgres 15's default for the public schema: everyone may use it, only its owner create in it.
GRANT USAGE ON SCHEMA public TO PUBLIC;
