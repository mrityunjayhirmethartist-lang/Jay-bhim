import { Hono } from 'hono';
import {
  AppHonoEnv,
  AuditLog,
  PaymentCurrency,
  PaymentGateway,
  RazorpayOrderRecord,
  SqlDriver,
  StoredUser,
  WorkerEnv
} from '../types';
import {
  dbCheckIpRateLimit,
  dbClaimPayPalWebhookEvent,
  dbCompletePayPalWebhookEvent,
  dbFailPayPalWebhookEvent,
  dbGetArtistProfileSubmission,
  dbGetDashboard,
  dbGetOrderById,
  dbGetOrderByPaymentId,
  dbGetPlatformSetting,
  dbGetUserById,
  dbListOrders,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveOrder,
  dbTryRecordWebhookEvent,
  dbUpsertUser
} from '../db/neon';
import {
  buildCombinedPlanCatalog,
  buildInternationalPlanCatalog,
  buildPlanCatalog,
  buildPlansForRegion,
  evaluateArtistAccessState,
  formatMoney,
  resolveArtistPricingContext
} from '../lib/catalog';
import { base64EncodeText, hmacSha256Hex, randomHex, timingSafeEqualHex } from '../lib/crypto';
import { sendArtistNotificationEmail } from '../lib/email';
import { parseJsonBody } from '../lib/requestBody';
import { getAuthenticatedUser, requireApprovedArtist } from '../middleware/auth';

export const paymentRoutes = new Hono<AppHonoEnv>();

function isPayPalLiveMode(env: WorkerEnv): boolean {
  return String(env.PAYPAL_ENV || '').trim().toLowerCase() === 'live';
}

