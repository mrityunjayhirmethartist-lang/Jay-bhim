import { Hono } from 'hono';
import { AppHonoEnv } from '../types';
import {
  dbCheckSchemaReady,
  dbGetPlatformSetting,
  dbGetPlatformSettings,
  dbHasActiveSuperAdmin,
  dbListPromotions,
  dbSavePlatformSetting,
  resolveDatabaseUrl
} from '../db/neon';
import { buildPlanCatalog } from '../lib/catalog';
import { getSafeEmailDiagnostics } from '../lib/email';
import { getStorageProviderName } from '../lib/storage';
import { parseJsonBody } from '../lib/requestBody';

export const healthRoutes = new Hono<AppHonoEnv>();

const SERVICE_NAME = 'rudraatma-api-v2';

async function runDatabaseHealthCheck(c: any): Promise<{ ok: boolean; latencyMs: number }> {
  const dbUrl = resolveDatabaseUrl(c.env);
  if (!dbUrl && c.env.NODE_ENV === 'production') {
    return { ok: false, latencyMs: 0 };
  }
  const start = Date.now();
  try {
    const sql = c.get('sql');
    await sql.query('SELECT 1');
    return { ok: true, latencyMs: Date.now() - start };
  } catch {
    return { ok: false, latencyMs: Date.now() - start };
  }
}

healthRoutes.get('/health', async (c) => {
  const check = await runDatabaseHealthCheck(c);
  if (!check.ok) {
    return c.json(
      {
        status: 'error',
        service: SERVICE_NAME,
        database: 'disconnected'
      },
      503
    );
  }
  return c.json({
    status: 'ok',
    service: SERVICE_NAME,
    database: 'connected'
  });
});

healthRoutes.get('/api/health', async (c) => {
  const check = await runDatabaseHealthCheck(c);
  if (!check.ok) {
    return c.json(
      {
        status: 'error',
        service: SERVICE_NAME,
        runtime: 'cloudflare-workers',
        environment: c.env.NODE_ENV || 'production',
        database: 'disconnected',
        storage: getStorageProviderName(c.env),
        timestamp: new Date().toISOString()
      },
      503
    );
  }
  return c.json({
    status: 'ok',
    service: SERVICE_NAME,
    runtime: 'cloudflare-workers',
    environment: c.env.NODE_ENV || 'production',
    database: 'connected',
    dbLatencyMs: check.latencyMs,
    storage: getStorageProviderName(c.env),
    timestamp: new Date().toISOString()
  });
});

const CORE_REQUIRED_TABLES = [
  'users',
  'otp_codes',
  'sessions',
  'auth_rate_limits',
  'user_dashboards',
  'platform_settings',
  'audit_logs',
  'notifications',
  'razorpay_orders',
  'razorpay_webhook_events',
  'financial_ledger_entries',
  'verified_royalty_statements',
  'payout_requests',
  'uploaded_files',
  'email_queue'
];

async function handleReadinessCheck(c: any) {
  const dbUrl = resolveDatabaseUrl(c.env);
  const dbCheck = await runDatabaseHealthCheck(c);
  const emailDiag = getSafeEmailDiagnostics(c.env);

  const missingConfiguration: string[] = [];
  if (!dbUrl && c.env.NODE_ENV === 'production') {
    missingConfiguration.push('DATABASE_URL');
  }
  missingConfiguration.push(...emailDiag.missingVars);

  if (!dbCheck.ok) {
    return c.json(
      {
        status: 'not_ready',
        service: SERVICE_NAME,
        runtime: 'cloudflare-workers',
        worker: 'ok',
        database: 'disconnected',
        schema: { ok: false, missingTables: CORE_REQUIRED_TABLES },
        checks: {
          worker: true,
          databaseConnected: false,
          superAdminConfigured: false,
          emailOtpConfigured: emailDiag.configured,
          razorpayConfigured: Boolean((c.env.RAZORPAY_KEY_ID || '').trim() && (c.env.RAZORPAY_KEY_SECRET || '').trim())
        },
        missingConfiguration: [...new Set([...missingConfiguration, 'SUPER_ADMIN_ACCOUNT'])],
        timestamp: new Date().toISOString()
      },
      503
    );
  }

  try {
    const schema = await dbCheckSchemaReady(c.get('sql'));
    if (!schema.ok) {
      missingConfiguration.push(...schema.missingTables.map((t) => `table:${t}`));
    }
    const superAdminConfigured = schema.ok
      ? await dbHasActiveSuperAdmin(c.get('sql'), c.env.SUPER_ADMIN_EMAIL)
      : false;
    if (!superAdminConfigured) {
      missingConfiguration.push('SUPER_ADMIN_ACCOUNT');
    }

    const ready = dbCheck.ok && schema.ok && superAdminConfigured && emailDiag.configured;
    return c.json(
      {
        status: ready ? 'ready' : 'not_ready',
        service: SERVICE_NAME,
        runtime: 'cloudflare-workers',
        worker: 'ok',
        database: 'connected',
        dbLatencyMs: dbCheck.latencyMs,
        schema,
        checks: {
          worker: true,
          databaseConnected: dbCheck.ok,
          superAdminConfigured,
          emailOtpConfigured: emailDiag.configured,
          razorpayConfigured: Boolean((c.env.RAZORPAY_KEY_ID || '').trim() && (c.env.RAZORPAY_KEY_SECRET || '').trim()),
          schemaReady: schema.ok
        },
        missingConfiguration: [...new Set(missingConfiguration)],
        timestamp: new Date().toISOString()
      },
      ready ? 200 : 503
    );
  } catch {
    return c.json(
      {
        status: 'not_ready',
        service: SERVICE_NAME,
        runtime: 'cloudflare-workers',
        worker: 'ok',
        database: 'error',
        schema: { ok: false, missingTables: CORE_REQUIRED_TABLES },
        checks: {
          worker: true,
          databaseConnected: dbCheck.ok,
          superAdminConfigured: false,
          emailOtpConfigured: emailDiag.configured,
          razorpayConfigured: Boolean((c.env.RAZORPAY_KEY_ID || '').trim() && (c.env.RAZORPAY_KEY_SECRET || '').trim()),
          schemaReady: false
        },
        missingConfiguration: [...new Set(missingConfiguration)],
        timestamp: new Date().toISOString()
      },
      503
    );
  }
}

