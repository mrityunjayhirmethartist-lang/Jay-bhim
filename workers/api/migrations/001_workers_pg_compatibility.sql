-- Non-Destructive Idempotent Migration for Naadferry Music Distribution (Neon PostgreSQL)
-- Safe to run on an existing Neon PostgreSQL database containing live user/release/payment records.
-- Contains ZERO DROP, TRUNCATE, or user-data DELETE statements.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  country TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'artist',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_test_user BOOLEAN NOT NULL DEFAULT false,
  account_status TEXT NOT NULL DEFAULT 'active',
  status_reason TEXT,
  selected_plan_id TEXT,
  kyc JSONB,
  artist_profile JSONB,
  artist_profile_status TEXT DEFAULT 'DRAFT',
  promo_opt_out BOOLEAN NOT NULL DEFAULT false,
  promo_opt_out_at TIMESTAMPTZ,
  promo_opt_out_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_test_user BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS status_reason TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS kyc JSONB;
ALTER TABLE users ADD COLUMN IF NOT EXISTS artist_profile JSONB;
ALTER TABLE users ADD COLUMN IF NOT EXISTS artist_profile_status TEXT DEFAULT 'DRAFT';
ALTER TABLE users ADD COLUMN IF NOT EXISTS promo_opt_out BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS promo_opt_out_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS promo_opt_out_token TEXT;

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_codes (
  key TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_sent_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at_ms BIGINT,
  last_seen_at_ms BIGINT
);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS created_at_ms BIGINT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen_at_ms BIGINT;

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT NOT NULL DEFAULT 0,
  last_attempt BIGINT NOT NULL DEFAULT 0,
  window_reset_at BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_dashboards (
  user_id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS razorpay_orders (
  order_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  plan_type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL,
  recurring_consent BOOLEAN NOT NULL DEFAULT false,
  auto_renew BOOLEAN NOT NULL DEFAULT false,
  payment_id TEXT,
  signature TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  is_test_mode BOOLEAN NOT NULL DEFAULT true,
  refunded_at TIMESTAMPTZ,
  refund_reason TEXT
);
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS refund_reason TEXT;

CREATE TABLE IF NOT EXISTS razorpay_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL,
  release_id TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  admin_reason TEXT,
  release_title TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  artwork_url TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  expires_at BIGINT NOT NULL,
  read_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS drive_connections (
  user_id TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  email TEXT,
  display_name TEXT,
  photo_url TEXT,
  connected_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS gmail_connections (
  user_id TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  expiry_date BIGINT,
  email TEXT,
  display_name TEXT,
  photo_url TEXT,
  connected_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS uploaded_files (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  category TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_provider TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_bytes BYTEA,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_review_jobs (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  trigger_type TEXT NOT NULL DEFAULT 'initial',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_review_results (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  release_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  decision TEXT NOT NULL,
  risk_score INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  findings JSONB NOT NULL,
  copyright_status TEXT NOT NULL,
  metadata_score INTEGER NOT NULL DEFAULT 0,
  audio_compliance_score INTEGER NOT NULL DEFAULT 0,
  artwork_compliance_score INTEGER NOT NULL DEFAULT 0,
  recommended_action TEXT NOT NULL,
  model_used TEXT NOT NULL,
  raw_ai_output JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audio_fingerprints (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  track_number INTEGER NOT NULL,
  track_title TEXT NOT NULL,
  user_id TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  fingerprint TEXT NOT NULL,
  fingerprint_hash TEXT NOT NULL,
  acoustid_lookup_id TEXT,
  file_size_bytes BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS acoustid_matches (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  track_number INTEGER NOT NULL,
  fingerprint_id TEXT NOT NULL,
  acoustid_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  acoustid_id TEXT,
  matched_title TEXT,
  matched_artist TEXT,
  matched_recording_mbid TEXT,
  matched_release_group TEXT,
  is_duplicate_internal BOOLEAN NOT NULL DEFAULT false,
  matched_internal_release_id TEXT,
  status TEXT NOT NULL DEFAULT 'clear',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS release_compliance_reports (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  report_version INTEGER NOT NULL DEFAULT 1,
  overall_status TEXT NOT NULL,
  metadata_audit JSONB NOT NULL,
  audio_audit JSONB NOT NULL,
  artwork_audit JSONB NOT NULL,
  duplicate_audit JSONB NOT NULL,
  copyright_audit JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS release_review_history (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_service_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_audit_logs (
  id TEXT PRIMARY KEY,
  release_id TEXT,
  job_id TEXT,
  actor TEXT NOT NULL,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS release_appeals (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  explanation TEXT NOT NULL,
  evidence_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_response TEXT,
  reviewed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS admin_approval_requests (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  target_user_id TEXT,
  target_user_email TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_summary TEXT,
  risk_level TEXT NOT NULL DEFAULT 'MEDIUM',
  requested_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  decided_by TEXT,
  decision_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id TEXT PRIMARY KEY,
  feature TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  actor_email TEXT,
  entity_id TEXT,
  success BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promotional_allocations (
  id TEXT PRIMARY KEY,
  slot_number INTEGER UNIQUE NOT NULL,
  user_id TEXT UNIQUE NOT NULL,
  user_email TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  plan_id TEXT NOT NULL DEFAULT 'promo-first-10-monthly',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  approved_by TEXT NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_by TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS artist_profile_submissions (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  user_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  completion_percent INTEGER NOT NULL DEFAULT 0,
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_notes TEXT,
  rejection_reason TEXT,
  reviewed_by TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_ledger_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  entry_type TEXT NOT NULL,
  amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'CLEARED',
  reference_id TEXT,
  statement_month TEXT,
  description TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'dsp_statement',
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS verified_royalty_statements (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  month TEXT NOT NULL,
  month_label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Cleared',
  gross_royalty DOUBLE PRECISION NOT NULL DEFAULT 0,
  net_royalty DOUBLE PRECISION NOT NULL DEFAULT 0,
  streams BIGINT NOT NULL DEFAULT 0,
  dsp_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  statement_ref TEXT,
  payout_date TEXT,
  verified_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
  method TEXT NOT NULL,
  details TEXT,
  reference TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  processed_by TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS email_queue (
  id TEXT PRIMARY KEY,
  recipient_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  purpose TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS youtube_connections (
  user_id TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_type TEXT,
  scope TEXT,
  expiry_date BIGINT,
  channel_id TEXT,
  channel_title TEXT,
  channel_thumbnail TEXT,
  channel_custom_url TEXT,
  subscriber_count BIGINT,
  video_count BIGINT,
  view_count BIGINT,
  status TEXT NOT NULL DEFAULT 'connected',
  last_error TEXT,
  connected_at BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  app_origin TEXT,
  expires_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(recipient_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON razorpay_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_ledger_user_id ON financial_ledger_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_statements_user_id ON verified_royalty_statements(user_id);
CREATE INDEX IF NOT EXISTS idx_payouts_user_id ON payout_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_release_id ON ai_review_jobs(release_id);
CREATE INDEX IF NOT EXISTS idx_ai_results_release_id ON ai_review_results(release_id);
CREATE INDEX IF NOT EXISTS idx_oauth_states_expires ON oauth_states(expires_at);
