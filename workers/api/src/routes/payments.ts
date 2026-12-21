import { Hono } from 'hono';
import { AppHonoEnv, AuditLog, RazorpayOrderRecord, SqlDriver, WorkerEnv } from '../types';
import {
  dbCheckIpRateLimit,
  dbGetDashboard,
  dbGetOrderById,
  dbGetPlatformSetting,
  dbGetUserById,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveOrder,
  dbTryRecordWebhookEvent,
  dbUpsertUser
} from '../db/neon';
import { buildPlanCatalog } from '../lib/catalog';
import { base64EncodeText, hmacSha256Hex, randomHex, timingSafeEqualHex } from '../lib/crypto';
import { parseJsonBody } from '../lib/requestBody';
import { getAuthenticatedUser, requireApprovedArtist } from '../middleware/auth';

export const paymentRoutes = new Hono<AppHonoEnv>();

async function createRazorpayOrderOnGateway(
  env: WorkerEnv,
  params: { amountPaise: number; currency: string; receipt: string; notes: Record<string, string> },
  fetcher: typeof fetch = fetch
): Promise<{ success: boolean; orderId: string; isReal: boolean; error?: string }> {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = env.NODE_ENV === 'production';

  if (keyId && keySecret && (keyId.startsWith('rzp_test_') || keyId.startsWith('rzp_live_')) && keySecret.length > 5) {
    try {
      const authHeader = 'Basic ' + base64EncodeText(`${keyId}:${keySecret}`);
      const res = await fetcher('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: params.amountPaise,
          currency: params.currency,
          receipt: params.receipt,
          notes: params.notes
        })
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (res.ok && data.id) {
        return { success: true, orderId: data.id, isReal: true };
      }
      return { success: false, orderId: '', isReal: false, error: data?.error?.description || `Razorpay API returned HTTP ${res.status}` };
    } catch (err: any) {
      return { success: false, orderId: '', isReal: false, error: err?.message || 'Razorpay network failure' };
    }
  }

  if (isProd) {
    return {
      success: false,
      orderId: '',
      isReal: false,
      error: 'Payment gateway is not configured for live checkout (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).'
    };
  }

  return {
    success: true,
    orderId: `order_test_${Date.now().toString().slice(-8)}_${randomHex(4)}`,
    isReal: false
  };
}

async function verifyRazorpayPaymentSignature(env: WorkerEnv, orderId: string, paymentId: string, signature: string): Promise<boolean> {
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = env.NODE_ENV === 'production';
  if (keySecret && !orderId.startsWith('order_test_') && !orderId.startsWith('order_sim_')) {
    const generated = await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
    return timingSafeEqualHex(generated, signature);
  }
  if (!isProd && !keySecret && orderId.startsWith('order_test_')) {
    return true;
  }
  return false;
}

async function activatePlanForOrder(sql: SqlDriver, order: RazorpayOrderRecord, paymentId: string, signature?: string) {
  const user = await dbGetUserById(sql, order.userId);
  if (!user) return;
  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildPlanCatalog(overrides || undefined);
  const plan = catalog[order.planId];
  if (!plan) return;

  order.status = 'paid';
  order.paymentId = paymentId;
  if (signature) order.signature = signature;
  order.paidAt = order.paidAt || new Date().toISOString();

  user.selectedPlanId = plan.id;
  const dashboard = await dbGetDashboard(sql, user);
  dashboard.planId = plan.id;

  const now = new Date();
  const validityDays = plan.validityDays || (plan.type === 'monthly' ? 30 : 365);
  const expiresAtDate = new Date(now.getTime() + validityDays * 86_400_000).toISOString();
  dashboard.subscription = {
    status: 'active',
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtDate,
    renewsAt: expiresAtDate.split('T')[0],
    orderId: order.orderId,
    paymentId,
    amount: plan.priceINR,
    autoRenew: order.autoRenew,
    paymentStatus: 'Verified & Paid',
    daysRemaining: validityDays
  };

  if (!dashboard.transactions.some((t) => t.reference === paymentId)) {
    dashboard.transactions.unshift({
      id: 'tx-rzp-' + Date.now().toString().slice(-6),
      type: 'Debit',
      amount: plan.priceINR,
      description: `Razorpay Payment: ${plan.name} (${plan.type === 'one-time' ? 'One-time Release' : plan.type + ' Subscription'})`,
      status: 'Completed',
      reference: paymentId,
      date: now.toISOString().split('T')[0]
    });
  }

  await dbSaveOrder(sql, order);
  await dbUpsertUser(sql, user);
  await dbSaveDashboard(sql, user.id, dashboard);
}

