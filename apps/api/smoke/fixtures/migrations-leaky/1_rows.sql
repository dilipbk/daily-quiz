-- Up Migration
-- A row whose value is not a uuid. The value stands for personal data: it must never be printed.
CREATE TABLE smoke_rows (ref text NOT NULL);
INSERT INTO smoke_rows (ref) VALUES ('BE20-row-value-7f3a');

-- Down Migration
DROP TABLE smoke_rows;
