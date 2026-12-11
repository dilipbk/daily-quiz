-- Up Migration
SET LOCAL lock_timeout = '5s';

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
