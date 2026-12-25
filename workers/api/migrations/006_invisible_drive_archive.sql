-- Non-Destructive Idempotent Migration 006: Invisible Google Drive Archive (Super Admin Managed)
-- Stores encrypted server-side Google Workspace OAuth tokens, private folder cache,
-- verified archive file metadata, and immutable archive/download logs.
-- Safe for existing Neon PostgreSQL databases. Contains ZERO DROP, TRUNCATE, or DELETE statements.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (id, description)
VALUES (
  '006_invisible_drive_archive',
  'Private server-side Google Drive archive tables with encrypted OAuth tokens, resumable metadata, checksum verification, and audit logs'
)
ON CONFLICT (id) DO NOTHING;

-- Singleton connection record storing AES-256-GCM encrypted OAuth credentials (Super Admin only)
CREATE TABLE IF NOT EXISTS drive_archive_connection (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'needs_reconnect', 'disconnected', 'error')),
  access_token_enc TEXT,
  refresh_token_enc TEXT,
  token_type TEXT DEFAULT 'Bearer',
  scope TEXT,
  expiry_date BIGINT,
  google_account_email TEXT,
  google_account_name TEXT,
  root_folder_id TEXT,
  root_folder_name TEXT DEFAULT 'Naadferry Artist Archive',
  quota_limit_bytes BIGINT,
  quota_usage_bytes BIGINT,
  quota_usage_drive_bytes BIGINT,
  quota_usage_trash_bytes BIGINT,
  quota_checked_at TIMESTAMPTZ,
  last_error TEXT,
  connected_by TEXT,
  connected_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Private folder hierarchy cache to prevent duplicate Drive folder creation
CREATE TABLE IF NOT EXISTS drive_archive_folders (
  id TEXT PRIMARY KEY,
  folder_path TEXT UNIQUE NOT NULL,
  drive_folder_id TEXT NOT NULL,
  parent_folder_id TEXT,
  folder_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drive_archive_folders_path ON drive_archive_folders(folder_path);

-- Tracked archive files (Drive File IDs stay strictly server-side; never exposed to artists/labels)
CREATE TABLE IF NOT EXISTS drive_archive_files (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  entity_type TEXT NOT NULL DEFAULT 'artist' CHECK (entity_type IN ('artist', 'label')),
  entity_id TEXT NOT NULL,
  release_id TEXT,
  track_number INTEGER,
  file_kind TEXT NOT NULL CHECK (file_kind IN ('master', 'artwork', 'metadata', 'artist_image')),
  source_file_id TEXT,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  checksum_sha256 TEXT,
  checksum_md5 TEXT,
  drive_file_id TEXT,
  drive_folder_id TEXT,
  drive_folder_path TEXT,
  upload_session_url_enc TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'uploading', 'verifying', 'archived', 'failed')),
  verified BOOLEAN NOT NULL DEFAULT false,
  verified_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  duplicate_of_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_drive_archive_source_kind_uniq
  ON drive_archive_files(source_file_id, file_kind)
  WHERE source_file_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_drive_archive_owner ON drive_archive_folders(folder_path);
CREATE INDEX IF NOT EXISTS idx_drive_archive_files_owner ON drive_archive_files(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_drive_archive_files_release ON drive_archive_files(release_id);
CREATE INDEX IF NOT EXISTS idx_drive_archive_files_status ON drive_archive_files(status);
CREATE INDEX IF NOT EXISTS idx_drive_archive_files_entity ON drive_archive_files(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_drive_archive_files_sha256 ON drive_archive_files(owner_user_id, checksum_sha256);

-- Immutable archive & download logs (never contains OAuth tokens or raw Drive URLs)
CREATE TABLE IF NOT EXISTS drive_archive_logs (
  id TEXT PRIMARY KEY,
  archive_file_id TEXT,
  actor_user_id TEXT,
  actor_email TEXT,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  details TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_drive_archive_logs_created ON drive_archive_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_drive_archive_logs_file ON drive_archive_logs(archive_file_id);
