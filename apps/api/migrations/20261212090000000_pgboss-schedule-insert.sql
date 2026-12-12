-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- BE-23: the limiter's sweep is the first schedule, and storing one is an insert (an upsert, so
-- the update the first grant gave covers a second start). The first grants held back this one
-- "until a ticket adds a schedule" (the grants block of the pg-boss migration, ADR 0092 decision 7).
-- Nothing else on the table: no DELETE, so the application cannot unschedule.
GRANT INSERT ON pgboss.schedule TO app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

REVOKE INSERT ON pgboss.schedule FROM app_runtime;
