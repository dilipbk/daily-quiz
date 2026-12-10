-- Up Migration
-- A data migration whose cast fails on a row: the driver's message quotes the row's value.
ALTER TABLE fixture_rows ALTER COLUMN ref TYPE uuid USING ref::uuid;

-- Down Migration
ALTER TABLE fixture_rows ALTER COLUMN ref TYPE text;
