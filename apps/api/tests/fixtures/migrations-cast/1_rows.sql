-- Up Migration
CREATE TABLE fixture_rows (ref text NOT NULL);

-- Down Migration
DROP TABLE fixture_rows;
