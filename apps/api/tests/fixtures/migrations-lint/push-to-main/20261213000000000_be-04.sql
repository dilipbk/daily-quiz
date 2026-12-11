-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE streaks (id int CONSTRAINT streaks_pkey PRIMARY KEY);
-- Down Migration
SET LOCAL lock_timeout = '5s';
