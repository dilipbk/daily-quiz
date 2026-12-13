-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- The admin console's role (ADR 0111). It holds what only a staff action may do.
GRANT USAGE ON SCHEMA public TO app_admin_runtime;

-- A member of staff, by the handle content files name people by (ADR 0082). A handle is never
-- deleted or renamed: a leaver is disabled. No password_hash means nobody can sign in as it.
CREATE TABLE staff (
  handle text CONSTRAINT staff_pkey PRIMARY KEY
    CONSTRAINT staff_handle_check CHECK (handle ~ '^[a-z0-9][a-z0-9-]{0,38}$'),
  role text NOT NULL CONSTRAINT staff_role_check CHECK (role IN ('reviewer', 'admin')),
  password_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz
);

GRANT SELECT, INSERT ON staff TO app_admin_runtime;
GRANT UPDATE (password_hash, disabled_at) ON staff TO app_admin_runtime;

-- A staff session, by the SHA-256 of the token its cookie holds. DELETE is how one ends.
CREATE TABLE staff_sessions (
  token_hash bytea CONSTRAINT staff_sessions_pkey PRIMARY KEY
    CONSTRAINT staff_sessions_token_hash_check CHECK (octet_length(token_hash) = 32),
  handle text NOT NULL CONSTRAINT staff_sessions_handle_fkey REFERENCES staff (handle),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX staff_sessions_handle_idx ON staff_sessions (handle);
GRANT SELECT, INSERT, DELETE ON staff_sessions TO app_admin_runtime;

-- A version a reviewer turned down. Appended to, never changed.
CREATE TABLE content_rejections (
  kind text NOT NULL,
  id text NOT NULL,
  version integer NOT NULL,
  reviewer text NOT NULL CONSTRAINT content_rejections_reviewer_fkey REFERENCES staff (handle),
  reason text NOT NULL CONSTRAINT content_rejections_reason_check
    CHECK (reason IN ('inaccurate', 'unclear', 'duplicate', 'guidelines', 'other')),
  note text CONSTRAINT content_rejections_note_check CHECK (char_length(note) <= 500),
  rejected_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_rejections_pkey PRIMARY KEY (kind, id, version),
  CONSTRAINT content_rejections_kind_id_version_fkey
    FOREIGN KEY (kind, id, version) REFERENCES content_versions (kind, id, version)
);

GRANT SELECT, INSERT ON content_rejections TO app_admin_runtime;

-- What staff did (roadmap §7). Appended to, never changed. The actor is a handle, the handle a
-- refused sign-in claimed, or `cli` for the staff command, so it references nothing.
CREATE TABLE admin_audit_log (
  id uuid CONSTRAINT admin_audit_log_pkey PRIMARY KEY DEFAULT uuidv7(),
  at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  action text NOT NULL CONSTRAINT admin_audit_log_action_check CHECK (action IN (
    'sign_in_attempt', 'sign_in', 'sign_in_refused', 'sign_out', 'approve', 'reject', 'edit', 'retire',
    'staff_add', 'staff_disable', 'staff_password')),
  kind text,
  item_id text,
  version integer,
  detail jsonb
);

-- Sign-in counts a handle's attempts.
CREATE INDEX admin_audit_log_actor_at_idx ON admin_audit_log (actor, at);

GRANT SELECT, INSERT ON admin_audit_log TO app_admin_runtime;

-- Anyone a publication already names becomes staff who cannot sign in, so the key below holds.
INSERT INTO staff (handle, role)
SELECT DISTINCT reviewer, 'reviewer' FROM content_publications
ON CONFLICT (handle) DO NOTHING;

-- A named reviewer is a member of staff (DLY-08, SAFE-07), and so is whoever edited a version.
-- The next migration validates both keys: validating in this one is what the lint refuses.
ALTER TABLE content_publications
  ADD CONSTRAINT content_publications_reviewer_fkey
  FOREIGN KEY (reviewer) REFERENCES staff (handle) NOT VALID;

ALTER TABLE content_versions ADD COLUMN edited_by text;
ALTER TABLE content_versions
  ADD CONSTRAINT content_versions_edited_by_fkey
  FOREIGN KEY (edited_by) REFERENCES staff (handle) NOT VALID;

-- Review, edit, publish and retire are the admin role's.
GRANT SELECT ON content_items, content_versions, content_publications, media_assets
  TO app_admin_runtime;
GRANT INSERT ON content_versions, content_publications, media_assets TO app_admin_runtime;
GRANT UPDATE (retired_at) ON content_items TO app_admin_runtime;

-- The application's role can no longer publish or retire (ADR 0108's accepted gap).
-- contract: last reader gone in none: only the seed published as this role, and it moves with this
REVOKE INSERT ON content_publications FROM app_runtime;
-- contract: last reader gone in none: no code of this role ever retired an item
REVOKE UPDATE (retired_at) ON content_items FROM app_runtime;

-- Down Migration
SET LOCAL lock_timeout = '5s';

GRANT INSERT ON content_publications TO app_runtime;
GRANT UPDATE (retired_at) ON content_items TO app_runtime;
REVOKE ALL ON content_items, content_versions, content_publications, media_assets
  FROM app_admin_runtime;
ALTER TABLE content_versions DROP CONSTRAINT content_versions_edited_by_fkey;
ALTER TABLE content_versions DROP COLUMN edited_by;
ALTER TABLE content_publications DROP CONSTRAINT content_publications_reviewer_fkey;
DROP TABLE admin_audit_log;
DROP TABLE content_rejections;
DROP TABLE staff_sessions;
DROP TABLE staff;
REVOKE USAGE ON SCHEMA public FROM app_admin_runtime;
