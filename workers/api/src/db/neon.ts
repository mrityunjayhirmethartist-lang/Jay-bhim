import { neon, Pool } from '@neondatabase/serverless';
import {
  AgreementAccountType,
  AgreementTemplateRecord,
  AiReviewJob,
  AiReviewResult,
  AiServiceSettings,
  AuditLog,
  DriveArchiveConnectionRecord,
  DriveArchiveEntityType,
  DriveArchiveFileKind,
  DriveArchiveFileRecord,
  DriveArchiveFileStatus,
  DriveArchiveLogRecord,
  DriveConnectionStatus,
  OAuthStateRecord,
  OtpPurpose,
  OtpRecord,
  PlatformDocumentRecord,
  PlatformSettings,
  PricingAuditLogEntry,
  RazorpayOrderRecord,
  Session,
  SignedAgreementRecord,
  SignedAgreementStatus,
  SqlDriver,
  StoredNotification,
  StoredUser,
  UserDashboardData,
  WorkerEnv,
  YoutubeConnectionRecord
} from '../types';
import {
  createEmptyDashboard,
  DEFAULT_AI_SETTINGS,
  DEFAULT_PLATFORM_SETTINGS
} from '../lib/catalog';

export function resolveDatabaseUrl(env: WorkerEnv): string {
  return (env.DATABASE_URL || env.EXTERNAL_DATABASE_URL || '').trim();
}

export function createNeonSqlDriver(env: WorkerEnv): SqlDriver {
  const dbUrl = resolveDatabaseUrl(env);
  if (!dbUrl) {
    throw new Error('DATABASE_URL is not configured.');
  }
  const client = neon(dbUrl, { fullResults: true });
  return {
    async query<T = Record<string, any>>(sql: string, params: unknown[] = []) {
      const res = await client.query<false, true>(sql, params as any[], { fullResults: true });
      return {
        rows: (res.rows || []) as T[],
        rowCount: res.rowCount ?? (res.rows ? res.rows.length : 0)
      };
    },
    async transaction<T>(fn: (tx: SqlDriver) => Promise<T>): Promise<T> {
      // Request-scoped Pool avoids cross-request socket reuse in Cloudflare Workers
      const pool = new Pool({
        connectionString: dbUrl,
        max: 1,
        idleTimeoutMillis: 5000,
        connectionTimeoutMillis: 10000
      });
      const poolClient = await pool.connect();
      const txDriver: SqlDriver = {
        async query<R = Record<string, any>>(sqlText: string, params: unknown[] = []) {
          const res = await poolClient.query(sqlText, params as any[]);
          return {
            rows: (res.rows || []) as R[],
            rowCount: res.rowCount ?? (res.rows ? res.rows.length : 0)
          };
        }
      };
      try {
        await poolClient.query('BEGIN');
        const result = await fn(txDriver);
        await poolClient.query('COMMIT');
        return result;
      } catch (err) {
        await poolClient.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        poolClient.release();
        await pool.end().catch(() => {});
      }
    }
  };
}

export async function runInTransaction<T>(sql: SqlDriver, fn: (tx: SqlDriver) => Promise<T>): Promise<T> {
  if (typeof sql.transaction === 'function') {
    return sql.transaction(fn);
  }
  return fn(sql);
}

export async function dbCheckSchemaReady(sql: SqlDriver): Promise<{
  ok: boolean;
  missingTables: string[];
  tables: Record<string, boolean>;
}> {
  const res = await sql.query<Record<string, string | null>>(
    `SELECT
       to_regclass('public.users') AS users_tbl,
       to_regclass('public.otp_codes') AS otp_codes_tbl,
       to_regclass('public.sessions') AS sessions_tbl,
       to_regclass('public.auth_rate_limits') AS auth_rate_limits_tbl,
       to_regclass('public.user_dashboards') AS user_dashboards_tbl,
       to_regclass('public.platform_settings') AS platform_settings_tbl,
       to_regclass('public.audit_logs') AS audit_logs_tbl,
       to_regclass('public.notifications') AS notifications_tbl,
       to_regclass('public.razorpay_orders') AS razorpay_orders_tbl,
       to_regclass('public.razorpay_webhook_events') AS razorpay_webhook_events_tbl,
       to_regclass('public.financial_ledger_entries') AS financial_ledger_entries_tbl,
       to_regclass('public.verified_royalty_statements') AS verified_royalty_statements_tbl,
       to_regclass('public.payout_requests') AS payout_requests_tbl,
       to_regclass('public.uploaded_files') AS uploaded_files_tbl,
       to_regclass('public.email_queue') AS email_queue_tbl`
  );
  const row = res.rows[0] || {};
  const tables: Record<string, boolean> = {
    users: Boolean(row.users_tbl),
    otp_codes: Boolean(row.otp_codes_tbl),
    sessions: Boolean(row.sessions_tbl),
    auth_rate_limits: Boolean(row.auth_rate_limits_tbl),
    user_dashboards: Boolean(row.user_dashboards_tbl),
    platform_settings: Boolean(row.platform_settings_tbl),
    audit_logs: Boolean(row.audit_logs_tbl),
    notifications: Boolean(row.notifications_tbl),
    razorpay_orders: Boolean(row.razorpay_orders_tbl),
    razorpay_webhook_events: Boolean(row.razorpay_webhook_events_tbl),
    financial_ledger_entries: Boolean(row.financial_ledger_entries_tbl),
    verified_royalty_statements: Boolean(row.verified_royalty_statements_tbl),
    payout_requests: Boolean(row.payout_requests_tbl),
    uploaded_files: Boolean(row.uploaded_files_tbl),
    email_queue: Boolean(row.email_queue_tbl)
  };
  const missingTables = Object.entries(tables)
    .filter(([, exists]) => !exists)
    .map(([name]) => name);
  return {
    ok: missingTables.length === 0,
    missingTables,
    tables
  };
}

// ==================== USERS ====================

function mapUserRow(r: Record<string, any>): StoredUser {
  const rawRole = String(r.role || 'artist').trim();
  const roleUpper = rawRole.toUpperCase();
  const normalizedRole: StoredUser['role'] =
    roleUpper === 'SUPER_ADMIN'
      ? 'SUPER_ADMIN'
      : roleUpper === 'LABEL'
        ? 'LABEL'
        : roleUpper === 'ARTIST' && rawRole === 'ARTIST'
          ? 'ARTIST'
          : (rawRole as StoredUser['role']);
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    country: r.country,
    passwordHash: r.password_hash,
    role: normalizedRole,
    isActive: Boolean(r.is_active),
    isTestUser: Boolean(r.is_test_user),
    accountStatus: r.account_status || 'active',
    statusReason: r.status_reason || undefined,
    selectedPlanId: r.selected_plan_id || undefined,
    kyc: r.kyc || undefined,
    artistProfile: r.artist_profile || undefined,
    artistProfileStatus: r.artist_profile_status || 'DRAFT',
    promoOptOut: Boolean(r.promo_opt_out),
    promoOptOutAt: r.promo_opt_out_at ? new Date(r.promo_opt_out_at).toISOString() : undefined,
    promoOptOutToken: r.promo_opt_out_token || undefined,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  };
}

export async function dbGetUserByEmail(sql: SqlDriver, email: string): Promise<StoredUser | null> {
  const res = await sql.query(`SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`, [email.trim()]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function dbGetUserById(sql: SqlDriver, id: string): Promise<StoredUser | null> {
  const res = await sql.query(`SELECT * FROM users WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function dbFindUserByPromoToken(sql: SqlDriver, token: string): Promise<StoredUser | null> {
  const res = await sql.query(`SELECT * FROM users WHERE promo_opt_out_token = $1 LIMIT 1`, [token]);
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function dbListUsers(sql: SqlDriver): Promise<StoredUser[]> {
  const res = await sql.query(`SELECT * FROM users ORDER BY created_at DESC`);
  return res.rows.map(mapUserRow);
}

export async function dbUpsertUser(sql: SqlDriver, user: StoredUser): Promise<void> {
  await sql.query(
    `INSERT INTO users (
       id, email, full_name, country, password_hash, role, is_active, is_test_user,
       account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status,
       promo_opt_out, promo_opt_out_at, promo_opt_out_token, created_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,NOW())
     ON CONFLICT (id) DO UPDATE SET
       email = EXCLUDED.email,
       full_name = EXCLUDED.full_name,
       country = EXCLUDED.country,
       password_hash = EXCLUDED.password_hash,
       role = EXCLUDED.role,
       is_active = EXCLUDED.is_active,
       is_test_user = EXCLUDED.is_test_user,
       account_status = EXCLUDED.account_status,
       status_reason = EXCLUDED.status_reason,
       selected_plan_id = EXCLUDED.selected_plan_id,
       kyc = EXCLUDED.kyc,
       artist_profile = EXCLUDED.artist_profile,
       artist_profile_status = EXCLUDED.artist_profile_status,
       promo_opt_out = EXCLUDED.promo_opt_out,
       promo_opt_out_at = EXCLUDED.promo_opt_out_at,
       promo_opt_out_token = EXCLUDED.promo_opt_out_token,
       updated_at = NOW()`,
    [
      user.id,
      user.email.trim().toLowerCase(),
      user.fullName,
      user.country || 'India',
      user.passwordHash,
      user.role || 'artist',
      user.isActive !== false,
      Boolean(user.isTestUser),
      user.accountStatus || 'active',
      user.statusReason || null,
      user.selectedPlanId || null,
      user.kyc ? JSON.stringify(user.kyc) : null,
      user.artistProfile ? JSON.stringify(user.artistProfile) : null,
      user.artistProfileStatus || 'DRAFT',
      Boolean(user.promoOptOut),
      user.promoOptOutAt || null,
      user.promoOptOutToken || null,
      user.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbDeleteUserByEmail(sql: SqlDriver, email: string): Promise<void> {
  await sql.query(`DELETE FROM users WHERE LOWER(email) = LOWER($1)`, [email.trim()]);
}

export async function dbHasActiveSuperAdmin(sql: SqlDriver, configuredEmail?: string): Promise<boolean> {
  const cleanEmail = (configuredEmail || '').trim().toLowerCase();
  if (cleanEmail) {
    const user = await dbGetUserByEmail(sql, cleanEmail);
    return Boolean(
      user &&
        String(user.role || '').trim().toUpperCase() === 'SUPER_ADMIN' &&
        user.isActive &&
        user.accountStatus !== 'suspended' &&
        user.accountStatus !== 'terminated'
    );
  }
  const res = await sql.query<{ has_sa: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM users
       WHERE UPPER(role) = 'SUPER_ADMIN'
         AND is_active = TRUE
         AND COALESCE(account_status, 'active') NOT IN ('suspended', 'terminated')
     ) AS has_sa`
  );
  return Boolean(res.rows[0]?.has_sa);
}

export async function dbCreateAdminHandoff(
  sql: SqlDriver,
  userId: string,
  codeHash: string,
  now = Date.now(),
  ttlMs = 60_000
): Promise<void> {
  const key = `sa_handoff:${codeHash}`;
  await sql.query(
    `INSERT INTO otp_codes (key, email, purpose, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (key) DO UPDATE SET
       email = EXCLUDED.email,
       code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at,
       attempts = EXCLUDED.attempts,
       last_sent_at = EXCLUDED.last_sent_at`,
    [key, userId, 'sa_handoff', codeHash, now + ttlMs, 0, now]
  );
}

export async function dbConsumeAdminHandoff(
  sql: SqlDriver,
  codeHash: string,
  now = Date.now()
): Promise<string | null> {
  const key = `sa_handoff:${codeHash}`;
  const res = await sql.query<{ email: string }>(
    `DELETE FROM otp_codes WHERE key = $1 AND expires_at > $2 RETURNING email`,
    [key, now]
  );
  const userId = res.rows[0]?.email;
  return userId ? String(userId) : null;
}

// ==================== OTPs ====================

export async function dbSaveOtp(sql: SqlDriver, record: OtpRecord): Promise<void> {
  const key = `${record.purpose}:${record.email.toLowerCase()}`;
  await sql.query(
    `INSERT INTO otp_codes (key, email, purpose, code_hash, expires_at, attempts, last_sent_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (key) DO UPDATE SET
       code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at,
       attempts = EXCLUDED.attempts,
       last_sent_at = EXCLUDED.last_sent_at`,
    [key, record.email.toLowerCase(), record.purpose, record.codeHash, record.expiresAt, record.attempts, record.lastSentAt]
  );
}

export async function dbGetOtp(sql: SqlDriver, email: string, purpose: OtpPurpose): Promise<OtpRecord | null> {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  const res = await sql.query(`SELECT * FROM otp_codes WHERE key = $1 LIMIT 1`, [key]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    email: r.email,
    codeHash: r.code_hash,
    expiresAt: Number(r.expires_at),
    attempts: Number(r.attempts),
    lastSentAt: Number(r.last_sent_at),
    purpose: r.purpose as OtpPurpose
  };
}

export async function dbDeleteOtp(sql: SqlDriver, email: string, purpose: OtpPurpose): Promise<void> {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  await sql.query(`DELETE FROM otp_codes WHERE key = $1`, [key]);
}

// ==================== RATE LIMITS & LOCKOUTS ====================

export async function dbCheckIpRateLimit(
  sql: SqlDriver,
  key: string,
  windowMs: number,
  maxRequests: number,
  now = Date.now()
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    const resetAt = now + windowMs;
    await sql.query(
      `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
       VALUES ($1, 1, 0, $2, $3)
       ON CONFLICT (key) DO UPDATE SET count = 1, last_attempt = EXCLUDED.last_attempt, window_reset_at = EXCLUDED.window_reset_at`,
      [key, now, resetAt]
    );
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt };
  }
  const currentCount = Number(row.count || 0);
  const resetAt = Number(row.window_reset_at);
  if (currentCount >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt };
  }
  await sql.query(`UPDATE auth_rate_limits SET count = count + 1, last_attempt = $2 WHERE key = $1`, [key, now]);
  return { allowed: true, remaining: Math.max(0, maxRequests - (currentCount + 1)), resetAt };
}

