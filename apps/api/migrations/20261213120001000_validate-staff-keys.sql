-- Up Migration
SET LOCAL lock_timeout = '5s';

-- Apart from the migration that added them, so the scan holds no lock that blocks a write.
ALTER TABLE content_publications VALIDATE CONSTRAINT content_publications_reviewer_fkey;
ALTER TABLE content_versions VALIDATE CONSTRAINT content_versions_edited_by_fkey;

-- Down Migration
-- Nothing to undo: a validated key stays valid until it is dropped.
