-- Up Migration
-- Fail fast rather than queue behind a long transaction, with every request queued behind us.
SET LOCAL lock_timeout = '5s';

-- A question or a quiz, by the id its file mints (ADR 0108). Only retired_at ever changes.
CREATE TABLE content_items (
  kind text NOT NULL CONSTRAINT content_items_kind_check CHECK (kind IN ('question', 'quiz')),
  id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz,
  CONSTRAINT content_items_pkey PRIMARY KEY (kind, id)
);

GRANT SELECT, INSERT ON content_items TO app_runtime;
GRANT UPDATE (retired_at) ON content_items TO app_runtime;

-- Each imported form of an item. Appended to, never changed: sessions point at a version.
CREATE TABLE content_versions (
  kind text NOT NULL,
  id text NOT NULL,
  version integer NOT NULL CONSTRAINT content_versions_version_check CHECK (version >= 1),
  file jsonb NOT NULL,
  file_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_versions_pkey PRIMARY KEY (kind, id, version),
  CONSTRAINT content_versions_kind_id_fkey FOREIGN KEY (kind, id) REFERENCES content_items (kind, id)
);

GRANT SELECT, INSERT ON content_versions TO app_runtime;

-- A version as rendered and approved. Appended to, never changed.
CREATE TABLE content_publications (
  kind text NOT NULL,
  id text NOT NULL,
  version integer NOT NULL,
  published jsonb NOT NULL,
  reviewer text NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_publications_pkey PRIMARY KEY (kind, id, version),
  CONSTRAINT content_publications_kind_id_version_fkey
    FOREIGN KEY (kind, id, version) REFERENCES content_versions (kind, id, version)
);

GRANT SELECT, INSERT ON content_publications TO app_runtime;

-- An original image's variants on R2, by the original's SHA-256. Appended to, never changed.
CREATE TABLE media_assets (
  asset_id text NOT NULL,
  sha256 text NOT NULL,
  asset jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT media_assets_pkey PRIMARY KEY (asset_id, sha256)
);

GRANT SELECT, INSERT ON media_assets TO app_runtime;
