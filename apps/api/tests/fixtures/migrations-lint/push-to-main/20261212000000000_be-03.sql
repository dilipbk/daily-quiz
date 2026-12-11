-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers (id int CONSTRAINT answers_pkey PRIMARY KEY);
-- Down Migration
SET LOCAL lock_timeout = '5s';
