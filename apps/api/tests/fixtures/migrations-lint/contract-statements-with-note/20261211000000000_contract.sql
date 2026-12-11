-- Up Migration
SET LOCAL lock_timeout = '5s';

-- contract: last reader gone in #142
REVOKE SELECT ON players FROM app_runtime;
-- contract: last reader gone in #142
ALTER TABLE players ALTER COLUMN id DROP DEFAULT;
-- contract: last reader gone in #142
TRUNCATE players;
-- contract: last reader gone in #142
DROP SCHEMA reports;
-- Down Migration
SET LOCAL lock_timeout = '5s';
