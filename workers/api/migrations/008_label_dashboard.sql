-- 008_label_dashboard.sql
-- Non-destructive, idempotent schema for the Naadferry Label Dashboard
-- DO NOT execute in production without explicit confirmation.

CREATE TABLE IF NOT EXISTS label_artist_invitations (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  label_name TEXT NOT NULL DEFAULT '',
  artist_email TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  artist_user_id TEXT,
  proposed_label_share_pct NUMERIC(5,2) NOT NULL DEFAULT 20,
  proposed_artist_share_pct NUMERIC(5,2) NOT NULL DEFAULT 80,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  response_note TEXT,
  invited_by_id TEXT NOT NULL,
  invited_by_email TEXT NOT NULL,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_inv_owner ON label_artist_invitations(label_owner_id);
CREATE INDEX IF NOT EXISTS idx_label_inv_email ON label_artist_invitations(LOWER(artist_email));

CREATE TABLE IF NOT EXISTS label_artist_links (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  artist_user_id TEXT,
  artist_email TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  stage_name TEXT NOT NULL DEFAULT '',
  primary_genre TEXT NOT NULL DEFAULT 'Independent',
  country TEXT NOT NULL DEFAULT 'India',
  phone TEXT NOT NULL DEFAULT '',
  spotify_url TEXT NOT NULL DEFAULT '',
  apple_music_url TEXT NOT NULL DEFAULT '',
  invitation_id TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  rights_granted BOOLEAN NOT NULL DEFAULT FALSE,
  agreement_status TEXT NOT NULL DEFAULT 'NONE',
  notes TEXT NOT NULL DEFAULT '',
  linked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_label_artist_unique ON label_artist_links(label_owner_id, LOWER(artist_email));

CREATE TABLE IF NOT EXISTS label_releases (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  source_release_id TEXT,
  source_user_id TEXT,
  artist_link_id TEXT,
  artist_name TEXT NOT NULL,
  title TEXT NOT NULL,
  release_type TEXT NOT NULL DEFAULT 'Single',
  upc TEXT NOT NULL DEFAULT '',
  isrc TEXT NOT NULL DEFAULT '',
  catalog_number TEXT NOT NULL DEFAULT '',
  label_name TEXT NOT NULL DEFAULT '',
  primary_genre TEXT NOT NULL DEFAULT 'Independent',
  secondary_genre TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'Hindi',
  release_date TEXT NOT NULL DEFAULT '',
  p_line TEXT NOT NULL DEFAULT '',
  c_line TEXT NOT NULL DEFAULT '',
  copyright_owner TEXT NOT NULL DEFAULT '',
  territories TEXT NOT NULL DEFAULT 'Worldwide',
  tracks_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'Submitted',
  batch_id TEXT,
  streams BIGINT NOT NULL DEFAULT 0,
  gross_royalty_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_releases_owner ON label_releases(label_owner_id);

CREATE TABLE IF NOT EXISTS label_artist_agreements (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  artist_link_id TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  artist_email TEXT NOT NULL,
  title TEXT NOT NULL,
  agreement_type TEXT NOT NULL DEFAULT 'Exclusive Distribution',
  label_share_pct NUMERIC(5,2) NOT NULL DEFAULT 20,
  artist_share_pct NUMERIC(5,2) NOT NULL DEFAULT 80,
  territories TEXT NOT NULL DEFAULT 'Worldwide',
  effective_date TEXT NOT NULL DEFAULT '',
  expiry_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  document_ref TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_by_email TEXT NOT NULL DEFAULT '',
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_agreements_owner ON label_artist_agreements(label_owner_id);

CREATE TABLE IF NOT EXISTS label_rights_records (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  artist_link_id TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  release_id TEXT,
  release_title TEXT NOT NULL DEFAULT '',
  scope_type TEXT NOT NULL DEFAULT 'RELEASE',
  rights_type TEXT NOT NULL DEFAULT 'Digital Distribution',
  territories TEXT NOT NULL DEFAULT 'Worldwide',
  platforms TEXT NOT NULL DEFAULT 'All DSPs',
  exclusive BOOLEAN NOT NULL DEFAULT FALSE,
  agreement_id TEXT,
  authorization_ref TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING_AUTHORIZATION',
  effective_from TEXT NOT NULL DEFAULT '',
  effective_to TEXT NOT NULL DEFAULT '',
  approved_by_email TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_rights_owner ON label_rights_records(label_owner_id);

CREATE TABLE IF NOT EXISTS label_revenue_splits (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  artist_link_id TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  release_id TEXT,
  release_title TEXT NOT NULL DEFAULT '',
  label_share_pct NUMERIC(5,2) NOT NULL DEFAULT 20,
  artist_share_pct NUMERIC(5,2) NOT NULL DEFAULT 80,
  agreement_id TEXT,
  rights_record_id TEXT,
  effective_from TEXT NOT NULL DEFAULT '',
  effective_to TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  notes TEXT NOT NULL DEFAULT '',
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_splits_owner ON label_revenue_splits(label_owner_id);

CREATE TABLE IF NOT EXISTS label_payout_records (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  artist_link_id TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  artist_email TEXT NOT NULL,
  period_label TEXT NOT NULL,
  gross_amount_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  label_commission_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  artist_net_amount_inr NUMERIC(14,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer (NEFT/IMPS)',
  reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  notes TEXT NOT NULL DEFAULT '',
  recorded_by_email TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_payouts_owner ON label_payout_records(label_owner_id);

CREATE TABLE IF NOT EXISTS label_team_members (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  member_user_id TEXT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'VIEWER',
  status TEXT NOT NULL DEFAULT 'INVITED',
  permissions_override JSONB,
  invited_by_email TEXT NOT NULL DEFAULT '',
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  joined_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_label_team_unique ON label_team_members(label_owner_id, LOWER(email));

CREATE TABLE IF NOT EXISTS label_role_permissions (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  role TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_label_role_perm_unique ON label_role_permissions(label_owner_id, role);

CREATE TABLE IF NOT EXISTS label_transfer_requests (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  label_name TEXT NOT NULL DEFAULT '',
  transfer_type TEXT NOT NULL DEFAULT 'INCOMING',
  artist_link_id TEXT,
  artist_name TEXT NOT NULL DEFAULT '',
  artist_email TEXT NOT NULL DEFAULT '',
  release_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  release_titles JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_label_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  authorization_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'PENDING',
  admin_notes TEXT,
  reviewed_by_email TEXT,
  submitted_by_email TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_transfers_owner ON label_transfer_requests(label_owner_id);

CREATE TABLE IF NOT EXISTS label_activity_logs (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_activity_owner ON label_activity_logs(label_owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS label_change_history (
  id TEXT PRIMARY KEY,
  label_owner_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_email TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  module TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  entity_label TEXT NOT NULL DEFAULT '',
  change_type TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_label_change_owner ON label_change_history(label_owner_id, created_at DESC);
