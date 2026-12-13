-- The API's two roles, made once per cluster by its owner, never by a migration (D2, BE-02).
-- A role is cluster-wide and a migration is per database, so migrations only GRANT, to
-- app_runtime, and the migration role needs no CREATEROLE. Safe to run again: it creates what is
-- missing and changes nothing else. It sets no password: the owner sets app_api's from the secret
-- store. On Neon, run it as SQL: a role made in the console is given neon_superuser.

DO $bootstrap$
BEGIN
  -- Holds every grant; nobody logs in as it.
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime NOLOGIN;
  END IF;
  -- What DATABASE_URL connects as. CREATE ROLE's defaults leave it no other attribute: not a
  -- superuser, no CREATEDB, no CREATEROLE, no REPLICATION, no BYPASSRLS.
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_api') THEN
    CREATE ROLE app_api LOGIN;
  END IF;
  -- The admin console's pair (ADR 0111): app_admin_runtime holds what only staff actions may do,
  -- publishing among them, and ADMIN_DATABASE_URL connects as app_admin.
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_admin_runtime') THEN
    CREATE ROLE app_admin_runtime NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'app_admin') THEN
    CREATE ROLE app_admin LOGIN;
  END IF;
END
$bootstrap$;

GRANT app_runtime TO app_api;
GRANT app_admin_runtime TO app_admin;
