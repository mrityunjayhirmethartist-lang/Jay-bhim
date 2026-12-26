-- Non-Destructive Idempotent Migration 007: PayPal Webhook Reliability & Partial Refund Tracking
-- Extends razorpay_webhook_events with processing/completed/failed retry tracking
-- and adds refunded_amount + lookup indexes to razorpay_orders.
-- Safe for existing Neon PostgreSQL databases. Contains ZERO DROP, TRUNCATE, or DELETE statements.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO schema_migrations (id, description)
VALUES (
  '007_paypal_webhook_reliability',
  'Add retry-safe webhook status/attempt tracking and PayPal partial refund amount + lookup indexes'
)
ON CONFLICT (id) DO NOTHING;

-- Track webhook processing lifecycle so transient failures remain safely retryable
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed';
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS last_error TEXT;
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE razorpay_webhook_events ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_webhook_events_status ON razorpay_webhook_events(status);
CREATE INDEX IF NOT EXISTS idx_webhook_events_gateway_status ON razorpay_webhook_events(gateway, status);

-- Track cumulative refunded amount for partial vs. full refund handling
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS refunded_amount DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Backfill refunded_amount for already-refunded legacy rows without overwriting existing values
UPDATE razorpay_orders
SET refunded_amount = COALESCE(verified_amount, expected_amount, amount)
WHERE status = 'refunded' AND (refunded_amount IS NULL OR refunded_amount = 0);

-- Fast lookups by Capture ID (payment_id) and Gateway Order ID for refund/reversal/dispute webhooks
CREATE INDEX IF NOT EXISTS idx_orders_payment_id ON razorpay_orders(payment_id);
CREATE INDEX IF NOT EXISTS idx_orders_gateway_order_id ON razorpay_orders(gateway_order_id);
