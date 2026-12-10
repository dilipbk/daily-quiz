-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE answers (id bigint CONSTRAINT answers_pkey PRIMARY KEY);
-- Down Migration
SET LOCAL lock_timeout = '5s';
