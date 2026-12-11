-- Up Migration
SET LOCAL lock_timeout = '5s';

-- contract: last reader gone in #142
DO $$ BEGIN EXECUTE 'ALTER TABLE players DROP COLUMN created_at'; END $$;
-- contract: last reader gone in #142
ALTER DEFAULT PRIVILEGES GRANT ALL ON TABLES TO app_runtime;
-- reason: handing the table over
ALTER TABLE players OWNER TO app_runtime;
-- contract: last reader gone in #142
GRANT ALL ON SCHEMA public TO app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
