-- Up Migration
ALTER TABLE players ADD COLUMN goal integer;
GRANT SELECT ON players TO app_runtime;

-- Down Migration
ALTER TABLE players DROP COLUMN goal;