function getPayPalApiBase(env: WorkerEnv): string {
  return isPayPalLiveMode(env) ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

export function getPayPalSafeDiagnostics(env: WorkerEnv) {
  const clientId = env.PAYPAL_CLIENT_ID?.trim() || '';
  const clientSecret = env.PAYPAL_CLIENT_SECRET?.trim() || '';
  const webhookId = env.PAYPAL_WEBHOOK_ID?.trim() || '';
  const isConfigured = Boolean(clientId && clientSecret);
  const isLive = isConfigured && isPayPalLiveMode(env);
  return {
    clientId: isConfigured ? clientId : '',
    isConfigured,
    isLive,
    mode: isConfigured ? (isLive ? 'live' : 'sandbox') : 'unconfigured',
    webhookConfigured: Boolean(webhookId),
    merchantEligibilityStatus: isLive ? 'live' : isConfigured ? 'sandbox_ready' : 'configuration_pending',
    recurringBillingSupported: false,
    renewalMode: 'manual_renewal' as const,
    eligibilityNotice: isConfigured
      ? isLive
        ? 'PayPal Checkout is configured for live international USD payments.'
        : 'PayPal Checkout is running in Sandbox mode. Confirm merchant account eligibility for international USD commercial payments before switching PAYPAL_ENV to live.'
      : 'PayPal integration is in configuration-pending state (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET not configured). Live international payments are not enabled yet.'
  };
}

async function getPayPalAccessToken(
  env: WorkerEnv,
  fetcher: typeof fetch
): Promise<{ ok: boolean; token?: string; error?: string }> {
  const clientId = env.PAYPAL_CLIENT_ID?.trim() || '';
  const clientSecret = env.PAYPAL_CLIENT_SECRET?.trim() || '';
  if (!clientId || !clientSecret) {
    return { ok: false, error: 'PayPal credentials are not configured.' };
  }
  try {
    const basicAuth = base64EncodeText(`${clientId}:${clientSecret}`);
    const res = await fetcher(`${getPayPalApiBase(env)}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });
    const data = (await res.json().catch(() => ({}))) as any;
    if (res.ok && data?.access_token) {
      return { ok: true, token: String(data.access_token) };
    }
    return { ok: false, error: data?.error_description || `PayPal OAuth returned HTTP ${res.status}` };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'PayPal authentication network error' };
  }
}

function extractCaptureIdFromLinks(links: unknown): string | undefined {
  if (!Array.isArray(links)) return undefined;
  for (const link of links) {
    const rel = String((link as any)?.rel || '').toLowerCase();
    const href = String((link as any)?.href || '');
    if (rel === 'up' && href) {
      const match = href.match(/\/captures\/([^/?#]+)/i);
      if (match?.[1]) return match[1];
    }
  }
  return undefined;
}

async function findPayPalOrderByRefs(
  sql: SqlDriver,
  refs: { orderIds?: Array<string | undefined | null>; captureIds?: Array<string | undefined | null> }
): Promise<RazorpayOrderRecord | null> {
  const seenOrders = new Set<string>();
  for (const rawId of refs.orderIds || []) {
    const id = String(rawId || '').trim();
    if (!id || seenOrders.has(id)) continue;
    seenOrders.add(id);
    const found = await dbGetOrderById(sql, id);
    if (found && (found.gateway === 'PAYPAL' || found.currency === 'USD')) {
      return found;
    }
  }
  const seenCaptures = new Set<string>();
  for (const rawCap of refs.captureIds || []) {
    const capId = String(rawCap || '').trim();
    if (!capId || seenCaptures.has(capId)) continue;
    seenCaptures.add(capId);
    const byPayment = await dbGetOrderByPaymentId(sql, capId, 'PAYPAL');
    if (byPayment) return byPayment;
    const byOrderFallback = await dbGetOrderById(sql, capId);
    if (byOrderFallback && (byOrderFallback.gateway === 'PAYPAL' || byOrderFallback.currency === 'USD')) {
      return byOrderFallback;
    }
  }
  return null;
}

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

async function activatePlanForOrder(
  sql: SqlDriver,
  env: WorkerEnv,
  fetcher: typeof fetch,
  order: RazorpayOrderRecord,
  paymentId: string,
  options?: {
    signature?: string;
    verifiedAmount?: number;
    verifiedCurrency?: string;
    gateway?: PaymentGateway;
  }
) {
  const user = await dbGetUserById(sql, order.userId);
  if (!user) return;
  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildCombinedPlanCatalog(overrides || undefined);
  const plan = catalog[order.planId];
  if (!plan) return;

  const gateway: PaymentGateway = options?.gateway || order.gateway || (plan.region === 'INTERNATIONAL' ? 'PAYPAL' : 'RAZORPAY');
  const currency: PaymentCurrency = gateway === 'PAYPAL' ? 'USD' : 'INR';
  const expectedAmount =
    gateway === 'PAYPAL'
      ? Number(order.expectedAmount ?? plan.priceUSD ?? order.amount)
      : Number(plan.priceINR ?? order.amount);
  const nowIso = new Date().toISOString();

  order.status = 'paid';
  order.paymentId = paymentId;
  order.gateway = gateway;
  order.currency = currency;
  order.expectedAmount = order.expectedAmount ?? expectedAmount;
  order.verifiedAmount = options?.verifiedAmount ?? expectedAmount;
  order.verifiedCurrency = options?.verifiedCurrency ?? currency;
  order.verifiedAt = order.verifiedAt || nowIso;
  if (options?.signature) order.signature = options.signature;
  order.paidAt = order.paidAt || nowIso;

  user.selectedPlanId = plan.id;
  const dashboard = await dbGetDashboard(sql, user);
  const isRenewal = Boolean(dashboard.subscription && dashboard.subscription.planId === plan.id && dashboard.subscription.startedAt);
  dashboard.planId = plan.id;

  const now = new Date();
  const validityDays = plan.validityDays || (plan.type === 'monthly' ? 30 : 365);
  const expiresAtDate = new Date(now.getTime() + validityDays * 86_400_000).toISOString();
  const manualRenewalRequired = gateway === 'PAYPAL' && plan.isSubscription ? true : !order.autoRenew && plan.isSubscription;

  dashboard.subscription = {
    status: 'active',
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: nowIso,
    expiresAt: expiresAtDate,
    renewsAt: expiresAtDate.split('T')[0],
    orderId: order.orderId,
    paymentId,
    amount: expectedAmount,
    currency,
    gateway,
    renewalStatus: !plan.isSubscription
      ? 'not_applicable'
      : manualRenewalRequired
        ? 'manual_renewal'
        : 'active',
    manualRenewalRequired,
    autoRenew: gateway === 'PAYPAL' ? false : order.autoRenew,
    paymentStatus: 'Verified & Paid',
    daysRemaining: validityDays,
    oneTimeUsed: false,
    oneTimeUsedAt: undefined,
    consumedReleaseId: undefined
  };

  if (!dashboard.transactions.some((t) => t.reference === paymentId)) {
    dashboard.transactions.unshift({
      id: `tx-${gateway === 'PAYPAL' ? 'pp' : 'rzp'}-${Date.now().toString().slice(-6)}`,
      type: 'Debit',
      amount: expectedAmount,
      description: `${gateway === 'PAYPAL' ? 'PayPal' : 'Razorpay'} Payment (${currency}): ${plan.name} (${plan.type === 'one-time' ? 'One-time Release' : plan.type + ' Subscription'})`,
      status: 'Completed',
      reference: paymentId,
      date: nowIso.split('T')[0]
    });
  }

  // Persist user & dashboard before marking order paid so a transient DB failure never blocks retry activation
  await dbUpsertUser(sql, user);
  await dbSaveDashboard(sql, user.id, dashboard);
  await dbSaveOrder(sql, order);

  // Send transactional payment & subscription emails safely without blocking activation
  const formattedAmt = formatMoney(expectedAmount, currency);
  await sendArtistNotificationEmail(
    env,
    sql,
    {
      email: user.email,
      subject: `Naadferry Payment Confirmed: ${plan.name} (${formattedAmt})`,
      title: 'Payment Successful',
      body: `Thank you ${user.fullName}. Your ${gateway === 'PAYPAL' ? 'PayPal' : 'Razorpay'} payment of ${formattedAmt} (${currency}) for ${plan.name} has been verified.\nOrder ID: ${order.orderId}\nPayment ID: ${paymentId}`,
      purpose: 'payment_successful'
    },
    fetcher
  ).catch(() => {});

  if (plan.isSubscription) {
    await sendArtistNotificationEmail(
      env,
      sql,
      {
        email: user.email,
        subject: isRenewal
          ? `Naadferry Subscription Renewed: ${plan.name}`
          : `Naadferry Subscription Activated: ${plan.name}`,
        title: isRenewal ? 'Subscription Renewed' : 'Subscription Activated',
        body: `Your ${plan.name} (${plan.type}) is active until ${expiresAtDate.split('T')[0]}.${manualRenewalRequired ? ' Manual renewal is required before the expiry date.' : ''}`,
        purpose: isRenewal ? 'subscription_renewed' : 'subscription_activated'
      },
      fetcher
    ).catch(() => {});
  }
}

async function handleOrderFailureNotification(
  sql: SqlDriver,
  env: WorkerEnv,
  fetcher: typeof fetch,
  order: RazorpayOrderRecord,
  reason: string
) {
  const user = await dbGetUserById(sql, order.userId);
  if (!user) return;
  const formattedAmt = formatMoney(order.expectedAmount ?? order.amount, order.currency);
  await sendArtistNotificationEmail(
    env,
    sql,
    {
      email: user.email,
      subject: `Naadferry Payment Failed: ${order.planName}`,
      title: 'Payment Could Not Be Completed',
      body: `Hello ${user.fullName}, your ${order.gateway === 'PAYPAL' ? 'PayPal' : 'Razorpay'} payment of ${formattedAmt} for ${order.planName} failed.\nReason: ${reason}\nNo subscription was activated. You may retry from your dashboard.`,
      purpose: 'payment_failed'
    },
    fetcher
  ).catch(() => {});
}

// ==================== PUBLIC & AUTHENTICATED PRICING / CONTEXT ====================

paymentRoutes.get('/api/plans', async (c) => {
  const sql = c.get('sql');
  const overrides = sql
    ? await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides').catch(() => null)
    : null;
  const indianPlans = buildPlansForRegion('INDIA', overrides || undefined);
  const internationalPlans = buildPlansForRegion('INTERNATIONAL', overrides || undefined);

  const authUser = sql ? await getAuthenticatedUser(c).catch(() => null) : null;
  let pricingContext: any = null;
  let activeRegion: 'INDIA' | 'INTERNATIONAL' =
    String(c.req.query('region') || '').trim().toUpperCase() === 'INTERNATIONAL' ? 'INTERNATIONAL' : 'INDIA';

  if (authUser && sql) {
    const submission = await dbGetArtistProfileSubmission(sql, authUser.id).catch(() => null);
    pricingContext = resolveArtistPricingContext(authUser, submission);
    activeRegion = pricingContext.region;
  }

  return c.json({
    success: true,
    region: activeRegion,
    currency: activeRegion === 'INDIA' ? 'INR' : 'USD',
    gateway: activeRegion === 'INDIA' ? 'RAZORPAY' : 'PAYPAL',
    plans: activeRegion === 'INDIA' ? indianPlans : internationalPlans,
    indianPlans,
    internationalPlans,
    pricingContext,
    gateways: {
      razorpay: {
        configured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
        mode: c.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test',
        currency: 'INR'
      },
      paypal: {
        ...getPayPalSafeDiagnostics(c.env),
        currency: 'USD'
      }
    }
  });
});

paymentRoutes.get('/api/payments/context', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const [submission, overrides] = await Promise.all([
    dbGetArtistProfileSubmission(sql, user.id),
    dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')
  ]);
  const access = evaluateArtistAccessState(user, submission);
  const pricingContext = resolveArtistPricingContext(user, submission);
  const plans = buildPlansForRegion(pricingContext.region, overrides || undefined);
  const rzpKey = c.env.RAZORPAY_KEY_ID?.trim() || '';
  const rzpConfigured = Boolean(rzpKey && c.env.RAZORPAY_KEY_SECRET?.trim());
  const paypal = getPayPalSafeDiagnostics(c.env);

  return c.json({
    success: true,
    pricingContext,
    accessState: access.state,
    artistAccess: access,
    plans,
    gateways: {
      razorpay: {
        keyId: rzpConfigured ? rzpKey : 'rzp_test_placeholder',
        isConfigured: rzpConfigured,
        isLive: rzpKey.startsWith('rzp_live_'),
        mode: rzpKey.startsWith('rzp_live_') ? 'live' : 'test',
        currency: 'INR'
      },
      paypal: {
        ...paypal,
        currency: 'USD'
      }
    },
    taxDisclosure:
      pricingContext.region === 'INDIA'
        ? 'Prices are in INR and include standard platform and barcode fees. Applicable GST invoices are generated upon payment verification.'
        : 'Prices are in USD. Applicable local or cross-border taxes may apply during PayPal checkout.',
    renewalDisclosure:
      pricingContext.region === 'INDIA'
        ? 'Subscriptions renew only when authorized by you. One-time products never auto-renew. Cancel anytime from your dashboard.'
        : 'International monthly and yearly plans currently use manual renewal before expiry unless PayPal automatic recurring billing is enabled on the merchant account. One-time purchases never renew automatically.'
  });
});

paymentRoutes.get('/api/dashboard/payments', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const [orders, dashboard, submission] = await Promise.all([
    dbListOrders(sql, user.id),
    dbGetDashboard(sql, user),
    dbGetArtistProfileSubmission(sql, user.id)
  ]);

  const access = evaluateArtistAccessState(user, submission);
  const pricingContext = resolveArtistPricingContext(user, submission);

  const formattedOrders = orders.map((o) => ({
    orderId: o.orderId,
    paymentId: o.paymentId || '',
    planId: o.planId,
    planName: o.planName,
    planType: o.planType,
    amount: o.verifiedAmount ?? o.expectedAmount ?? o.amount,
    expectedAmount: o.expectedAmount ?? o.amount,
    currency: o.currency || (o.gateway === 'PAYPAL' ? 'USD' : 'INR'),
    gateway: o.gateway || (String(o.currency || 'INR').toUpperCase() === 'USD' ? 'PAYPAL' : 'RAZORPAY'),
    artistCountry: o.artistCountry || pricingContext.country,
    status: o.status,
    failureReason: o.failureReason || '',
    disputeStatus: o.disputeStatus || '',
    disputeReason: o.disputeReason || '',
    refundedAt: o.refundedAt || '',
    refundReason: o.refundReason || '',
    createdAt: o.createdAt,
    paidAt: o.paidAt || '',
    verifiedAt: o.verifiedAt || '',
    isTestMode: Boolean(o.isTestMode),
    subscriptionStart: dashboard.subscription?.orderId === o.orderId ? dashboard.subscription.startedAt : o.paidAt || '',
    subscriptionExpiry: dashboard.subscription?.orderId === o.orderId ? dashboard.subscription.expiresAt || '' : ''
  }));

  return c.json({
    success: true,
    pricingContext,
    accessState: access.state,
    payments: formattedOrders,
    subscription: dashboard.subscription || null
  });
});

// ==================== RAZORPAY (INDIA · INR ONLY) ====================

paymentRoutes.get('/api/razorpay/config', (c) => {
  const keyId = c.env.RAZORPAY_KEY_ID?.trim() || '';
  const isConfigured = Boolean(keyId && c.env.RAZORPAY_KEY_SECRET);
  const isLive = keyId.startsWith('rzp_live_');
  const paypal = getPayPalSafeDiagnostics(c.env);
  return c.json({
    keyId: keyId || 'rzp_test_placeholder',
    isConfigured,
    isLive,
    mode: isLive ? 'live' : 'test',
    companyName: 'Naadferry Music Distribution',
    themeColor: '#2563eb',
    paypalConfigured: paypal.isConfigured,
    paypalMode: paypal.mode,
    paypalEligibilityStatus: paypal.merchantEligibilityStatus
  });
});

paymentRoutes.post('/api/razorpay/create-order', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required to initiate checkout.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{
    planId?: string;
    autoRenewConsent?: boolean;
    country?: string;
    currency?: string;
    amount?: number;
    gateway?: string;
  }>(c);

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const pricingContext = resolveArtistPricingContext(user, submission);

  // Enforce strict India-only rule for Razorpay using approved DB profile country
  if (!pricingContext.isIndia) {
    return c.json(
      {
        error: `Razorpay INR checkout is exclusively for Artists located in India. Your approved profile country is "${pricingContext.country}". Please use PayPal USD checkout.`,
        code: 'WRONG_GATEWAY_FOR_COUNTRY',
        expectedGateway: 'PAYPAL',
        expectedCurrency: 'USD',
        region: 'INTERNATIONAL'
      },
      403
    );
  }

  // Reject client-side country/currency/gateway manipulation attempts
  if (body.currency && String(body.currency).trim().toUpperCase() !== 'INR') {
    return c.json({ error: 'Invalid currency for Indian Razorpay checkout. Only INR is permitted.', code: 'INVALID_CURRENCY' }, 400);
  }
  if (body.gateway && String(body.gateway).trim().toUpperCase() !== 'RAZORPAY') {
    return c.json({ error: 'Invalid payment gateway selected for India.', code: 'WRONG_GATEWAY_FOR_COUNTRY' }, 400);
  }

  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildPlanCatalog(overrides || undefined);
  const plan = body.planId ? catalog[body.planId] : undefined;
  if (!plan || plan.region !== 'INDIA') {
    return c.json({ error: 'Invalid Indian INR distribution plan specified.' }, 400);
  }
  if (plan.enabled === false) {
    return c.json({ error: 'This plan is currently disabled and not available for new purchases.' }, 400);
  }
  if (body.amount !== undefined && Math.abs(Number(body.amount) - Number(plan.priceINR)) > 0.001) {
    return c.json({ error: 'Payment amount does not match authoritative server pricing.', code: 'INVALID_AMOUNT' }, 400);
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
        country: pricingContext.country,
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
    isTestMode: !orderRes.isReal,
    gateway: 'RAZORPAY',
    artistCountry: pricingContext.country,
    expectedAmount: plan.priceINR,
    gatewayOrderId: orderRes.orderId
  };

  await dbSaveOrder(sql, orderRecord);

  return c.json({
    success: true,
    gateway: 'RAZORPAY',
    orderId: orderRes.orderId,
    amount: plan.priceINR,
    amountPaise: plan.amountPaise,
    currency: 'INR',
    plan,
    user: { fullName: user.fullName, email: user.email, country: pricingContext.country },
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
  if ((order.gateway || 'RAZORPAY') !== 'RAZORPAY') {
    return c.json({ error: 'Gateway mismatch for this order.' }, 400);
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
    await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, 'Payment signature verification failed.');
    const sigAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PAYMENT_SIGNATURE_FAILED',
      entityType: 'Order',
      entityId: orderId,
      details: `Razorpay payment verification failed for payment ${paymentId}. Signature mismatch.`,
      timestamp: new Date().toISOString()
    };
    await dbSaveAuditLog(sql, sigAudit);
    return c.json({ error: 'Invalid payment signature. Verification failed on server.' }, 400);
  }

  await activatePlanForOrder(sql, c.env, c.get('fetcher'), order, paymentId, {
    signature,
    verifiedAmount: plan.priceINR,
    verifiedCurrency: 'INR',
    gateway: 'RAZORPAY'
  });

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'PAYMENT_VERIFIED_AND_ACTIVATED',
    entityType: 'Order',
    entityId: orderId,
    details: `Razorpay payment ${paymentId} verified for ${plan.name} (₹${plan.priceINR} INR).`,
    timestamp: new Date().toISOString()
  });

  const dashboard = await dbGetDashboard(sql, user);
  return c.json({
    success: true,
    gateway: 'RAZORPAY',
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
  const { orderId, reason, errorReason } = await parseJsonBody<{ orderId?: string; reason?: string; errorReason?: string }>(c);
  if (orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.userId === user.id && order.status === 'created') {
      const failReason = reason || errorReason || 'Payment declined or aborted during checkout.';
      order.status = 'failed';
      order.failureReason = failReason;
      await dbSaveOrder(sql, order);
      await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, failReason);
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
  const recorded = await dbTryRecordWebhookEvent(sql, String(eventId), String(event.event || 'unknown'), 'RAZORPAY');
  if (!recorded) {
    return c.json({ status: 'already_processed' });
  }

  const paymentEntity = event.payload?.payment?.entity;
  const refundEntity = event.payload?.refund?.entity;
  const disputeEntity = event.payload?.dispute?.entity;
  const orderId = paymentEntity?.order_id || refundEntity?.order_id;
  const paymentId = paymentEntity?.id || refundEntity?.payment_id;

  if (event.event === 'payment.captured' && orderId && paymentId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.status !== 'paid') {
      const capturedPaise = Number(paymentEntity?.amount || order.amountPaise);
      const capturedCurrency = String(paymentEntity?.currency || order.currency).toUpperCase();
      if (capturedCurrency !== 'INR' || capturedPaise !== order.amountPaise) {
        order.status = 'failed';
        order.failureReason = `Webhook amount/currency mismatch (got ${capturedCurrency} ${capturedPaise}).`;
        await dbSaveOrder(sql, order);
        return c.json({ error: 'Captured payment amount or currency mismatch.' }, 400);
      }
      await activatePlanForOrder(sql, c.env, c.get('fetcher'), order, paymentId, {
        verifiedAmount: capturedPaise / 100,
        verifiedCurrency: capturedCurrency,
        gateway: 'RAZORPAY'
      });
    }
  } else if (event.event === 'payment.failed' && orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && (order.status === 'created' || order.status === 'pending')) {
      const failReason = paymentEntity?.error_description || 'Webhook: payment failed';
      order.status = 'failed';
      order.failureReason = failReason;
      await dbSaveOrder(sql, order);
      await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, failReason);
    }
  } else if ((event.event === 'refund.processed' || event.event === 'payment.refunded') && orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.status === 'paid') {
      order.status = 'refunded';
      order.refundedAt = new Date().toISOString();
      order.refundReason = refundEntity?.notes?.reason || 'Refund processed via Razorpay webhook';
      await dbSaveOrder(sql, order);
      const user = await dbGetUserById(sql, order.userId);
      if (user) {
        const dash = await dbGetDashboard(sql, user);
        if (dash.subscription?.orderId === order.orderId) {
          dash.subscription.status = 'revoked';
          dash.subscription.autoRenew = false;
          dash.subscription.revocationReason = order.refundReason;
          await dbSaveDashboard(sql, user.id, dash);
        }
        await sendArtistNotificationEmail(
          c.env,
          sql,
          {
            email: user.email,
            subject: `Naadferry Refund Processed: ${order.planName}`,
            title: 'Refund Processed',
            body: `Your refund of ₹${order.amount} INR for order ${order.orderId} has been processed.`,
            purpose: 'refund_processed'
          },
          c.get('fetcher')
        ).catch(() => {});
      }
    }
  } else if (event.event === 'payment.dispute.created' && disputeEntity) {
    const targetOrderId = paymentEntity?.order_id || disputeEntity?.order_id;
    if (targetOrderId) {
      const order = await dbGetOrderById(sql, targetOrderId);
      if (order) {
        order.disputeStatus = 'OPEN';
        order.disputeReason = disputeEntity?.reason_code || 'Payment dispute opened on Razorpay';
        order.disputedAt = new Date().toISOString();
        order.status = 'disputed';
        await dbSaveOrder(sql, order);
      }
    }
  }

  return c.json({ status: 'ok' });
});

// ==================== PAYPAL (INTERNATIONAL · USD ONLY) ====================

paymentRoutes.get('/api/paypal/config', (c) => {
  const diag = getPayPalSafeDiagnostics(c.env);
  return c.json({
    ...diag,
    currency: 'USD',
    brandName: 'Naadferry',
    companyName: 'Naadferry Music Distribution'
  });
});

paymentRoutes.post('/api/paypal/create-order', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{
    planId?: string;
    currency?: string;
    amount?: number;
    country?: string;
    gateway?: string;
  }>(c);

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const pricingContext = resolveArtistPricingContext(user, submission);

  // Strictly block PayPal for domestic Indian artists (no INR-to-INR PayPal)
  if (pricingContext.isIndia) {
    return c.json(
      {
        error: 'PayPal checkout is only available for international Artists outside India. Please use Razorpay INR checkout.',
        code: 'WRONG_GATEWAY_FOR_COUNTRY',
        expectedGateway: 'RAZORPAY',
        expectedCurrency: 'INR',
        region: 'INDIA'
      },
      403
    );
  }

  if (body.currency && String(body.currency).trim().toUpperCase() !== 'USD') {
    return c.json({ error: 'Invalid currency for international PayPal checkout. Only USD is permitted.', code: 'INVALID_CURRENCY' }, 400);
  }
  if (body.gateway && String(body.gateway).trim().toUpperCase() !== 'PAYPAL') {
    return c.json({ error: 'Invalid payment gateway selected for international region.', code: 'WRONG_GATEWAY_FOR_COUNTRY' }, 400);
  }

  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildInternationalPlanCatalog(overrides || undefined);
  const plan = body.planId ? catalog[body.planId] : undefined;
  if (!plan || plan.region !== 'INTERNATIONAL' || typeof plan.priceUSD !== 'number') {
    return c.json({ error: 'Invalid international USD distribution plan specified.' }, 400);
  }
  if (plan.enabled === false) {
    return c.json({ error: 'This international plan is currently disabled.' }, 400);
  }
  if (body.amount !== undefined && Math.abs(Number(body.amount) - Number(plan.priceUSD)) > 0.001) {
    return c.json({ error: 'Payment amount does not match authoritative USD server pricing.', code: 'INVALID_AMOUNT' }, 400);
  }

  const rapidCheck = await dbCheckIpRateLimit(sql, `pp_click:${user.id}`, 3000, 1);
  if (!rapidCheck.allowed) {
    return c.json({ error: 'PayPal checkout request is already processing. Please wait.' }, 429);
  }

  const diag = getPayPalSafeDiagnostics(c.env);
  const isProd = c.env.NODE_ENV === 'production';
  const amountUsd = Number(plan.priceUSD.toFixed(2));
  const amountCents = Math.round(amountUsd * 100);
  let gatewayOrderId = '';
  let approveUrl: string | undefined;
  let isTestMode = true;

  if (diag.isConfigured) {
    const auth = await getPayPalAccessToken(c.env, c.get('fetcher'));
    if (!auth.ok || !auth.token) {
      return c.json({ error: auth.error || 'Failed to authenticate with PayPal API.' }, 502);
    }
    try {
      const origin = (c.env.FRONTEND_URL || c.env.APP_URL || 'https://naadferry.online').replace(/\/+$/, '');
      const ppRes = await c.get('fetcher')(`${getPayPalApiBase(c.env)}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
          'PayPal-Request-Id': `pp_${user.id}_${Date.now()}_${randomHex(4)}`
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              custom_id: `${user.id}|${plan.id}`,
              description: `Naadferry - ${plan.name}`.slice(0, 127),
              soft_descriptor: 'NAADFERRY',
              amount: {
                currency_code: 'USD',
                value: amountUsd.toFixed(2)
              }
            }
          ],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: 'Naadferry',
                shipping_preference: 'NO_SHIPPING',
                landing_page: 'NO_PREFERENCE',
                user_action: 'PAY_NOW',
                return_url: `${origin}/checkout?planId=${encodeURIComponent(plan.id)}&paypal=return`,
                cancel_url: `${origin}/checkout?planId=${encodeURIComponent(plan.id)}&paypal=cancel`
              }
            }
          }
        })
      });
      const ppData = (await ppRes.json().catch(() => ({}))) as any;
      if (!ppRes.ok || !ppData?.id) {
        return c.json(
          { error: ppData?.message || ppData?.details?.[0]?.description || `PayPal order API returned HTTP ${ppRes.status}` },
          502
        );
      }
      gatewayOrderId = String(ppData.id);
      approveUrl = Array.isArray(ppData.links)
        ? ppData.links.find((l: any) => l?.rel === 'payer-action' || l?.rel === 'approve')?.href
        : undefined;
      isTestMode = !diag.isLive;
    } catch (err: any) {
      return c.json({ error: err?.message || 'PayPal network failure while creating order.' }, 502);
    }
  } else {
    if (isProd) {
      return c.json(
        {
          error: 'PayPal checkout is awaiting merchant credentials and eligibility verification (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET missing).',
          code: 'PAYPAL_CONFIG_PENDING',
          configPending: true
        },
        503
      );
    }
    gatewayOrderId = `PAYPAL_SB_${Date.now().toString().slice(-8)}_${randomHex(4).toUpperCase()}`;
    isTestMode = true;
  }

  const orderRecord: RazorpayOrderRecord = {
    orderId: gatewayOrderId,
    gatewayOrderId,
    userId: user.id,
    userEmail: user.email,
    userName: user.fullName,
    planId: plan.id,
    planName: plan.name,
    planType: plan.type,
    amount: amountUsd,
    amountPaise: amountCents,
    currency: 'USD',
    status: 'created',
    recurringConsent: false,
    autoRenew: false,
    createdAt: new Date().toISOString(),
    isTestMode,
    gateway: 'PAYPAL',
    artistCountry: pricingContext.country,
    expectedAmount: amountUsd
  };

  await dbSaveOrder(sql, orderRecord);

  return c.json({
    success: true,
    gateway: 'PAYPAL',
    orderId: gatewayOrderId,
    approveUrl,
    amount: amountUsd,
    amountCents,
    currency: 'USD',
    plan,
    user: { fullName: user.fullName, email: user.email, country: pricingContext.country },
    isTestMode,
    configPending: !diag.isConfigured,
    mode: diag.mode,
    renewalNote: plan.renewalNote
  });
});

