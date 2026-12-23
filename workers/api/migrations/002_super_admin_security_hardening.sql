-- Non-Destructive Idempotent Security Hardening Migration for Naadferry Music Distribution (rudraatma-api-v2)
-- Safe for existing Neon PostgreSQL databases with live artist, release, order, and royalty data.
-- Contains ZERO DROP, TRUNCATE, or user-data DELETE statements.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (id, description)
VALUES
  ('001_workers_pg_compatibility', 'Initial idempotent Cloudflare Workers PostgreSQL compatibility schema'),
  ('002_super_admin_security_hardening', 'Session metadata columns, OTP used_at audit tracking, and auth/security indexes')
ON CONFLICT (id) DO NOTHING;

-- Harden sessions table non-destructively
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_role TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ip_hash TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_agent_hash TEXT;

-- Track OTP consumption timestamp cleanly
ALTER TABLE otp_codes ADD COLUMN IF NOT EXISTS used_at BIGINT;

-- Indexes for fast expiration, role checks, rate limiting, and audit lookups
CREATE INDEX IF NOT EXISTS idx_otp_codes_expires_at ON otp_codes(expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON auth_rate_limits(window_reset_at);
