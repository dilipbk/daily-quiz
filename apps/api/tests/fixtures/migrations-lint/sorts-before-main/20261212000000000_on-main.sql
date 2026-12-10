-- Up Migration
SET LOCAL lock_timeout = '5s';

CREATE TABLE scores (id bigint CONSTRAINT scores_pkey PRIMARY KEY);
-- Down Migration
SET LOCAL lock_timeout = '5s';
