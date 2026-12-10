-- Up Migration
-- A data migration whose cast fails on that row: Postgres's message quotes the row's value.
ALTER TABLE smoke_rows ALTER COLUMN ref TYPE uuid USING ref::uuid;

-- Down Migration
ALTER TABLE smoke_rows ALTER COLUMN ref TYPE text;
