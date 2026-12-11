-- Up Migration
SET LOCAL lock_timeout = '5s';

GRANT CREATE ON SCHEMA public TO app_runtime;
GRANT ALL PRIVILEGES ON DATABASE app TO app_runtime;
GRANT USAGE, CREATE ON SCHEMA public TO app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