paymentRoutes.post('/api/paypal/capture-order', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{ orderId?: string; planId?: string; simulatedOutcome?: string }>(c);
  const { orderId, planId } = body;
  if (!orderId) return c.json({ error: 'PayPal orderId is required.' }, 400);

  const order = await dbGetOrderById(sql, orderId);
  if (!order) return c.json({ error: 'PayPal order record not found.' }, 404);
  if (order.userId !== user.id) {
    return c.json({ error: 'Unauthorized: order belongs to another artist workspace.' }, 403);
  }
  if (order.gateway !== 'PAYPAL') {
    return c.json({ error: 'Gateway mismatch for this order.' }, 400);
  }
  if (planId && planId !== order.planId) {
    return c.json({ error: 'Plan mismatch detected during PayPal capture.' }, 400);
  }

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const pricingContext = resolveArtistPricingContext(user, submission);
  if (pricingContext.isIndia) {
    return c.json({ error: 'PayPal is not allowed for Indian domestic accounts.', code: 'WRONG_GATEWAY_FOR_COUNTRY' }, 403);
  }

  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildInternationalPlanCatalog(overrides || undefined);
  const plan = catalog[order.planId];
  if (!plan || typeof plan.priceUSD !== 'number') {
    return c.json({ error: 'International plan not found.' }, 400);
  }

  if (order.status === 'paid') {
    const dash = await dbGetDashboard(sql, user);
    return c.json({
      success: true,
      alreadyProcessed: true,
      message: 'PayPal payment already verified and plan activated.',
      order,
      plan,
      subscription: dash.subscription
    });
  }

  const diag = getPayPalSafeDiagnostics(c.env);
  const isProd = c.env.NODE_ENV === 'production';
  const expectedUsd = Number(order.expectedAmount ?? order.amount);

  if (diag.isConfigured && !orderId.startsWith('PAYPAL_SB_')) {
    const auth = await getPayPalAccessToken(c.env, c.get('fetcher'));
    if (!auth.ok || !auth.token) {
      return c.json({ error: auth.error || 'Failed to authenticate with PayPal.' }, 502);
    }

    let capData: any = null;
    try {
      const capRes = await c.get('fetcher')(`${getPayPalApiBase(c.env)}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.token}`,
          'Content-Type': 'application/json',
          'PayPal-Request-Id': `pp_cap_${order.orderId}`
        }
      });
      capData = await capRes.json().catch(() => ({}));
      if (!capRes.ok) {
        // Re-check DB in case the webhook already activated this order concurrently
        const freshOrder = await dbGetOrderById(sql, orderId);
        if (freshOrder && freshOrder.status === 'paid') {
          const freshDash = await dbGetDashboard(sql, user);
          return c.json({
            success: true,
            alreadyProcessed: true,
            message: 'PayPal payment already verified and plan activated.',
            order: freshOrder,
            plan,
            subscription: freshDash.subscription
          });
        }
        const alreadyCaptured = Array.isArray(capData?.details)
          ? capData.details.some((d: any) => String(d?.issue || '').toUpperCase() === 'ORDER_ALREADY_CAPTURED')
          : false;
        if (alreadyCaptured) {
          const lookupRes = await c.get('fetcher')(`${getPayPalApiBase(c.env)}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${auth.token}` }
          }).catch(() => null);
          const lookupData = (await lookupRes?.json().catch(() => ({}))) as any;
          if (lookupRes?.ok && lookupData) {
            capData = lookupData;
          } else {
            return c.json(
              {
                success: false,
                status: 'PENDING',
                message: 'PayPal payment is already captured and awaiting confirmation. Your plan will activate automatically shortly.',
                order: freshOrder || order
              },
              202
            );
          }
        } else {
          if (freshOrder && (freshOrder.status === 'refunded' || freshOrder.status === 'disputed')) {
            return c.json({ error: `Order is already in ${freshOrder.status} state.`, status: freshOrder.status.toUpperCase() }, 409);
          }
          const failReason = capData?.message || capData?.details?.[0]?.description || `PayPal capture HTTP ${capRes.status}`;
          const targetOrder = freshOrder || order;
          targetOrder.status = 'failed';
          targetOrder.failureReason = failReason;
          await dbSaveOrder(sql, targetOrder);
          await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), targetOrder, failReason);
          return c.json({ error: failReason, status: 'FAILED' }, 400);
        }
      }
    } catch (err: any) {
      return c.json({ error: err?.message || 'PayPal network error during capture.' }, 502);
    }

    const capture = capData?.purchase_units?.[0]?.payments?.captures?.[0];
    const captureStatus = String(capture?.status || capData?.status || '').toUpperCase();
    const captureCurrency = String(capture?.amount?.currency_code || '').toUpperCase();
    const captureValue = Number(capture?.amount?.value || 0);
    const captureId = String(capture?.id || capData?.id || '');

    if (captureStatus === 'PENDING') {
      order.status = 'pending';
      order.paymentId = captureId || order.paymentId;
      await dbSaveOrder(sql, order);
      return c.json({
        success: false,
        status: 'PENDING',
        message: 'PayPal payment is pending verification. Your plan will activate automatically once completed.',
        order
      }, 202);
    }

    if (captureStatus !== 'COMPLETED') {
      const freshOrder = await dbGetOrderById(sql, orderId);
      if (freshOrder && freshOrder.status === 'paid') {
        const freshDash = await dbGetDashboard(sql, user);
        return c.json({
          success: true,
          alreadyProcessed: true,
          message: 'PayPal payment already verified and plan activated.',
          order: freshOrder,
          plan,
          subscription: freshDash.subscription
        });
      }
      const failReason = `PayPal capture status was ${captureStatus || 'UNKNOWN'}.`;
      order.status = 'failed';
      order.failureReason = failReason;
      await dbSaveOrder(sql, order);
      await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, failReason);
      return c.json({ error: failReason, status: 'FAILED' }, 400);
    }

    if (!Number.isFinite(captureValue) || captureValue <= 0 || captureCurrency !== 'USD' || Math.abs(captureValue - expectedUsd) > 0.009) {
      order.status = 'failed';
      order.failureReason = `Captured amount/currency mismatch (expected USD ${expectedUsd.toFixed(2)}, got ${captureCurrency} ${captureValue}).`;
      await dbSaveOrder(sql, order);
      await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, order.failureReason);
      return c.json({ error: 'PayPal captured amount or currency verification failed.' }, 400);
    }

    await activatePlanForOrder(sql, c.env, c.get('fetcher'), order, captureId, {
      verifiedAmount: captureValue,
      verifiedCurrency: captureCurrency,
      gateway: 'PAYPAL'
    });

    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PAYPAL_PAYMENT_CAPTURED',
      entityType: 'Order',
      entityId: orderId,
      details: `PayPal capture ${captureId} verified for ${plan.name} ($${captureValue.toFixed(2)} USD).`,
      timestamp: new Date().toISOString()
    });

    const dash = await dbGetDashboard(sql, user);
    return c.json({
      success: true,
      gateway: 'PAYPAL',
      status: 'COMPLETED',
      message: `PayPal payment verified! ${plan.name} is now active.`,
      order,
      plan,
      subscription: dash.subscription
    });
  }

  // Non-production sandbox simulation only when real PayPal credentials aren't configured
  if (!isProd && orderId.startsWith('PAYPAL_SB_')) {
    const captureId = `CAP_SB_${Date.now().toString().slice(-8)}_${randomHex(3).toUpperCase()}`;
    await activatePlanForOrder(sql, c.env, c.get('fetcher'), order, captureId, {
      verifiedAmount: plan.priceUSD,
      verifiedCurrency: 'USD',
      gateway: 'PAYPAL'
    });
    const dash = await dbGetDashboard(sql, user);
    return c.json({
      success: true,
      gateway: 'PAYPAL',
      status: 'COMPLETED',
      isTestMode: true,
      configPending: true,
      message: `Sandbox PayPal payment verified! ${plan.name} ($${plan.priceUSD.toFixed(2)} USD) is now active.`,
      order,
      plan,
      subscription: dash.subscription
    });
  }

  return c.json({ error: 'PayPal capture unavailable: merchant credentials not configured.', code: 'PAYPAL_CONFIG_PENDING' }, 503);
});