healthRoutes.get('/ready', handleReadinessCheck);
healthRoutes.get('/api/ready', handleReadinessCheck);

healthRoutes.get('/api/plans', async (c) => {
  const sql = c.get('sql');
  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
  const catalog = buildPlanCatalog(overrides || undefined);
  return c.json({
    plans: Object.values(catalog).filter((p) => p.id !== 'promo-first-10-monthly')
  });
});

healthRoutes.get('/api/public/platform-status', async (c) => {
  const sql = c.get('sql');
  const [settings, promotions] = await Promise.all([dbGetPlatformSettings(sql), dbListPromotions(sql)]);
  const occupiedSlots = promotions.filter((p) => p.status !== 'REVOKED').length;
  const maxSlots = settings.first10PromoLimit || 10;
  return c.json({
    maintenanceMode: settings.maintenanceMode,
    newRegistrationsEnabled: settings.newRegistrationsEnabled,
    newReleaseSubmissionsEnabled: settings.newReleaseSubmissionsEnabled,
    announcementEnabled: settings.announcementEnabled,
    announcementBanner: settings.announcementBanner,
    first10Promo: {
      enabled: Boolean(settings.first10PromoEnabled),
      maxSlots,
      claimedSlots: occupiedSlots,
      remainingSlots: Math.max(0, maxSlots - occupiedSlots),
      bannerText: settings.promoBannerText
    }
  });
});

healthRoutes.post('/api/contact', async (c) => {
  const body = await parseJsonBody<{ name?: string; email?: string; subject?: string; message?: string }>(c);
  const { name, email, subject, message } = body;
  if (!name || !email || !subject || !message) {
    return c.json({ error: 'All fields are required.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: 'Please enter a valid email address.' }, 400);
  }
  const sql = c.get('sql');
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'contact_submissions')) || [];
  existing.unshift({
    id: 'cnt_' + Date.now(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    date: new Date().toISOString()
  });
  await dbSavePlatformSetting(sql, 'contact_submissions', existing.slice(0, 500));
  return c.json({
    success: true,
    ticketNumber: `RAD-${Date.now().toString().slice(-6)}`,
    message:
      'Thank you for contacting RUDRAATMAA Music Distribution. Our artist relations desk will review your inquiry and respond within 24 to 48 business hours.'
  });
});

healthRoutes.post('/api/feedback', async (c) => {
  const body = await parseJsonBody<{ name?: string; email?: string; role?: string; feedback?: string; rating?: number }>(c);
  const { name, email, role, feedback, rating } = body;
  if (!name || !feedback) {
    return c.json({ error: 'Name and feedback description are required.' }, 400);
  }
  const sql = c.get('sql');
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'artist_feedbacks')) || [];
  existing.unshift({
    id: 'fdb_' + Date.now(),
    name: name.trim(),
    email: (email || '').trim(),
    role: role || 'Independent Artist',
    feedback: feedback.trim(),
    rating: Number(rating) || 5,
    date: new Date().toISOString()
  });
  await dbSavePlatformSetting(sql, 'artist_feedbacks', existing.slice(0, 500));
  return c.json({
    success: true,
    message: 'Thank you for your feedback! The RUDRAATMAA Music Distribution team directly reviews all suggestions to enhance our artist tools.'
  });
});
