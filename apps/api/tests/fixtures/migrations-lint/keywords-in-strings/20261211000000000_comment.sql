-- Up Migration
SET LOCAL lock_timeout = '5s';

COMMENT ON TABLE players IS 'REVOKE ALL; TRUNCATE players; DROP SCHEMA x; DO $$ $$; ALTER TABLE t OWNER TO x';
COMMENT ON COLUMN players.id IS $note$GRANT CREATE ON SCHEMA public TO x; ALTER DEFAULT PRIVILEGES$note$;
-- Down Migration
SET LOCAL lock_timeout = '5s';