paymentRoutes.post('/api/paypal/record-failure', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);
  const sql = c.get('sql');
  const { orderId, reason } = await parseJsonBody<{ orderId?: string; reason?: string }>(c);
  if (orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.userId === user.id && order.status === 'created') {
      const failReason = reason || 'PayPal checkout declined or aborted.';
      order.status = 'failed';
      order.failureReason = failReason;
      await dbSaveOrder(sql, order);
      await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, failReason);
    }
  }
  return c.json({ success: true });
});

paymentRoutes.post('/api/paypal/record-cancellation', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);
  const sql = c.get('sql');
  const { orderId } = await parseJsonBody<{ orderId?: string }>(c);
  if (orderId) {
    const order = await dbGetOrderById(sql, orderId);
    if (order && order.userId === user.id && order.status === 'created') {
      order.status = 'cancelled';
      order.failureReason = 'Customer cancelled PayPal checkout.';
      await dbSaveOrder(sql, order);
    }
  }
  return c.json({ success: true });
});

paymentRoutes.post('/api/paypal/webhook', async (c) => {
  const webhookId = c.env.PAYPAL_WEBHOOK_ID?.trim();
  const diag = getPayPalSafeDiagnostics(c.env);
  if (!webhookId || !diag.isConfigured) {
    return c.json({ error: 'PayPal webhook verification is not configured.' }, 503);
  }

  const rawBody = await c.req.text();
  let event: any = {};
  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: 'Malformed PayPal webhook payload.' }, 400);
  }

  const verifyHeaders = {
    auth_algo: c.req.header('paypal-auth-algo') || '',
    cert_url: c.req.header('paypal-cert-url') || '',
    transmission_id: c.req.header('paypal-transmission-id') || '',
    transmission_sig: c.req.header('paypal-transmission-sig') || '',
    transmission_time: c.req.header('paypal-transmission-time') || ''
  };

  if (
    !verifyHeaders.auth_algo ||
    !verifyHeaders.cert_url ||
    !verifyHeaders.transmission_id ||
    !verifyHeaders.transmission_sig ||
    !verifyHeaders.transmission_time
  ) {
    return c.json({ error: 'Missing PayPal webhook signature headers.' }, 400);
  }

  const eventId = String(event?.id || '').trim();
  if (!eventId) {
    return c.json({ error: 'Missing PayPal webhook event id.' }, 400);
  }

  const auth = await getPayPalAccessToken(c.env, c.get('fetcher'));
  if (!auth.ok || !auth.token) {
    return c.json({ error: 'Failed to authenticate for PayPal webhook verification.' }, 502);
  }

  // Embed exact raw JSON text for webhook_event so PayPal verifies unmodified payload bytes
  const verifyBodyStr =
    `{"auth_algo":${JSON.stringify(verifyHeaders.auth_algo)}` +
    `,"cert_url":${JSON.stringify(verifyHeaders.cert_url)}` +
    `,"transmission_id":${JSON.stringify(verifyHeaders.transmission_id)}` +
    `,"transmission_sig":${JSON.stringify(verifyHeaders.transmission_sig)}` +
    `,"transmission_time":${JSON.stringify(verifyHeaders.transmission_time)}` +
    `,"webhook_id":${JSON.stringify(webhookId)}` +
    `,"webhook_event":${rawBody}}`;

  const verifyRes = await c.get('fetcher')(`${getPayPalApiBase(c.env)}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json'
    },
    body: verifyBodyStr
  }).catch(() => null);
  const verifyData = (await verifyRes?.json().catch(() => ({}))) as any;
  if (!verifyRes?.ok || verifyData?.verification_status !== 'SUCCESS') {
    return c.json({ error: 'Invalid PayPal webhook signature.' }, 400);
  }

  const eventType = String(event.event_type || 'unknown').toUpperCase();
  const sql = c.get('sql');
  const claimStatus = await dbClaimPayPalWebhookEvent(sql, eventId, eventType);
  if (claimStatus === 'already_completed') {
    return c.json({ status: 'already_processed' });
  }
  if (claimStatus === 'in_progress') {
    return c.json({ error: 'PayPal webhook event is currently being processed.' }, 503);
  }

  try {
    const resource = event.resource || {};
    const orderId = resource?.supplementary_data?.related_ids?.order_id || resource?.order_id;
    const captureIdFromLinks = extractCaptureIdFromLinks(resource?.links);
    const relatedCaptureId = resource?.supplementary_data?.related_ids?.capture_id;
    const rawResourceId = resource?.id ? String(resource.id) : undefined;
    const value = Number(resource?.amount?.value || 0);
    const currency = String(resource?.amount?.currency_code || '').toUpperCase();

    if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
      const order = await findPayPalOrderByRefs(sql, {
        orderIds: [orderId],
        captureIds: [rawResourceId, relatedCaptureId]
      });
      if (order && order.status !== 'paid' && order.status !== 'refunded' && order.status !== 'disputed') {
        const expectedUsd = Number(order.expectedAmount ?? order.amount);
        if (!Number.isFinite(value) || value <= 0 || currency !== 'USD' || Math.abs(value - expectedUsd) > 0.009) {
          order.status = 'failed';
          order.failureReason = `PayPal webhook amount/currency mismatch (expected USD ${expectedUsd.toFixed(2)}, got ${currency} ${value}).`;
          await dbSaveOrder(sql, order);
          await dbFailPayPalWebhookEvent(sql, eventId, order.failureReason);
          return c.json({ error: 'PayPal webhook amount mismatch.' }, 400);
        }
        await activatePlanForOrder(sql, c.env, c.get('fetcher'), order, String(rawResourceId || order.paymentId || ''), {
          verifiedAmount: value,
          verifiedCurrency: currency,
          gateway: 'PAYPAL'
        });
      }
    } else if (eventType === 'PAYMENT.CAPTURE.PENDING') {
      const order = await findPayPalOrderByRefs(sql, {
        orderIds: [orderId],
        captureIds: [rawResourceId, relatedCaptureId]
      });
      if (order && order.status === 'created') {
        order.status = 'pending';
        order.paymentId = rawResourceId || order.paymentId;
        await dbSaveOrder(sql, order);
      }
    } else if (eventType === 'PAYMENT.CAPTURE.DENIED' || eventType === 'PAYMENT.CAPTURE.FAILED') {
      const order = await findPayPalOrderByRefs(sql, {
        orderIds: [orderId],
        captureIds: [rawResourceId, relatedCaptureId]
      });
      if (order && order.status !== 'paid' && order.status !== 'refunded' && order.status !== 'disputed') {
        const failReason = `PayPal webhook: ${eventType}`;
        order.status = 'failed';
        order.failureReason = failReason;
        await dbSaveOrder(sql, order);
        await handleOrderFailureNotification(sql, c.env, c.get('fetcher'), order, failReason);
      }
    } else if (eventType === 'PAYMENT.CAPTURE.REFUNDED' || eventType === 'PAYMENT.CAPTURE.REVERSED') {
      const order = await findPayPalOrderByRefs(sql, {
        orderIds: [orderId],
        captureIds: [
          relatedCaptureId,
          captureIdFromLinks,
          eventType === 'PAYMENT.CAPTURE.REVERSED' ? rawResourceId : undefined,
          rawResourceId
        ]
      });
      if (order && (order.status === 'paid' || order.status === 'disputed' || order.status === 'refunded')) {
        const paidTotal = Number(order.verifiedAmount ?? order.expectedAmount ?? order.amount);
        const prevRefunded = Number(order.refundedAmount || 0);
        const refundDelta =
          Number.isFinite(value) && value > 0 && (!currency || currency === 'USD')
            ? value
            : eventType === 'PAYMENT.CAPTURE.REVERSED'
              ? Math.max(0, paidTotal - prevRefunded)
              : Math.max(0, paidTotal - prevRefunded);
        const newRefundedTotal = Number(Math.min(paidTotal, prevRefunded + refundDelta).toFixed(2));
        const isFullRefund = eventType === 'PAYMENT.CAPTURE.REVERSED' || newRefundedTotal >= paidTotal - 0.009;
        const nowIso = new Date().toISOString();

        order.refundedAmount = newRefundedTotal;
        order.refundedAt = nowIso;

        if (isFullRefund) {
          order.status = 'refunded';
          order.refundReason = `PayPal webhook: ${eventType} (Full refund $${newRefundedTotal.toFixed(2)} USD)`;
        } else {
          order.refundReason = `PayPal webhook: ${eventType} (Partial refund $${refundDelta.toFixed(2)} USD; total refunded $${newRefundedTotal.toFixed(2)} / $${paidTotal.toFixed(2)} USD)`;
        }
        await dbSaveOrder(sql, order);

        const user = await dbGetUserById(sql, order.userId);
        if (user) {
          const dash = await dbGetDashboard(sql, user);
          const refundRef = rawResourceId || eventId;
          if (!dash.transactions.some((t) => t.reference === `refund:${refundRef}`)) {
            dash.transactions.unshift({
              id: `tx-pp-ref-${Date.now().toString().slice(-6)}`,
              type: 'Credit',
              amount: Number(refundDelta.toFixed(2)),
              description: `${isFullRefund ? 'Full' : 'Partial'} PayPal ${eventType === 'PAYMENT.CAPTURE.REVERSED' ? 'Reversal' : 'Refund'} (USD): ${order.planName}`,
              status: 'Completed',
              reference: `refund:${refundRef}`,
              date: nowIso.split('T')[0]
            });
          }
          if (isFullRefund && dash.subscription?.orderId === order.orderId) {
            dash.subscription.status = 'revoked';
            dash.subscription.autoRenew = false;
            dash.subscription.revocationReason = order.refundReason;
          }
          await dbSaveDashboard(sql, user.id, dash);

          await sendArtistNotificationEmail(
            c.env,
            sql,
            {
              email: user.email,
              subject: isFullRefund
                ? `Naadferry Refund Processed: ${order.planName}`
                : `Naadferry Partial Refund Processed: ${order.planName}`,
              title: isFullRefund ? 'PayPal Refund Processed' : 'PayPal Partial Refund Processed',
              body: isFullRefund
                ? `Your full refund of $${newRefundedTotal.toFixed(2)} USD for order ${order.orderId} has been processed.`
                : `A partial refund of $${refundDelta.toFixed(2)} USD (total refunded: $${newRefundedTotal.toFixed(2)} of $${paidTotal.toFixed(2)} USD) for order ${order.orderId} has been processed. Your active subscription remains unaffected.`,
              purpose: 'refund_processed'
            },
            c.get('fetcher')
          ).catch(() => {});
        }
      }
    } else if (eventType === 'CUSTOMER.DISPUTE.CREATED') {
      const disputedTx = Array.isArray(resource?.disputed_transactions) ? resource.disputed_transactions[0] : undefined;
      const order = await findPayPalOrderByRefs(sql, {
        orderIds: [orderId, disputedTx?.buyer_transaction_id],
        captureIds: [disputedTx?.seller_transaction_id, relatedCaptureId, captureIdFromLinks]
      });
      if (order) {
        order.status = 'disputed';
        order.disputeStatus = 'OPEN';
        order.disputeReason = resource?.reason || 'Customer dispute opened on PayPal';
        order.disputedAt = new Date().toISOString();
        await dbSaveOrder(sql, order);
        await dbSaveAuditLog(sql, {
          id: `aud_pp_dsp_${Date.now()}`,
          actorEmail: 'paypal-webhook@system',
          actorRole: 'SYSTEM',
          action: 'PAYPAL_DISPUTE_CREATED',
          entityType: 'Order',
          entityId: order.orderId,
          details: `PayPal dispute opened (${order.disputeReason}) for capture ${order.paymentId || 'unknown'}.`,
          timestamp: order.disputedAt
        });
      }
    }

    await dbCompletePayPalWebhookEvent(sql, eventId);
    return c.json({ status: 'ok' });
  } catch (err: any) {
    const msg = err instanceof Error ? err.message : 'Unexpected PayPal webhook processing error.';
    await dbFailPayPalWebhookEvent(sql, eventId, msg).catch(() => {});
    return c.json({ error: 'Webhook processing failed; retry requested.' }, 500);
  }
});

// ==================== SUBSCRIPTION CANCELLATION ====================

async function handleCancelSubscription(c: any) {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  if (!dashboard.subscription) {
    return c.json({ error: 'No active subscription found for this account.' }, 404);
  }
  dashboard.subscription.autoRenew = false;
  dashboard.subscription.renewalStatus = 'cancelled';
  dashboard.subscription.cancelledAt = new Date().toISOString();
  await dbSaveDashboard(sql, user.id, dashboard);

  return c.json({
    success: true,
    message: 'Auto-renewal has been cancelled. Your current plan benefits remain active through the end of the billing cycle.',
    subscription: dashboard.subscription
  });
}

paymentRoutes.post('/api/razorpay/cancel-subscription', requireApprovedArtist, handleCancelSubscription);
paymentRoutes.post('/api/subscriptions/cancel', requireApprovedArtist, handleCancelSubscription);

paymentRoutes.post('/api/checkout/initiate', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Use /api/razorpay/create-order (India) or /api/paypal/create-order (International).' },
    410
  );
});

paymentRoutes.post('/api/checkout/complete', (_c) => {
  return _c.json(
    { error: 'Direct plan activation is forbidden. Payment must be verified server-side via Razorpay or PayPal.' },
    410
  );
});

paymentRoutes.post('/api/checkout/create-order', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Use /api/razorpay/create-order (India) or /api/paypal/create-order (International).' },
    410
  );
});

paymentRoutes.post('/api/checkout/verify-payment', (_c) => {
  return _c.json(
    { error: 'Deprecated endpoint. Use /api/razorpay/verify-payment or /api/paypal/capture-order.' },
    410
  );
});
