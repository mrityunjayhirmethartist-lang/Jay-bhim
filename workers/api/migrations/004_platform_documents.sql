-- Non-Destructive Idempotent Migration 004: Direct Platform Documents & Resource Management
-- Replaces third-party Google Drive / Google Sheets / Gmail integrations with direct Super Admin file management.
-- Safe for existing Neon PostgreSQL databases with live artist, release, order, and royalty records.
-- Contains ZERO DROP, TRUNCATE, or user-data DELETE statements.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (id, description)
VALUES (
  '004_platform_documents',
  'Direct platform document and spreadsheet management table with visibility, versioning, and download counts'
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS platform_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'General',
  file_id TEXT NOT NULL,
  original_name TEXT NOT NULL,
  extension TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'postgres',
  visibility TEXT NOT NULL DEFAULT 'draft',
  is_published BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1,
  download_count INTEGER NOT NULL DEFAULT 0,
  uploaded_by_id TEXT NOT NULL,
  uploaded_by_email TEXT NOT NULL,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_platform_documents_visibility ON platform_documents(visibility, is_published);
CREATE INDEX IF NOT EXISTS idx_platform_documents_category ON platform_documents(category);
CREATE INDEX IF NOT EXISTS idx_platform_documents_updated_at ON platform_documents(updated_at DESC);
