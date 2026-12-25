-- Non-Destructive Idempotent Migration 005: Two-Step Artist / Label Approval with Digital Agreement Upload
-- Adds official agreement template versioning (separate Artist & Label templates) and private signed agreement submissions.
-- Safe for existing Neon PostgreSQL databases with live artist, release, order, and royalty records.
-- Contains ZERO DROP, TRUNCATE, or user-data DELETE statements.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (id, description)
VALUES (
  '005_two_step_agreement_approval',
  'Two-stage artist/label approval workflow with versioned Artist/Label agreement templates and private signed PDF verification'
)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS agreement_templates (
  id TEXT PRIMARY KEY,
  agreement_type TEXT NOT NULL CHECK (agreement_type IN ('artist', 'label')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  file_id TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  size_bytes BIGINT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'postgres',
  is_active BOOLEAN NOT NULL DEFAULT false,
  uploaded_by_id TEXT NOT NULL,
  uploaded_by_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agreement_templates_type_active ON agreement_templates(agreement_type, is_active);
CREATE INDEX IF NOT EXISTS idx_agreement_templates_created_at ON agreement_templates(created_at DESC);

CREATE TABLE IF NOT EXISTS signed_agreements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  artist_name TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL CHECK (account_type IN ('artist', 'label')),
  template_id TEXT,
  template_version INTEGER,
  template_title TEXT NOT NULL DEFAULT '',
  file_id TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  size_bytes BIGINT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'postgres',
  status TEXT NOT NULL DEFAULT 'UNDER_REVIEW' CHECK (status IN ('UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  submission_number INTEGER NOT NULL DEFAULT 1,
  rejection_reason TEXT,
  reviewed_by TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_signed_agreements_user_id ON signed_agreements(user_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_signed_agreements_status ON signed_agreements(status);
