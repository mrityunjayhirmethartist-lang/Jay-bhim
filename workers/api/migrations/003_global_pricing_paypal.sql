-- Non-Destructive Idempotent Migration 003: Global Pricing, PayPal Gateway, Disputes & Pricing Audit Logs
-- Safe for existing Neon PostgreSQL databases with live artist, release, order, and royalty records.
-- Contains ZERO DROP, TRUNCATE, or user-data DELETE statements.

-- Register migration
INSERT INTO schema_migrations (id, description)
VALUES (
  '003_global_pricing_paypal',
  'Global country-based pricing, PayPal order/dispute columns, webhook gateway tracking, and pricing audit logs'
)
ON CONFLICT (id) DO NOTHING;

-- Allow decimal currency amounts (e.g., USD 3.99, 8.99, 15.99) losslessly alongside existing INR integers
ALTER TABLE razorpay_orders ALTER COLUMN amount TYPE DOUBLE PRECISION;

-- Extend existing orders table non-destructively for multi-gateway (Razorpay + PayPal) tracking
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'RAZORPAY';
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS artist_country TEXT;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS expected_amount DOUBLE PRECISION;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS verified_amount DOUBLE PRECISION;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS verified_currency TEXT;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS gateway_order_id TEXT;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS dispute_status TEXT;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS dispute_reason TEXT;
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS disputed_at TIMESTAMPTZ;

-- Backfill expected_amount safely for existing rows where NULL
UPDATE razorpay_orders SET expected_amount = amount WHERE expected_amount IS NULL;

-- Track webhook gateway source while preserving existing rows and primary key idempotency
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS gateway TEXT NOT NULL DEFAULT 'RAZORPAY';

-- Immutable administrative pricing change log
CREATE TABLE IF NOT EXISTS pricing_audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  region TEXT NOT NULL,
  plan_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  previous_price DOUBLE PRECISION,
  new_price DOUBLE PRECISION,
  previous_enabled BOOLEAN,
  new_enabled BOOLEAN,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_gateway ON razorpay_orders(gateway);
CREATE INDEX IF NOT EXISTS idx_orders_currency ON razorpay_orders(currency);
CREATE INDEX IF NOT EXISTS idx_orders_status ON razorpay_orders(status);
CREATE INDEX IF NOT EXISTS idx_pricing_audit_created_at ON pricing_audit_logs(created_at DESC);
