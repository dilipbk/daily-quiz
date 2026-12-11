-- Up Migration
SET LOCAL lock_timeout = '5s';

REVOKE SELECT ON players FROM app_runtime;
-- Down Migration
SET LOCAL lock_timeout = '5s';