paymentRoutes.get('/api/razorpay/config', (c) => {
  const keyId = c.env.RAZORPAY_KEY_ID?.trim() || '';
  const isConfigured = Boolean(keyId && c.env.RAZORPAY_KEY_SECRET);
  const isLive = keyId.startsWith('rzp_live_');
  return c.json({
    keyId: keyId || 'rzp_test_placeholder',
    isConfigured,
    isLive,
    mode: isLive ? 'live' : 'test',
    companyName: 'RUDRAATMAA Music Distribution',
    themeColor: '#2563eb'
  });
});

paymentRoutes.post('/api/razorpay/create-order', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required to initiate checkout.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{ planId?: string; autoRenewConsent?: boolean }>(c);
  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildPlanCatalog(overrides || undefined);
  const plan = body.planId ? catalog[body.planId] : undefined;
  if (!plan) return c.json({ error: 'Invalid product or plan specified in catalogue.' }, 400);
  if (plan.enabled === false) {
    return c.json({ error: 'This plan is currently disabled and not available for new purchases.' }, 400);
  }

  const rapidCheck = await dbCheckIpRateLimit(sql, `rzp_click:${user.id}`, 3000, 1);
  if (!rapidCheck.allowed) {
    return c.json({ error: 'Checkout request is already processing. Please wait.' }, 429);
  }

  const orderRes = await createRazorpayOrderOnGateway(
    c.env,
    {
      amountPaise: plan.amountPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now().toString().slice(-8)}`,
      notes: {
        userId: user.id,
        userEmail: user.email,
        planId: plan.id,
        planName: plan.name,
        planType: plan.type
      }
    },
    c.get('fetcher')
  );

  if (!orderRes.success || !orderRes.orderId) {
    return c.json({ error: orderRes.error || 'Failed to create payment order on gateway.' }, 502);
  }

  const orderRecord: RazorpayOrderRecord = {
    orderId: orderRes.orderId,
    userId: user.id,
    userEmail: user.email,
    userName: user.fullName,
    planId: plan.id,
    planName: plan.name,
    planType: plan.type,
    amount: plan.priceINR,
    amountPaise: plan.amountPaise,
    currency: 'INR',
    status: 'created',
    recurringConsent: plan.isSubscription ? Boolean(body.autoRenewConsent) : false,
    autoRenew: plan.isSubscription ? Boolean(body.autoRenewConsent) : false,
    createdAt: new Date().toISOString(),
    isTestMode: !orderRes.isReal
  };

  await dbSaveOrder(sql, orderRecord);

  return c.json({
    success: true,
    orderId: orderRes.orderId,
    amount: plan.priceINR,
    amountPaise: plan.amountPaise,
    currency: 'INR',
    plan,
    user: { fullName: user.fullName, email: user.email, country: user.country },
    keyId: c.env.RAZORPAY_KEY_ID?.trim() || 'rzp_test_placeholder',
    isTestMode: !orderRes.isReal
  });
});

paymentRoutes.post('/api/razorpay/verify-payment', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required to verify payment.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{ orderId?: string; paymentId?: string; signature?: string; planId?: string }>(c);
  const { orderId, paymentId, signature, planId } = body;
  if (!orderId || !paymentId) {
    return c.json({ error: 'Order reference and Payment ID are required.' }, 400);
  }

  const order = await dbGetOrderById(sql, orderId);
  if (!order) return c.json({ error: 'Order record not found or expired.' }, 404);
  if (order.userId !== user.id) {
    return c.json({ error: 'Unauthorized: order belongs to another artist workspace.' }, 403);
  }
  if (planId && planId !== order.planId) {
    return c.json({ error: 'Plan mismatch detected during payment verification.' }, 400);
  }

  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildPlanCatalog(overrides || undefined);
  const plan = catalog[order.planId];
  if (!plan) return c.json({ error: 'Plan mismatch during payment reconciliation.' }, 400);

  if (order.status === 'paid') {
    return c.json({
      success: true,
      message: 'Payment has already been confirmed and plan activated.',
      order,
      plan,
      alreadyProcessed: true
    });
  }

  const validSig = await verifyRazorpayPaymentSignature(c.env, orderId, paymentId, signature || '');
  if (!validSig) {
    order.status = 'failed';
    order.failureReason = 'Cryptographic signature mismatch';
    await dbSaveOrder(sql, order);
    const sigAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PAYMENT_SIGNATURE_FAILED',
      entityType: 'Order',
      entityId: orderId,
      details: `Payment verification failed for payment ${paymentId}. Signature mismatch.`,
      timestamp: new Date().toISOString()
    };
    await dbSaveAuditLog(sql, sigAudit);
    return c.json({ error: 'Invalid payment signature. Verification failed on server.' }, 400);
  }

  await activatePlanForOrder(sql, order, paymentId, signature);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'PAYMENT_VERIFIED_AND_ACTIVATED',
    entityType: 'Order',
    entityId: orderId,
    details: `Razorpay payment ${paymentId} verified for ${plan.name} (₹${plan.priceINR}).`,
    timestamp: new Date().toISOString()
  });

  const dashboard = await dbGetDashboard(sql, user);
  return c.json({
    success: true,
    message: `Payment verified successfully! ${plan.name} is now active.`,
    order,
    plan,
    subscription: dashboard.subscription
  });
});

paymentRoutes.post('/api/razorpay/record-failure', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const { orderId, reason } = await parseJsonBody<{ orderId?: string; reason?: string }>(c);
  if (orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.userId === user.id && order.status === 'created') {
      order.status = 'failed';
      order.failureReason = reason || 'Payment declined or aborted during checkout.';
      await dbSaveOrder(sql, order);
    }
  }
  return c.json({ success: true, message: 'Failure state logged safely without modifying plan access.' });
});

paymentRoutes.post('/api/razorpay/record-cancellation', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const { orderId } = await parseJsonBody<{ orderId?: string }>(c);
  if (orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.userId === user.id && order.status === 'created') {
      order.status = 'cancelled';
      order.failureReason = 'Customer closed checkout modal before completion.';
      await dbSaveOrder(sql, order);
    }
  }
  return c.json({ success: true, message: 'Checkout cancellation recorded.' });
});

paymentRoutes.post('/api/razorpay/cancel-subscription', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  if (!dashboard.subscription) {
    return c.json({ error: 'No active subscription found for this account.' }, 404);
  }
  dashboard.subscription.autoRenew = false;
  dashboard.subscription.cancelledAt = new Date().toISOString();
  await dbSaveDashboard(sql, user.id, dashboard);

  return c.json({
    success: true,
    message: 'Auto-renewal has been cancelled. Your current plan benefits remain active through the end of the billing cycle.',
    subscription: dashboard.subscription
  });
});

paymentRoutes.post('/api/razorpay/webhook', async (c) => {
  const webhookSecret = c.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return c.json({ error: 'Webhook verification secret not configured.' }, 503);
  }

  const signature = c.req.header('x-razorpay-signature') || '';
  const rawBody = await c.req.text();
  const expected = await hmacSha256Hex(webhookSecret, rawBody);
  if (!timingSafeEqualHex(expected, signature)) {
    return c.json({ error: 'Invalid webhook signature.' }, 400);
  }

  let event: any = {};
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'Malformed webhook payload.' }, 400);
  }

  const eventId = event.event_id || event.payload?.payment?.entity?.id || `evt_${Date.now()}_${randomHex(3)}`;
  const sql = c.get('sql');
  const recorded = await dbTryRecordWebhookEvent(sql, String(eventId), String(event.event || 'unknown'));
  if (!recorded) {
    return c.json({ status: 'already_processed' });
  }

  const orderId = event.payload?.payment?.entity?.order_id;
  const paymentId = event.payload?.payment?.entity?.id;
  if (event.event === 'payment.captured' && orderId && paymentId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.status !== 'paid') {
      await activatePlanForOrder(sql, order, paymentId);
    }
  } else if (event.event === 'payment.failed' && orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.status === 'created') {
      order.status = 'failed';
      order.failureReason = event.payload?.payment?.entity?.error_description || 'Webhook: payment failed';
      await dbSaveOrder(sql, order);
    }
  }

  return c.json({ status: 'ok' });
});

paymentRoutes.post('/api/checkout/initiate', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Payment must be verified using Razorpay Checkout (/api/razorpay/create-order).' },
    410
  );
});

paymentRoutes.post('/api/checkout/complete', (_c) => {
  return _c.json(
    { error: 'Direct plan activation is forbidden. Use cryptographic verification via /api/razorpay/verify-payment.' },
    410
  );
});

paymentRoutes.post('/api/checkout/create-order', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Use /api/razorpay/create-order.' },
    410
  );
});

paymentRoutes.post('/api/checkout/verify-payment', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Use /api/razorpay/verify-payment.' },
    410
  );
});