export async function dbCheckOtpQuota(
  sql: SqlDriver,
  email: string,
  purpose: OtpPurpose,
  windowMs: number,
  maxRequests: number,
  now = Date.now()
): Promise<{ allowed: boolean; retryAfterSeconds: number; countInWindow: number }> {
  const key = `otp_quota:${purpose}:${email.toLowerCase()}`;
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    return { allowed: true, retryAfterSeconds: 0, countInWindow: 0 };
  }
  const count = Number(row.count || 0);
  if (count >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((Number(row.window_reset_at) - now) / 1000));
    return { allowed: false, retryAfterSeconds, countInWindow: count };
  }
  return { allowed: true, retryAfterSeconds: 0, countInWindow: count };
}

export async function dbRecordOtpQuota(
  sql: SqlDriver,
  email: string,
  purpose: OtpPurpose,
  windowMs: number,
  now = Date.now()
): Promise<void> {
  const key = `otp_quota:${purpose}:${email.toLowerCase()}`;
  const res = await sql.query(`SELECT count, window_reset_at FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const row = res.rows[0];
  if (!row || Number(row.window_reset_at) <= now) {
    await sql.query(
      `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
       VALUES ($1, 1, 0, $2, $3)
       ON CONFLICT (key) DO UPDATE SET count = 1, last_attempt = EXCLUDED.last_attempt, window_reset_at = EXCLUDED.window_reset_at`,
      [key, now, now + windowMs]
    );
  } else {
    await sql.query(`UPDATE auth_rate_limits SET count = count + 1, last_attempt = $2 WHERE key = $1`, [key, now]);
  }
}

export async function dbGetLoginAttempt(
  sql: SqlDriver,
  email: string
): Promise<{ count: number; lockedUntil: number; lastAttempt: number } | null> {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  const res = await sql.query(`SELECT count, locked_until, last_attempt FROM auth_rate_limits WHERE key = $1 LIMIT 1`, [key]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    count: Number(r.count || 0),
    lockedUntil: Number(r.locked_until || 0),
    lastAttempt: Number(r.last_attempt || 0)
  };
}

export async function dbSaveLoginAttempt(
  sql: SqlDriver,
  email: string,
  attempt: { count: number; lockedUntil: number; lastAttempt: number }
): Promise<void> {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  await sql.query(
    `INSERT INTO auth_rate_limits (key, count, locked_until, last_attempt, window_reset_at)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (key) DO UPDATE SET
       count = EXCLUDED.count,
       locked_until = EXCLUDED.locked_until,
       last_attempt = EXCLUDED.last_attempt,
       window_reset_at = EXCLUDED.window_reset_at`,
    [key, attempt.count, attempt.lockedUntil, attempt.lastAttempt, attempt.lastAttempt + 15 * 60 * 1000]
  );
}

export async function dbDeleteLoginAttempt(sql: SqlDriver, email: string): Promise<void> {
  const key = `login_fail:${email.trim().toLowerCase()}`;
  await sql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [key]);
}

// ==================== SESSIONS ====================

export async function dbSaveSession(sql: SqlDriver, session: Session): Promise<void> {
  await sql.query(
    `INSERT INTO sessions (token, user_id, expires_at, created_at_ms, last_seen_at_ms)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (token) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       expires_at = EXCLUDED.expires_at,
       created_at_ms = COALESCE(sessions.created_at_ms, EXCLUDED.created_at_ms),
       last_seen_at_ms = EXCLUDED.last_seen_at_ms`,
    [session.token, session.userId, session.expiresAt, session.createdAt || Date.now(), session.lastSeenAt || Date.now()]
  );
}

export async function dbGetSession(sql: SqlDriver, token: string): Promise<Session | null> {
  const res = await sql.query(`SELECT * FROM sessions WHERE token = $1 LIMIT 1`, [token]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    token: r.token,
    userId: r.user_id,
    expiresAt: Number(r.expires_at),
    createdAt: r.created_at_ms ? Number(r.created_at_ms) : Number(r.expires_at),
    lastSeenAt: r.last_seen_at_ms ? Number(r.last_seen_at_ms) : Number(r.expires_at)
  };
}

export async function dbDeleteSession(sql: SqlDriver, token: string): Promise<void> {
  await sql.query(`DELETE FROM sessions WHERE token = $1`, [token]);
}

export async function dbDeleteUserSessions(sql: SqlDriver, userId: string): Promise<void> {
  await sql.query(`DELETE FROM sessions WHERE user_id = $1`, [userId]);
}

export async function dbListActiveSessions(sql: SqlDriver, now = Date.now()): Promise<Session[]> {
  const res = await sql.query(
    `SELECT token, user_id, expires_at, created_at_ms, last_seen_at_ms
     FROM sessions
     WHERE expires_at > $1
     ORDER BY COALESCE(last_seen_at_ms, expires_at) DESC`,
    [now]
  );
  return res.rows.map((r) => ({
    token: r.token,
    userId: r.user_id,
    expiresAt: Number(r.expires_at),
    createdAt: r.created_at_ms ? Number(r.created_at_ms) : Number(r.expires_at),
    lastSeenAt: r.last_seen_at_ms ? Number(r.last_seen_at_ms) : Number(r.expires_at)
  }));
}

export async function dbListLoginAttempts(
  sql: SqlDriver
): Promise<Array<{ key: string; email: string; count: number; lockedUntil: number; lastAttempt: number }>> {
  const res = await sql.query(
    `SELECT key, count, locked_until, last_attempt
     FROM auth_rate_limits
     WHERE key LIKE 'login_fail:%'
     ORDER BY last_attempt DESC`
  );
  return res.rows.map((r) => ({
    key: String(r.key),
    email: String(r.key).replace(/^login_fail:/, ''),
    count: Number(r.count || 0),
    lockedUntil: Number(r.locked_until || 0),
    lastAttempt: Number(r.last_attempt || 0)
  }));
}

// ==================== DASHBOARDS ====================

export async function dbGetDashboard(sql: SqlDriver, user: StoredUser): Promise<UserDashboardData> {
  const res = await sql.query(`SELECT data FROM user_dashboards WHERE user_id = $1 LIMIT 1`, [user.id]);
  if (res.rows[0]?.data) {
    const parsed = res.rows[0].data as Partial<UserDashboardData>;
    return {
      ...createEmptyDashboard(user),
      ...parsed
    };
  }
  return createEmptyDashboard(user);
}

export async function dbListDashboards(sql: SqlDriver): Promise<Array<{ userId: string; data: UserDashboardData }>> {
  const res = await sql.query(`SELECT user_id, data FROM user_dashboards`);
  return res.rows.map((r) => ({
    userId: r.user_id,
    data: r.data as UserDashboardData
  }));
}

export async function dbSaveDashboard(sql: SqlDriver, userId: string, data: UserDashboardData): Promise<void> {
  await sql.query(
    `INSERT INTO user_dashboards (user_id, data, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
    [userId, JSON.stringify(data)]
  );
}

// ==================== ORDERS & WEBHOOKS ====================

function mapOrderRow(r: Record<string, any>): RazorpayOrderRecord {
  return {
    orderId: r.order_id,
    userId: r.user_id,
    userEmail: r.user_email,
    userName: r.user_name,
    planId: r.plan_id,
    planName: r.plan_name,
    planType: r.plan_type,
    amount: Number(r.amount),
    amountPaise: Number(r.amount_paise),
    currency: r.currency || 'INR',
    status: r.status,
    recurringConsent: Boolean(r.recurring_consent),
    autoRenew: Boolean(r.auto_renew),
    paymentId: r.payment_id || undefined,
    signature: r.signature || undefined,
    failureReason: r.failure_reason || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : undefined,
    isTestMode: Boolean(r.is_test_mode),
    refundedAt: r.refunded_at ? new Date(r.refunded_at).toISOString() : undefined,
    refundReason: r.refund_reason || undefined,
    refundedAmount: r.refunded_amount !== undefined && r.refunded_amount !== null ? Number(r.refunded_amount) : 0,
    gateway: (r.gateway || (String(r.currency || 'INR').toUpperCase() === 'USD' ? 'PAYPAL' : 'RAZORPAY')) as 'RAZORPAY' | 'PAYPAL',
    artistCountry: r.artist_country || undefined,
    expectedAmount: r.expected_amount !== undefined && r.expected_amount !== null ? Number(r.expected_amount) : Number(r.amount),
    verifiedAmount: r.verified_amount !== undefined && r.verified_amount !== null ? Number(r.verified_amount) : undefined,
    verifiedCurrency: r.verified_currency || undefined,
    verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : undefined,
    gatewayOrderId: r.gateway_order_id || undefined,
    disputeStatus: r.dispute_status || undefined,
    disputeReason: r.dispute_reason || undefined,
    disputedAt: r.disputed_at ? new Date(r.disputed_at).toISOString() : undefined
  };
}

export async function dbSaveOrder(sql: SqlDriver, order: RazorpayOrderRecord): Promise<void> {
  const gateway = order.gateway || (String(order.currency || 'INR').toUpperCase() === 'USD' ? 'PAYPAL' : 'RAZORPAY');
  await sql.query(
    `INSERT INTO razorpay_orders (
       order_id, user_id, user_email, user_name, plan_id, plan_name, plan_type,
       amount, amount_paise, currency, status, recurring_consent, auto_renew,
       payment_id, signature, failure_reason, created_at, paid_at, is_test_mode,
       refunded_at, refund_reason, gateway, artist_country, expected_amount,
       verified_amount, verified_currency, verified_at, gateway_order_id,
       dispute_status, dispute_reason, disputed_at, refunded_amount
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32)
     ON CONFLICT (order_id) DO UPDATE SET
       status = EXCLUDED.status,
       auto_renew = EXCLUDED.auto_renew,
       payment_id = EXCLUDED.payment_id,
       signature = EXCLUDED.signature,
       failure_reason = EXCLUDED.failure_reason,
       paid_at = EXCLUDED.paid_at,
       refunded_at = EXCLUDED.refunded_at,
       refund_reason = EXCLUDED.refund_reason,
       refunded_amount = EXCLUDED.refunded_amount,
       gateway = EXCLUDED.gateway,
       artist_country = COALESCE(EXCLUDED.artist_country, razorpay_orders.artist_country),
       expected_amount = COALESCE(EXCLUDED.expected_amount, razorpay_orders.expected_amount),
       verified_amount = COALESCE(EXCLUDED.verified_amount, razorpay_orders.verified_amount),
       verified_currency = COALESCE(EXCLUDED.verified_currency, razorpay_orders.verified_currency),
       verified_at = COALESCE(EXCLUDED.verified_at, razorpay_orders.verified_at),
       gateway_order_id = COALESCE(EXCLUDED.gateway_order_id, razorpay_orders.gateway_order_id),
       dispute_status = EXCLUDED.dispute_status,
       dispute_reason = EXCLUDED.dispute_reason,
       disputed_at = EXCLUDED.disputed_at`,
    [
      order.orderId,
      order.userId,
      order.userEmail,
      order.userName,
      order.planId,
      order.planName,
      order.planType,
      order.amount,
      order.amountPaise,
      order.currency,
      order.status,
      order.recurringConsent,
      order.autoRenew,
      order.paymentId || null,
      order.signature || null,
      order.failureReason || null,
      order.createdAt,
      order.paidAt || null,
      order.isTestMode,
      order.refundedAt || null,
      order.refundReason || null,
      gateway,
      order.artistCountry || null,
      order.expectedAmount ?? order.amount,
      order.verifiedAmount ?? null,
      order.verifiedCurrency || null,
      order.verifiedAt || null,
      order.gatewayOrderId || order.orderId,
      order.disputeStatus || null,
      order.disputeReason || null,
      order.disputedAt || null,
      order.refundedAmount ?? 0
    ]
  );
}

export async function dbGetOrderById(sql: SqlDriver, orderId: string): Promise<RazorpayOrderRecord | null> {
  const res = await sql.query(
    `SELECT * FROM razorpay_orders WHERE order_id = $1 OR gateway_order_id = $1 LIMIT 1`,
    [orderId]
  );
  return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
}

export async function dbGetOrderByPaymentId(
  sql: SqlDriver,
  paymentId: string,
  gateway?: 'RAZORPAY' | 'PAYPAL'
): Promise<RazorpayOrderRecord | null> {
  const res = gateway
    ? await sql.query(`SELECT * FROM razorpay_orders WHERE payment_id = $1 AND gateway = $2 LIMIT 1`, [
        paymentId,
        gateway
      ])
    : await sql.query(`SELECT * FROM razorpay_orders WHERE payment_id = $1 LIMIT 1`, [paymentId]);
  return res.rows[0] ? mapOrderRow(res.rows[0]) : null;
}

export async function dbListOrders(sql: SqlDriver, userId?: string): Promise<RazorpayOrderRecord[]> {
  const res = userId
    ? await sql.query(`SELECT * FROM razorpay_orders WHERE user_id = $1 ORDER BY created_at DESC`, [userId])
    : await sql.query(`SELECT * FROM razorpay_orders ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map(mapOrderRow);
}

export async function dbTryRecordWebhookEvent(
  sql: SqlDriver,
  eventId: string,
  eventType: string,
  gateway: 'RAZORPAY' | 'PAYPAL' = 'RAZORPAY'
): Promise<boolean> {
  const res = await sql.query(
    `INSERT INTO razorpay_webhook_events (event_id, event_type, gateway)
     VALUES ($1, $2, $3)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING event_id`,
    [eventId, eventType, gateway]
  );
  return res.rows.length > 0;
}

export type WebhookClaimStatus = 'claimed' | 'already_completed' | 'in_progress';

export async function dbClaimPayPalWebhookEvent(
  sql: SqlDriver,
  eventId: string,
  eventType: string
): Promise<WebhookClaimStatus> {
  const claimRes = await sql.query(
    `INSERT INTO razorpay_webhook_events (event_id, event_type, gateway, status, attempt_count, last_error, updated_at)
     VALUES ($1, $2, 'PAYPAL', 'processing', 1, NULL, NOW())
     ON CONFLICT (event_id) DO UPDATE SET
       status = 'processing',
       attempt_count = COALESCE(razorpay_webhook_events.attempt_count, 0) + 1,
       last_error = NULL,
       updated_at = NOW()
     WHERE razorpay_webhook_events.status = 'failed'
        OR (razorpay_webhook_events.status = 'processing' AND razorpay_webhook_events.updated_at < NOW() - INTERVAL '2 minutes')
     RETURNING event_id`,
    [eventId, eventType]
  );
  if (claimRes.rows.length > 0) {
    return 'claimed';
  }
  const existing = await sql.query(
    `SELECT status FROM razorpay_webhook_events WHERE event_id = $1 LIMIT 1`,
    [eventId]
  );
  const currentStatus = String(existing.rows[0]?.status || 'completed').toLowerCase();
  return currentStatus === 'processing' ? 'in_progress' : 'already_completed';
}

export async function dbCompletePayPalWebhookEvent(sql: SqlDriver, eventId: string): Promise<void> {
  await sql.query(
    `UPDATE razorpay_webhook_events
     SET status = 'completed', last_error = NULL, completed_at = NOW(), updated_at = NOW()
     WHERE event_id = $1`,
    [eventId]
  );
}

export async function dbFailPayPalWebhookEvent(sql: SqlDriver, eventId: string, errorMessage: string): Promise<void> {
  await sql.query(
    `UPDATE razorpay_webhook_events
     SET status = 'failed', last_error = $2, updated_at = NOW()
     WHERE event_id = $1`,
    [eventId, String(errorMessage || 'Processing failed').slice(0, 500)]
  );
}

export async function dbSavePricingAuditLog(sql: SqlDriver, entry: PricingAuditLogEntry): Promise<void> {
  await sql.query(
    `INSERT INTO pricing_audit_logs (
       id, admin_id, admin_email, region, plan_id, currency,
       previous_price, new_price, previous_enabled, new_enabled, reason, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [
      entry.id,
      entry.adminId,
      entry.adminEmail,
      entry.region,
      entry.planId,
      entry.currency,
      entry.previousPrice ?? null,
      entry.newPrice ?? null,
      typeof entry.previousEnabled === 'boolean' ? entry.previousEnabled : null,
      typeof entry.newEnabled === 'boolean' ? entry.newEnabled : null,
      entry.reason || null,
      entry.createdAt
    ]
  );
}

export async function dbListPricingAuditLogs(sql: SqlDriver, limit = 100): Promise<PricingAuditLogEntry[]> {
  const res = await sql.query(
    `SELECT * FROM pricing_audit_logs ORDER BY created_at DESC LIMIT $1`,
    [Math.max(1, Math.min(limit, 500))]
  ).catch(() => ({ rows: [] as Record<string, any>[], rowCount: 0 }));
  return res.rows.map((r) => ({
    id: r.id,
    adminId: r.admin_id,
    adminEmail: r.admin_email,
    region: r.region,
    planId: r.plan_id,
    currency: r.currency,
    previousPrice: r.previous_price !== null && r.previous_price !== undefined ? Number(r.previous_price) : undefined,
    newPrice: r.new_price !== null && r.new_price !== undefined ? Number(r.new_price) : undefined,
    previousEnabled: r.previous_enabled === null || r.previous_enabled === undefined ? undefined : Boolean(r.previous_enabled),
    newEnabled: r.new_enabled === null || r.new_enabled === undefined ? undefined : Boolean(r.new_enabled),
    reason: r.reason || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

// ==================== NOTIFICATIONS & AUDIT LOGS ====================

export async function dbSaveNotification(sql: SqlDriver, notif: StoredNotification): Promise<void> {
  await sql.query(
    `INSERT INTO notifications (
       id, recipient_user_id, release_id, notification_type, title, message,
       admin_reason, release_title, artist_name, artwork_url, created_at, expires_at, read_at, dismissed_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (id) DO UPDATE SET
       read_at = EXCLUDED.read_at,
       dismissed_at = EXCLUDED.dismissed_at`,
    [
      notif.id,
      notif.recipient_user_id,
      notif.release_id,
      notif.notification_type,
      notif.title,
      notif.message,
      notif.admin_reason || null,
      notif.release_title,
      notif.artist_name,
      notif.artwork_url || null,
      notif.created_at,
      notif.expires_at,
      notif.read_at || null,
      notif.dismissed_at || null
    ]
  );
}

export async function dbGetNotificationById(sql: SqlDriver, id: string): Promise<StoredNotification | null> {
  const res = await sql.query(`SELECT * FROM notifications WHERE id = $1 LIMIT 1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    recipient_user_id: r.recipient_user_id,
    release_id: r.release_id,
    notification_type: r.notification_type,
    title: r.title,
    message: r.message,
    admin_reason: r.admin_reason || undefined,
    release_title: r.release_title,
    artist_name: r.artist_name,
    artwork_url: r.artwork_url || undefined,
    created_at: new Date(r.created_at).toISOString(),
    expires_at: Number(r.expires_at),
    read_at: r.read_at ? new Date(r.read_at).toISOString() : undefined,
    dismissed_at: r.dismissed_at ? new Date(r.dismissed_at).toISOString() : undefined
  };
}

export async function dbListNotificationsForUser(sql: SqlDriver, userId: string): Promise<StoredNotification[]> {
  const res = await sql.query(
    `SELECT * FROM notifications WHERE recipient_user_id = $1 ORDER BY created_at DESC LIMIT 200`,
    [userId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    recipient_user_id: r.recipient_user_id,
    release_id: r.release_id,
    notification_type: r.notification_type,
    title: r.title,
    message: r.message,
    admin_reason: r.admin_reason || undefined,
    release_title: r.release_title,
    artist_name: r.artist_name,
    artwork_url: r.artwork_url || undefined,
    created_at: new Date(r.created_at).toISOString(),
    expires_at: Number(r.expires_at),
    read_at: r.read_at ? new Date(r.read_at).toISOString() : undefined,
    dismissed_at: r.dismissed_at ? new Date(r.dismissed_at).toISOString() : undefined
  }));
}

export async function dbSaveAuditLog(sql: SqlDriver, log: AuditLog): Promise<void> {
  await sql.query(
    `INSERT INTO audit_logs (id, actor_email, actor_role, action, entity_type, entity_id, details, timestamp)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (id) DO NOTHING`,
    [log.id, log.actorEmail, log.actorRole, log.action, log.entityType, log.entityId, log.details, log.timestamp]
  );
}

export async function dbListAuditLogs(sql: SqlDriver, limit = 500): Promise<AuditLog[]> {
  const res = await sql.query(`SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    actorEmail: r.actor_email,
    actorRole: r.actor_role,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    timestamp: new Date(r.timestamp).toISOString()
  }));
}

// ==================== PLATFORM SETTINGS ====================

export async function dbSavePlatformSetting(sql: SqlDriver, key: string, value: unknown): Promise<void> {
  await sql.query(
    `INSERT INTO platform_settings (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)]
  );
}

export async function dbGetPlatformSetting<T = any>(sql: SqlDriver, key: string): Promise<T | null> {
  const res = await sql.query(`SELECT value FROM platform_settings WHERE key = $1 LIMIT 1`, [key]);
  return res.rows[0]?.value !== undefined ? (res.rows[0].value as T) : null;
}

export async function dbGetPlatformSettings(sql: SqlDriver): Promise<PlatformSettings> {
  const stored = await dbGetPlatformSetting<Partial<PlatformSettings>>(sql, 'platform_settings');
  return { ...DEFAULT_PLATFORM_SETTINGS, ...(stored || {}) };
}

// ==================== UPLOADED FILES ====================

export async function dbInsertUploadedFile(
  sql: SqlDriver,
  params: {
    id: string;
    userId: string;
    category: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storageProvider: string;
    storageKey: string;
    fileBytes: Uint8Array | null;
  }
): Promise<void> {
  await sql.query(
    `INSERT INTO uploaded_files (id, user_id, category, original_name, mime_type, size_bytes, storage_provider, storage_key, file_bytes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      params.id,
      params.userId,
      params.category,
      params.originalName,
      params.mimeType,
      params.sizeBytes,
      params.storageProvider,
      params.storageKey,
      params.fileBytes
    ]
  );
}

export async function dbGetUploadedFile(sql: SqlDriver, fileId: string) {
  const res = await sql.query(
    `SELECT id, user_id, category, original_name, mime_type, size_bytes, storage_provider, storage_key, file_bytes
     FROM uploaded_files WHERE id = $1 LIMIT 1`,
    [fileId]
  );
  const r = res.rows[0];
  if (!r) return null;
  let bytes: Uint8Array | null = null;
  if (r.file_bytes instanceof Uint8Array) {
    bytes = r.file_bytes;
  } else if (typeof r.file_bytes === 'string' && r.file_bytes.startsWith('\\x')) {
    const hex = r.file_bytes.slice(2);
    bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
    }
  } else if (Array.isArray(r.file_bytes)) {
    bytes = new Uint8Array(r.file_bytes);
  }
  return {
    id: String(r.id),
    userId: String(r.user_id),
    category: String(r.category),
    originalName: String(r.original_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider),
    storageKey: String(r.storage_key),
    fileBytes: bytes
  };
}

export async function dbDeleteUploadedFile(sql: SqlDriver, fileId: string): Promise<void> {
  await sql.query(`DELETE FROM uploaded_files WHERE id = $1`, [fileId]);
}

// ==================== PLATFORM DOCUMENTS (DIRECT UPLOAD & MANAGEMENT) ====================

function mapPlatformDocumentRow(r: any): PlatformDocumentRecord {
  const vis = String(r.visibility || 'draft');
  const visibility = (vis === 'published' || vis === 'private' ? vis : 'draft') as PlatformDocumentRecord['visibility'];
  return {
    id: String(r.id),
    title: String(r.title || ''),
    description: String(r.description || ''),
    category: String(r.category || 'General'),
    fileId: String(r.file_id),
    originalName: String(r.original_name),
    extension: String(r.extension).toLowerCase(),
    mimeType: String(r.mime_type || 'application/octet-stream'),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider || 'postgres'),
    visibility,
    isPublished: Boolean(r.is_published) && visibility === 'published',
    version: Number(r.version || 1),
    downloadCount: Number(r.download_count || 0),
    uploadedById: String(r.uploaded_by_id || ''),
    uploadedByEmail: String(r.uploaded_by_email || ''),
    publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function dbInsertPlatformDocument(sql: SqlDriver, doc: PlatformDocumentRecord): Promise<void> {
  await sql.query(
    `INSERT INTO platform_documents (
       id, title, description, category, file_id, original_name, extension, mime_type,
       size_bytes, storage_provider, visibility, is_published, version, download_count,
       uploaded_by_id, uploaded_by_email, published_at, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
    [
      doc.id,
      doc.title,
      doc.description,
      doc.category,
      doc.fileId,
      doc.originalName,
      doc.extension,
      doc.mimeType,
      doc.sizeBytes,
      doc.storageProvider,
      doc.visibility,
      doc.isPublished,
      doc.version,
      doc.downloadCount,
      doc.uploadedById,
      doc.uploadedByEmail,
      doc.publishedAt || null,
      doc.createdAt,
      doc.updatedAt
    ]
  );
}

export async function dbListPlatformDocuments(
  sql: SqlDriver,
  opts?: { publishedOnly?: boolean }
): Promise<PlatformDocumentRecord[]> {
  const res = opts?.publishedOnly
    ? await sql.query(
        `SELECT * FROM platform_documents
         WHERE visibility = 'published' AND is_published = true
         ORDER BY COALESCE(published_at, updated_at, created_at) DESC`
      )
    : await sql.query(`SELECT * FROM platform_documents ORDER BY updated_at DESC, created_at DESC`);
  return res.rows.map(mapPlatformDocumentRow);
}

export async function dbGetPlatformDocumentById(
  sql: SqlDriver,
  id: string
): Promise<PlatformDocumentRecord | null> {
  const res = await sql.query(
    `SELECT * FROM platform_documents WHERE id = $1 OR file_id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? mapPlatformDocumentRow(res.rows[0]) : null;
}

export async function dbUpdatePlatformDocument(sql: SqlDriver, doc: PlatformDocumentRecord): Promise<void> {
  await sql.query(
    `UPDATE platform_documents
     SET title = $2,
         description = $3,
         category = $4,
         file_id = $5,
         original_name = $6,
         extension = $7,
         mime_type = $8,
         size_bytes = $9,
         storage_provider = $10,
         visibility = $11,
         is_published = $12,
         version = $13,
         published_at = $14,
         updated_at = $15
     WHERE id = $1`,
    [
      doc.id,
      doc.title,
      doc.description,
      doc.category,
      doc.fileId,
      doc.originalName,
      doc.extension,
      doc.mimeType,
      doc.sizeBytes,
      doc.storageProvider,
      doc.visibility,
      doc.isPublished,
      doc.version,
      doc.publishedAt || null,
      doc.updatedAt
    ]
  );
}

export async function dbIncrementDocumentDownloadCount(sql: SqlDriver, id: string): Promise<number> {
  const res = await sql.query(
    `UPDATE platform_documents
     SET download_count = COALESCE(download_count, 0) + 1
     WHERE id = $1
     RETURNING download_count`,
    [id]
  );
  return Number(res.rows[0]?.download_count || 0);
}

export async function dbDeletePlatformDocument(sql: SqlDriver, id: string): Promise<void> {
  await sql.query(`DELETE FROM platform_documents WHERE id = $1`, [id]);
}

// ==================== YOUTUBE / OAUTH STATES ====================

export async function dbSaveOAuthState(sql: SqlDriver, record: OAuthStateRecord): Promise<void> {
  const now = Date.now();
  await sql.query(`DELETE FROM oauth_states WHERE expires_at <= $1`, [now]);
  await sql.query(
    `INSERT INTO oauth_states (state, user_id, provider, redirect_uri, app_origin, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (state) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       provider = EXCLUDED.provider,
       redirect_uri = EXCLUDED.redirect_uri,
       app_origin = EXCLUDED.app_origin,
       expires_at = EXCLUDED.expires_at`,
    [record.state, record.userId, record.provider, record.redirectUri, record.appOrigin || null, record.expiresAt]
  );
}

export async function dbConsumeOAuthState(sql: SqlDriver, state: string, provider: string): Promise<OAuthStateRecord | null> {
  if (!state || !provider) return null;
  const res = await sql.query(
    `DELETE FROM oauth_states
     WHERE state = $1 AND provider = $2
     RETURNING state, user_id, provider, redirect_uri, app_origin, expires_at`,
    [state, provider]
  );
  const row = res.rows[0];
  if (!row) return null;
  const expiresAt = Number(row.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return null;
  return {
    state: row.state,
    userId: row.user_id,
    provider: row.provider,
    redirectUri: row.redirect_uri,
    appOrigin: row.app_origin || undefined,
    expiresAt
  };
}

export async function dbSaveYoutubeConnection(sql: SqlDriver, conn: YoutubeConnectionRecord): Promise<void> {
  await sql.query(
    `INSERT INTO youtube_connections (
       user_id, access_token, refresh_token, token_type, scope, expiry_date,
       channel_id, channel_title, channel_thumbnail, channel_custom_url,
       subscriber_count, video_count, view_count, status, last_error, connected_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       refresh_token = COALESCE(NULLIF(EXCLUDED.refresh_token, ''), youtube_connections.refresh_token),
       token_type = COALESCE(EXCLUDED.token_type, youtube_connections.token_type),
       scope = COALESCE(EXCLUDED.scope, youtube_connections.scope),
       expiry_date = COALESCE(EXCLUDED.expiry_date, youtube_connections.expiry_date),
       channel_id = COALESCE(EXCLUDED.channel_id, youtube_connections.channel_id),
       channel_title = COALESCE(EXCLUDED.channel_title, youtube_connections.channel_title),
       channel_thumbnail = COALESCE(EXCLUDED.channel_thumbnail, youtube_connections.channel_thumbnail),
       channel_custom_url = COALESCE(EXCLUDED.channel_custom_url, youtube_connections.channel_custom_url),
       subscriber_count = COALESCE(EXCLUDED.subscriber_count, youtube_connections.subscriber_count),
       video_count = COALESCE(EXCLUDED.video_count, youtube_connections.video_count),
       view_count = COALESCE(EXCLUDED.view_count, youtube_connections.view_count),
       status = EXCLUDED.status,
       last_error = EXCLUDED.last_error,
       connected_at = EXCLUDED.connected_at,
       updated_at = NOW()`,
    [
      conn.userId,
      conn.accessToken,
      conn.refreshToken || null,
      conn.tokenType || null,
      conn.scope || null,
      conn.expiryDate ?? null,
      conn.channelId || null,
      conn.channelTitle || null,
      conn.channelThumbnail || null,
      conn.channelCustomUrl || null,
      conn.subscriberCount ?? null,
      conn.videoCount ?? null,
      conn.viewCount ?? null,
      conn.status || 'connected',
      conn.lastError || null,
      conn.connectedAt
    ]
  );
}

export async function dbGetYoutubeConnection(sql: SqlDriver, userId: string): Promise<YoutubeConnectionRecord | null> {
  const res = await sql.query(`SELECT * FROM youtube_connections WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    userId: r.user_id,
    accessToken: r.access_token,
    refreshToken: r.refresh_token || undefined,
    tokenType: r.token_type || undefined,
    scope: r.scope || undefined,
    expiryDate: r.expiry_date !== null && r.expiry_date !== undefined ? Number(r.expiry_date) : undefined,
    channelId: r.channel_id || undefined,
    channelTitle: r.channel_title || undefined,
    channelThumbnail: r.channel_thumbnail || undefined,
    channelCustomUrl: r.channel_custom_url || undefined,
    subscriberCount: r.subscriber_count !== null && r.subscriber_count !== undefined ? Number(r.subscriber_count) : undefined,
    videoCount: r.video_count !== null && r.video_count !== undefined ? Number(r.video_count) : undefined,
    viewCount: r.view_count !== null && r.view_count !== undefined ? Number(r.view_count) : undefined,
    status: (r.status as YoutubeConnectionRecord['status']) || 'connected',
    lastError: r.last_error || undefined,
    connectedAt: Number(r.connected_at),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined
  };
}

export async function dbDeleteYoutubeConnection(sql: SqlDriver, userId: string): Promise<void> {
  await sql.query(`DELETE FROM youtube_connections WHERE user_id = $1`, [userId]);
}

// ==================== EMAIL QUEUE ====================

export async function dbQueueEmailJob(
  sql: SqlDriver,
  job: { id: string; recipientEmail: string; subject: string; purpose: string; payload: unknown; status: string; lastError?: string }
): Promise<void> {
  await sql.query(
    `INSERT INTO email_queue (id, recipient_email, subject, purpose, payload, status, attempts, last_error, sent_at)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,1,$7,$8)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       attempts = email_queue.attempts + 1,
       last_error = EXCLUDED.last_error,
       sent_at = EXCLUDED.sent_at`,
    [
      job.id,
      job.recipientEmail,
      job.subject,
      job.purpose,
      JSON.stringify(job.payload || {}),
      job.status,
      job.lastError || null,
      job.status === 'SENT' ? new Date().toISOString() : null
    ]
  );
}

export async function dbGetEmailQueueStats(sql: SqlDriver): Promise<{ queued: number; sent: number; failed: number; recent: any[] }> {
  const [counts, recent] = await Promise.all([
    sql.query(`SELECT status, COUNT(*)::int AS cnt FROM email_queue GROUP BY status`),
    sql.query(
      `SELECT id, recipient_email, subject, purpose, status, attempts, last_error, created_at, sent_at FROM email_queue ORDER BY created_at DESC LIMIT 20`
    )
  ]);
  let queued = 0,
    sent = 0,
    failed = 0;
  for (const r of counts.rows) {
    if (r.status === 'QUEUED') queued = Number(r.cnt);
    else if (r.status === 'SENT') sent = Number(r.cnt);
    else if (r.status === 'FAILED') failed = Number(r.cnt);
  }
  return {
    queued,
    sent,
    failed,
    recent: recent.rows.map((r) => ({
      id: r.id,
      recipientEmail: r.recipient_email,
      subject: r.subject,
      purpose: r.purpose,
      status: r.status,
      attempts: Number(r.attempts || 0),
      lastError: r.last_error || undefined,
      createdAt: new Date(r.created_at).toISOString(),
      sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : undefined
    }))
  };
}

// ==================== FINANCIAL LEDGER, STATEMENTS, PAYOUTS ====================

export async function dbSaveLedgerEntry(sql: SqlDriver, entry: any): Promise<void> {
  await sql.query(
    `INSERT INTO financial_ledger_entries (id, user_id, entry_type, amount_inr, status, reference_id, statement_month, description, source, created_by, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET entry_type = EXCLUDED.entry_type, status = EXCLUDED.status, amount_inr = EXCLUDED.amount_inr, description = EXCLUDED.description, updated_at = NOW()`,
    [
      entry.id,
      entry.userId,
      entry.entryType,
      entry.amountINR,
      entry.status,
      entry.referenceId || null,
      entry.statementMonth || null,
      entry.description,
      entry.source || 'dsp_statement',
      entry.createdBy || null,
      entry.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbGetLedgerEntries(sql: SqlDriver, userId?: string): Promise<any[]> {
  const res = userId
    ? await sql.query(`SELECT * FROM financial_ledger_entries WHERE user_id = $1 ORDER BY created_at DESC LIMIT 500`, [userId])
    : await sql.query(`SELECT * FROM financial_ledger_entries ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    entryType: r.entry_type,
    amountINR: Number(r.amount_inr || 0),
    status: r.status,
    referenceId: r.reference_id || undefined,
    statementMonth: r.statement_month || undefined,
    description: r.description,
    source: r.source,
    createdBy: r.created_by || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSaveVerifiedRoyaltyStatement(sql: SqlDriver, stmt: any): Promise<void> {
  await sql.query(
    `INSERT INTO verified_royalty_statements (id, user_id, month, month_label, status, gross_royalty, net_royalty, streams, dsp_breakdown, statement_ref, payout_date, verified_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, gross_royalty = EXCLUDED.gross_royalty, net_royalty = EXCLUDED.net_royalty, streams = EXCLUDED.streams, dsp_breakdown = EXCLUDED.dsp_breakdown, payout_date = COALESCE(EXCLUDED.payout_date, verified_royalty_statements.payout_date), verified_by = COALESCE(EXCLUDED.verified_by, verified_royalty_statements.verified_by)`,
    [
      stmt.id,
      stmt.userId,
      stmt.month,
      stmt.monthLabel,
      stmt.status,
      stmt.grossRoyalty,
      stmt.netRoyalty,
      stmt.streams,
      JSON.stringify(stmt.dspBreakdown || {}),
      stmt.statementRef || stmt.id,
      stmt.payoutDate || null,
      stmt.verifiedBy || null
    ]
  );
}

export async function dbGetVerifiedRoyaltyStatements(sql: SqlDriver, userId?: string): Promise<any[]> {
  const res = userId
    ? await sql.query(`SELECT * FROM verified_royalty_statements WHERE user_id = $1 ORDER BY month DESC`, [userId])
    : await sql.query(`SELECT * FROM verified_royalty_statements ORDER BY month DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    month: r.month,
    monthLabel: r.month_label,
    status: r.status,
    grossRoyalty: Number(r.gross_royalty || 0),
    netRoyalty: Number(r.net_royalty || 0),
    streams: Number(r.streams || 0),
    dspBreakdown: r.dsp_breakdown || {},
    statementId: r.statement_ref || r.id,
    payoutDate: r.payout_date || undefined,
    verifiedBy: r.verified_by || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSavePayoutRequest(sql: SqlDriver, payout: any): Promise<void> {
  await sql.query(
    `INSERT INTO payout_requests (id, user_id, amount_inr, method, details, reference, status, processed_by, notes, processed_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, processed_by = EXCLUDED.processed_by, notes = EXCLUDED.notes, processed_at = EXCLUDED.processed_at`,
    [
      payout.id,
      payout.userId,
      payout.amountINR,
      payout.method,
      payout.details || '',
      payout.reference,
      payout.status,
      payout.processedBy || null,
      payout.notes || null,
      payout.processedAt || null,
      payout.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbGetPayoutRequests(sql: SqlDriver, userId?: string): Promise<any[]> {
  const res = userId
    ? await sql.query(`SELECT * FROM payout_requests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 200`, [userId])
    : await sql.query(`SELECT * FROM payout_requests ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    amountINR: Number(r.amount_inr || 0),
    method: r.method,
    details: r.details || '',
    reference: r.reference,
    status: r.status,
    processedBy: r.processed_by || undefined,
    notes: r.notes || undefined,
    processedAt: r.processed_at ? new Date(r.processed_at).toISOString() : undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function computeRealFinancialSummary(sql: SqlDriver, userId: string) {
  try {
    const [entries, statements, payouts] = await Promise.all([
      dbGetLedgerEntries(sql, userId),
      dbGetVerifiedRoyaltyStatements(sql, userId),
      dbGetPayoutRequests(sql, userId)
    ]);

    let clearedCredits = 0;
    let pendingRoyaltyHold = 0;
    let adjustmentDebits = 0;
    let orphanSettledPayouts = 0;

    const payoutRefs = new Set(payouts.map((p) => String(p.reference || '')).filter(Boolean));

    for (const e of entries) {
      const amt = Number(e.amountINR || 0);
      const t = String(e.entryType || '').toUpperCase();
      const s = String(e.status || '').toUpperCase();
      if (t === 'ROYALTY_PROJECTED' || s === 'PROJECTED' || s === 'REJECTED' || s === 'FAILED') {
        continue;
      }
      if ((t === 'ROYALTY_CREDIT' || t === 'ROYALTY_CLEARED') && (s === 'CLEARED' || s === 'COMPLETED' || !s)) {
        clearedCredits += amt;
      } else if ((t === 'ROYALTY_CREDIT' && s === 'PENDING') || t === 'ROYALTY_PENDING') {
        pendingRoyaltyHold += amt;
      } else if ((t === 'ADJUSTMENT_CREDIT' || t === 'ADJUSTMENT') && (s === 'CLEARED' || s === 'COMPLETED' || !s)) {
        if (amt >= 0) clearedCredits += amt;
        else adjustmentDebits += Math.abs(amt);
      } else if (t === 'ADJUSTMENT_DEBIT' && (s === 'CLEARED' || s === 'COMPLETED' || !s)) {
        adjustmentDebits += Math.abs(amt);
      } else if (t === 'PAYOUT_SETTLED' || t === 'PAYOUT_SUCCESS') {
        if (!e.referenceId || !payoutRefs.has(String(e.referenceId))) {
          orphanSettledPayouts += Math.abs(amt);
        }
      }
    }

    const completedPayouts = payouts
      .filter((p) => p.status === 'Completed')
      .sort((a, b) => new Date(b.processedAt || b.createdAt).getTime() - new Date(a.processedAt || a.createdAt).getTime());
    const activePendingPayouts = payouts.filter((p) => p.status === 'Pending' || p.status === 'Processing');

    const completedPayoutTotal = completedPayouts.reduce((s, p) => s + Number(p.amountINR || 0), 0);
    const settledPayouts = Math.round((completedPayoutTotal + adjustmentDebits + orphanSettledPayouts) * 100) / 100;
    const pendingPayouts = Math.round(activePendingPayouts.reduce((s, p) => s + Number(p.amountINR || 0), 0) * 100) / 100;

    const clearedBalance = Math.max(0, Math.round((clearedCredits - settledPayouts - pendingPayouts) * 100) / 100);
    const lastPayout = completedPayouts.length > 0 ? Number(completedPayouts[0].amountINR || 0) : 0;
    const lastPayoutDate = completedPayouts.length > 0 ? (completedPayouts[0].processedAt || completedPayouts[0].createdAt) : null;

    const verifiedStatements = statements
      .filter((s) => String(s.status || '') !== 'Projected')
      .slice()
      .sort((a, b) => String(a.month).localeCompare(String(b.month)));

    const monthlyRoyalties = verifiedStatements.map((s) => {
      const dsp = s.dspBreakdown || {};
      return {
        month: s.month,
        monthLabel: s.monthLabel,
        grossRoyalty: Number(s.grossRoyalty || 0),
        netRoyalty: Number(s.netRoyalty || 0),
        streams: Number(s.streams || 0),
        spotify: Number(dsp.spotify || dsp.Spotify || 0),
        appleMusic: Number(dsp.appleMusic || dsp['Apple Music'] || 0),
        youtubeMusic: Number(dsp.youtubeMusic || dsp['YouTube Music'] || 0),
        jioSaavn: Number(dsp.jioSaavn || dsp.JioSaavn || 0),
        amazonMusic: Number(dsp.amazonMusic || dsp['Amazon Music'] || 0),
        otherDSPs: Number(dsp.otherDSPs || dsp['Other DSPs'] || 0),
        status: (s.status || 'In Clearance') as 'Cleared' | 'In Clearance' | 'Processing',
        statementId: s.statementId || s.id,
        payoutDate: s.payoutDate
      };
    });

    const clearedStatements = monthlyRoyalties.filter((r) => r.status === 'Cleared');
    const pendingStatements = monthlyRoyalties.filter((r) => r.status !== 'Cleared');
    const totalNetRoyalties = Math.round(clearedStatements.reduce((s, r) => s + r.netRoyalty, 0) * 100) / 100;
    const pendingFromStatements = Math.round(pendingStatements.reduce((s, r) => s + r.netRoyalty, 0) * 100) / 100;
    const pendingRoyalties = monthlyRoyalties.length > 0 ? pendingFromStatements : Math.round(pendingRoyaltyHold * 100) / 100;

    const verifiedStreams = monthlyRoyalties.reduce((s, r) => s + r.streams, 0);
    const totalVerifiedNet = monthlyRoyalties.reduce((s, r) => s + r.netRoyalty, 0);
    const averageRpm =
      verifiedStreams > 0
        ? Math.round((((totalNetRoyalties > 0 ? totalNetRoyalties : totalVerifiedNet) / verifiedStreams) * 1000) * 100) / 100
        : 0;

    const dspTotals = {
      Spotify: monthlyRoyalties.reduce((s, r) => s + r.spotify, 0),
      'Apple Music': monthlyRoyalties.reduce((s, r) => s + r.appleMusic, 0),
      'YouTube Music': monthlyRoyalties.reduce((s, r) => s + r.youtubeMusic, 0),
      JioSaavn: monthlyRoyalties.reduce((s, r) => s + r.jioSaavn, 0),
      'Amazon Music': monthlyRoyalties.reduce((s, r) => s + r.amazonMusic, 0),
      'Other DSPs': monthlyRoyalties.reduce((s, r) => s + r.otherDSPs, 0)
    };
    const totalDspRev = Object.values(dspTotals).reduce((a, b) => a + b, 0);
    const colors: Record<string, string> = {
      Spotify: '#1DB954',
      'Apple Music': '#FA243C',
      'YouTube Music': '#FF0000',
      JioSaavn: '#2BC5B4',
      'Amazon Music': '#00A8E1',
      'Other DSPs': '#8B5CF6'
    };
    const dspBreakdown =
      totalDspRev > 0
        ? Object.entries(dspTotals)
            .filter(([, v]) => v > 0)
            .map(([name, royalties]) => ({
              name,
              royalties: Math.round(royalties * 100) / 100,
              streams: verifiedStreams > 0 ? Math.round((royalties / totalDspRev) * verifiedStreams) : 0,
              percentage: Math.round((royalties / totalDspRev) * 1000) / 10,
              color: colors[name] || '#64748b'
            }))
        : [];

    const transactions = [
      ...payouts.map((p) => ({
        id: p.id,
        type: 'Payout' as const,
        amount: Number(p.amountINR || 0),
        description: `Payout (${p.method}) - ${p.details || p.reference}`,
        status: (p.status === 'Completed' ? 'Completed' : p.status === 'Rejected' ? 'Rejected' : 'Processing') as
          | 'Completed'
          | 'Processing'
          | 'Rejected',
        reference: p.reference,
        date: String(p.createdAt || '').split('T')[0]
      })),
      ...entries
        .filter((e) => {
          const t = String(e.entryType || '').toUpperCase();
          const s = String(e.status || '').toUpperCase();
          if (t === 'ROYALTY_PROJECTED' || s === 'PROJECTED' || s === 'REJECTED' || s === 'FAILED') return false;
          return t === 'ROYALTY_CREDIT' || t === 'ROYALTY_CLEARED' || t === 'ROYALTY_PENDING' || t.startsWith('ADJUSTMENT');
        })
        .map((e) => {
          const t = String(e.entryType || '').toUpperCase();
          const s = String(e.status || '').toUpperCase();
          const amt = Number(e.amountINR || 0);
          return {
            id: e.id,
            type: (t === 'ADJUSTMENT_DEBIT' || amt < 0 ? 'Debit' : 'Credit') as 'Credit' | 'Debit',
            amount: Math.abs(amt),
            description: e.description,
            status: (s === 'CLEARED' || s === 'COMPLETED' || t === 'ROYALTY_CLEARED' ? 'Completed' : 'Processing') as
              | 'Completed'
              | 'Processing',
            reference: e.referenceId || e.statementMonth || e.id,
            date: String(e.createdAt || '').split('T')[0]
          };
        })
    ].slice(0, 100);

    return {
      clearedBalance,
      pendingRoyalties,
      pendingRoyaltyHold: pendingRoyalties,
      projectedRoyalties: 0,
      totalNetRoyalties,
      verifiedStreams,
      averageRpm,
      pendingPayouts,
      settledPayouts,
      lastPayout,
      lastPayoutDate,
      monthlyRoyalties,
      dspBreakdown,
      topTracks: [] as any[],
      payouts,
      ledgerEntries: entries,
      transactions,
      hasFinancialRecords: entries.length > 0 || verifiedStatements.length > 0 || payouts.length > 0,
      dataUnavailable: false
    };
  } catch {
    return {
      clearedBalance: 0,
      pendingRoyalties: 0,
      pendingRoyaltyHold: 0,
      projectedRoyalties: 0,
      totalNetRoyalties: 0,
      verifiedStreams: 0,
      averageRpm: 0,
      pendingPayouts: 0,
      settledPayouts: 0,
      lastPayout: 0,
      lastPayoutDate: null as string | null,
      monthlyRoyalties: [],
      dspBreakdown: [],
      topTracks: [],
      payouts: [],
      ledgerEntries: [],
      transactions: [],
      hasFinancialRecords: false,
      dataUnavailable: true
    };
  }
}

// ==================== ARTIST PROFILES & PROMOTIONS ====================

export async function dbSaveArtistProfileSubmission(sql: SqlDriver, record: any): Promise<void> {
  await sql.query(
    `INSERT INTO artist_profile_submissions (
       id, user_id, user_email, status, completion_percent, profile_data,
       review_notes, rejection_reason, reviewed_by, submitted_at, reviewed_at, updated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       status = EXCLUDED.status,
       completion_percent = EXCLUDED.completion_percent,
       profile_data = EXCLUDED.profile_data,
       review_notes = EXCLUDED.review_notes,
       rejection_reason = EXCLUDED.rejection_reason,
       reviewed_by = EXCLUDED.reviewed_by,
       submitted_at = COALESCE(EXCLUDED.submitted_at, artist_profile_submissions.submitted_at),
       reviewed_at = EXCLUDED.reviewed_at,
       updated_at = NOW()`,
    [
      record.id,
      record.userId,
      record.userEmail,
      record.status,
      record.completionPercent,
      JSON.stringify(record.profileData || {}),
      record.reviewNotes || null,
      record.rejectionReason || null,
      record.reviewedBy || null,
      record.submittedAt || null,
      record.reviewedAt || null
    ]
  );
}

export async function dbGetArtistProfileSubmission(sql: SqlDriver, userId: string) {
  const res = await sql.query(`SELECT * FROM artist_profile_submissions WHERE user_id = $1 LIMIT 1`, [userId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    status: r.status,
    completionPercent: Number(r.completion_percent || 0),
    profileData: r.profile_data || {},
    reviewNotes: r.review_notes || undefined,
    rejectionReason: r.rejection_reason || undefined,
    reviewedBy: r.reviewed_by || undefined,
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : undefined,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function dbListArtistProfileSubmissions(sql: SqlDriver, status?: string) {
  const res = status
    ? await sql.query(`SELECT * FROM artist_profile_submissions WHERE status = $1 ORDER BY updated_at DESC`, [status])
    : await sql.query(`SELECT * FROM artist_profile_submissions ORDER BY updated_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email,
    status: r.status,
    completionPercent: Number(r.completion_percent || 0),
    profileData: r.profile_data || {},
    reviewNotes: r.review_notes || undefined,
    rejectionReason: r.rejection_reason || undefined,
    reviewedBy: r.reviewed_by || undefined,
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : undefined,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  }));
}

export async function dbListPromotions(sql: SqlDriver) {
  await sql.query(`UPDATE promotional_allocations SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= NOW()`);
  const res = await sql.query(`SELECT * FROM promotional_allocations ORDER BY slot_number ASC`);
  return res.rows.map((r) => ({
    id: r.id,
    slotNumber: Number(r.slot_number),
    userId: r.user_id,
    userEmail: r.user_email,
    artistName: r.artist_name,
    planId: r.plan_id,
    status: r.status,
    approvedBy: r.approved_by,
    grantedAt: new Date(r.granted_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : undefined,
    revokedBy: r.revoked_by || undefined,
    notes: r.notes || undefined
  }));
}

export async function dbClaimFirst10PromoSlot(
  sql: SqlDriver,
  params: {
    userId: string;
    userEmail: string;
    artistName: string;
    approvedBy: string;
    durationDays?: number;
    maxSlots?: number;
    notes?: string;
  }
): Promise<{ claimed: boolean; allocation?: any; reason?: string }> {
  const durationDays = params.durationDays || 30;
  const maxSlots = params.maxSlots || 10;
  const expiresAt = new Date(Date.now() + durationDays * 24 * 3600 * 1000).toISOString();

  // Check if already claimed
  const existing = await sql.query(`SELECT * FROM promotional_allocations WHERE user_id = $1 LIMIT 1`, [params.userId]);
  if (existing.rows.length > 0) {
    return { claimed: false, reason: 'Artist has already received a First-10 promotional allocation.' };
  }

  // Compute occupied active/total slots atomically inside INSERT
  const occupied = await sql.query(`SELECT slot_number FROM promotional_allocations WHERE status != 'REVOKED'`);
  const usedSlots = new Set(occupied.rows.map((r) => Number(r.slot_number)));
  if (usedSlots.size >= maxSlots) {
    return { claimed: false, reason: `All ${maxSlots} First-10 promotional slots have already been allocated.` };
  }

  let nextSlot = 1;
  while (usedSlots.has(nextSlot) && nextSlot <= maxSlots) nextSlot++;
  if (nextSlot > maxSlots) {
    return { claimed: false, reason: `All ${maxSlots} First-10 promotional slots have already been allocated.` };
  }

  const id = `promo_slot_${nextSlot}_${Date.now()}`;
  const inserted = await sql.query(
    `INSERT INTO promotional_allocations (id, slot_number, user_id, user_email, artist_name, plan_id, status, approved_by, expires_at, notes)
     SELECT $1, $2, $3, $4, $5, 'promo-first-10-monthly', 'ACTIVE', $6, $7, $8
     WHERE (SELECT COUNT(*) FROM promotional_allocations WHERE status != 'REVOKED') < $9
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [id, nextSlot, params.userId, params.userEmail, params.artistName, params.approvedBy, expiresAt, params.notes || null, maxSlots]
  );

  if (inserted.rows.length === 0) {
    return { claimed: false, reason: 'Promotional slot conflict or limit reached.' };
  }
  const r = inserted.rows[0];
  return {
    claimed: true,
    allocation: {
      id: r.id,
      slotNumber: Number(r.slot_number),
      userId: r.user_id,
      userEmail: r.user_email,
      artistName: r.artist_name,
      planId: r.plan_id,
      status: r.status,
      approvedBy: r.approved_by,
      grantedAt: new Date(r.granted_at).toISOString(),
      expiresAt: new Date(r.expires_at).toISOString(),
      notes: r.notes || undefined
    }
  };
}

export async function dbRevokePromoSlot(sql: SqlDriver, userId: string, revokedBy: string, reason: string) {
  const res = await sql.query(
    `UPDATE promotional_allocations
     SET status = 'REVOKED', revoked_at = NOW(), revoked_by = $2, notes = COALESCE($3, notes)
     WHERE user_id = $1
     RETURNING *`,
    [userId, revokedBy, reason]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    slotNumber: Number(r.slot_number),
    userId: r.user_id,
    userEmail: r.user_email,
    artistName: r.artist_name,
    planId: r.plan_id,
    status: r.status,
    approvedBy: r.approved_by,
    grantedAt: new Date(r.granted_at).toISOString(),
    expiresAt: new Date(r.expires_at).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : undefined,
    revokedBy: r.revoked_by || undefined,
    notes: r.notes || undefined
  };
}

// ==================== APPROVAL REQUESTS & AI USAGE ====================

export async function dbSaveApprovalRequest(sql: SqlDriver, req: any): Promise<void> {
  await sql.query(
    `INSERT INTO admin_approval_requests (
       id, type, entity_type, entity_id, target_user_id, target_user_email,
       title, description, payload, ai_summary, risk_level, requested_by, status,
       decided_by, decision_reason, created_at, decided_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       decided_by = EXCLUDED.decided_by,
       decision_reason = EXCLUDED.decision_reason,
       decided_at = EXCLUDED.decided_at`,
    [
      req.id,
      req.type,
      req.entityType,
      req.entityId,
      req.targetUserId || null,
      req.targetUserEmail || null,
      req.title,
      req.description,
      JSON.stringify(req.payload || {}),
      req.aiSummary || null,
      req.riskLevel || 'MEDIUM',
      req.requestedBy,
      req.status || 'PENDING',
      req.decidedBy || null,
      req.decisionReason || null,
      req.createdAt || new Date().toISOString(),
      req.decidedAt || null
    ]
  );
}

export async function dbListApprovalRequests(sql: SqlDriver, status?: string): Promise<any[]> {
  const res = status
    ? await sql.query(`SELECT * FROM admin_approval_requests WHERE status = $1 ORDER BY created_at DESC LIMIT 200`, [status])
    : await sql.query(`SELECT * FROM admin_approval_requests ORDER BY created_at DESC LIMIT 200`);
  return res.rows.map((r) => ({
    id: r.id,
    type: r.type,
    entityType: r.entity_type,
    entityId: r.entity_id,
    targetUserId: r.target_user_id || undefined,
    targetUserEmail: r.target_user_email || undefined,
    title: r.title,
    description: r.description,
    payload: r.payload || {},
    aiSummary: r.ai_summary || undefined,
    riskLevel: r.risk_level || 'MEDIUM',
    requestedBy: r.requested_by,
    status: r.status,
    decidedBy: r.decided_by || undefined,
    decisionReason: r.decision_reason || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : undefined
  }));
}

export async function dbGetApprovalRequestById(sql: SqlDriver, id: string): Promise<any | null> {
  const res = await sql.query(`SELECT * FROM admin_approval_requests WHERE id = $1 LIMIT 1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    type: r.type,
    entityType: r.entity_type,
    entityId: r.entity_id,
    targetUserId: r.target_user_id || undefined,
    targetUserEmail: r.target_user_email || undefined,
    title: r.title,
    description: r.description,
    payload: r.payload || {},
    aiSummary: r.ai_summary || undefined,
    riskLevel: r.risk_level || 'MEDIUM',
    requestedBy: r.requested_by,
    status: r.status,
    decidedBy: r.decided_by || undefined,
    decisionReason: r.decision_reason || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    decidedAt: r.decided_at ? new Date(r.decided_at).toISOString() : undefined
  };
}

export async function dbLogAiUsage(
  sql: SqlDriver,
  entry: {
    feature: string;
    model: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    estimatedCostUsd?: number;
    actorEmail?: string;
    entityId?: string;
    success: boolean;
  }
): Promise<void> {
  const id = `aiu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await sql.query(
    `INSERT INTO ai_usage_logs (id, feature, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, actor_email, entity_id, success)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      entry.feature,
      entry.model,
      entry.promptTokens || 0,
      entry.completionTokens || 0,
      entry.totalTokens || 0,
      entry.estimatedCostUsd || 0,
      entry.actorEmail || null,
      entry.entityId || null,
      entry.success
    ]
  );
}

export async function dbGetAiUsageStats(sql: SqlDriver) {
  const res = await sql.query(`SELECT * FROM ai_usage_logs ORDER BY created_at DESC LIMIT 500`);
  const logs = res.rows.map((r) => ({
    id: r.id,
    feature: r.feature,
    model: r.model,
    promptTokens: Number(r.prompt_tokens || 0),
    completionTokens: Number(r.completion_tokens || 0),
    totalTokens: Number(r.total_tokens || 0),
    estimatedCostUsd: Number(r.estimated_cost_usd || 0),
    actorEmail: r.actor_email || undefined,
    entityId: r.entity_id || undefined,
    success: Boolean(r.success),
    createdAt: new Date(r.created_at).toISOString()
  }));

  const monthPrefix = new Date().toISOString().slice(0, 7);
  const monthly = logs.filter((l) => l.createdAt.startsWith(monthPrefix));
  const totalRequests = logs.length;
  const successful = logs.filter((l) => l.success).length;
  const totalTokens = logs.reduce((s, l) => s + l.totalTokens, 0);
  const estimatedMonthlyCostUsd = monthly.reduce((s, l) => s + l.estimatedCostUsd, 0);

  return {
    totalRequests,
    monthlyRequests: monthly.length,
    successRate: totalRequests > 0 ? Math.round((successful / totalRequests) * 1000) / 10 : 100,
    totalTokens,
    estimatedMonthlyCostUsd: Math.round(estimatedMonthlyCostUsd * 10000) / 10000,
    logs: logs.slice(0, 50)
  };
}

// ==================== AI REVIEW JOBS / RESULTS / COMPLIANCE / APPEALS ====================

export async function dbGetAiSettings(sql: SqlDriver): Promise<AiServiceSettings> {
  const res = await sql.query(`SELECT value FROM ai_service_settings WHERE key = 'default' LIMIT 1`);
  return { ...DEFAULT_AI_SETTINGS, ...(res.rows[0]?.value || {}) };
}

export async function dbSaveAiSettings(sql: SqlDriver, settings: AiServiceSettings): Promise<void> {
  await sql.query(
    `INSERT INTO ai_service_settings (key, value, updated_at) VALUES ('default', $1::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [JSON.stringify(settings)]
  );
}

export async function dbSaveAiJob(sql: SqlDriver, job: AiReviewJob): Promise<void> {
  await sql.query(
    `INSERT INTO ai_review_jobs (id, release_id, user_id, status, trigger_type, attempts, max_attempts, last_error, created_at, started_at, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       attempts = EXCLUDED.attempts,
       last_error = EXCLUDED.last_error,
       started_at = EXCLUDED.started_at,
       completed_at = EXCLUDED.completed_at`,
    [
      job.id,
      job.releaseId,
      job.userId,
      job.status,
      job.triggerType || 'initial',
      job.attempts,
      job.maxAttempts,
      job.lastError || null,
      job.createdAt,
      job.startedAt || null,
      job.completedAt || null
    ]
  );
}

export async function dbGetAiJob(sql: SqlDriver, jobId: string): Promise<AiReviewJob | null> {
  const res = await sql.query(`SELECT * FROM ai_review_jobs WHERE id = $1 LIMIT 1`, [jobId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    status: r.status,
    triggerType: r.trigger_type,
    attempts: Number(r.attempts || 0),
    maxAttempts: Number(r.max_attempts || 3),
    lastError: r.last_error || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    startedAt: r.started_at ? new Date(r.started_at).toISOString() : undefined,
    completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : undefined
  };
}

export async function dbListAiJobs(sql: SqlDriver, limit = 100): Promise<AiReviewJob[]> {
  const res = await sql.query(`SELECT * FROM ai_review_jobs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    status: r.status,
    triggerType: r.trigger_type,
    attempts: Number(r.attempts || 0),
    maxAttempts: Number(r.max_attempts || 3),
    lastError: r.last_error || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    startedAt: r.started_at ? new Date(r.started_at).toISOString() : undefined,
    completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : undefined
  }));
}

export async function dbSaveAiResult(sql: SqlDriver, resObj: AiReviewResult): Promise<void> {
  await sql.query(
    `INSERT INTO ai_review_results (
       id, job_id, release_id, user_id, decision, risk_score, summary, findings,
       copyright_status, metadata_score, audio_compliance_score, artwork_compliance_score,
       recommended_action, model_used, raw_ai_output, created_at
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15::jsonb,$16)
     ON CONFLICT (id) DO NOTHING`,
    [
      resObj.id,
      resObj.jobId,
      resObj.releaseId,
      resObj.userId,
      resObj.decision,
      resObj.riskScore,
      resObj.summary,
      JSON.stringify(resObj.findings || []),
      resObj.copyrightStatus,
      resObj.metadataScore,
      resObj.audioComplianceScore,
      resObj.artworkComplianceScore,
      resObj.recommendedAction,
      resObj.modelUsed,
      resObj.rawAiOutput ? JSON.stringify(resObj.rawAiOutput) : null,
      resObj.createdAt
    ]
  );
}

export async function dbGetLatestAiResult(sql: SqlDriver, releaseId: string): Promise<AiReviewResult | null> {
  const res = await sql.query(`SELECT * FROM ai_review_results WHERE release_id = $1 ORDER BY created_at DESC LIMIT 1`, [releaseId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    jobId: r.job_id,
    releaseId: r.release_id,
    userId: r.user_id,
    decision: r.decision,
    riskScore: Number(r.risk_score || 0),
    summary: r.summary,
    findings: r.findings || [],
    copyrightStatus: r.copyright_status,
    metadataScore: Number(r.metadata_score || 0),
    audioComplianceScore: Number(r.audio_compliance_score || 0),
    artworkComplianceScore: Number(r.artwork_compliance_score || 0),
    recommendedAction: r.recommended_action,
    modelUsed: r.model_used,
    rawAiOutput: r.raw_ai_output || undefined,
    createdAt: new Date(r.created_at).toISOString()
  };
}

export async function dbListAiResults(sql: SqlDriver, limit = 150): Promise<AiReviewResult[]> {
  const res = await sql.query(`SELECT * FROM ai_review_results ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    jobId: r.job_id,
    releaseId: r.release_id,
    userId: r.user_id,
    decision: r.decision,
    riskScore: Number(r.risk_score || 0),
    summary: r.summary,
    findings: r.findings || [],
    copyrightStatus: r.copyright_status,
    metadataScore: Number(r.metadata_score || 0),
    audioComplianceScore: Number(r.audio_compliance_score || 0),
    artworkComplianceScore: Number(r.artwork_compliance_score || 0),
    recommendedAction: r.recommended_action,
    modelUsed: r.model_used,
    rawAiOutput: r.raw_ai_output || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSaveComplianceReport(sql: SqlDriver, report: any): Promise<void> {
  await sql.query(
    `INSERT INTO release_compliance_reports (
       id, release_id, user_id, report_version, overall_status,
       metadata_audit, audio_audit, artwork_audit, duplicate_audit, copyright_audit, generated_at
     )
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11)`,
    [
      report.id,
      report.releaseId,
      report.userId,
      report.reportVersion || 1,
      report.overallStatus,
      JSON.stringify(report.metadataAudit || {}),
      JSON.stringify(report.audioAudit || {}),
      JSON.stringify(report.artworkAudit || {}),
      JSON.stringify(report.duplicateAudit || {}),
      JSON.stringify(report.copyrightAudit || {}),
      report.generatedAt || new Date().toISOString()
    ]
  );
}

export async function dbGetLatestComplianceReport(sql: SqlDriver, releaseId: string) {
  const res = await sql.query(`SELECT * FROM release_compliance_reports WHERE release_id = $1 ORDER BY generated_at DESC LIMIT 1`, [releaseId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    reportVersion: Number(r.report_version || 1),
    overallStatus: r.overall_status,
    metadataAudit: r.metadata_audit,
    audioAudit: r.audio_audit,
    artworkAudit: r.artwork_audit,
    duplicateAudit: r.duplicate_audit,
    copyrightAudit: r.copyright_audit,
    generatedAt: new Date(r.generated_at).toISOString()
  };
}

export async function dbSaveReviewHistory(sql: SqlDriver, entry: any): Promise<void> {
  await sql.query(
    `INSERT INTO release_review_history (id, release_id, user_id, actor_type, actor_email, previous_status, new_status, action, reason, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
    [
      entry.id,
      entry.releaseId,
      entry.userId,
      entry.actorType,
      entry.actorEmail,
      entry.previousStatus || null,
      entry.newStatus,
      entry.action,
      entry.reason || null,
      entry.details ? JSON.stringify(entry.details) : null,
      entry.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbListReviewHistory(sql: SqlDriver, releaseId: string) {
  const res = await sql.query(`SELECT * FROM release_review_history WHERE release_id = $1 ORDER BY created_at DESC`, [releaseId]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    actorType: r.actor_type,
    actorEmail: r.actor_email,
    previousStatus: r.previous_status || undefined,
    newStatus: r.new_status,
    action: r.action,
    reason: r.reason || undefined,
    details: r.details || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSaveAiAuditLog(sql: SqlDriver, log: any): Promise<void> {
  await sql.query(
    `INSERT INTO ai_audit_logs (id, release_id, job_id, actor, event_type, message, metadata, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)`,
    [
      log.id,
      log.releaseId || null,
      log.jobId || null,
      log.actor,
      log.eventType,
      log.message,
      log.metadata ? JSON.stringify(log.metadata) : null,
      log.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbListAiAuditLogs(sql: SqlDriver, limit = 150) {
  const res = await sql.query(`SELECT * FROM ai_audit_logs ORDER BY created_at DESC LIMIT $1`, [limit]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id || undefined,
    jobId: r.job_id || undefined,
    actor: r.actor,
    eventType: r.event_type,
    message: r.message,
    metadata: r.metadata || undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSaveAppeal(sql: SqlDriver, appeal: any): Promise<void> {
  await sql.query(
    `INSERT INTO release_appeals (id, release_id, user_id, reason, explanation, evidence_urls, status, admin_response, reviewed_by, created_at, reviewed_at)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       admin_response = EXCLUDED.admin_response,
       reviewed_by = EXCLUDED.reviewed_by,
       reviewed_at = EXCLUDED.reviewed_at`,
    [
      appeal.id,
      appeal.releaseId,
      appeal.userId,
      appeal.reason,
      appeal.explanation,
      JSON.stringify(appeal.evidenceUrls || []),
      appeal.status || 'pending',
      appeal.adminResponse || null,
      appeal.reviewedBy || null,
      appeal.createdAt || new Date().toISOString(),
      appeal.reviewedAt || null
    ]
  );
}

export async function dbGetAppealById(sql: SqlDriver, id: string) {
  const res = await sql.query(`SELECT * FROM release_appeals WHERE id = $1 LIMIT 1`, [id]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    reason: r.reason,
    explanation: r.explanation,
    evidenceUrls: r.evidence_urls || [],
    status: r.status,
    adminResponse: r.admin_response || undefined,
    reviewedBy: r.reviewed_by || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined
  };
}

export async function dbListAppeals(sql: SqlDriver, filter?: { userId?: string; releaseId?: string; status?: string }) {
  if (filter?.userId) {
    const res = await sql.query(`SELECT * FROM release_appeals WHERE user_id = $1 ORDER BY created_at DESC`, [filter.userId]);
    return res.rows.map((r) => ({
      id: r.id,
      releaseId: r.release_id,
      userId: r.user_id,
      reason: r.reason,
      explanation: r.explanation,
      evidenceUrls: r.evidence_urls || [],
      status: r.status,
      adminResponse: r.admin_response || undefined,
      reviewedBy: r.reviewed_by || undefined,
      createdAt: new Date(r.created_at).toISOString(),
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined
    }));
  }
  const res = filter?.status
    ? await sql.query(`SELECT * FROM release_appeals WHERE status = $1 ORDER BY created_at DESC LIMIT 200`, [filter.status])
    : await sql.query(`SELECT * FROM release_appeals ORDER BY created_at DESC LIMIT 200`);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    userId: r.user_id,
    reason: r.reason,
    explanation: r.explanation,
    evidenceUrls: r.evidence_urls || [],
    status: r.status,
    adminResponse: r.admin_response || undefined,
    reviewedBy: r.reviewed_by || undefined,
    createdAt: new Date(r.created_at).toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined
  }));
}

export async function dbSaveAudioFingerprint(sql: SqlDriver, fp: any): Promise<void> {
  await sql.query(
    `INSERT INTO audio_fingerprints (id, release_id, track_number, track_title, user_id, duration_seconds, fingerprint, fingerprint_hash, acoustid_lookup_id, file_size_bytes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      fp.id,
      fp.releaseId,
      fp.trackNumber,
      fp.trackTitle,
      fp.userId,
      fp.durationSeconds || 0,
      fp.fingerprint,
      fp.fingerprintHash,
      fp.acoustidLookupId || null,
      fp.fileSizeBytes || null
    ]
  );
}

export async function dbListAudioFingerprints(sql: SqlDriver, releaseId?: string) {
  const res = releaseId
    ? await sql.query(`SELECT * FROM audio_fingerprints WHERE release_id = $1 ORDER BY track_number ASC`, [releaseId])
    : await sql.query(`SELECT * FROM audio_fingerprints ORDER BY created_at DESC LIMIT 500`);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    trackNumber: Number(r.track_number),
    trackTitle: r.track_title,
    userId: r.user_id,
    durationSeconds: Number(r.duration_seconds || 0),
    fingerprint: r.fingerprint,
    fingerprintHash: r.fingerprint_hash,
    acoustidLookupId: r.acoustid_lookup_id || undefined,
    fileSizeBytes: r.file_size_bytes ? Number(r.file_size_bytes) : undefined,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

export async function dbSaveAcoustIdMatch(sql: SqlDriver, m: any): Promise<void> {
  await sql.query(
    `INSERT INTO acoustid_matches (id, release_id, track_number, fingerprint_id, acoustid_score, acoustid_id, matched_title, matched_artist, matched_recording_mbid, matched_release_group, is_duplicate_internal, matched_internal_release_id, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      m.id,
      m.releaseId,
      m.trackNumber,
      m.fingerprintId,
      m.acoustidScore || 0,
      m.acoustidId || null,
      m.matchedTitle || null,
      m.matchedArtist || null,
      m.matchedRecordingMbid || null,
      m.matchedReleaseGroup || null,
      Boolean(m.isDuplicateInternal),
      m.matchedInternalReleaseId || null,
      m.status || 'clear'
    ]
  );
}

export async function dbListAcoustIdMatches(sql: SqlDriver, releaseId: string) {
  const res = await sql.query(`SELECT * FROM acoustid_matches WHERE release_id = $1 ORDER BY track_number ASC`, [releaseId]);
  return res.rows.map((r) => ({
    id: r.id,
    releaseId: r.release_id,
    trackNumber: Number(r.track_number),
    fingerprintId: r.fingerprint_id,
    acoustidScore: Number(r.acoustid_score || 0),
    acoustidId: r.acoustid_id || undefined,
    matchedTitle: r.matched_title || undefined,
    matchedArtist: r.matched_artist || undefined,
    matchedRecordingMbid: r.matched_recording_mbid || undefined,
    matchedReleaseGroup: r.matched_release_group || undefined,
    isDuplicateInternal: Boolean(r.is_duplicate_internal),
    matchedInternalReleaseId: r.matched_internal_release_id || undefined,
    status: r.status,
    createdAt: new Date(r.created_at).toISOString()
  }));
}

// ==================== TWO-STEP APPROVAL: AGREEMENT TEMPLATES & SIGNED AGREEMENTS ====================

function mapAgreementTemplateRow(r: any): AgreementTemplateRecord {
  const agreementType = (String(r.agreement_type || 'artist').toLowerCase() === 'label' ? 'label' : 'artist') as AgreementAccountType;
  return {
    id: String(r.id),
    agreementType,
    title: String(r.title || ''),
    description: String(r.description || ''),
    version: Number(r.version || 1),
    fileId: String(r.file_id),
    originalName: String(r.original_name || 'agreement.pdf'),
    mimeType: String(r.mime_type || 'application/pdf'),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider || 'postgres'),
    isActive: Boolean(r.is_active),
    uploadedById: String(r.uploaded_by_id || ''),
    uploadedByEmail: String(r.uploaded_by_email || ''),
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

function mapSignedAgreementRow(r: any): SignedAgreementRecord {
  const accountType = (String(r.account_type || 'artist').toLowerCase() === 'label' ? 'label' : 'artist') as AgreementAccountType;
  const rawStatus = String(r.status || 'UNDER_REVIEW').toUpperCase();
  const status = (rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'UNDER_REVIEW') as SignedAgreementStatus;
  return {
    id: String(r.id),
    userId: String(r.user_id),
    userEmail: String(r.user_email || ''),
    artistName: String(r.artist_name || ''),
    accountType,
    templateId: r.template_id ? String(r.template_id) : null,
    templateVersion: Number(r.template_version || 1),
    templateTitle: String(r.template_title || ''),
    fileId: String(r.file_id),
    originalName: String(r.original_name || 'signed-agreement.pdf'),
    mimeType: String(r.mime_type || 'application/pdf'),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider || 'postgres'),
    status,
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : null,
    reviewNotes: r.review_notes ? String(r.review_notes) : null,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : null,
    submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : new Date().toISOString(),
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function dbGetNextAgreementTemplateVersion(
  sql: SqlDriver,
  agreementType: AgreementAccountType
): Promise<number> {
  const res = await sql.query(
    `SELECT COALESCE(MAX(version), 0)::int AS max_ver FROM agreement_templates WHERE agreement_type = $1`,
    [agreementType]
  );
  return Number(res.rows[0]?.max_ver || 0) + 1;
}

export async function dbInsertAgreementTemplate(
  sql: SqlDriver,
  tpl: AgreementTemplateRecord
): Promise<void> {
  await sql.query(
    `INSERT INTO agreement_templates (
       id, agreement_type, title, description, version, file_id, original_name,
       mime_type, size_bytes, storage_provider, is_active, uploaded_by_id,
       uploaded_by_email, created_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
    [
      tpl.id,
      tpl.agreementType,
      tpl.title,
      tpl.description,
      tpl.version,
      tpl.fileId,
      tpl.originalName,
      tpl.mimeType,
      tpl.sizeBytes,
      tpl.storageProvider,
      tpl.isActive,
      tpl.uploadedById,
      tpl.uploadedByEmail,
      tpl.createdAt,
      tpl.updatedAt
    ]
  );
}

export async function dbListAgreementTemplates(
  sql: SqlDriver,
  agreementType?: AgreementAccountType
): Promise<AgreementTemplateRecord[]> {
  const res = agreementType
    ? await sql.query(
        `SELECT * FROM agreement_templates WHERE agreement_type = $1 ORDER BY version DESC, created_at DESC`,
        [agreementType]
      )
    : await sql.query(`SELECT * FROM agreement_templates ORDER BY agreement_type ASC, version DESC, created_at DESC`);
  return res.rows.map(mapAgreementTemplateRow);
}

export async function dbGetActiveAgreementTemplate(
  sql: SqlDriver,
  agreementType: AgreementAccountType
): Promise<AgreementTemplateRecord | null> {
  const res = await sql.query(
    `SELECT * FROM agreement_templates
     WHERE agreement_type = $1 AND is_active = true
     ORDER BY version DESC, updated_at DESC
     LIMIT 1`,
    [agreementType]
  );
  return res.rows[0] ? mapAgreementTemplateRow(res.rows[0]) : null;
}

export async function dbGetAgreementTemplateById(
  sql: SqlDriver,
  id: string
): Promise<AgreementTemplateRecord | null> {
  const res = await sql.query(
    `SELECT * FROM agreement_templates WHERE id = $1 OR file_id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? mapAgreementTemplateRow(res.rows[0]) : null;
}

export async function dbDeactivateAgreementTemplatesByType(
  sql: SqlDriver,
  agreementType: AgreementAccountType,
  excludeId?: string
): Promise<void> {
  if (excludeId) {
    await sql.query(
      `UPDATE agreement_templates SET is_active = false, updated_at = NOW() WHERE agreement_type = $1 AND id <> $2 AND is_active = true`,
      [agreementType, excludeId]
    );
  } else {
    await sql.query(
      `UPDATE agreement_templates SET is_active = false, updated_at = NOW() WHERE agreement_type = $1 AND is_active = true`,
      [agreementType]
    );
  }
}

export async function dbUpdateAgreementTemplate(
  sql: SqlDriver,
  tpl: AgreementTemplateRecord
): Promise<void> {
  await sql.query(
    `UPDATE agreement_templates
     SET title = $2,
         description = $3,
         is_active = $4,
         updated_at = $5
     WHERE id = $1`,
    [tpl.id, tpl.title, tpl.description, tpl.isActive, tpl.updatedAt]
  );
}

export async function dbDeleteAgreementTemplate(sql: SqlDriver, id: string): Promise<void> {
  await sql.query(`DELETE FROM agreement_templates WHERE id = $1`, [id]);
}

export async function dbInsertSignedAgreement(
  sql: SqlDriver,
  record: SignedAgreementRecord
): Promise<void> {
  await sql.query(
    `INSERT INTO signed_agreements (
       id, user_id, user_email, artist_name, account_type, template_id, template_version,
       template_title, file_id, original_name, mime_type, size_bytes, storage_provider,
       status, rejection_reason, review_notes, reviewed_by, submitted_at, reviewed_at, updated_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
    [
      record.id,
      record.userId,
      record.userEmail,
      record.artistName,
      record.accountType,
      record.templateId || null,
      record.templateVersion,
      record.templateTitle,
      record.fileId,
      record.originalName,
      record.mimeType,
      record.sizeBytes,
      record.storageProvider,
      record.status,
      record.rejectionReason || null,
      record.reviewNotes || null,
      record.reviewedBy || null,
      record.submittedAt,
      record.reviewedAt || null,
      record.updatedAt
    ]
  );
}

export async function dbListSignedAgreements(
  sql: SqlDriver,
  filters?: { status?: string; accountType?: string }
): Promise<SignedAgreementRecord[]> {
  const res = await sql.query(`SELECT * FROM signed_agreements ORDER BY submitted_at DESC LIMIT 1000`);
  let items = res.rows.map(mapSignedAgreementRow);
  if (filters?.status && filters.status.toUpperCase() !== 'ALL') {
    const s = filters.status.toUpperCase();
    items = items.filter((i) => i.status === s);
  }
  if (filters?.accountType && filters.accountType.toLowerCase() !== 'all') {
    const t = filters.accountType.toLowerCase();
    items = items.filter((i) => i.accountType === t);
  }
  return items;
}

export async function dbListSignedAgreementsByUser(
  sql: SqlDriver,
  userId: string
): Promise<SignedAgreementRecord[]> {
  const res = await sql.query(
    `SELECT * FROM signed_agreements WHERE user_id = $1 ORDER BY submitted_at DESC LIMIT 50`,
    [userId]
  );
  return res.rows.map(mapSignedAgreementRow);
}

export async function dbGetLatestSignedAgreementByUser(
  sql: SqlDriver,
  userId: string
): Promise<SignedAgreementRecord | null> {
  const res = await sql.query(
    `SELECT * FROM signed_agreements WHERE user_id = $1 ORDER BY submitted_at DESC LIMIT 1`,
    [userId]
  );
  return res.rows[0] ? mapSignedAgreementRow(res.rows[0]) : null;
}

export async function dbGetSignedAgreementById(
  sql: SqlDriver,
  id: string
): Promise<SignedAgreementRecord | null> {
  const res = await sql.query(
    `SELECT * FROM signed_agreements WHERE id = $1 OR file_id = $1 LIMIT 1`,
    [id]
  );
  return res.rows[0] ? mapSignedAgreementRow(res.rows[0]) : null;
}

export async function dbUpdateSignedAgreementReview(
  sql: SqlDriver,
  params: {
    id: string;
    status: SignedAgreementStatus;
    rejectionReason?: string | null;
    reviewNotes?: string | null;
    reviewedBy: string;
    reviewedAt: string;
  }
): Promise<void> {
  await sql.query(
    `UPDATE signed_agreements
     SET status = $2,
         rejection_reason = $3,
         review_notes = $4,
         reviewed_by = $5,
         reviewed_at = $6,
         updated_at = $6
     WHERE id = $1`,
    [
      params.id,
      params.status,
      params.rejectionReason || null,
      params.reviewNotes || null,
      params.reviewedBy,
      params.reviewedAt
    ]
  );
}

// ==================== INVISIBLE GOOGLE DRIVE ARCHIVE ====================

function mapDriveConnectionRow(r: any): DriveArchiveConnectionRecord {
  return {
    id: String(r.id || 'primary'),
    status: (r.status || 'disconnected') as DriveConnectionStatus,
    accessTokenEnc: r.access_token_enc || null,
    refreshTokenEnc: r.refresh_token_enc || null,
    tokenType: r.token_type || 'Bearer',
    scope: r.scope || null,
    expiryDate: r.expiry_date !== null && r.expiry_date !== undefined ? Number(r.expiry_date) : null,
    googleAccountEmail: r.google_account_email || null,
    googleAccountName: r.google_account_name || null,
    rootFolderId: r.root_folder_id || null,
    rootFolderName: String(r.root_folder_name || 'Naadferry Artist Archive'),
    quotaLimitBytes: r.quota_limit_bytes !== null && r.quota_limit_bytes !== undefined ? Number(r.quota_limit_bytes) : null,
    quotaUsageBytes: r.quota_usage_bytes !== null && r.quota_usage_bytes !== undefined ? Number(r.quota_usage_bytes) : null,
    quotaUsageDriveBytes: r.quota_usage_drive_bytes !== null && r.quota_usage_drive_bytes !== undefined ? Number(r.quota_usage_drive_bytes) : null,
    quotaUsageTrashBytes: r.quota_usage_trash_bytes !== null && r.quota_usage_trash_bytes !== undefined ? Number(r.quota_usage_trash_bytes) : null,
    quotaCheckedAt: r.quota_checked_at ? new Date(r.quota_checked_at).toISOString() : null,
    lastError: r.last_error || null,
    connectedBy: r.connected_by || null,
    connectedAt: r.connected_at ? new Date(r.connected_at).toISOString() : null,
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function dbGetDriveArchiveConnection(sql: SqlDriver): Promise<DriveArchiveConnectionRecord | null> {
  const res = await sql.query(`SELECT * FROM drive_archive_connection WHERE id = 'primary' LIMIT 1`);
  return res.rows[0] ? mapDriveConnectionRow(res.rows[0]) : null;
}

export async function dbUpsertDriveArchiveConnection(
  sql: SqlDriver,
  conn: Partial<DriveArchiveConnectionRecord> & { status: DriveConnectionStatus; updatedAt?: string }
): Promise<void> {
  const nowIso = conn.updatedAt || new Date().toISOString();
  await sql.query(
    `INSERT INTO drive_archive_connection (
       id, status, access_token_enc, refresh_token_enc, token_type, scope, expiry_date,
       google_account_email, google_account_name, root_folder_id, root_folder_name,
       quota_limit_bytes, quota_usage_bytes, quota_usage_drive_bytes, quota_usage_trash_bytes,
       quota_checked_at, last_error, connected_by, connected_at, updated_at
     ) VALUES (
       'primary', $1, $2, $3, $4, $5, $6,
       $7, $8, $9, $10,
       $11, $12, $13, $14,
       $15, $16, $17, $18, $19
     )
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status,
       access_token_enc = EXCLUDED.access_token_enc,
       refresh_token_enc = EXCLUDED.refresh_token_enc,
       token_type = EXCLUDED.token_type,
       scope = EXCLUDED.scope,
       expiry_date = EXCLUDED.expiry_date,
       google_account_email = EXCLUDED.google_account_email,
       google_account_name = EXCLUDED.google_account_name,
       root_folder_id = EXCLUDED.root_folder_id,
       root_folder_name = EXCLUDED.root_folder_name,
       quota_limit_bytes = EXCLUDED.quota_limit_bytes,
       quota_usage_bytes = EXCLUDED.quota_usage_bytes,
       quota_usage_drive_bytes = EXCLUDED.quota_usage_drive_bytes,
       quota_usage_trash_bytes = EXCLUDED.quota_usage_trash_bytes,
       quota_checked_at = EXCLUDED.quota_checked_at,
       last_error = EXCLUDED.last_error,
       connected_by = EXCLUDED.connected_by,
       connected_at = EXCLUDED.connected_at,
       updated_at = EXCLUDED.updated_at`,
    [
      conn.status,
      conn.accessTokenEnc ?? null,
      conn.refreshTokenEnc ?? null,
      conn.tokenType || 'Bearer',
      conn.scope ?? null,
      conn.expiryDate ?? null,
      conn.googleAccountEmail ?? null,
      conn.googleAccountName ?? null,
      conn.rootFolderId ?? null,
      conn.rootFolderName || 'Naadferry Artist Archive',
      conn.quotaLimitBytes ?? null,
      conn.quotaUsageBytes ?? null,
      conn.quotaUsageDriveBytes ?? null,
      conn.quotaUsageTrashBytes ?? null,
      conn.quotaCheckedAt ?? null,
      conn.lastError ?? null,
      conn.connectedBy ?? null,
      conn.connectedAt ?? null,
      nowIso
    ]
  );
}

export async function dbGetDriveFolderByPath(sql: SqlDriver, folderPath: string): Promise<{ driveFolderId: string; parentFolderId?: string | null } | null> {
  const res = await sql.query(
    `SELECT drive_folder_id, parent_folder_id FROM drive_archive_folders WHERE folder_path = $1 LIMIT 1`,
    [folderPath]
  );
  if (!res.rows[0]) return null;
  return {
    driveFolderId: String(res.rows[0].drive_folder_id),
    parentFolderId: res.rows[0].parent_folder_id || null
  };
}

export async function dbUpsertDriveFolder(
  sql: SqlDriver,
  params: { id: string; folderPath: string; driveFolderId: string; parentFolderId?: string | null; folderName: string }
): Promise<void> {
  const nowIso = new Date().toISOString();
  await sql.query(
    `INSERT INTO drive_archive_folders (id, folder_path, drive_folder_id, parent_folder_id, folder_name, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $6)
     ON CONFLICT (folder_path) DO UPDATE SET
       drive_folder_id = EXCLUDED.drive_folder_id,
       parent_folder_id = EXCLUDED.parent_folder_id,
       folder_name = EXCLUDED.folder_name,
       updated_at = EXCLUDED.updated_at`,
    [params.id, params.folderPath, params.driveFolderId, params.parentFolderId || null, params.folderName, nowIso]
  );
}

function mapDriveArchiveFileRow(r: any): DriveArchiveFileRecord {
  return {
    id: String(r.id),
    ownerUserId: String(r.owner_user_id),
    entityType: (r.entity_type || 'artist') as DriveArchiveEntityType,
    entityId: String(r.entity_id),
    releaseId: r.release_id || null,
    trackNumber: r.track_number !== null && r.track_number !== undefined ? Number(r.track_number) : null,
    fileKind: r.file_kind as DriveArchiveFileKind,
    sourceFileId: r.source_file_id || null,
    originalName: String(r.original_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes || 0),
    checksumSha256: r.checksum_sha256 || null,
    checksumMd5: r.checksum_md5 || null,
    driveFileId: r.drive_file_id || null,
    driveFolderId: r.drive_folder_id || null,
    driveFolderPath: r.drive_folder_path || null,
    uploadSessionUrlEnc: r.upload_session_url_enc || null,
    status: (r.status || 'pending') as DriveArchiveFileStatus,
    verified: Boolean(r.verified),
    verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : null,
    attempts: Number(r.attempts || 0),
    lastError: r.last_error || null,
    duplicateOfId: r.duplicate_of_id || null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

export async function dbInsertDriveArchiveFile(sql: SqlDriver, rec: DriveArchiveFileRecord): Promise<void> {
  await sql.query(
    `INSERT INTO drive_archive_files (
       id, owner_user_id, entity_type, entity_id, release_id, track_number, file_kind,
       source_file_id, original_name, mime_type, size_bytes, checksum_sha256, checksum_md5,
       drive_file_id, drive_folder_id, drive_folder_path, upload_session_url_enc,
       status, verified, verified_at, attempts, last_error, duplicate_of_id, created_at, updated_at
     ) VALUES (
       $1,$2,$3,$4,$5,$6,$7,
       $8,$9,$10,$11,$12,$13,
       $14,$15,$16,$17,
       $18,$19,$20,$21,$22,$23,$24,$25
     )`,
    [
      rec.id,
      rec.ownerUserId,
      rec.entityType,
      rec.entityId,
      rec.releaseId || null,
      rec.trackNumber ?? null,
      rec.fileKind,
      rec.sourceFileId || null,
      rec.originalName,
      rec.mimeType,
      rec.sizeBytes,
      rec.checksumSha256 || null,
      rec.checksumMd5 || null,
      rec.driveFileId || null,
      rec.driveFolderId || null,
      rec.driveFolderPath || null,
      rec.uploadSessionUrlEnc || null,
      rec.status,
      rec.verified,
      rec.verifiedAt || null,
      rec.attempts,
      rec.lastError || null,
      rec.duplicateOfId || null,
      rec.createdAt,
      rec.updatedAt
    ]
  );
}

export async function dbUpdateDriveArchiveFile(
  sql: SqlDriver,
  id: string,
  patch: Partial<{
    entityType: DriveArchiveEntityType;
    entityId: string;
    releaseId: string | null;
    trackNumber: number | null;
    sizeBytes: number;
    checksumSha256: string | null;
    checksumMd5: string | null;
    driveFileId: string | null;
    driveFolderId: string | null;
    driveFolderPath: string | null;
    uploadSessionUrlEnc: string | null;
    status: DriveArchiveFileStatus;
    verified: boolean;
    verifiedAt: string | null;
    attempts: number;
    lastError: string | null;
    duplicateOfId: string | null;
  }>
): Promise<void> {
  const existing = await dbGetDriveArchiveFileById(sql, id);
  if (!existing) return;
  const nowIso = new Date().toISOString();
  await sql.query(
    `UPDATE drive_archive_files SET
       entity_type = $2,
       entity_id = $3,
       release_id = $4,
       track_number = $5,
       size_bytes = $6,
       checksum_sha256 = $7,
       checksum_md5 = $8,
       drive_file_id = $9,
       drive_folder_id = $10,
       drive_folder_path = $11,
       upload_session_url_enc = $12,
       status = $13,
       verified = $14,
       verified_at = $15,
       attempts = $16,
       last_error = $17,
       duplicate_of_id = $18,
       updated_at = $19
     WHERE id = $1`,
    [
      id,
      patch.entityType ?? existing.entityType,
      patch.entityId ?? existing.entityId,
      patch.releaseId !== undefined ? patch.releaseId : existing.releaseId ?? null,
      patch.trackNumber !== undefined ? patch.trackNumber : existing.trackNumber ?? null,
      patch.sizeBytes !== undefined ? patch.sizeBytes : existing.sizeBytes,
      patch.checksumSha256 !== undefined ? patch.checksumSha256 : existing.checksumSha256 ?? null,
      patch.checksumMd5 !== undefined ? patch.checksumMd5 : existing.checksumMd5 ?? null,
      patch.driveFileId !== undefined ? patch.driveFileId : existing.driveFileId ?? null,
      patch.driveFolderId !== undefined ? patch.driveFolderId : existing.driveFolderId ?? null,
      patch.driveFolderPath !== undefined ? patch.driveFolderPath : existing.driveFolderPath ?? null,
      patch.uploadSessionUrlEnc !== undefined ? patch.uploadSessionUrlEnc : existing.uploadSessionUrlEnc ?? null,
      patch.status ?? existing.status,
      patch.verified !== undefined ? patch.verified : existing.verified,
      patch.verifiedAt !== undefined ? patch.verifiedAt : existing.verifiedAt ?? null,
      patch.attempts !== undefined ? patch.attempts : existing.attempts,
      patch.lastError !== undefined ? patch.lastError : existing.lastError ?? null,
      patch.duplicateOfId !== undefined ? patch.duplicateOfId : existing.duplicateOfId ?? null,
      nowIso
    ]
  );
}

export async function dbGetDriveArchiveFileById(sql: SqlDriver, id: string): Promise<DriveArchiveFileRecord | null> {
  const res = await sql.query(`SELECT * FROM drive_archive_files WHERE id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? mapDriveArchiveFileRow(res.rows[0]) : null;
}

export async function dbGetDriveArchiveFileBySourceId(sql: SqlDriver, sourceFileId: string): Promise<DriveArchiveFileRecord | null> {
  const res = await sql.query(
    `SELECT * FROM drive_archive_files WHERE source_file_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [sourceFileId]
  );
  return res.rows[0] ? mapDriveArchiveFileRow(res.rows[0]) : null;
}

export async function dbFindDuplicateVerifiedArchive(
  sql: SqlDriver,
  ownerUserId: string,
  checksumSha256: string,
  fileKind: DriveArchiveFileKind
): Promise<DriveArchiveFileRecord | null> {
  if (!checksumSha256) return null;
  const res = await sql.query(
    `SELECT * FROM drive_archive_files
     WHERE owner_user_id = $1 AND checksum_sha256 = $2 AND file_kind = $3 AND verified = true AND status = 'archived'
     ORDER BY created_at ASC LIMIT 1`,
    [ownerUserId, checksumSha256, fileKind]
  );
  return res.rows[0] ? mapDriveArchiveFileRow(res.rows[0]) : null;
}

export async function dbListDriveArchiveFiles(sql: SqlDriver): Promise<DriveArchiveFileRecord[]> {
  const res = await sql.query(`SELECT * FROM drive_archive_files ORDER BY created_at DESC`);
  return res.rows.map(mapDriveArchiveFileRow);
}

export async function dbInsertDriveArchiveLog(sql: SqlDriver, log: DriveArchiveLogRecord): Promise<void> {
  await sql.query(
    `INSERT INTO drive_archive_logs (id, archive_file_id, actor_user_id, actor_email, actor_role, action, status, details, metadata, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)`,
    [
      log.id,
      log.archiveFileId || null,
      log.actorUserId || null,
      log.actorEmail || null,
      log.actorRole,
      log.action,
      log.status || 'ok',
      log.details,
      JSON.stringify(log.metadata || {}),
      log.createdAt || new Date().toISOString()
    ]
  );
}

export async function dbListDriveArchiveLogs(sql: SqlDriver, limit = 150): Promise<DriveArchiveLogRecord[]> {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const res = await sql.query(`SELECT * FROM drive_archive_logs ORDER BY created_at DESC LIMIT $1`, [safeLimit]);
  return res.rows.map((r: any) => ({
    id: String(r.id),
    archiveFileId: r.archive_file_id || null,
    actorUserId: r.actor_user_id || null,
    actorEmail: r.actor_email || null,
    actorRole: String(r.actor_role),
    action: String(r.action),
    status: String(r.status || 'ok'),
    details: String(r.details),
    metadata: r.metadata && typeof r.metadata === 'object' ? r.metadata : {},
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString()
  }));
}


