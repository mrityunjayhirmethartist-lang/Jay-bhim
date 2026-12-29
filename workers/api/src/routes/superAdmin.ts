import bcrypt from 'bcryptjs';
import { Hono } from 'hono';
import {
  AppHonoEnv,
  AuditLog,
  RazorpayOrderRecord,
  Session,
  SqlDriver,
  StoredNotification,
  StoredUser,
  UserDashboardData,
  WorkerEnv
} from '../types';
import {
  computeRealFinancialSummary,
  dbClaimFirst10PromoSlot,
  dbConsumeAdminHandoff,
  dbCreateAdminHandoff,
  dbDeleteLoginAttempt,
  dbDeleteSession,
  dbDeleteUserSessions,
  dbGetAiSettings,
  dbGetAiUsageStats,
  dbGetApprovalRequestById,
  dbGetArtistProfileSubmission,
  dbGetDashboard,
  dbGetEmailQueueStats,
  dbGetLoginAttempt,
  dbGetOrderById,
  dbGetOtp,
  dbGetPayoutRequests,
  dbGetPlatformSetting,
  dbGetPlatformSettings,
  dbGetUserByEmail,
  dbGetUserById,
  dbGetVerifiedRoyaltyStatements,
  dbHasActiveSuperAdmin,
  dbListActiveSessions,
  dbListAiAuditLogs,
  dbListAiJobs,
  dbListAiResults,
  dbListAppeals,
  dbListApprovalRequests,
  dbListArtistProfileSubmissions,
  dbListAuditLogs,
  dbListDashboards,
  dbListLoginAttempts,
  dbListOrders,
  dbListPromotions,
  dbListSignedAgreements,
  dbListUsers,
  dbRevokePromoSlot,
  dbSaveApprovalRequest,
  dbSaveArtistProfileSubmission,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveLedgerEntry,
  dbSaveLoginAttempt,
  dbSaveNotification,
  dbSaveOrder,
  dbSaveOtp,
  dbSavePayoutRequest,
  dbSavePlatformSetting,
  dbSavePricingAuditLog,
  dbSaveReviewHistory,
  dbSaveSession,
  dbSaveVerifiedRoyaltyStatement,
  dbListPricingAuditLogs,
  dbUpsertUser,
  dbGetLedgerEntries,
  resolveDatabaseUrl
} from '../db/neon';
import {
  buildCombinedPlanCatalog,
  buildInternationalPlanCatalog,
  buildPlanCatalog,
  computeArtistProfileCompletion,
  createEmptyDashboard,
  formatMoney,
  isIndiaCountry,
  resolveAgreementAccountType,
  resolvePaymentGateway,
  resolvePricingRegion,
  sanitizeUserForClient
} from '../lib/catalog';
import { getPayPalSafeDiagnostics } from './payments';
import {
  hashPassword,
  randomHex,
  sha256Hex,
  timingSafeEqualStr,
  verifyAndUpgradePassword,
  verifyPbkdf2Password
} from '../lib/crypto';
import {
  buildOtpEmailTemplate,
  getSafeEmailDiagnostics,
  redactSensitiveText,
  resolveAppsScriptEmailConfig,
  sendAppsScriptOtpEmail,
  sendArtistNotificationEmail
} from '../lib/email';
import {
  checkOtpCooldown,
  checkOtpRequestQuota,
  createOtpRecord,
  OTP_COOLDOWN_SECONDS,
  OTP_EXPIRY_SECONDS,
  recordOtpRequest,
  verifyOtpSubmission
} from '../lib/otp';
import { callGeminiJson } from '../lib/aiEngine';
import {
  appendAutomationLog,
  isAiMasterActive,
  isTestOrDemoOrder,
  isTestOrDemoUser,
  loadAiAutomationSettings,
  mergeDeep,
  recordAiChatTurn
} from '../lib/automationHelpers';
import { parseJsonBody } from '../lib/requestBody';
import { generateAdminReport, SUPER_ADMIN_REPORT_CATALOG } from '../lib/reportingService';
import { getStorageProviderName, getStoredMedia } from '../lib/storage';
import { buildSpreadsheetResponse, validateExportFormat } from '../lib/xlsxGenerator';
import {
  authIpRateLimiter,
  getClientIp
} from '../middleware/corsAndSecurity';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionToken,
  getAuthenticatedUser,
  isConfiguredSuperAdmin,
  isSuperAdminRole,
  requireSuperAdmin,
  resolveAuthenticatedSession,
  SESSION_IDLE_TIMEOUT_MS
} from '../middleware/auth';

export const superAdminRoutes = new Hono<AppHonoEnv>();

const LOGIN_LOCK_MAX = 5;
const LOGIN_LOCK_DURATION_MS = 15 * 60 * 1000;

const ALLOWED_APPROVAL_ACTIONS = new Set([
  'KYC_APPROVE',
  'KYC_REJECT',
  'KYC_REQUEST_REUPLOAD',
  'RELEASE_APPROVE',
  'RELEASE_REJECT',
  'RELEASE_REQUEST_CORRECTIONS',
  'RELEASE_PUBLISH',
  'RELEASE_METADATA_UPDATE',
  'USER_SUSPEND',
  'USER_TERMINATE',
  'USER_REACTIVATE',
  'SUBSCRIPTION_MANAGE',
  'PAYMENT_REFUND',
  'SETTINGS_UPDATE',
  'AI_SETTINGS_UPDATE',
  'PROFILE_APPROVE',
  'PROFILE_REJECT',
  'PROFILE_REQUEST_CHANGES',
  'PROMO_REVOKE',
  'PAYOUT_COMPLETE',
  'PAYOUT_REJECT'
]);

function normalizeProfileStatus(
  status?: string
):
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'PROFILE_APPROVED'
  | 'AGREEMENT_UNDER_REVIEW'
  | 'AGREEMENT_REJECTED'
  | 'APPROVED'
  | 'CHANGES_REQUIRED'
  | 'REJECTED' {
  const s = String(status || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'APPROVED' || s === 'FULLY_APPROVED') return 'APPROVED';
  if (s === 'AGREEMENT_UNDER_REVIEW') return 'AGREEMENT_UNDER_REVIEW';
  if (s === 'AGREEMENT_REJECTED') return 'AGREEMENT_REJECTED';
  if (s === 'PROFILE_APPROVED' || s === 'AGREEMENT_PENDING') return 'PROFILE_APPROVED';
  if (s === 'SUBMITTED' || s === 'PENDING_REVIEW' || s === 'PROFILE_UNDER_REVIEW') return 'PENDING_REVIEW';
  if (s === 'UNDER_REVIEW') return 'UNDER_REVIEW';
  if (s === 'CHANGES_REQUESTED' || s === 'CHANGES_REQUIRED') return 'CHANGES_REQUIRED';
  if (s === 'REJECTED' || s === 'PROFILE_REJECTED') return 'REJECTED';
  return 'DRAFT';
}

function getMainSuperAdminEmail(env: WorkerEnv): string {
  return (env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
}

async function verifySecretOrPin(plain: string, storedHash: string): Promise<{ valid: boolean; upgradeNeeded: boolean }> {
  if (!storedHash) return { valid: false, upgradeNeeded: false };
  if (storedHash.startsWith('pbkdf2_sha256$')) {
    return { valid: await verifyPbkdf2Password(plain, storedHash), upgradeNeeded: false };
  }
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    try {
      const matched = await bcrypt.compare(plain, storedHash);
      return { valid: matched, upgradeNeeded: matched };
    } catch {
      return { valid: false, upgradeNeeded: false };
    }
  }
  return { valid: timingSafeEqualStr(plain, storedHash), upgradeNeeded: true };
}

function getTimeBuckets(range: string): Array<{ label: string; startMs: number; endMs: number }> {
  const now = Date.now();
  const buckets: Array<{ label: string; startMs: number; endMs: number }> = [];
  if (range === '24h') {
    for (let i = 5; i >= 0; i--) {
      const endMs = now - i * 4 * 3600_000;
      const startMs = endMs - 4 * 3600_000;
      const d = new Date(endMs);
      buckets.push({ label: `${String(d.getUTCHours()).padStart(2, '0')}:00`, startMs, endMs });
    }
    return buckets;
  }
  if (range === '7d') {
    for (let i = 6; i >= 0; i--) {
      const endMs = now - i * 86_400_000;
      const startMs = endMs - 86_400_000;
      const d = new Date(endMs);
      buckets.push({ label: d.toISOString().slice(5, 10), startMs, endMs });
    }
    return buckets;
  }
  if (range === '30d') {
    for (let i = 5; i >= 0; i--) {
      const endMs = now - i * 5 * 86_400_000;
      const startMs = endMs - 5 * 86_400_000;
      const d = new Date(endMs);
      buckets.push({ label: d.toISOString().slice(5, 10), startMs, endMs });
    }
    return buckets;
  }
  // Default: 6m / 1y / all
  const count = range === '1y' || range === 'all' ? 12 : 6;
  const nowDate = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - i, 1));
    const end = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - i + 1, 0, 23, 59, 59, 999));
    const label = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}`;
    buckets.push({ label, startMs: start.getTime(), endMs: end.getTime() });
  }
  return buckets;
}

interface LivePlatformSnapshot {
  ok: boolean;
  error?: string;
  dataSource: 'postgresql-live';
  connectionStatus: 'connected';
  lastSyncedAt: string;
  latencyMs: number;
  includeTest: boolean;
  excludedTestCounts: {
    users: number;
    releases: number;
    orders: number;
    subscriptions: number;
  };
  users: Array<StoredUser & { isTestRecord?: boolean }>;
  dashboards: Map<string, UserDashboardData>;
  releases: any[];
  orders: Array<RazorpayOrderRecord & { isTestRecord?: boolean }>;
  paidOrders: RazorpayOrderRecord[];
  pendingOrders: RazorpayOrderRecord[];
  failedOrders: RazorpayOrderRecord[];
  refundedOrders: RazorpayOrderRecord[];
  subscriptions: any[];
  auditLogs: AuditLog[];
  aiJobs: any[];
  aiResults: any[];
  releaseAppeals: any[];
  takedownRequests: any[];
  contactSubmissions: any[];
  artistFeedbacks: any[];
}

async function loadLiveSnapshot(
  sql: SqlDriver,
  options: { includeTest?: boolean; includeAi?: boolean } = {}
): Promise<LivePlatformSnapshot> {
  const includeTest = Boolean(options.includeTest);
  const started = Date.now();

  const [
    rawUsers,
    rawDashboardsList,
    rawOrders,
    rawAuditLogs,
    contacts,
    feedbacks,
    aiJobs,
    aiResults,
    appeals
  ] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql),
    dbListAuditLogs(sql, 500),
    dbGetPlatformSetting<any[]>(sql, 'contact_submissions'),
    dbGetPlatformSetting<any[]>(sql, 'artist_feedbacks'),
    options.includeAi ? dbListAiJobs(sql, 200) : Promise.resolve([]),
    options.includeAi ? dbListAiResults(sql, 200) : Promise.resolve([]),
    options.includeAi ? dbListAppeals(sql) : Promise.resolve([])
  ]);

  const dashboardsMap = new Map<string, UserDashboardData>();
  for (const row of rawDashboardsList) {
    dashboardsMap.set(row.userId, row.data);
  }

  const testUserIds = new Set<string>();
  const nonAdminUsers: StoredUser[] = [];
  for (const u of rawUsers) {
    if (isTestOrDemoUser(u)) testUserIds.add(u.id);
    if (u.role !== 'SUPER_ADMIN') nonAdminUsers.push(u);
  }

  const excludedTestUsers = nonAdminUsers.filter((u) => isTestOrDemoUser(u));
  const users = includeTest ? nonAdminUsers : nonAdminUsers.filter((u) => !isTestOrDemoUser(u));
  const userLookup = new Map(rawUsers.map((u) => [u.id, u]));

  const allReleases: any[] = [];
  const takedownRequests: any[] = [];
  let excludedReleases = 0;

  for (const u of nonAdminUsers) {
    const isTestU = isTestOrDemoUser(u);
    const dash = dashboardsMap.get(u.id);
    for (const rel of dash?.releases || []) {
      const enriched = {
        ...rel,
        ownerId: u.id,
        ownerName: u.fullName,
        ownerEmail: u.email,
        isTestRecord: isTestU
      };
      if (!includeTest && isTestU) {
        excludedReleases++;
      } else {
        allReleases.push(enriched);
      }
      if (rel.status === 'Takedown Requested') {
        if (includeTest || !isTestU) takedownRequests.push(enriched);
      }
    }
    for (const req of dash?.requests || []) {
      if (req.type === 'Takedown') {
        if (includeTest || !isTestU) {
          takedownRequests.push({
            id: req.id,
            title: req.details,
            ownerEmail: u.email,
            ownerName: u.fullName,
            status: req.status,
            submittedAt: req.date
          });
        }
      }
    }
  }

  let excludedOrders = 0;
  const orders: Array<RazorpayOrderRecord & { isTestRecord?: boolean }> = [];
  for (const o of rawOrders) {
    const isTestO = isTestOrDemoOrder(o, testUserIds);
    if (!includeTest && isTestO) {
      excludedOrders++;
    } else {
      orders.push({ ...o, isTestRecord: isTestO });
    }
  }

  let excludedSubs = 0;
  const subscriptions: any[] = [];
  for (const u of nonAdminUsers) {
    const dash = dashboardsMap.get(u.id);
    if (dash?.subscription) {
      const isTestU = isTestOrDemoUser(u);
      if (!includeTest && isTestU) {
        excludedSubs++;
      } else {
        subscriptions.push({
          ...dash.subscription,
          userId: u.id,
          userName: u.fullName,
          userEmail: u.email,
          isTestRecord: isTestU
        });
      }
    }
  }

  return {
    ok: true,
    dataSource: 'postgresql-live',
    connectionStatus: 'connected',
    lastSyncedAt: new Date().toISOString(),
    latencyMs: Date.now() - started,
    includeTest,
    excludedTestCounts: {
      users: excludedTestUsers.length,
      releases: excludedReleases,
      orders: excludedOrders,
      subscriptions: excludedSubs
    },
    users: users.map((u) => ({ ...u, isTestRecord: isTestOrDemoUser(u) || testUserIds.has(u.id) || userLookup.get(u.id)?.isTestUser })),
    dashboards: dashboardsMap,
    releases: allReleases,
    orders,
    paidOrders: orders.filter((o) => o.status === 'paid'),
    pendingOrders: orders.filter((o) => o.status === 'created'),
    failedOrders: orders.filter((o) => o.status === 'failed' || o.status === 'cancelled'),
    refundedOrders: orders.filter((o) => o.status === 'refunded'),
    subscriptions,
    auditLogs: rawAuditLogs,
    aiJobs,
    aiResults,
    releaseAppeals: appeals,
    takedownRequests,
    contactSubmissions: Array.isArray(contacts) ? contacts : [],
    artistFeedbacks: Array.isArray(feedbacks) ? feedbacks : []
  };
}

async function buildPlatformIntelligence(
  env: WorkerEnv,
  sql: SqlDriver,
  snapshot: LivePlatformSnapshot
) {
  const emailDiag = getSafeEmailDiagnostics(env);
  const settings = await dbGetPlatformSettings(sql);
  const aiSettings = await dbGetAiSettings(sql);
  const approvals = await dbListApprovalRequests(sql);

  const hasRazorpayKeys = Boolean(env.RAZORPAY_KEY_ID?.trim() && env.RAZORPAY_KEY_SECRET?.trim());
  const hasGeminiKey = Boolean(env.GEMINI_API_KEY?.trim());
  const hasAcoustIdKey = Boolean(env.ACOUSTID_API_KEY?.trim());

  const completed = [
    'Super Admin Command Center RBAC & Executive Session Guard',
    'Creator Onboarding Pipeline & 5-Step Distribution Submission',
    'Verified Financial Ledger & DSP Statement Governance'
  ];
  const working: string[] = [
    `Neon PostgreSQL Serverless Connected (${snapshot.latencyMs}ms latency)`,
    `Media Storage Provider Active: ${getStorageProviderName(env).toUpperCase()}`
  ];
  const notWorking: string[] = [];
  const pending: string[] = [];
  const needsConfiguration: string[] = [];
  const immediateAttention: string[] = [];
  const nextSteps: Array<{
    id: string;
    order: number;
    category: string;
    title: string;
    actualStatus: string;
    technicalExplanation: string;
    severity: 'critical' | 'high' | 'medium' | 'info';
    recommendedSolution: string;
    requiredPermissions: string;
    ownerApprovalRequired: boolean;
    suggestedActionType?: string;
    targetId?: string;
  }> = [];

  let orderCounter = 1;

  if (emailDiag.configured) {
    working.push(
      emailDiag.provider === 'brevo'
        ? 'Brevo Transactional Email API configured (no-reply@naadferry.online)'
        : 'Google Apps Script Email OTP Relay configured'
    );
  } else {
    notWorking.push('Transactional Email OTP Relay (BREVO_API_KEY / GOOGLE_SCRIPT_URL incomplete)');
    immediateAttention.push('Artist signup, login 2FA, and password reset OTP emails cannot send until BREVO_API_KEY (or Apps Script relay) is set.');
    nextSteps.push({
      id: 'email_relay_config',
      order: orderCounter++,
      category: 'Email & Auth',
      title: 'Configure Transactional Email Delivery (Brevo)',
      actualStatus: 'NOT_CONFIGURED',
      technicalExplanation: 'Production OTP delivery requires BREVO_API_KEY (or GOOGLE_SCRIPT_URL + GOOGLE_SCRIPT_SECRET).',
      severity: 'critical',
      recommendedSolution: 'Set BREVO_API_KEY via Wrangler secrets and test in Settings.',
      requiredPermissions: 'Environment Owner / Super Admin',
      ownerApprovalRequired: false
    });
  }

  if (hasRazorpayKeys && settings.paymentSettings.razorpayEnabled) {
    working.push('Razorpay Server-Side Payment Gateway Keys Configured');
  } else {
    needsConfiguration.push('Razorpay Gateway Keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) not configured or disabled');
    nextSteps.push({
      id: 'razorpay_config',
      order: orderCounter++,
      category: 'Payments',
      title: 'Configure Live Razorpay API Credentials',
      actualStatus: hasRazorpayKeys ? 'DISABLED_IN_SETTINGS' : 'KEYS_NOT_CONFIGURED',
      technicalExplanation: 'Paid checkouts and webhook HMAC validation require RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      severity: 'high',
      recommendedSolution: 'Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET secrets and enable Razorpay in Payment Settings.',
      requiredPermissions: 'Super Admin + Environment Owner',
      ownerApprovalRequired: true,
      suggestedActionType: 'SETTINGS_UPDATE'
    });
  }

  if (hasGeminiKey) {
    working.push(`Gemini API Configured (${aiSettings.geminiModel || 'gemini-3.5-flash-lite'})`);
  } else {
    needsConfiguration.push('GEMINI_API_KEY missing — AI compliance and executive assistant run in deterministic mode');
    nextSteps.push({
      id: 'gemini_config',
      order: orderCounter++,
      category: 'AI Services',
      title: 'Add GEMINI_API_KEY for Live AI Intelligence',
      actualStatus: 'NOT_CONFIGURED',
      technicalExplanation: 'Server-side Gemini API calls require GEMINI_API_KEY in Cloudflare Worker secrets.',
      severity: 'medium',
      recommendedSolution: 'Configure GEMINI_API_KEY via `wrangler secret put GEMINI_API_KEY`.',
      requiredPermissions: 'Environment Owner',
      ownerApprovalRequired: false
    });
  }

  if (hasAcoustIdKey) {
    working.push('AcoustID Audio Fingerprint Lookup Key Configured');
  } else {
    needsConfiguration.push('ACOUSTID_API_KEY missing + native ffmpeg/fpcalc binaries unavailable in Cloudflare Workers isolate');
  }

  const pendingKycs = snapshot.users.filter((u) => u.kyc?.status === 'Pending');
  if (pendingKycs.length > 0) {
    pending.push(`${pendingKycs.length} artist KYC submission(s) awaiting manual review`);
    nextSteps.push({
      id: 'pending_kyc',
      order: orderCounter++,
      category: 'KYC Verification',
      title: `Review ${pendingKycs.length} Pending KYC Submission(s)`,
      actualStatus: `${pendingKycs.length} PENDING`,
      technicalExplanation: 'Artists require explicit KYC approval before unlocking payouts and protected distribution flows.',
      severity: 'high',
      recommendedSolution: 'Inspect KYC documents under User Management and approve/reject via Owner Approval.',
      requiredPermissions: 'SUPER_ADMIN',
      ownerApprovalRequired: true,
      suggestedActionType: 'KYC_APPROVE',
      targetId: pendingKycs[0].id
    });
  }

  const pendingReleases = snapshot.releases.filter((r) => r.status === 'Submitted' || r.status === 'Under Review');
  if (pendingReleases.length > 0) {
    pending.push(`${pendingReleases.length} release submission(s) waiting in Review Queue`);
    nextSteps.push({
      id: 'pending_releases',
      order: orderCounter++,
      category: 'Release Operations',
      title: `Review ${pendingReleases.length} Pending Music Release(s)`,
      actualStatus: `${pendingReleases.length} PENDING_REVIEW`,
      technicalExplanation: 'Submitted releases await metadata and compliance approval.',
      severity: 'high',
      recommendedSolution: 'Review metadata and AI compliance scores before approving.',
      requiredPermissions: 'SUPER_ADMIN',
      ownerApprovalRequired: true,
      suggestedActionType: 'RELEASE_APPROVE',
      targetId: pendingReleases[0].id
    });
  }

  const highRiskAi = snapshot.aiResults.filter((r) => r.riskScore >= 65 || r.decision === 'rejected');
  if (highRiskAi.length > 0) {
    immediateAttention.push(`${highRiskAi.length} HIGH-RISK copyright/metadata AI alert(s) flagged.`);
  }

  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING' || a.status === 'PENDING_OWNER_APPROVAL');
  if (pendingApprovals.length > 0) {
    immediateAttention.push(`${pendingApprovals.length} proposed action(s) awaiting explicit Owner Approval.`);
  }

  if (settings.maintenanceMode) {
    immediateAttention.push('Maintenance Mode is currently ENABLED globally.');
  }

  if (nextSteps.length === 0) {
    nextSteps.push({
      id: 'all_clear',
      order: 1,
      category: 'Operations',
      title: 'All Platform Subsystems & Operational Queues Clear',
      actualStatus: 'HEALTHY',
      technicalExplanation: 'No pending KYC verifications, release backlogs, or critical failures detected in Neon PostgreSQL.',
      severity: 'info',
      recommendedSolution: 'Monitor Executive Reports and Audit Logs as creator activity grows.',
      requiredPermissions: 'SUPER_ADMIN',
      ownerApprovalRequired: false
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    dataSource: snapshot.dataSource,
    connectionStatus: snapshot.connectionStatus,
    counts: {
      completed: completed.length,
      working: working.length,
      notWorking: notWorking.length,
      pending: pending.length,
      needsConfiguration: needsConfiguration.length,
      immediateAttention: immediateAttention.length
    },
    completed,
    working,
    notWorking,
    pending,
    needsConfiguration,
    immediateAttention,
    nextSteps
  };
}

// ==================== 1. SUPER ADMIN AUTHENTICATION ====================

superAdminRoutes.post('/api/super-admin/register', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{
    fullName?: string;
    email?: string;
    country?: string;
    password?: string;
    inviteKey?: string;
    authorizationCode?: string;
  }>(c);

  const fullName = String(body.fullName || '').trim();
  const cleanEmail = String(body.email || '').trim().toLowerCase();
  const country = String(body.country || 'India').trim() || 'India';
  const password = String(body.password || '');
  const suppliedKey = String(body.inviteKey ?? body.authorizationCode ?? '').trim();

  if (!fullName || !cleanEmail || !password || !suppliedKey) {
    return c.json({ error: 'Full name, email, authorization code, and password are required.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return c.json({ error: 'Please enter a valid email address.' }, 400);
  }
  if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return c.json({ error: 'Super Admin password must be at least 10 characters and include both letters and numbers.' }, 400);
  }

  // Anti-escalation Gate 1: Permanently lock registration once an active Super Admin exists in public.users
  if (await dbHasActiveSuperAdmin(sql)) {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: cleanEmail,
      actorRole: 'ANONYMOUS',
      action: 'SUPER_ADMIN_REGISTER_BLOCKED',
      entityType: 'security',
      entityId: cleanEmail,
      details: `Blocked Super Admin signup attempt while an active Super Admin already exists from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date().toISOString()
    });
    return c.json(
      { error: 'Super Admin registration is closed because an authorized Super Admin account already exists.' },
      403
    );
  }

  // Anti-escalation Gate 2: Require explicit backend SUPER_ADMIN_EMAIL allowlist match
  const configuredEmail = getMainSuperAdminEmail(c.env);
  if (!configuredEmail) {
    return c.json({ error: 'Super Admin registration is not enabled on this server (SUPER_ADMIN_EMAIL unset).' }, 503);
  }
  if (cleanEmail !== configuredEmail) {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: cleanEmail,
      actorRole: 'ANONYMOUS',
      action: 'SUPER_ADMIN_REGISTER_BLOCKED',
      entityType: 'security',
      entityId: cleanEmail,
      details: `Rejected Super Admin signup for non-allowlisted email ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date().toISOString()
    });
    return c.json({ error: 'This email address is not authorized for Super Admin registration.' }, 403);
  }

  // Anti-escalation Gate 3: Require server-verified SUPER_ADMIN_INVITE_KEY secret
  const expectedKey = String(c.env.SUPER_ADMIN_INVITE_KEY || '').trim();
  if (!expectedKey) {
    return c.json({ error: 'Super Admin authorization key is not configured on this server.' }, 503);
  }
  if (!timingSafeEqualStr(suppliedKey, expectedKey)) {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: cleanEmail,
      actorRole: 'ANONYMOUS',
      action: 'SUPER_ADMIN_REGISTER_BLOCKED',
      entityType: 'security',
      entityId: cleanEmail,
      details: `Invalid Super Admin registration authorization code from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date().toISOString()
    });
    return c.json({ error: 'Invalid Super Admin authorization code.' }, 403);
  }

  // Anti-escalation Gate 4: Never hijack or overwrite an existing Artist account
  const existing = await dbGetUserByEmail(sql, cleanEmail);
  if (existing && existing.isActive) {
    return c.json({ error: 'An active account with this email already exists.' }, 409);
  }
  if (existing && !isSuperAdminRole(existing.role)) {
    return c.json({ error: 'Existing Artist accounts cannot register via Super Admin signup.' }, 403);
  }

  const now = Date.now();
  const quota = await checkOtpRequestQuota(sql, cleanEmail, 'signup', now);
  if (!quota.allowed) {
    return c.json({ error: `Too many OTP requests. Please wait ${quota.retryAfterSeconds}s and try again.` }, 429);
  }
  const existingOtp = await dbGetOtp(sql, cleanEmail, 'signup');
  const cooldown = checkOtpCooldown(existingOtp, now);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another verification code.` },
      429
    );
  }

  const passwordHash = await hashPassword(password);
  const pendingAdmin: StoredUser = existing
    ? {
        ...existing,
        fullName,
        country,
        passwordHash,
        role: 'SUPER_ADMIN',
        isActive: false,
        accountStatus: 'active'
      }
    : {
        id: 'usr_sa_' + randomHex(4),
        fullName,
        email: cleanEmail,
        country,
        passwordHash,
        role: 'SUPER_ADMIN',
        isActive: false,
        accountStatus: 'active',
        createdAt: new Date(now).toISOString()
      };

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: 'signup', now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: 'signup' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to send verification OTP email.', emailError: true }, 502);
  }

  await dbUpsertUser(sql, pendingAdmin);
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, 'signup', now);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_REGISTER_OTP_SENT',
    entityType: 'security',
    entityId: pendingAdmin.id,
    details: `Pending Super Admin registration OTP dispatched to ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  return c.json({
    success: true,
    requiresOtp: true,
    email: cleanEmail,
    message: `A 6-digit verification code has been sent to ${cleanEmail}. Enter it to activate your Super Admin account.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

superAdminRoutes.post('/api/super-admin/verify-signup-otp', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string }>(c);
  const cleanEmail = String(body.email || '').trim().toLowerCase();
  const otp = String(body.code ?? body.otp ?? '').trim();

  if (!cleanEmail || !otp) {
    return c.json({ error: 'Email and 6-digit verification code are required.' }, 400);
  }

  if (await dbHasActiveSuperAdmin(sql)) {
    return c.json({ error: 'Super Admin registration is already completed.' }, 403);
  }

  const configuredEmail = getMainSuperAdminEmail(c.env);
  if (!configuredEmail || cleanEmail !== configuredEmail) {
    return c.json({ error: 'Unauthorized Super Admin registration email.' }, 403);
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'No pending Super Admin registration found for this email.' }, 404);
  }
  if (!isSuperAdminRole(user.role)) {
    return c.json({ error: 'Account role is not authorized for Super Admin activation.' }, 403);
  }
  if (user.isActive) {
    return c.json({ error: 'This Super Admin account is already active. Please sign in.' }, 400);
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'signup',
    enteredCode: otp,
    missingMessage: 'No active Super Admin signup verification code found. Please register again.',
    invalidPrefix: 'Invalid Super Admin verification code'
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  user.isActive = true;
  user.role = 'SUPER_ADMIN';
  user.accountStatus = 'active';
  await dbUpsertUser(sql, user);

  const dash = await dbGetDashboard(sql, user);
  await dbSaveDashboard(sql, user.id, dash || createEmptyDashboard(user));

  const now = Date.now();
  const token = 'sa_' + randomHex(32);
  const session: Session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);

  const handoffCode = randomHex(32);
  const handoffHash = await sha256Hex(handoffCode);
  await dbCreateAdminHandoff(sql, user.id, handoffHash, now, 60_000);

  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_REGISTERED',
    entityType: 'user',
    entityId: user.id,
    details: `Super Admin account activated via email OTP from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  c.header('Set-Cookie', buildSessionCookieHeader(c, token, Math.round(SESSION_IDLE_TIMEOUT_MS / 1000)));
  return c.json({
    success: true,
    requiresOtp: false,
    redirectTo: '/super-admin',
    token,
    handoffCode,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user)
  });
});

superAdminRoutes.post('/api/super-admin/login', authIpRateLimiter, async (c) => {
  const { email, password } = await parseJsonBody<{
    email?: string;
    password?: string;
  }>(c);
  if (!email || !password) {
    return c.json({ error: 'Email and password are required.' }, 400);
  }

  const sql = c.get('sql');
  const cleanEmail = email.trim().toLowerCase();
  const now = Date.now();
  const attempt = await dbGetLoginAttempt(sql, cleanEmail);
  if (attempt && attempt.lockedUntil > now) {
    const mins = Math.max(1, Math.ceil((attempt.lockedUntil - now) / 60_000));
    return c.json({ error: `Account locked due to repeated failed attempts. Retry in ${mins} minute(s).` }, 423);
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    const count = (attempt?.count || 0) + 1;
    await dbSaveLoginAttempt(sql, cleanEmail, {
      count,
      lockedUntil: count >= LOGIN_LOCK_MAX ? now + LOGIN_LOCK_DURATION_MS : 0,
      lastAttempt: now
    });
    await dbSaveAuditLog(sql, {
      id: 'aud_' + now,
      actorEmail: cleanEmail,
      actorRole: 'ANONYMOUS',
      action: 'SUPER_ADMIN_LOGIN_FAILED',
      entityType: 'security',
      entityId: cleanEmail,
      details: `Unauthorized Super Admin login attempt (${cleanEmail}) from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date(now).toISOString()
    });
    return c.json({ error: 'Invalid Super Admin credentials.' }, 401);
  }

  const pwRes = await verifyAndUpgradePassword(user, password, c.env, (u) => dbUpsertUser(sql, u), c.get('fetcher'));
  if (!pwRes.valid) {
    const count = (attempt?.count || 0) + 1;
    await dbSaveLoginAttempt(sql, cleanEmail, {
      count,
      lockedUntil: count >= LOGIN_LOCK_MAX ? now + LOGIN_LOCK_DURATION_MS : 0,
      lastAttempt: now
    });
    await dbSaveAuditLog(sql, {
      id: 'aud_' + now,
      actorEmail: cleanEmail,
      actorRole: 'SUPER_ADMIN',
      action: 'SUPER_ADMIN_LOGIN_FAILED',
      entityType: 'security',
      entityId: user.id,
      details: `Invalid Super Admin password attempt for ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date(now).toISOString()
    });
    return c.json({ error: pwRes.cpuLimitNote || 'Invalid Super Admin credentials.' }, 401);
  }

  await dbDeleteLoginAttempt(sql, cleanEmail);

  // Mandatory 6-digit login OTP verification on every Super Admin login.
  // Never issue a session token, HttpOnly cookie, or handoff code until /api/super-admin/verify-login-otp succeeds.
  const existingLoginOtp = await dbGetOtp(sql, cleanEmail, 'login');
  const loginCooldown = checkOtpCooldown(existingLoginOtp, now);
  if (!loginCooldown.allowed) {
    return c.json(
      {
        error: `A Super Admin verification code was already sent to ${cleanEmail}. Please check your inbox or wait ${loginCooldown.remainingSeconds} seconds before requesting a new code.`,
        requiresOtp: true,
        otpAlreadySent: true,
        cooldownRemainingSeconds: loginCooldown.remainingSeconds,
        email: cleanEmail
      },
      429
    );
  }

  const loginQuota = await checkOtpRequestQuota(sql, cleanEmail, 'login', now);
  if (!loginQuota.allowed) {
    return c.json(
      {
        error: `Too many login OTP requests. Please wait ${loginQuota.retryAfterSeconds}s and try again.`,
        requiresOtp: true,
        email: cleanEmail
      },
      429
    );
  }

  const { code: loginCode, record: loginRecord } = await createOtpRecord({ email: cleanEmail, purpose: 'login', now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: loginCode, purpose: 'login' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json(
      {
        error: mailResult.error || 'Failed to send Super Admin login verification OTP email. Please try again.',
        emailError: true
      },
      502
    );
  }

  await dbSaveOtp(sql, loginRecord);
  await recordOtpRequest(sql, cleanEmail, 'login', now);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_OTP_SENT',
    entityType: 'security',
    entityId: user.id,
    details: `Mandatory 6-digit login OTP dispatched to ${cleanEmail} from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  return c.json({
    success: true,
    requiresOtp: true,
    email: cleanEmail,
    message: `A 6-digit verification code has been sent to ${cleanEmail}. Enter it to access the Super Admin Dashboard.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

superAdminRoutes.post('/api/super-admin/handoff', requireSuperAdmin, async (c) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) {
    return c.json({ error: 'Authentication required.' }, 401);
  }
  const now = Date.now();
  const handoffCode = randomHex(32);
  const handoffHash = await sha256Hex(handoffCode);
  await dbCreateAdminHandoff(c.get('sql'), resolved.user.id, handoffHash, now, 60_000);
  return c.json({
    success: true,
    handoffCode,
    expiresInSeconds: 60,
    redirectTo: '/super-admin'
  });
});

superAdminRoutes.post('/api/super-admin/handoff/exchange', authIpRateLimiter, async (c) => {
  const { code } = await parseJsonBody<{ code?: string }>(c);
  const cleanCode = String(code || '').trim();
  if (!/^[a-f0-9]{32,128}$/i.test(cleanCode)) {
    return c.json({ error: 'Invalid or expired Admin login handoff code.' }, 401);
  }

  const sql = c.get('sql');
  const now = Date.now();
  const codeHash = await sha256Hex(cleanCode);
  const userId = await dbConsumeAdminHandoff(sql, codeHash, now);
  if (!userId) {
    return c.json({ error: 'Invalid or expired Admin login handoff code.' }, 401);
  }

  const user = await dbGetUserById(sql, userId);
  if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({ error: 'Forbidden: Super Admin privileges required.' }, 403);
  }

  const token = 'sa_' + randomHex(32);
  const session: Session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: user.email,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_HANDOFF_EXCHANGED',
    entityType: 'session',
    entityId: user.id,
    details: `Super Admin completed cross-origin dashboard handoff from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  c.header('Set-Cookie', buildSessionCookieHeader(c, token));
  return c.json({
    success: true,
    redirectTo: '/super-admin',
    token,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user)
  });
});

async function handleSuperAdminVerifyOtp(c: any) {
  const configuredEmail = getMainSuperAdminEmail(c.env);
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  const otp = String(body.code ?? body.otp ?? '').trim();
  if (!cleanEmail || !otp) {
    return c.json({ error: 'Email and 6-digit security OTP are required.' }, 400);
  }

  if (configuredEmail && cleanEmail !== configuredEmail) {
    return c.json({ error: 'Invalid Super Admin credentials.' }, 401);
  }

  const sql = c.get('sql');
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({ error: 'Forbidden: Super Admin role required.' }, 403);
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'login',
    enteredCode: otp,
    missingMessage: 'No active Super Admin verification code found. Please sign in again.',
    invalidPrefix: 'Invalid Super Admin OTP'
  });
  if (!verifyRes.ok) {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: cleanEmail,
      actorRole: 'SUPER_ADMIN',
      action: 'SUPER_ADMIN_OTP_FAILED',
      entityType: 'security',
      entityId: user.id,
      details: `Super Admin OTP verification failed from IP ${getClientIp(c.req.raw)}.`,
      timestamp: new Date().toISOString()
    });
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  const now = Date.now();
  const token = 'sa_' + randomHex(32);
  const session: Session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);

  const handoffCode = randomHex(32);
  const handoffHash = await sha256Hex(handoffCode);
  await dbCreateAdminHandoff(sql, user.id, handoffHash, now, 60_000);

  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_LOGIN',
    entityType: 'session',
    entityId: user.id,
    details: `Super Admin authenticated via 2FA Email OTP from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  c.header('Set-Cookie', buildSessionCookieHeader(c, token, Math.round(SESSION_IDLE_TIMEOUT_MS / 1000)));

  return c.json({
    success: true,
    requiresOtp: false,
    redirectTo: '/super-admin',
    token,
    handoffCode,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user),
    session: {
      expiresAt: session.expiresAt,
      createdAt: session.createdAt,
      idleTimeoutMinutes: Math.round(SESSION_IDLE_TIMEOUT_MS / 60_000)
    }
  });
}

superAdminRoutes.post('/api/super-admin/verify-otp', authIpRateLimiter, handleSuperAdminVerifyOtp);
superAdminRoutes.post('/api/super-admin/verify-login-otp', authIpRateLimiter, handleSuperAdminVerifyOtp);

superAdminRoutes.post('/api/super-admin/resend-otp', authIpRateLimiter, async (c) => {
  const configuredEmail = getMainSuperAdminEmail(c.env);
  const body = await parseJsonBody<{ email?: string; purpose?: 'login' | 'reset' | 'signup'; type?: 'login' | 'reset' | 'signup' }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  const rawPurpose = body.purpose || body.type;
  const purpose: 'login' | 'reset' | 'signup' =
    rawPurpose === 'reset' ? 'reset' : rawPurpose === 'signup' ? 'signup' : 'login';

  if (!cleanEmail || (configuredEmail && cleanEmail !== configuredEmail)) {
    return c.json({ error: 'Invalid Super Admin email.' }, 401);
  }

  const sql = c.get('sql');
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (purpose === 'signup') {
    if (!user || !isSuperAdminRole(user.role) || user.isActive || (await dbHasActiveSuperAdmin(sql))) {
      return c.json({ error: 'Super Admin registration verification unavailable.' }, 403);
    }
  } else if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({ error: 'Super Admin account not found.' }, 404);
  }

  const now = Date.now();
  const existing = await dbGetOtp(sql, cleanEmail, purpose);
  if ((purpose === 'login' || purpose === 'signup') && !existing) {
    return c.json({ error: 'No active verification session found. Please submit your credentials again.' }, 400);
  }
  const cooldown = checkOtpCooldown(existing, now);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another verification code.` },
      429
    );
  }

  const quota = await checkOtpRequestQuota(sql, cleanEmail, purpose, now);
  if (!quota.allowed) {
    return c.json(
      { error: `Too many OTP requests. Please wait ${quota.retryAfterSeconds}s and try again.` },
      429
    );
  }

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose, now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to resend Super Admin OTP email.' }, 502);
  }

  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, purpose, now);

  return c.json({
    success: true,
    message: `A new 6-digit verification code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

superAdminRoutes.post('/api/super-admin/forgot-password', authIpRateLimiter, async (c) => {
  const configuredEmail = getMainSuperAdminEmail(c.env);
  const body = await parseJsonBody<{ email?: string }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return c.json({ error: 'Please enter a valid Super Admin email address.' }, 400);
  }

  const sql = c.get('sql');
  if (configuredEmail && cleanEmail !== configuredEmail) {
    return c.json({
      success: true,
      message: 'If this email belongs to an authorized Super Admin account, a 6-digit reset verification code has been dispatched.'
    });
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({
      success: true,
      message: 'If this email belongs to an authorized Super Admin account, a 6-digit reset verification code has been dispatched.'
    });
  }

  const now = Date.now();
  const existing = await dbGetOtp(sql, cleanEmail, 'reset');
  const cooldown = checkOtpCooldown(existing, now);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another reset code.` },
      429
    );
  }

  const quota = await checkOtpRequestQuota(sql, cleanEmail, 'reset', now);
  if (!quota.allowed) {
    return c.json(
      { error: `Too many password reset requests. Please wait ${quota.retryAfterSeconds}s.` },
      429
    );
  }

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: 'reset', now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: 'reset' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to send Super Admin password reset OTP.' }, 502);
  }

  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, 'reset', now);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + now,
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_PASSWORD_RESET_REQUESTED',
    entityType: 'security',
    entityId: user.id,
    details: `Super Admin password reset OTP requested from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date(now).toISOString()
  });

  return c.json({
    success: true,
    message: `A 6-digit password reset code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

superAdminRoutes.post('/api/super-admin/reset-password', authIpRateLimiter, async (c) => {
  const configuredEmail = getMainSuperAdminEmail(c.env);
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string; newPassword?: string }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  const otp = String(body.code ?? body.otp ?? '').trim();
  const { newPassword } = body;

  if (!cleanEmail || !otp || !newPassword) {
    return c.json({ error: 'Email, 6-digit OTP code, and new password are required.' }, 400);
  }
  if (configuredEmail && cleanEmail !== configuredEmail) {
    return c.json({ error: 'Invalid Super Admin credentials.' }, 401);
  }
  if (newPassword.length < 10 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return c.json({ error: 'Super Admin password must be at least 10 characters and include letters and numbers.' }, 400);
  }

  const sql = c.get('sql');
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user || !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({ error: 'Super Admin account not found.' }, 404);
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'reset',
    enteredCode: otp,
    invalidPrefix: 'Invalid reset OTP'
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  user.passwordHash = await hashPassword(newPassword);
  await dbUpsertUser(sql, user);
  await dbDeleteLoginAttempt(sql, cleanEmail);
  await dbDeleteUserSessions(sql, user.id);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: cleanEmail,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_PASSWORD_RESET',
    entityType: 'security',
    entityId: user.id,
    details: `Super Admin password reset completed and all prior sessions revoked from IP ${getClientIp(c.req.raw)}.`,
    timestamp: new Date().toISOString()
  });

  c.header('Set-Cookie', buildClearSessionCookieHeader(c));

  return c.json({
    success: true,
    message: 'Super Admin password updated successfully. All prior sessions were revoked.'
  });
});

superAdminRoutes.post('/api/super-admin/logout', async (c) => {
  const token = extractSessionToken(c);
  if (token) {
    await dbDeleteSession(c.get('sql'), token);
  }
  c.header('Set-Cookie', buildClearSessionCookieHeader(c));
  return c.json({ success: true });
});

// ==================== 2. EMAIL DIAGNOSTICS & PREVIEW ====================

superAdminRoutes.post('/api/super-admin/test-smtp', requireSuperAdmin, async (c) => {
  const diag = getSafeEmailDiagnostics(c.env);
  const cfg = resolveAppsScriptEmailConfig(c.env);
  if (!cfg.configured) {
    return c.json(
      {
        connected: false,
        ...diag,
        error: `Email relay not configured (missing: ${cfg.missingVars.join(', ')}).`
      },
      503
    );
  }

  try {
    const fetcher = c.get('fetcher');
    const res = await fetcher(cfg.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ secret: cfg.secret, type: 'healthcheck', action: 'ping' })
    });
    const text = await res.text().catch(() => '');
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    const connected = Boolean(res.ok && parsed && typeof parsed === 'object' && parsed.success === true);
    if (connected) {
      return c.json(
        {
          connected: true,
          status: res.status,
          healthCheckMethod: 'POST',
          authVerified: true,
          ...diag
        },
        200
      );
    }

    const postErrorRaw = parsed && typeof parsed.error === 'string' ? parsed.error : '';
    const isAuthError = /unauthorized|invalid secret|secret.*not configured/i.test(postErrorRaw);
    if (!isAuthError && parsed && typeof parsed === 'object') {
      const getRes = await fetcher(cfg.url, {
        method: 'GET',
        redirect: 'follow',
        headers: { Accept: 'application/json' }
      });
      const getText = await getRes.text().catch(() => '');
      let getParsed: any = null;
      try {
        getParsed = getText ? JSON.parse(getText) : null;
      } catch {
        getParsed = null;
      }
      if (getRes.ok && getParsed && typeof getParsed === 'object' && getParsed.success === true) {
        return c.json(
          {
            connected: true,
            status: getRes.status,
            healthCheckMethod: 'GET',
            authVerified: false,
            serviceStatus: typeof getParsed.status === 'string' ? getParsed.status : 'online',
            note: 'Apps Script Web App is online via GET health check. Send a real OTP to verify GOOGLE_SCRIPT_SECRET end-to-end.',
            ...diag
          },
          200
        );
      }
    }

    const errorMsg = postErrorRaw
      ? redactSensitiveText(postErrorRaw, cfg.url, cfg.secret)
      : !res.ok
        ? `Apps Script healthcheck returned HTTP ${res.status}.`
        : 'Apps Script relay returned a non-JSON or unrecognized response. Ensure Web App access is set to Anyone and redeploy Code.gs.';
    return c.json(
      {
        connected: false,
        status: res.status,
        authVerified: false,
        ...diag,
        error: errorMsg
      },
      502
    );
  } catch (err: any) {
    return c.json(
      {
        connected: false,
        ...diag,
        error: redactSensitiveText(String(err?.message || 'Apps Script relay unreachable'), cfg.url, cfg.secret)
      },
      502
    );
  }
});

superAdminRoutes.post('/api/super-admin/otp-email-preview', requireSuperAdmin, async (c) => {
  const { otp, dummyOtp, purpose = 'signup', recipientEmail } = await parseJsonBody<{
    otp?: string;
    dummyOtp?: string;
    purpose?: 'signup' | 'login' | 'reset';
    recipientEmail?: string;
  }>(c);
  const sampleOtp = String(dummyOtp || otp || '482910');
  const websiteUrl = (c.env.FRONTEND_URL || c.env.APP_URL || 'https://naadferry.online').trim().replace(/\/+$/, '');
  const cleanPurpose = purpose === 'login' || purpose === 'reset' ? purpose : 'signup';
  const rendered = buildOtpEmailTemplate({
    otp: sampleOtp,
    purpose: cleanPurpose,
    websiteUrl
  });
  const diag = getSafeEmailDiagnostics(c.env);
  return c.json({
    success: true,
    previewOnly: true,
    purpose: cleanPurpose,
    dummyOtp: sampleOtp,
    recipientEmail: recipientEmail || 'artist@example.com',
    senderEmail: diag.senderEmail,
    replyTo: diag.replyTo,
    websiteUrl,
    expiryMinutes: Math.round(OTP_EXPIRY_SECONDS / 60),
    ...rendered,
    diagnostics: diag
  });
});

// ==================== 3. OVERVIEW, ANALYTICS & INTELLIGENCE ====================

superAdminRoutes.get('/api/super-admin/overview', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const range = c.req.query('range') || '6m';
  const sql = c.get('sql');

  const snapshot = await loadLiveSnapshot(sql, { includeTest, includeAi: true });
  const allUsers = snapshot.users;
  const allReleases = snapshot.releases;
  const orders = snapshot.orders;
  const successfulOrders = snapshot.paidOrders;

  const totalRevenue = successfulOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const activeSubs = snapshot.subscriptions.filter((s) => s.status === 'active').length;

  let openTicketsCount = snapshot.contactSubmissions.filter((x) => (x.status || 'Open') !== 'Resolved').length;
  for (const u of allUsers) {
    const dash = snapshot.dashboards.get(u.id);
    openTicketsCount += (dash?.tickets || []).filter((t) => t.status !== 'Resolved').length;
  }

  const kpis = {
    totalUsers: allUsers.length,
    activeUsers: allUsers.filter((u) => (u.accountStatus || 'active') === 'active' && u.isActive).length,
    suspendedUsers: allUsers.filter((u) => u.accountStatus === 'suspended').length,
    terminatedUsers: allUsers.filter((u) => u.accountStatus === 'terminated').length,
    pendingKyc: allUsers.filter((u) => u.kyc?.status === 'Pending').length,
    approvedKyc: allUsers.filter((u) => u.kyc?.status === 'Approved').length,
    totalReleases: allReleases.length,
    draftReleases: allReleases.filter((r) => r.status === 'Draft').length,
    pendingReleaseReviews: allReleases.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length,
    approvedReleases: allReleases.filter((r) => r.status === 'Approved').length,
    publishedReleases: allReleases.filter((r) => ['Live', 'Published', 'Delivered', 'Distributed'].includes(r.status)).length,
    rejectedReleases: allReleases.filter((r) => r.status === 'Rejected' || r.status === 'Action Required' || r.status === 'Changes Requested').length,
    takedownRequestsCount: snapshot.takedownRequests.length,
    totalOrders: orders.length,
    paidOrdersCount: successfulOrders.length,
    pendingOrdersCount: snapshot.pendingOrders.length,
    failedOrdersCount: snapshot.failedOrders.length,
    refundedOrdersCount: snapshot.refundedOrders.length,
    totalRevenue,
    activeSubscriptions: activeSubs,
    openTickets: openTicketsCount,
    totalFeedbacks: snapshot.artistFeedbacks.length
  };

  const buckets = getTimeBuckets(range);
  const userGrowth = buckets.map((b) => {
    const newUsers = allUsers.filter((u) => {
      const ts = new Date(u.createdAt || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    }).length;
    const totalUsersToDate = allUsers.filter((u) => new Date(u.createdAt || 0).getTime() <= b.endMs).length;
    return { month: b.label, newUsers, totalUsers: totalUsersToDate };
  });

  const revenueTrend = buckets.map((b) => {
    const bucketOrders = successfulOrders.filter((o) => {
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    });
    const revenue = bucketOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
    const releases = allReleases.filter((r) => {
      const ts = new Date(r.submittedAt || r.releaseDate || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    }).length;
    return { month: b.label, revenue, orders: bucketOrders.length, releases };
  });

  const releaseStatusBreakdown = [
    { name: 'Published / Live', value: kpis.publishedReleases, color: '#10b981' },
    { name: 'Approved', value: kpis.approvedReleases, color: '#d4af37' },
    { name: 'Pending Review', value: kpis.pendingReleaseReviews, color: '#f59e0b' },
    { name: 'Rejected / Action Req', value: kpis.rejectedReleases, color: '#ef4444' },
    { name: 'Draft', value: kpis.draftReleases, color: '#64748b' }
  ];

  const platformActivity = buckets.map((b) => {
    const adminActions = snapshot.auditLogs.filter((l) => {
      const ts = new Date(l.timestamp || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    }).length;
    const releases = allReleases.filter((r) => {
      const ts = new Date(r.submittedAt || r.releaseDate || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    }).length;
    const payments = successfulOrders.filter((o) => {
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      return ts >= b.startMs && ts <= b.endMs;
    }).length;
    return { day: b.label, adminActions, releases, payments };
  });

  const topContent = allReleases
    .map((r) => ({
      id: r.id,
      title: r.title,
      artist: r.artist,
      type: r.type || 'Single',
      status: r.status,
      tracksCount: Array.isArray(r.tracks) ? r.tracks.length : 1,
      streams: Number(r.streams || r.totalStreams || 0),
      submittedAt: r.submittedAt || r.releaseDate || ''
    }))
    .sort((a, b) => b.streams - a.streams || new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime())
    .slice(0, 6);

  const recentActivity = [
    ...allUsers.map((u) => ({
      id: `act_u_${u.id}`,
      kind: 'user' as const,
      title: `Artist registered: ${u.fullName}`,
      subtitle: `${u.email} · ${u.country || 'India'}`,
      timestamp: u.createdAt
    })),
    ...allReleases.map((r) => ({
      id: `act_r_${r.id}`,
      kind: 'release' as const,
      title: `Release ${r.status}: ${r.title}`,
      subtitle: `${r.artist} · ${r.ownerEmail || ''}`,
      timestamp: r.lastReviewedAt || r.submittedAt || r.releaseDate || new Date().toISOString()
    })),
    ...orders.map((o) => ({
      id: `act_o_${o.orderId}`,
      kind: 'payment' as const,
      title: `Order ${o.status}: ₹${Number(o.amount || 0).toLocaleString('en-IN')}`,
      subtitle: `${o.planName || o.planId} · ${o.userEmail || ''}`,
      timestamp: o.paidAt || o.createdAt
    })),
    ...snapshot.auditLogs.slice(0, 20).map((l) => ({
      id: `act_a_${l.id}`,
      kind: 'audit' as const,
      title: l.action,
      subtitle: `${l.actorEmail} · ${l.details}`,
      timestamp: l.timestamp
    }))
  ]
    .filter((item) => item.timestamp)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);

  return c.json({
    dataUnavailable: false,
    range,
    kpis,
    charts: { userGrowth, revenueTrend, releaseStatusBreakdown, platformActivity },
    topContent,
    recentActivity,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      latencyMs: snapshot.latencyMs,
      includeTest: snapshot.includeTest,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

superAdminRoutes.get('/api/super-admin/session', requireSuperAdmin, async (c) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) return c.json({ error: 'Authentication required.' }, 401);
  const { user, session } = resolved;
  const settings = await dbGetPlatformSettings(c.get('sql'));

  return c.json({
    session: {
      email: user.email,
      fullName: user.fullName,
      role: isSuperAdminRole(user.role) ? 'SUPER_ADMIN' : user.role,
      tokenPrefix: session.token.slice(0, 12) + '...',
      loginAt: session.createdAt ? new Date(session.createdAt).toISOString() : new Date().toISOString(),
      lastActivityAt: session.lastSeenAt ? new Date(session.lastSeenAt).toISOString() : new Date().toISOString(),
      expiresAt: new Date(session.expiresAt).toISOString(),
      idleTimeoutMinutes: Math.round(SESSION_IDLE_TIMEOUT_MS / 60_000),
      twoFactorEnabled: Boolean(settings.adminTwoFactorEnabled && settings.adminTotpPinHash),
      ip: getClientIp(c.req.raw)
    }
  });
});

superAdminRoutes.get('/api/super-admin/intelligence', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const sql = c.get('sql');
  const snapshot = await loadLiveSnapshot(sql, { includeTest, includeAi: true });
  const intelligence = await buildPlatformIntelligence(c.env, sql, snapshot);

  return c.json({
    dataUnavailable: false,
    intelligence,
    integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      latencyMs: snapshot.latencyMs,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

// ==================== 4. USERS & KYC MANAGEMENT ====================

superAdminRoutes.get('/api/super-admin/users', requireSuperAdmin, async (c) => {
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const statusFilter = String(c.req.query('status') || 'all').toLowerCase();
  const kycFilter = String(c.req.query('kyc') || 'all').toLowerCase();
  const dateFrom = String(c.req.query('dateFrom') || '').trim();
  const dateTo = String(c.req.query('dateTo') || '').trim();
  const includeTest = c.req.query('includeTest') === 'true';

  const snapshot = await loadLiveSnapshot(c.get('sql'), { includeTest });

  const list = snapshot.users
    .map((u) => {
      const dash = snapshot.dashboards.get(u.id);
      const orders = snapshot.orders.filter((o) => o.userId === u.id);
      const completion = computeArtistProfileCompletion(u.artistProfile);
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        country: u.country,
        role: u.role,
        isActive: u.isActive,
        isTestRecord: Boolean(u.isTestRecord || isTestOrDemoUser(u)),
        accountStatus: u.accountStatus || 'active',
        statusReason: u.statusReason || '',
        createdAt: u.createdAt,
        selectedPlanId: u.selectedPlanId,
        profileCompletion: completion.percent,
        kycStatus: u.kyc?.status || 'Not Submitted',
        servicesUnlocked: Boolean(u.kyc?.servicesUnlocked),
        releasesCount: dash?.releases?.length || 0,
        subscriptionStatus: dash?.subscription?.status || 'none',
        planName: dash?.subscription?.planName || 'None',
        totalSpent: orders.filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.amount || 0), 0),
        paymentsCount: orders.length
      };
    })
    .filter((u) => {
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q) && !u.id.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter !== 'all' && u.accountStatus !== statusFilter) return false;
      if (kycFilter !== 'all' && u.kycStatus.toLowerCase() !== kycFilter) return false;
      if (dateFrom && u.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && u.createdAt.slice(0, 10) > dateTo) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return c.json({
    users: list,
    total: list.length,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

superAdminRoutes.get('/api/super-admin/users/:userId', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const target = await dbGetUserById(sql, c.req.param('userId'));
  if (!target) return c.json({ error: 'User not found.' }, 404);

  const [dash, orders, allLogs] = await Promise.all([
    dbGetDashboard(sql, target),
    dbListOrders(sql, target.id),
    dbListAuditLogs(sql, 200)
  ]);
  const activity = allLogs.filter((l) => l.actorEmail === target.email || l.entityId === target.id).slice(0, 40);
  const completion = computeArtistProfileCompletion(target.artistProfile);

  return c.json({
    user: {
      id: target.id,
      fullName: target.fullName,
      email: target.email,
      country: target.country,
      role: target.role,
      isActive: target.isActive,
      accountStatus: target.accountStatus || 'active',
      statusReason: target.statusReason || '',
      createdAt: target.createdAt,
      selectedPlanId: target.selectedPlanId,
      profileCompletion: completion.percent,
      kyc: target.kyc || null
    },
    subscription: dash.subscription || null,
    releases: dash.releases || [],
    payments: orders,
    transactions: dash.transactions || [],
    tickets: dash.tickets || [],
    activity
  });
});

superAdminRoutes.post('/api/super-admin/users/:userId/status', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const target = await dbGetUserById(sql, c.req.param('userId'));
  if (!target) return c.json({ error: 'User not found.' }, 404);

  if (target.email === getMainSuperAdminEmail(c.env) || target.role === 'SUPER_ADMIN') {
    return c.json({ error: 'Main Super Admin account is protected and cannot be suspended or terminated.' }, 403);
  }

  const { action, reason, forceReactivate } = await parseJsonBody<{
    action?: string;
    reason?: string;
    forceReactivate?: boolean;
  }>(c);
  if (!action || !['suspend', 'reactivate', 'terminate'].includes(action)) {
    return c.json({ error: 'Invalid status action. Must be suspend, reactivate, or terminate.' }, 400);
  }
  if ((action === 'suspend' || action === 'terminate') && (!reason || !String(reason).trim())) {
    return c.json({ error: 'A mandatory reason is required to suspend or terminate an account.' }, 400);
  }

  const previousStatus = target.accountStatus || 'active';
  if (action === 'suspend') {
    target.accountStatus = 'suspended';
    target.statusReason = String(reason).trim();
    await dbDeleteUserSessions(sql, target.id);
  } else if (action === 'terminate') {
    target.accountStatus = 'terminated';
    target.statusReason = String(reason).trim();
    await dbDeleteUserSessions(sql, target.id);
  } else {
    if (previousStatus === 'terminated' && !forceReactivate) {
      return c.json({ error: 'Terminated accounts require explicit confirmation to restore.' }, 400);
    }
    target.accountStatus = 'active';
    target.statusReason = String(reason || 'Reactivated by Super Admin').trim();
  }

  await dbUpsertUser(sql, target);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: `USER_${action.toUpperCase()}`,
    entityType: 'user',
    entityId: target.id,
    details: `Changed account ${target.email} from ${previousStatus} to ${target.accountStatus}. Reason: ${target.statusReason}`,
    timestamp: new Date().toISOString()
  });

  return c.json({
    success: true,
    accountStatus: target.accountStatus,
    statusReason: target.statusReason
  });
});

superAdminRoutes.get('/api/super-admin/kyc', requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query('status') || 'all').toLowerCase();
  const includeTest = c.req.query('includeTest') === 'true';
  const includeUnsubmitted = c.req.query('includeUnsubmitted') === 'true';

  const snapshot = await loadLiveSnapshot(c.get('sql'), { includeTest });
  const records = snapshot.users
    .map((u) => ({
      userId: u.id,
      fullName: u.fullName,
      email: u.email,
      country: u.country,
      accountStatus: u.accountStatus || 'active',
      isTestRecord: Boolean(u.isTestRecord),
      profileCompletion: computeArtistProfileCompletion(u.artistProfile).percent,
      kyc: u.kyc || { status: 'Not Submitted', servicesUnlocked: false }
    }))
    .filter((r) => {
      if (statusFilter === 'all') return r.kyc.status !== 'Not Submitted' || includeUnsubmitted;
      return String(r.kyc.status || '').toLowerCase() === statusFilter;
    })
    .sort((a, b) => {
      const order: Record<string, number> = { Pending: 0, 'Reupload Required': 1, Rejected: 2, Approved: 3, 'Not Submitted': 4 };
      return (order[a.kyc.status] ?? 5) - (order[b.kyc.status] ?? 5);
    });

  return c.json({
    records,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

superAdminRoutes.post('/api/super-admin/kyc/:userId/review', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const target = await dbGetUserById(sql, c.req.param('userId'));
  if (!target) return c.json({ error: 'User not found.' }, 404);
  if (!target.kyc) return c.json({ error: 'User has not submitted KYC documents.' }, 400);

  const { decision, reason } = await parseJsonBody<{ decision?: string; reason?: string }>(c);
  if (!decision || !['approve', 'reject', 'request_reupload'].includes(decision)) {
    return c.json({ error: 'Decision must be approve, reject, or request_reupload.' }, 400);
  }
  if ((decision === 'reject' || decision === 'request_reupload') && (!reason || !String(reason).trim())) {
    return c.json({ error: 'A clear reason is required when rejecting or requesting re-upload.' }, 400);
  }

  target.kyc.reviewedAt = new Date().toISOString();
  target.kyc.reviewedBy = admin.email;
  if (decision === 'approve') {
    target.kyc.status = 'Approved';
    target.kyc.servicesUnlocked = true;
    target.kyc.rejectionReason = undefined;
  } else if (decision === 'reject') {
    target.kyc.status = 'Rejected';
    target.kyc.servicesUnlocked = false;
    target.kyc.rejectionReason = String(reason).trim();
  } else {
    target.kyc.status = 'Reupload Required';
    target.kyc.servicesUnlocked = false;
    target.kyc.rejectionReason = String(reason).trim();
  }

  await dbUpsertUser(sql, target);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: `KYC_${decision.toUpperCase()}`,
    entityType: 'kyc',
    entityId: target.id,
    details: `KYC ${target.kyc.status} for ${target.email}${reason ? ` — Reason: ${reason}` : ''}`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, kyc: target.kyc });
});

superAdminRoutes.get('/api/super-admin/kyc/document/:fileId', async (c) => {
  const viewer = await getAuthenticatedUser(c);
  if (!viewer) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const fileId = c.req.param('fileId');
  const users = await dbListUsers(sql);
  let ownerUserId: string | null = null;
  for (const u of users) {
    const k = u.kyc;
    if (
      k &&
      (k.aadhaarFrontFileId === fileId ||
        k.aadhaarBackFileId === fileId ||
        k.panCardFileId === fileId ||
        k.profilePhotoFileId === fileId ||
        JSON.stringify(k).includes(fileId))
    ) {
      ownerUserId = u.id;
      break;
    }
  }

  const stored = await getStoredMedia(c.env, sql, fileId, c.get('fetcher'));
  if (!ownerUserId && stored) {
    ownerUserId = stored.userId;
  }

  if (viewer.role !== 'SUPER_ADMIN' && viewer.id !== ownerUserId) {
    return c.json({ error: 'Access forbidden to private KYC document.' }, 403);
  }
  if (!stored) return c.json({ error: 'KYC document not found.' }, 404);

  if (viewer.role === 'SUPER_ADMIN') {
    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: viewer.email,
      actorRole: 'SUPER_ADMIN',
      action: 'KYC_DOCUMENT_VIEWED',
      entityType: 'kyc_file',
      entityId: fileId,
      details: `Viewed private KYC document ${fileId} (owner: ${ownerUserId || 'unknown'}).`,
      timestamp: new Date().toISOString()
    });
  }

  return new Response(stored.bytes as any, {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${encodeURIComponent(stored.originalName)}"`,
      'Cache-Control': 'no-store'
    }
  });
});

// ==================== 5. RELEASES & PAYMENTS ====================

superAdminRoutes.get('/api/super-admin/releases', requireSuperAdmin, async (c) => {
  const statusFilter = String(c.req.query('status') || 'all').toLowerCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const includeTest = c.req.query('includeTest') === 'true';

  const snapshot = await loadLiveSnapshot(c.get('sql'), { includeTest });

  const filtered = snapshot.releases
    .filter((r) => {
      if (statusFilter === 'pending') {
        if (r.status !== 'Submitted' && r.status !== 'Under Review') return false;
      } else if (statusFilter === 'published' || statusFilter === 'distributed') {
        if (!['Distributed', 'Live', 'Published', 'Delivered'].includes(r.status)) return false;
      } else if (statusFilter === 'changes requested' || statusFilter === 'action required') {
        if (r.status !== 'Changes Requested' && r.status !== 'Action Required') return false;
      } else if (statusFilter !== 'all' && String(r.status || '').toLowerCase() !== statusFilter) {
        return false;
      }
      if (
        q &&
        !String(r.title || '').toLowerCase().includes(q) &&
        !String(r.artist || '').toLowerCase().includes(q) &&
        !String(r.upc || '').toLowerCase().includes(q) &&
        !String(r.ownerEmail || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());

  return c.json({
    releases: filtered,
    takedownRequests: snapshot.takedownRequests,
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

superAdminRoutes.post('/api/super-admin/releases/:id/review', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const releaseId = c.req.param('id');
  const { action, reason, notes } = await parseJsonBody<{ action?: string; reason?: string; notes?: string }>(c);

  if (!action || !['approve', 'reject', 'request_corrections', 'publish', 'mark_distributed'].includes(action)) {
    return c.json({ error: 'Action must be approve, publish, mark_distributed, reject, or request_corrections.' }, 400);
  }
  if ((action === 'reject' || action === 'request_corrections') && (!reason || !String(reason).trim())) {
    return c.json({ error: 'A clear reason is required when rejecting or requesting corrections.' }, 400);
  }

  const sql = c.get('sql');
  const dashboards = await dbListDashboards(sql);

  for (const row of dashboards) {
    const idx = (row.data?.releases || []).findIndex((r) => r.id === releaseId);
    if (idx >= 0) {
      if (row.userId === admin.id) {
        return c.json({ error: 'Administrators cannot approve, reject, or review their own releases.' }, 403);
      }

      const rel = row.data.releases[idx] as any;
      const prevStatus = rel.status;
      rel.lastReviewedAt = new Date().toISOString();
      rel.reviewedByEmail = admin.email;
      rel.adminReviewNotes = notes?.trim() || reason?.trim() || '';

      let notifType: 'approved' | 'rejected' | 'changes_requested' = 'approved';
      let notifTitle = 'Release Approved!';
      let notifMessage = `Your release "${rel.title}" has been approved by Naadferry Admin.`;

      if (action === 'approve') {
        rel.status = 'Approved';
        rel.adminRejectReason = undefined;
        rel.adminChangesRequired = undefined;
      } else if (action === 'publish' || action === 'mark_distributed') {
        rel.status = 'Distributed';
        rel.distributedAt = new Date().toISOString();
        rel.publishedAt = rel.distributedAt;
        rel.adminRejectReason = undefined;
        rel.adminChangesRequired = undefined;
        notifTitle = 'Release Distributed!';
        notifMessage = `Your release "${rel.title}" is now marked Distributed across streaming platforms.`;
      } else if (action === 'reject') {
        rel.status = 'Rejected';
        rel.adminRejectReason = String(reason).trim();
        notifType = 'rejected';
        notifTitle = 'Release Rejected';
        notifMessage = `Your release "${rel.title}" was rejected: ${rel.adminRejectReason}`;
      } else {
        rel.status = 'Changes Requested';
        rel.adminChangesRequired = String(reason).trim();
        notifType = 'changes_requested';
        notifTitle = 'Changes Requested';
        notifMessage = `Corrections required for "${rel.title}": ${rel.adminChangesRequired}`;
      }

      const notif: StoredNotification = {
        id: `notif_${Date.now()}_${randomHex(3)}`,
        recipient_user_id: row.userId,
        release_id: rel.id,
        notification_type: notifType,
        title: notifTitle,
        message: notifMessage,
        admin_reason: reason?.trim() || notes?.trim() || '',
        release_title: rel.title,
        artist_name: rel.artist,
        artwork_url: rel.artworkUrl || rel.coverUrl,
        created_at: new Date().toISOString(),
        expires_at: Date.now() + 48 * 3600_000
      };

      await Promise.all([
        dbSaveDashboard(sql, row.userId, row.data),
        dbSaveNotification(sql, notif),
        dbSaveReviewHistory(sql, {
          id: `revh_${Date.now()}`,
          releaseId: rel.id,
          userId: row.userId,
          actorType: 'SUPER_ADMIN',
          actorEmail: admin.email,
          previousStatus: prevStatus,
          newStatus: rel.status,
          action: `RELEASE_${action.toUpperCase()}`,
          reason: reason?.trim() || notes?.trim()
        }),
        dbSaveAuditLog(sql, {
          id: `aud_${Date.now()}`,
          actorEmail: admin.email,
          actorRole: 'SUPER_ADMIN',
          action: `RELEASE_${action.toUpperCase()}`,
          entityType: 'release',
          entityId: rel.id,
          details: `${rel.title} (${rel.artist}) -> ${rel.status}${reason ? ` | Reason: ${reason}` : ''}`,
          timestamp: new Date().toISOString()
        })
      ]);

      return c.json({ success: true, release: rel });
    }
  }

  return c.json({ error: 'Release not found.' }, 404);
});

superAdminRoutes.get('/api/super-admin/payments', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const regionFilter = String(c.req.query('region') || '').trim().toUpperCase();
  const gatewayFilter = String(c.req.query('gateway') || '').trim().toUpperCase();
  const statusFilter = String(c.req.query('status') || '').trim().toLowerCase();
  const sql = c.get('sql');
  const snapshot = await loadLiveSnapshot(sql, { includeTest });
  const userMap = new Map(snapshot.users.map((u: any) => [u.id, u]));

  const allOrders = snapshot.orders
    .map((o) => {
      const owner = userMap.get(o.userId);
      const dash = snapshot.dashboards.get(o.userId);
      const artistCountry = String(o.artistCountry || owner?.artistProfile?.country || owner?.country || '').trim() || 'Unknown';
      const currency = String(o.currency || (o.gateway === 'PAYPAL' ? 'USD' : 'INR')).toUpperCase();
      const gateway = o.gateway || (currency === 'USD' ? 'PAYPAL' : 'RAZORPAY');
      const region = isIndiaCountry(artistCountry) && gateway !== 'PAYPAL' ? 'INDIA' : currency === 'USD' || gateway === 'PAYPAL' ? 'INTERNATIONAL' : 'INDIA';
      const linkedSub = dash?.subscription?.orderId === o.orderId ? dash.subscription : undefined;

      return {
        orderId: o.orderId,
        userId: o.userId,
        userEmail: o.userEmail,
        userName: o.userName,
        artistCountry,
        region,
        artistApprovalStatus: normalizeProfileStatus(owner?.artistProfileStatus),
        planId: o.planId,
        planName: o.planName,
        planType: o.planType,
        amount: o.verifiedAmount ?? o.expectedAmount ?? o.amount,
        expectedAmount: o.expectedAmount ?? o.amount,
        verifiedAmount: o.verifiedAmount ?? null,
        currency,
        gateway,
        status: o.status,
        paymentId: o.paymentId || '',
        failureReason: o.failureReason || '',
        disputeStatus: o.disputeStatus || '',
        disputeReason: o.disputeReason || '',
        disputedAt: o.disputedAt || '',
        createdAt: o.createdAt,
        paidAt: o.paidAt || '',
        verifiedAt: o.verifiedAt || '',
        refundedAt: o.refundedAt || '',
        refundReason: o.refundReason || '',
        subscriptionStart: linkedSub?.startedAt || '',
        subscriptionExpiry: linkedSub?.expiresAt || '',
        subscriptionStatus: linkedSub?.status || '',
        isTestMode: Boolean(o.isTestMode || o.isTestRecord)
      };
    })
    .filter((o) => {
      if (regionFilter && regionFilter !== 'ALL' && o.region !== regionFilter) return false;
      if (gatewayFilter && gatewayFilter !== 'ALL' && o.gateway !== gatewayFilter) return false;
      if (statusFilter && statusFilter !== 'all') {
        if (statusFilter === 'pending' && o.status !== 'created' && o.status !== 'pending') return false;
        if (statusFilter === 'failed' && o.status !== 'failed' && o.status !== 'cancelled') return false;
        if (statusFilter !== 'pending' && statusFilter !== 'failed' && o.status !== statusFilter) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const paidOrders = allOrders.filter((o) => o.status === 'paid');
  const totalRevenueINR = paidOrders
    .filter((o) => o.currency === 'INR')
    .reduce((s, o) => s + Number(o.amount || 0), 0);
  const totalRevenueUSD = Math.round(
    paidOrders
      .filter((o) => o.currency === 'USD')
      .reduce((s, o) => s + Number(o.amount || 0), 0) * 100
  ) / 100;

  return c.json({
    orders: allOrders,
    subscriptions: snapshot.subscriptions,
    summary: {
      totalOrders: allOrders.length,
      paidOrders: paidOrders.length,
      pendingOrders: allOrders.filter((o) => o.status === 'created' || o.status === 'pending').length,
      failedOrders: allOrders.filter((o) => o.status === 'failed' || o.status === 'cancelled').length,
      refundedOrders: allOrders.filter((o) => o.status === 'refunded').length,
      disputedOrders: allOrders.filter((o) => o.status === 'disputed' || o.disputeStatus === 'OPEN').length,
      razorpayOrders: allOrders.filter((o) => o.gateway === 'RAZORPAY').length,
      paypalOrders: allOrders.filter((o) => o.gateway === 'PAYPAL').length,
      totalRevenue: totalRevenueINR,
      totalRevenueINR,
      totalRevenueUSD
    },
    gateways: {
      razorpay: {
        configured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
        webhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
        mode: c.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test'
      },
      paypal: getPayPalSafeDiagnostics(c.env)
    },
    _integrity: {
      dataSource: snapshot.dataSource,
      connectionStatus: snapshot.connectionStatus,
      lastSyncedAt: snapshot.lastSyncedAt,
      excludedTestCounts: snapshot.excludedTestCounts
    }
  });
});

superAdminRoutes.post('/api/super-admin/payments/:orderId/refund', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const order = await dbGetOrderById(sql, c.req.param('orderId'));
  if (!order) return c.json({ error: 'Payment order not found.' }, 404);
  if (order.status !== 'paid' && order.status !== 'disputed') {
    return c.json({ error: 'Only paid or disputed orders can be marked for refund.' }, 400);
  }

  const { reason, revokeSubscription } = await parseJsonBody<{ reason?: string; revokeSubscription?: boolean }>(c);
  const cleanReason = String(reason || 'Refunded by Super Admin').trim();
  const cur = String(order.currency || (order.gateway === 'PAYPAL' ? 'USD' : 'INR')).toUpperCase();
  const formattedAmt = formatMoney(order.amount, cur);

  order.status = 'refunded';
  order.refundedAt = new Date().toISOString();
  order.refundReason = cleanReason;
  await dbSaveOrder(sql, order);

  const owner = await dbGetUserById(sql, order.userId);
  if (owner) {
    const dash = await dbGetDashboard(sql, owner);
    dash.transactions = dash.transactions || [];
    dash.transactions.unshift({
      id: 'tx-ref-' + Date.now().toString().slice(-6),
      type: 'Refund',
      amount: order.amount,
      description: `Refund (${cur}) for ${order.planName} (${order.orderId})`,
      status: 'Completed',
      reference: order.paymentId || order.orderId,
      date: new Date().toISOString().split('T')[0]
    });
    if (revokeSubscription && dash.subscription?.orderId === order.orderId) {
      dash.subscription.status = 'revoked';
      dash.subscription.autoRenew = false;
      dash.subscription.revocationReason = cleanReason;
    }
    await dbSaveDashboard(sql, owner.id, dash);

    await sendArtistNotificationEmail(
      c.env,
      sql,
      {
        email: owner.email,
        subject: `Naadferry Refund Processed: ${order.planName} (${formattedAmt})`,
        title: 'Refund Processed',
        body: `Your refund of ${formattedAmt} (${cur}) for order ${order.orderId} has been marked as processed.\nReason: ${cleanReason}`,
        purpose: 'refund_processed'
      },
      c.get('fetcher')
    ).catch(() => {});
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'PAYMENT_REFUNDED',
    entityType: 'payment',
    entityId: order.orderId,
    details: `Marked order ${order.orderId} (${formattedAmt} ${cur}) for ${order.userEmail} as refunded. Reason: ${cleanReason}`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, order });
});

// ==================== GLOBAL PRICING MANAGEMENT & AUDIT LOGS ====================

superAdminRoutes.get('/api/super-admin/pricing', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [overrides, auditLogs] = await Promise.all([
    dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides'),
    dbListPricingAuditLogs(sql, 100)
  ]);

  const indianPlans = Object.values(buildPlanCatalog(overrides || undefined));
  const internationalPlans = Object.values(buildInternationalPlanCatalog(overrides || undefined));

  return c.json({
    success: true,
    indianPlans,
    internationalPlans,
    pricingAuditLogs: auditLogs,
    gateways: {
      razorpay: {
        configured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
        webhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
        mode: c.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test'
      },
      paypal: getPayPalSafeDiagnostics(c.env)
    }
  });
});

// ==================== 6. SUPPORT & COMMUNICATION ====================

superAdminRoutes.get('/api/super-admin/support', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [users, dashboards, contacts, feedbacks] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbGetPlatformSetting<any[]>(sql, 'contact_submissions'),
    dbGetPlatformSetting<any[]>(sql, 'artist_feedbacks')
  ]);
  const dashMap = new Map(dashboards.map((d) => [d.userId, d.data]));

  const tickets: any[] = [];
  for (const u of users) {
    if (u.role === 'SUPER_ADMIN') continue;
    const dash = dashMap.get(u.id);
    for (const t of dash?.tickets || []) {
      tickets.push({
        ...t,
        sourceType: 'ticket',
        priority: t.priority || 'Medium',
        assignedTo: (t as any).assignedTo || 'Unassigned',
        resolutionHistory: (t as any).resolutionHistory || [],
        userId: u.id,
        userName: u.fullName,
        userEmail: u.email
      });
    }
  }

  return c.json({
    tickets,
    contacts: (Array.isArray(contacts) ? contacts : []).map((x) => ({
      ...x,
      sourceType: 'contact',
      priority: x.priority || 'Medium',
      assignedTo: x.assignedTo || 'Unassigned',
      resolutionHistory: x.resolutionHistory || [],
      status: x.status || 'Open'
    })),
    feedbacks: (Array.isArray(feedbacks) ? feedbacks : []).map((x) => ({
      ...x,
      sourceType: 'feedback',
      priority: x.priority || 'Low',
      assignedTo: x.assignedTo || 'Unassigned',
      resolutionHistory: x.resolutionHistory || [],
      status: x.status || 'Open'
    }))
  });
});

superAdminRoutes.post('/api/super-admin/support/:id/respond', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const id = c.req.param('id');
  const { sourceType, status, response, priority, assignedTo } = await parseJsonBody<{
    sourceType?: string;
    status?: string;
    response?: string;
    priority?: string;
    assignedTo?: string;
  }>(c);
  if (!response || !String(response).trim()) {
    return c.json({ error: 'Admin response message is required.' }, 400);
  }

  const sql = c.get('sql');
  const validPriority = priority && ['Low', 'Medium', 'High', 'Urgent'].includes(priority) ? priority : undefined;
  const historyEntry = {
    id: 'hist_' + Date.now(),
    actor: admin.email,
    status: status || 'Resolved',
    priority: validPriority,
    assignedTo: assignedTo?.trim() || undefined,
    note: response.trim(),
    timestamp: new Date().toISOString()
  };

  if (sourceType === 'ticket') {
    const dashboards = await dbListDashboards(sql);
    for (const row of dashboards) {
      const ticket: any = (row.data?.tickets || []).find((t) => t.id === id);
      if (ticket) {
        ticket.status = status || 'Resolved';
        if (validPriority) ticket.priority = validPriority;
        if (assignedTo !== undefined) ticket.assignedTo = assignedTo.trim() || 'Unassigned';
        ticket.updatedAt = new Date().toISOString();
        ticket.resolutionHistory = ticket.resolutionHistory || [];
        ticket.resolutionHistory.unshift(historyEntry);
        ticket.messages = ticket.messages || [];
        ticket.messages.push({
          sender: 'Naadferry Support (Super Admin)',
          text: response.trim(),
          time: new Date().toISOString()
        });
        await dbSaveDashboard(sql, row.userId, row.data);
        await dbSaveAuditLog(sql, {
          id: 'aud_' + Date.now(),
          actorEmail: admin.email,
          actorRole: 'SUPER_ADMIN',
          action: 'SUPPORT_TICKET_RESPONDED',
          entityType: 'ticket',
          entityId: id,
          details: `Updated ticket ${id} to ${ticket.status}`,
          timestamp: new Date().toISOString()
        });
        return c.json({ success: true, item: ticket });
      }
    }
    return c.json({ error: 'Support ticket not found.' }, 404);
  }

  if (sourceType === 'contact') {
    const contacts = (await dbGetPlatformSetting<any[]>(sql, 'contact_submissions')) || [];
    const contact = contacts.find((x) => x.id === id);
    if (!contact) return c.json({ error: 'Contact inquiry not found.' }, 404);
    contact.status = status || 'Resolved';
    if (validPriority) contact.priority = validPriority;
    if (assignedTo !== undefined) contact.assignedTo = assignedTo.trim() || 'Unassigned';
    contact.adminResponse = response.trim();
    contact.respondedAt = new Date().toISOString();
    contact.resolutionHistory = contact.resolutionHistory || [];
    contact.resolutionHistory.unshift(historyEntry);
    await dbSavePlatformSetting(sql, 'contact_submissions', contacts);
    return c.json({ success: true, item: contact });
  }

  const feedbacks = (await dbGetPlatformSetting<any[]>(sql, 'artist_feedbacks')) || [];
  const fb = feedbacks.find((x) => x.id === id);
  if (!fb) return c.json({ error: 'Feedback record not found.' }, 404);
  fb.status = status || 'Resolved';
  fb.adminResponse = response.trim();
  fb.respondedAt = new Date().toISOString();
  fb.resolutionHistory = fb.resolutionHistory || [];
  fb.resolutionHistory.unshift(historyEntry);
  await dbSavePlatformSetting(sql, 'artist_feedbacks', feedbacks);
  return c.json({ success: true, item: fb });
});

superAdminRoutes.post('/api/super-admin/support/:id/ai-suggest', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const settings = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(settings);
  if (!master.allowed) {
    await appendAutomationLog(sql, {
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      permissionKey: 'aiBehaviour.aiMasterPaused',
      action: 'AI_SUPPORT_REPLY_BLOCKED',
      targetType: 'support_ticket',
      targetId: c.req.param('id'),
      status: 'BLOCKED',
      details: master.reason || 'AI Engine paused by Super Admin.'
    });
    return c.json({ error: master.reason }, 403);
  }
  if (!settings.supportManagement.allowAiGenerateSupportReplies) {
    return c.json({ error: 'Permission disabled: Allow AI to Generate Support Replies is turned OFF.' }, 403);
  }

  const { subject, message, sourceType } = await parseJsonBody<{
    subject?: string;
    message?: string;
    sourceType?: string;
  }>(c);
  if (!subject && !message) {
    return c.json({ error: 'Ticket subject or message context required.' }, 400);
  }

  const fallbackDraft = `Hello,\n\nThank you for contacting Naadferry Music Distribution regarding "${subject || 'your support inquiry'}". We have reviewed your message and our artist support team is actively looking into this.\n\nPlease ensure your release metadata and KYC details match your registered artist profile. We will update you shortly once processed.\n\nBest regards,\nNaadferry Support Team`;

  if (!c.env.GEMINI_API_KEY?.trim()) {
    return c.json({ draft: fallbackDraft, aiStatus: 'NOT_CONFIGURED' });
  }

  try {
    const res = await callGeminiJson(
      c.env,
      sql,
      {
        model: settings.aiBehaviour.activeModel,
        feature: 'support_reply_draft',
        actorEmail: admin.email,
        entityId: c.req.param('id'),
        systemInstruction:
          'You are drafting a polite, accurate support reply for Naadferry Music Distribution. Never promise refunds, guaranteed DSP dates, or policy exceptions.',
        prompt: `Source Type: ${sourceType || 'ticket'}\nSubject: ${subject || ''}\nMessage: ${message || ''}\nWrite ONLY the customer-ready plain text reply.`
      },
      c.get('fetcher')
    );
    return c.json({
      draft: res.text || fallbackDraft,
      aiStatus: 'CONNECTED',
      model: res.model
    });
  } catch (err: any) {
    return c.json({ draft: fallbackDraft, aiStatus: 'UNAVAILABLE', error: err?.message });
  }
});

superAdminRoutes.post('/api/super-admin/notifications/broadcast', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const { title, message, targetEmail } = await parseJsonBody<{
    title?: string;
    message?: string;
    targetEmail?: string;
  }>(c);
  if (!title?.trim() || !message?.trim()) {
    return c.json({ error: 'Broadcast title and message are required.' }, 400);
  }

  const sql = c.get('sql');
  const users = await dbListUsers(sql);
  const recipients = users.filter((u) => {
    if (u.role === 'SUPER_ADMIN') return false;
    if (targetEmail?.trim()) return u.email === targetEmail.trim().toLowerCase();
    return u.isActive && u.accountStatus !== 'terminated';
  });

  const nowIso = new Date().toISOString();
  let count = 0;
  for (const u of recipients) {
    await dbSaveNotification(sql, {
      id: `bcast_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: u.id,
      release_id: 'platform_broadcast',
      notification_type: 'approved',
      title: title.trim(),
      message: message.trim(),
      release_title: 'Platform Announcement',
      artist_name: 'Naadferry Music Distribution',
      created_at: nowIso,
      expires_at: Date.now() + 7 * 86_400_000
    });
    count++;
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'PLATFORM_BROADCAST_SENT',
    entityType: 'notification',
    entityId: 'broadcast',
    details: `Broadcast "${title.trim()}" delivered to ${count} artist account(s).`,
    timestamp: nowIso
  });

  return c.json({ success: true, deliveredCount: count });
});

// ==================== 7. AUDIT LOGS & PLATFORM SETTINGS ====================

superAdminRoutes.get('/api/super-admin/audit-logs', requireSuperAdmin, async (c) => {
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const sql = c.get('sql');
  const t0 = Date.now();
  const logs = await dbListAuditLogs(sql, 500);
  const filtered = q
    ? logs.filter(
        (l) =>
          String(l.actorEmail || '').toLowerCase().includes(q) ||
          String(l.action || '').toLowerCase().includes(q) ||
          String(l.details || '').toLowerCase().includes(q) ||
          String(l.entityId || '').toLowerCase().includes(q)
      )
    : logs;

  return c.json({
    dataUnavailable: false,
    logs: filtered.slice(0, 300),
    total: filtered.length,
    _integrity: {
      dataSource: 'postgresql-live',
      connectionStatus: 'connected',
      lastSyncedAt: new Date().toISOString(),
      latencyMs: Date.now() - t0
    }
  });
});

superAdminRoutes.get('/api/super-admin/settings', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [settings, overrides] = await Promise.all([
    dbGetPlatformSettings(sql),
    dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')
  ]);
  const safeSettings: any = { ...settings };
  const twoFactorConfigured = Boolean(settings.adminTotpPinHash);
  delete safeSettings.adminTotpPinHash;

  return c.json({
    settings: { ...safeSettings, twoFactorConfigured },
    plans: Object.values(buildPlanCatalog(overrides || undefined)),
    internationalPlans: Object.values(buildInternationalPlanCatalog(overrides || undefined)),
    emailConfig: getSafeEmailDiagnostics(c.env),
    gatewayConfig: {
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
      webhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      mode: c.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test',
      paypal: getPayPalSafeDiagnostics(c.env)
    }
  });
});

superAdminRoutes.put('/api/super-admin/settings', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<Record<string, any>>(c);
  const current = await dbGetPlatformSettings(sql);

  const patch = { ...(body.settings || body || {}) };
  delete patch.adminTotpPinHash;
  delete patch.twoFactorConfigured;

  const updated = mergeDeep(current, patch);
  if (typeof body.newAdminTwoFactorPin === 'string' && body.newAdminTwoFactorPin.trim().length >= 4) {
    updated.adminTotpPinHash = await hashPassword(body.newAdminTwoFactorPin.trim());
    updated.adminTwoFactorEnabled = true;
  }

  await dbSavePlatformSetting(sql, 'platform_settings', updated);

  const normalizedOverrides: Record<string, any> =
    body.planOverrides && typeof body.planOverrides === 'object' ? { ...body.planOverrides } : {};
  if (Array.isArray(body.planUpdates)) {
    for (const item of body.planUpdates) {
      if (item && typeof item.id === 'string' && item.id.trim()) {
        const entry: Record<string, any> = { ...(normalizedOverrides[item.id] || {}) };
        if (typeof item.priceINR === 'number' && Number.isFinite(item.priceINR) && item.priceINR >= 0) entry.priceINR = item.priceINR;
        if (typeof item.priceUSD === 'number' && Number.isFinite(item.priceUSD) && item.priceUSD >= 0) entry.priceUSD = item.priceUSD;
        if (typeof item.enabled === 'boolean') entry.enabled = item.enabled;
        if (typeof item.validityDays === 'number' && Number.isFinite(item.validityDays) && item.validityDays > 0) entry.validityDays = item.validityDays;
        if (typeof item.name === 'string' && item.name.trim()) entry.name = item.name.trim();
        normalizedOverrides[item.id] = entry;
      }
    }
  }

  if (Object.keys(normalizedOverrides).length > 0) {
    const existingOverrides = (await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')) || {};
    const beforeCatalog = buildCombinedPlanCatalog(existingOverrides);
    const mergedOverrides = mergeDeep(existingOverrides, normalizedOverrides);
    await dbSavePlatformSetting(sql, 'plan_catalog_overrides', mergedOverrides);

    // Log every administrative pricing change immutably with admin ID & timestamp
    const nowIso = new Date().toISOString();
    for (const [planId, ov] of Object.entries(normalizedOverrides)) {
      const prev = beforeCatalog[planId];
      if (!prev || !ov || typeof ov !== 'object') continue;
      const isIntl = prev.region === 'INTERNATIONAL';
      const prevPrice = isIntl ? Number(prev.priceUSD ?? 0) : Number(prev.priceINR ?? 0);
      const nextPrice = isIntl
        ? (typeof ov.priceUSD === 'number' ? ov.priceUSD : prevPrice)
        : (typeof ov.priceINR === 'number' ? ov.priceINR : prevPrice);
      const nextEnabled = typeof ov.enabled === 'boolean' ? ov.enabled : prev.enabled;
      if (prevPrice !== nextPrice || prev.enabled !== nextEnabled) {
        await dbSavePricingAuditLog(sql, {
          id: `paud_${Date.now()}_${randomHex(3)}`,
          adminId: admin.id,
          adminEmail: admin.email,
          region: isIntl ? 'INTERNATIONAL' : 'INDIA',
          planId,
          currency: isIntl ? 'USD' : 'INR',
          previousPrice: prevPrice,
          newPrice: nextPrice,
          previousEnabled: prev.enabled,
          newEnabled: nextEnabled,
          reason: String(body.reason || 'Updated via Super Admin Settings'),
          createdAt: nowIso
        }).catch(() => {});
      }
    }
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'PLATFORM_SETTINGS_UPDATED',
    entityType: 'settings',
    entityId: 'platform_settings',
    details: `Super Admin updated platform settings / service controls.`,
    timestamp: new Date().toISOString()
  });

  const safeUpdated: any = { ...updated };
  const twoFactorConfigured = Boolean(updated.adminTotpPinHash);
  delete safeUpdated.adminTotpPinHash;
  const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');

  return c.json({
    success: true,
    settings: { ...safeUpdated, twoFactorConfigured },
    plans: Object.values(buildPlanCatalog(overrides || undefined)),
    internationalPlans: Object.values(buildInternationalPlanCatalog(overrides || undefined))
  });
});

// ==================== 8. OWNER APPROVAL WORKFLOW ====================

function formatApprovalDto(a: any) {
  const p = a.payload || {};
  return {
    id: a.id,
    actionType: a.type,
    type: a.type,
    targetType: a.entityType,
    entityType: a.entityType,
    targetId: a.entityId,
    entityId: a.entityId,
    title: a.title,
    explanation: a.description,
    description: a.description,
    consequences: p._consequences || 'Applies administrative change upon Owner confirmation.',
    proposedChanges: p._proposedChanges || p,
    payload: p,
    requestedBy: a.requestedBy,
    status: a.status === 'PENDING' ? 'PENDING_OWNER_APPROVAL' : a.status,
    decidedBy: a.decidedBy,
    decisionReason: a.decisionReason,
    createdAt: a.createdAt,
    decidedAt: a.decidedAt
  };
}

superAdminRoutes.get('/api/super-admin/approvals', requireSuperAdmin, async (c) => {
  const rows = await dbListApprovalRequests(c.get('sql'));
  const approvals = rows.map(formatApprovalDto);
  return c.json({
    approvals,
    pendingCount: approvals.filter((a) => a.status === 'PENDING_OWNER_APPROVAL').length
  });
});

superAdminRoutes.post('/api/super-admin/approvals/propose', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const body = await parseJsonBody<Record<string, any>>(c);
  const actionType = String(body.actionType || body.type || '').trim();
  const targetType = String(body.targetType || body.entityType || 'platform').trim();
  const targetId = String(body.targetId || body.entityId || '').trim();
  const title = String(body.title || '').trim();
  const explanation = String(body.explanation || body.description || '').trim();

  if (!actionType || !ALLOWED_APPROVAL_ACTIONS.has(actionType)) {
    return c.json({ error: 'Invalid or unsupported approval actionType.' }, 400);
  }
  if (!title || !explanation) {
    return c.json({ error: 'Proposal title and explanation are required.' }, 400);
  }

  const sql = c.get('sql');
  const payloadObj = {
    ...(body.payload || {}),
    ...(body.proposedChanges ? { _proposedChanges: body.proposedChanges } : {}),
    ...(body.consequences ? { _consequences: body.consequences } : {})
  };
  const record = {
    id: `apr_${Date.now()}_${randomHex(3)}`,
    type: actionType,
    entityType: targetType,
    entityId: targetId || 'platform',
    title,
    description: explanation,
    payload: payloadObj,
    riskLevel: actionType.includes('TERMINATE') || actionType.includes('REFUND') || actionType.includes('REVOKE') ? 'HIGH' : 'MEDIUM',
    requestedBy: admin.email,
    status: 'PENDING_OWNER_APPROVAL',
    createdAt: new Date().toISOString()
  };

  await dbSaveApprovalRequest(sql, record);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'OWNER_APPROVAL_PROPOSED',
    entityType: targetType,
    entityId: record.entityId,
    details: `Proposed "${title}" (${actionType}) — awaiting explicit owner confirmation.`,
    timestamp: record.createdAt
  });

  return c.json({ success: true, approval: formatApprovalDto(record) });
});

async function executeArtistProfileDecision(params: {
  sql: SqlDriver;
  env: WorkerEnv;
  fetcher: typeof fetch;
  userId: string;
  decision: string;
  reason?: string;
  notes?: string;
  actorEmail: string;
}): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
  const { sql, env, fetcher, userId, decision, reason, notes, actorEmail } = params;
  const user = await dbGetUserById(sql, userId);
  if (!user) return { ok: false, status: 404, error: 'Artist account not found.' };

  const submission = await dbGetArtistProfileSubmission(sql, userId);
  const profileData = submission?.profileData || user.artistProfile || {};
  const completion = computeArtistProfileCompletion(profileData);
  const nowIso = new Date().toISOString();

  let newStatus: 'PROFILE_APPROVED' | 'REJECTED' | 'CHANGES_REQUIRED' | 'UNDER_REVIEW' = 'UNDER_REVIEW';
  if (decision === 'approve') {
    if (!completion.isComplete || completion.percent < 100) {
      return {
        ok: false,
        status: 400,
        error: `Cannot approve an incomplete Artist Profile (${completion.percent}% complete). Missing: ${completion.missingFields.join(', ')}.`
      };
    }
    // Stage 1 approval moves the account to PROFILE_APPROVED (Agreement Pending).
    // Final account activation (APPROVED) and First-10 promo allocation happen ONLY after signed agreement approval.
    newStatus = 'PROFILE_APPROVED';
  } else if (decision === 'reject') {
    if (!reason?.trim()) return { ok: false, status: 400, error: 'A rejection reason is required.' };
    newStatus = 'REJECTED';
  } else if (decision === 'request_changes') {
    if (!reason?.trim()) return { ok: false, status: 400, error: 'Feedback explaining required changes is required.' };
    newStatus = 'CHANGES_REQUIRED';
  }

  user.artistProfile = profileData as any;
  user.artistProfileStatus = newStatus as any;
  if (newStatus === 'PROFILE_APPROVED' && typeof (profileData as any)?.country === 'string' && (profileData as any).country.trim()) {
    user.country = (profileData as any).country.trim();
  }
  await dbUpsertUser(sql, user);

  await dbSaveArtistProfileSubmission(sql, {
    id: submission?.id || `ap_${user.id}`,
    userId: user.id,
    userEmail: user.email,
    status: newStatus,
    completionPercent: completion.percent,
    profileData,
    reviewNotes: notes?.trim() || reason?.trim(),
    rejectionReason: newStatus === 'REJECTED' || newStatus === 'CHANGES_REQUIRED' ? reason?.trim() : undefined,
    reviewedBy: actorEmail,
    submittedAt: submission?.submittedAt || nowIso,
    reviewedAt: nowIso
  });

  const promoClaimed: any = null;
  if (newStatus === 'PROFILE_APPROVED') {
    await dbSaveNotification(sql, {
      id: `prof_ok_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: user.id,
      release_id: 'artist_profile',
      notification_type: 'approved',
      title: 'Your Profile Has Been Approved!',
      message:
        'Before activating your Naadferry account, you must download, read, sign and upload your official Distribution Agreement.',
      release_title: 'Stage 1 Profile Approval — Agreement Required',
      artist_name: (profileData as any).displayName || (profileData as any).stageName || user.fullName,
      created_at: nowIso,
      expires_at: Date.now() + 14 * 86_400_000
    });

    await sendArtistNotificationEmail(
      env,
      sql,
      {
        email: user.email,
        subject: 'Naadferry Music Distribution: Your Profile Has Been Approved — Agreement Required',
        title: 'Your Profile Has Been Approved!',
        body: `Congratulations ${user.fullName}! Your Naadferry profile passed Stage 1 review. Before activating your Naadferry account, please sign in, download your official Distribution Agreement, read and sign it, and upload the signed PDF for final approval.`,
        purpose: 'profile_stage1_approved'
      },
      fetcher
    );
  } else if (newStatus === 'REJECTED' || newStatus === 'CHANGES_REQUIRED') {
    const isRej = newStatus === 'REJECTED';
    await dbSaveNotification(sql, {
      id: `prof_rev_${Date.now()}_${randomHex(3)}`,
      recipient_user_id: user.id,
      release_id: 'artist_profile',
      notification_type: isRej ? 'rejected' : 'changes_requested',
      title: isRej ? 'Artist Profile Not Approved' : 'Artist Profile Needs Updates',
      message: reason?.trim() || 'Please review your artist profile details and resubmit.',
      admin_reason: reason?.trim(),
      release_title: 'Artist Profile Verification',
      artist_name: (profileData as any).stageName || user.fullName,
      created_at: nowIso,
      expires_at: Date.now() + 7 * 86_400_000
    });
    await sendArtistNotificationEmail(
      env,
      sql,
      {
        email: user.email,
        subject: isRej ? 'Naadferry Music Distribution: Artist Profile Rejected' : 'Naadferry Music Distribution: Profile Changes Requested',
        title: isRej ? 'Artist Profile Not Approved' : 'Updates Needed on Your Artist Profile',
        body: `Reason: ${reason?.trim() || 'Updates required.'}`,
        purpose: isRej ? 'profile_rejected' : 'profile_changes_requested'
      },
      fetcher
    );
  }

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail,
    actorRole: 'SUPER_ADMIN',
    action: `ARTIST_PROFILE_${newStatus}`,
    entityType: 'ArtistProfile',
    entityId: user.id,
    details: `${actorEmail} marked artist profile ${user.email} -> ${newStatus}${promoClaimed ? ` (Promo Slot #${promoClaimed.slotNumber})` : ''}`,
    timestamp: nowIso
  });

  return {
    ok: true,
    status: 200,
    data: {
      success: true,
      status: newStatus,
      promoAllocation: promoClaimed
    }
  };
}

superAdminRoutes.post('/api/super-admin/approvals/:id/execute', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const proposal = await dbGetApprovalRequestById(sql, c.req.param('id'));
  if (!proposal) return c.json({ error: 'Approval proposal not found.' }, 404);
  if (proposal.status !== 'PENDING' && proposal.status !== 'PENDING_OWNER_APPROVAL') {
    return c.json({ error: `Proposal already processed with status: ${proposal.status}` }, 400);
  }

  const { ownerConfirmed, reasonOverride } = await parseJsonBody<{ ownerConfirmed?: boolean; reasonOverride?: string }>(c);
  if (ownerConfirmed !== true) {
    return c.json(
      { error: 'Explicit Owner confirmation (ownerConfirmed: true) is strictly required before executing any approved action.' },
      400
    );
  }

  const payload = { ...(proposal.payload || {}), reason: reasonOverride || proposal.payload?.reason };
  const actionType = proposal.type;
  const targetId = proposal.entityId;
  let executionResult: any = {};

  try {
    if (actionType === 'KYC_APPROVE' || actionType === 'KYC_REJECT' || actionType === 'KYC_REQUEST_REUPLOAD') {
      const target = (await dbGetUserById(sql, targetId)) || (await dbGetUserByEmail(sql, targetId));
      if (!target || !target.kyc) throw new Error('Target user or KYC submission not found.');
      const reason = String(payload.reason || '').trim();
      if (actionType !== 'KYC_APPROVE' && !reason) {
        throw new Error('A clear reason is required to reject or request KYC re-upload.');
      }
      target.kyc.reviewedAt = new Date().toISOString();
      target.kyc.reviewedBy = admin.email;
      if (actionType === 'KYC_APPROVE') {
        target.kyc.status = 'Approved';
        target.kyc.servicesUnlocked = true;
        target.kyc.rejectionReason = undefined;
      } else if (actionType === 'KYC_REJECT') {
        target.kyc.status = 'Rejected';
        target.kyc.servicesUnlocked = false;
        target.kyc.rejectionReason = reason;
      } else {
        target.kyc.status = 'Reupload Required';
        target.kyc.servicesUnlocked = false;
        target.kyc.rejectionReason = reason;
      }
      await dbUpsertUser(sql, target);
      executionResult = { userId: target.id, kycStatus: target.kyc.status };
    } else if (
      actionType === 'RELEASE_APPROVE' ||
      actionType === 'RELEASE_REJECT' ||
      actionType === 'RELEASE_REQUEST_CORRECTIONS' ||
      actionType === 'RELEASE_PUBLISH'
    ) {
      const dashboards = await dbListDashboards(sql);
      let foundRow: { userId: string; data: UserDashboardData } | null = null;
      let rel: any = null;
      for (const row of dashboards) {
        const match = (row.data?.releases || []).find((r) => r.id === targetId);
        if (match) {
          foundRow = row;
          rel = match;
          break;
        }
      }
      if (!foundRow || !rel) throw new Error('Target release not found.');
      if (foundRow.userId === admin.id) {
        throw new Error('Administrators cannot approve, reject, or review their own releases.');
      }
      const reason = String(payload.reason || '').trim();
      if ((actionType === 'RELEASE_REJECT' || actionType === 'RELEASE_REQUEST_CORRECTIONS') && !reason) {
        throw new Error('A clear reason is required when rejecting or requesting corrections.');
      }
      rel.lastReviewedAt = new Date().toISOString();
      rel.reviewedByEmail = admin.email;
      if (actionType === 'RELEASE_APPROVE') {
        rel.status = 'Approved';
        rel.adminRejectReason = undefined;
        rel.adminChangesRequired = undefined;
      } else if (actionType === 'RELEASE_PUBLISH') {
        rel.status = 'Distributed';
        rel.distributedAt = new Date().toISOString();
        rel.publishedAt = rel.distributedAt;
      } else if (actionType === 'RELEASE_REJECT') {
        rel.status = 'Rejected';
        rel.adminRejectReason = reason;
        const sub = foundRow.data.subscription;
        if (sub && sub.consumedReleaseId === rel.id) {
          const otherActive = (foundRow.data.releases || []).some(
            (r) => r.id !== rel.id && r.status !== 'Draft' && r.status !== 'Rejected' && (!r.subscriptionOrderId || r.subscriptionOrderId === sub.orderId)
          );
          if (!otherActive) {
            sub.oneTimeUsed = false;
            sub.oneTimeUsedAt = undefined;
            sub.consumedReleaseId = undefined;
          }
        }
      } else {
        rel.status = 'Changes Requested';
        rel.adminChangesRequired = reason;
      }
      await dbSaveDashboard(sql, foundRow.userId, foundRow.data);
      await dbSaveNotification(sql, {
        id: `notif_${Date.now()}_${randomHex(3)}`,
        recipient_user_id: foundRow.userId,
        release_id: rel.id,
        notification_type: rel.status === 'Rejected' ? 'rejected' : rel.status === 'Changes Requested' ? 'changes_requested' : 'approved',
        title: `Release ${rel.status}`,
        message: `Your release "${rel.title}" is now ${rel.status}.`,
        admin_reason: reason,
        release_title: rel.title,
        artist_name: rel.artist,
        created_at: new Date().toISOString(),
        expires_at: Date.now() + 48 * 3600_000
      });
      executionResult = { releaseId: rel.id, status: rel.status };
    } else if (actionType === 'RELEASE_METADATA_UPDATE') {
      const dashboards = await dbListDashboards(sql);
      let foundRow: { userId: string; data: UserDashboardData } | null = null;
      let rel: any = null;
      for (const row of dashboards) {
        const match = (row.data?.releases || []).find((r) => r.id === targetId);
        if (match) {
          foundRow = row;
          rel = match;
          break;
        }
      }
      if (!foundRow || !rel) throw new Error('Target release not found.');
      const fields = payload.metadata || {};
      const allowedKeys = ['title', 'artist', 'label', 'type', 'upc', 'language', 'primaryGenre', 'releaseDate'];
      const changed: string[] = [];
      for (const key of allowedKeys) {
        if (typeof fields[key] === 'string' && fields[key].trim() !== '' && fields[key] !== rel[key]) {
          changed.push(`${key}: "${rel[key] || ''}" -> "${fields[key].trim()}"`);
          rel[key] = fields[key].trim();
        }
      }
      if (typeof fields.primaryIsrc === 'string' && Array.isArray(rel.tracks) && rel.tracks[0]) {
        if (fields.primaryIsrc.trim() !== (rel.tracks[0].isrc || '')) {
          changed.push(`primaryIsrc: "${rel.tracks[0].isrc || ''}" -> "${fields.primaryIsrc.trim()}"`);
          rel.tracks[0].isrc = fields.primaryIsrc.trim();
        }
      }
      rel.lastReviewedAt = new Date().toISOString();
      await dbSaveDashboard(sql, foundRow.userId, foundRow.data);
      executionResult = { releaseId: rel.id, updatedFields: changed };
    } else if (actionType === 'USER_SUSPEND' || actionType === 'USER_TERMINATE' || actionType === 'USER_REACTIVATE') {
      const target = (await dbGetUserById(sql, targetId)) || (await dbGetUserByEmail(sql, targetId));
      if (!target) throw new Error('Target user not found.');
      if (target.role === 'SUPER_ADMIN') throw new Error('Super Admin account cannot be modified.');
      if (actionType === 'USER_SUSPEND') {
        target.accountStatus = 'suspended';
        target.statusReason = String(payload.reason || 'Suspended by Owner Approval');
        await dbDeleteUserSessions(sql, target.id);
      } else if (actionType === 'USER_TERMINATE') {
        target.accountStatus = 'terminated';
        target.statusReason = String(payload.reason || 'Terminated by Owner Approval');
        await dbDeleteUserSessions(sql, target.id);
      } else {
        target.accountStatus = 'active';
        target.statusReason = String(payload.reason || 'Reactivated by Owner Approval');
      }
      await dbUpsertUser(sql, target);
      executionResult = { userId: target.id, accountStatus: target.accountStatus };
    } else if (actionType === 'SUBSCRIPTION_MANAGE') {
      const target = (await dbGetUserById(sql, targetId)) || (await dbGetUserByEmail(sql, targetId));
      if (!target) throw new Error('Target artist account not found.');
      const dash = await dbGetDashboard(sql, target);
      const operation = String(payload.operation || 'activate');
      const now = new Date();
      if (operation === 'cancel') {
        if (!dash.subscription) throw new Error('User has no subscription record to cancel.');
        dash.subscription.status = 'cancelled';
        dash.subscription.autoRenew = false;
        dash.subscription.cancelledAt = now.toISOString();
        dash.subscription.revocationReason = String(payload.reason || 'Cancelled by Super Admin').trim();
        dash.subscription.daysRemaining = 0;
        await dbSaveDashboard(sql, target.id, dash);
        executionResult = { userId: target.id, status: 'cancelled' };
      } else {
        const overrides = await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides');
        const catalog = buildPlanCatalog(overrides || undefined);
        const plan = catalog[String(payload.planId || '')];
        if (!plan) throw new Error('Valid planId is required.');
        const days = Number(payload.validityDays) || plan.validityDays || 30;
        const expiresAtIso = new Date(now.getTime() + days * 86_400_000).toISOString();
        dash.planId = plan.id;
        target.selectedPlanId = plan.id;
        dash.subscription = {
          status: 'active',
          planId: plan.id,
          planName: plan.name,
          billingFrequency: plan.type,
          startedAt: now.toISOString(),
          expiresAt: expiresAtIso,
          renewsAt: expiresAtIso.split('T')[0],
          orderId: `GRANT-${Date.now().toString().slice(-6)}`,
          amount: 0,
          autoRenew: false,
          paymentStatus: 'Owner Approved Grant',
          daysRemaining: days,
          oneTimeUsed: false,
          oneTimeUsedAt: undefined,
          consumedReleaseId: undefined
        };
        await dbUpsertUser(sql, target);
        await dbSaveDashboard(sql, target.id, dash);
        executionResult = { userId: target.id, planId: plan.id, expiresAt: expiresAtIso };
      }
    } else if (actionType === 'PAYMENT_REFUND') {
      const order = await dbGetOrderById(sql, targetId);
      if (!order || order.status !== 'paid') throw new Error('Paid order not found.');
      order.status = 'refunded';
      order.refundedAt = new Date().toISOString();
      order.refundReason = String(payload.reason || 'Refund approved by Owner').trim();
      await dbSaveOrder(sql, order);
      executionResult = { orderId: order.orderId, status: 'refunded' };
    } else if (actionType === 'PROFILE_APPROVE' || actionType === 'PROFILE_REJECT' || actionType === 'PROFILE_REQUEST_CHANGES') {
      const dec = actionType === 'PROFILE_APPROVE' ? 'approve' : actionType === 'PROFILE_REJECT' ? 'reject' : 'request_changes';
      const profRes = await executeArtistProfileDecision({
        sql,
        env: c.env,
        fetcher: c.get('fetcher'),
        userId: targetId,
        decision: dec,
        reason: payload.reason,
        notes: payload.notes,
        actorEmail: admin.email
      });
      if (!profRes.ok) throw new Error(profRes.error || 'Profile update failed.');
      executionResult = profRes.data;
    } else if (actionType === 'PROMO_REVOKE') {
      const reason = String(payload.reason || 'Revoked by Owner Approval').trim();
      const alloc = await dbRevokePromoSlot(sql, targetId, admin.email, reason);
      const user = await dbGetUserById(sql, targetId);
      if (user) {
        const dash = await dbGetDashboard(sql, user);
        if (dash.subscription?.isPromotional || dash.subscription?.planId === 'promo-first-10-monthly') {
          dash.subscription.status = 'revoked';
          dash.subscription.revokedAt = new Date().toISOString();
          dash.subscription.revocationReason = reason;
          await dbSaveDashboard(sql, user.id, dash);
        }
      }
      executionResult = { userId: targetId, revoked: Boolean(alloc), allocation: alloc };
    } else if (actionType === 'PAYOUT_COMPLETE' || actionType === 'PAYOUT_REJECT') {
      const payouts = await dbGetPayoutRequests(sql);
      const payout = payouts.find((p) => p.id === targetId);
      if (!payout) throw new Error('Payout request not found.');
      if (payout.status !== 'Pending' && payout.status !== 'Processing') {
        throw new Error(`Payout already finalized as ${payout.status}.`);
      }
      const isComplete = actionType === 'PAYOUT_COMPLETE';
      payout.status = isComplete ? 'Completed' : 'Rejected';
      payout.processedBy = admin.email;
      payout.processedAt = new Date().toISOString();
      if (payload.reason) payout.notes = String(payload.reason).trim();
      await dbSavePayoutRequest(sql, payout);

      const userLedger = await dbGetLedgerEntries(sql, payout.userId);
      const pendingEntry = userLedger.find(
        (e) =>
          e.id === `led_po_${payout.id}` ||
          (e.referenceId === payout.reference && String(e.entryType || '').toUpperCase() === 'PAYOUT_PENDING')
      );
      await dbSaveLedgerEntry(sql, {
        id: pendingEntry?.id || `led_po_${payout.id}`,
        userId: payout.userId,
        entryType: isComplete ? 'PAYOUT_SETTLED' : 'PAYOUT_REJECTED',
        amountINR: payout.amountINR,
        status: isComplete ? 'CLEARED' : 'REJECTED',
        referenceId: payout.reference,
        description: isComplete
          ? `Settled payout ${payout.reference}`
          : `Rejected payout ${payout.reference}${payout.notes ? ` - ${payout.notes}` : ''}`,
        source: 'payout_settlement',
        createdBy: admin.email
      });

      const artist = await dbGetUserById(sql, payout.userId);
      if (artist) {
        const updatedSummary = await computeRealFinancialSummary(sql, payout.userId);
        if (!updatedSummary.dataUnavailable) {
          const dash = await dbGetDashboard(sql, artist);
          dash.balance = updatedSummary.clearedBalance;
          dash.lastPayout = updatedSummary.lastPayout;
          dash.transactions = updatedSummary.transactions;
          await dbSaveDashboard(sql, artist.id, dash);
        }
      }
      executionResult = { payoutId: payout.id, status: payout.status };
    } else if (actionType === 'SETTINGS_UPDATE') {
      const current = await dbGetPlatformSettings(sql);
      const updated = mergeDeep(current, payload.settings || {});
      await dbSavePlatformSetting(sql, 'platform_settings', updated);
      executionResult = { updated: true };
    } else if (actionType === 'AI_SETTINGS_UPDATE') {
      const current = await dbGetAiSettings(sql);
      const updated = { ...current, ...(payload.settings || {}) };
      await dbSavePlatformSetting(sql, 'ai_service_settings', updated);
      executionResult = { updated: true };
    }

    proposal.status = 'EXECUTED';
    proposal.decidedBy = admin.email;
    proposal.decisionReason = payload.reason || 'Approved by Owner';
    proposal.decidedAt = new Date().toISOString();
    await dbSaveApprovalRequest(sql, proposal);

    await dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'OWNER_APPROVAL_EXECUTED',
      entityType: proposal.entityType,
      entityId: proposal.entityId,
      details: `Executed owner-approved proposal "${proposal.title}" (${proposal.id}). Result: ${JSON.stringify(executionResult)}`,
      timestamp: new Date().toISOString()
    });

    return c.json({ success: true, approval: formatApprovalDto(proposal), executionResult });
  } catch (err: any) {
    return c.json({ error: err?.message || 'Execution failed.' }, 400);
  }
});

superAdminRoutes.post('/api/super-admin/approvals/:id/dismiss', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const proposal = await dbGetApprovalRequestById(sql, c.req.param('id'));
  if (!proposal) return c.json({ error: 'Approval proposal not found.' }, 404);

  proposal.status = 'DISMISSED';
  proposal.decidedBy = admin.email;
  proposal.decidedAt = new Date().toISOString();
  await dbSaveApprovalRequest(sql, proposal);

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'OWNER_APPROVAL_DISMISSED',
    entityType: proposal.entityType,
    entityId: proposal.entityId,
    details: `Dismissed proposed action "${proposal.title}" (${proposal.id}).`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, approval: formatApprovalDto(proposal) });
});

// ==================== 9. RUDRA AI EXECUTIVE ASSISTANT & USAGE ====================

superAdminRoutes.post('/api/super-admin/ai-assistant/chat', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const { message, activeTab, activeSubmenu, history } = await parseJsonBody<{
    message?: string;
    activeTab?: string;
    activeSubmenu?: string;
    history?: Array<{ role?: string; content?: string }>;
  }>(c);
  if (!message || !String(message).trim()) {
    return c.json({ error: 'Message is required.' }, 400);
  }

  const autoCfg = await loadAiAutomationSettings(sql);
  const master = isAiMasterActive(autoCfg);
  if (!master.allowed) {
    await appendAutomationLog(sql, {
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      permissionKey: 'aiBehaviour.aiMasterPaused',
      action: 'AI_ASSISTANT_CHAT_BLOCKED',
      targetType: 'ai_assistant',
      targetId: 'rudra_chat',
      status: 'BLOCKED',
      details: master.reason || 'AI Engine paused by Super Admin.'
    });
    return c.json({ error: master.reason }, 403);
  }

  const sessionId = `sa_${admin.id}_${new Date().toISOString().slice(0, 10)}`;
  await recordAiChatTurn(sql, autoCfg, {
    sessionId,
    actorEmail: admin.email,
    role: 'user',
    content: String(message).trim(),
    activeTab,
    activeSubmenu
  });

  const snapshot = await loadLiveSnapshot(sql, { includeTest: false, includeAi: true });
  const intelligence = await buildPlatformIntelligence(c.env, sql, snapshot);
  const paidRevenue = snapshot.paidOrders.reduce((s, o) => s + Number(o.amount || 0), 0);
  const activeModel = autoCfg.aiBehaviour.activeModel || 'gemini-3.5-flash-lite';

  if (!c.env.GEMINI_API_KEY?.trim()) {
    const reply = [
      `Namaste! Main Rudra hoon (Rudra AI — Intelligent Music Distribution Assistant). GEMINI_API_KEY is not configured, so here is a live Neon PostgreSQL summary:`,
      `• Users: ${snapshot.users.length} | Releases: ${snapshot.releases.length} | Verified Paid Revenue: ₹${paidRevenue.toLocaleString('en-IN')}`,
      `• Immediate Attention: ${intelligence.immediateAttention.length ? intelligence.immediateAttention.join(' | ') : 'None'}`,
      `• Next Recommended Step: ${intelligence.nextSteps[0]?.title} — ${intelligence.nextSteps[0]?.recommendedSolution}`
    ].join('\n\n');

    await recordAiChatTurn(sql, autoCfg, {
      sessionId,
      actorEmail: admin.email,
      role: 'assistant',
      content: reply,
      activeTab,
      activeSubmenu,
      model: activeModel,
      aiStatus: 'NOT_CONFIGURED'
    });

    return c.json({
      reply,
      aiStatus: 'NOT_CONFIGURED',
      model: activeModel,
      suggestedActions: intelligence.nextSteps.slice(0, 3).map((n) => ({
        title: n.title,
        actionType: n.suggestedActionType,
        targetId: n.targetId,
        severity: n.severity,
        explanation: n.technicalExplanation
      })),
      dataSource: snapshot.dataSource
    });
  }

  const contextSummary = {
    dataSource: snapshot.dataSource,
    usersCount: autoCfg.userPermissions.allowAiUserDataAccess ? snapshot.users.length : 'RESTRICTED',
    releasesCount: snapshot.releases.length,
    pendingReleases: snapshot.releases.filter((r) => r.status === 'Submitted' || r.status === 'Under Review').length,
    paidOrdersCount: snapshot.paidOrders.length,
    paidRevenueINR: paidRevenue,
    immediateAttention: intelligence.immediateAttention,
    nextSteps: intelligence.nextSteps.slice(0, 5)
  };

  const recentHistory = Array.isArray(history)
    ? history.slice(-6).map((h) => `${h.role === 'user' ? 'Super Admin' : 'Rudra AI'}: ${String(h.content || '').slice(0, 400)}`).join('\n')
    : '';

  try {
    const aiRes = await callGeminiJson(
      c.env,
      sql,
      {
        model: activeModel,
        feature: 'executive_assistant',
        actorEmail: admin.email,
        systemInstruction:
          'You are Rudra AI inside Naadferry Music Distribution Command Center. Cite ONLY numbers from LIVE_CONTEXT. Never claim you executed any state change without Owner confirmation.',
        prompt: `LIVE_CONTEXT:\n${JSON.stringify(contextSummary, null, 2)}\n${recentHistory ? `\nRECENT:\n${recentHistory}\n` : ''}\nSUPER_ADMIN_MESSAGE: ${message.trim()}`
      },
      c.get('fetcher')
    );

    const reply = aiRes.text || 'No response generated.';
    await recordAiChatTurn(sql, autoCfg, {
      sessionId,
      actorEmail: admin.email,
      role: 'assistant',
      content: reply,
      activeTab,
      activeSubmenu,
      model: aiRes.model,
      aiStatus: 'CONNECTED'
    });

    return c.json({
      reply,
      aiStatus: 'CONNECTED',
      model: aiRes.model,
      usage: { totalTokens: aiRes.tokens || 0 },
      suggestedActions: intelligence.nextSteps
        .filter((n) => n.ownerApprovalRequired && n.suggestedActionType)
        .slice(0, 3)
        .map((n) => ({
          title: n.title,
          actionType: n.suggestedActionType,
          targetId: n.targetId,
          severity: n.severity,
          explanation: n.technicalExplanation
        })),
      dataSource: snapshot.dataSource
    });
  } catch (err: any) {
    return c.json({
      reply: `Gemini AI request failed (${err?.message || 'API error'}). Live DB snapshot: ${snapshot.users.length} artists, ${snapshot.releases.length} releases, ₹${paidRevenue.toLocaleString('en-IN')} paid revenue.`,
      aiStatus: 'UNAVAILABLE',
      error: err?.message,
      model: activeModel,
      suggestedActions: [],
      dataSource: snapshot.dataSource
    });
  }
});

superAdminRoutes.get('/api/super-admin/ai/usage', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [stats, settings] = await Promise.all([dbGetAiUsageStats(sql), dbGetAiSettings(sql)]);
  const failedCalls = stats.logs.filter((l) => !l.success).length;
  return c.json({
    logs: stats.logs,
    summary: {
      totalCalls: stats.totalRequests,
      monthlyRequests: stats.monthlyRequests,
      successfulCalls: stats.totalRequests - failedCalls,
      failedCalls,
      totalTokens: stats.totalTokens,
      estimatedMonthlyCostUsd: stats.estimatedMonthlyCostUsd,
      activeModel: settings.geminiModel || 'gemini-3.5-flash-lite',
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim())
    }
  });
});

// ==================== 10. REPORTS, SEARCH, NOTIFICATIONS, HEALTH, DISTRIBUTION, SECURITY ====================

superAdminRoutes.get('/api/super-admin/reports', requireSuperAdmin, async (c) => {
  const actor = await getAuthenticatedUser(c);
  if (!actor) return c.json({ error: 'Unauthorized.' }, 401);

  const type = String(c.req.query('type') || 'daily').trim().toLowerCase();
  const mode = String(c.req.query('mode') || '').trim().toLowerCase();
  const isPreview = mode === 'preview' || c.req.query('preview') === 'true';
  const includeTest = c.req.query('includeTest') === 'true';
  const fromDate = c.req.query('fromDate') || undefined;
  const toDate = c.req.query('toDate') || undefined;
  const status = c.req.query('status') || undefined;

  if (!isPreview) {
    const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
    if (!formatCheck.ok) {
      return c.json({ error: formatCheck.error }, 400);
    }
  }

  try {
    const report = await generateAdminReport({
      sql: c.get('sql'),
      rawType: type,
      actorUser: actor,
      filters: { includeTest, fromDate, toDate, status }
    });

    if (isPreview) {
      return c.json({
        ok: true,
        reportType: report.reportType,
        title: report.title,
        generatedAt: report.generatedAt,
        dataSource: report.dataSource,
        windowDays: report.windowDays,
        summary: report.summary,
        headers: report.headers,
        columns: report.columns,
        rows: report.rows,
        filtersApplied: report.filtersApplied,
        catalog: SUPER_ADMIN_REPORT_CATALOG,
        missingOrUnavailable: []
      });
    }

    const formatCheck = validateExportFormat(c.req.query('format'), 'xlsx');
    if (!formatCheck.ok) {
      return c.json({ error: formatCheck.error }, 400);
    }

    return buildSpreadsheetResponse({
      format: formatCheck.format,
      filenameBase: report.filenameBase,
      sheets: report.sheets,
      meta: report.meta
    });
  } catch (err: any) {
    const statusCode = Number(err?.statusCode) || 500;
    return c.json({ error: err?.message || 'Failed to generate spreadsheet report.' }, statusCode as any);
  }
});

superAdminRoutes.get('/api/super-admin/search', requireSuperAdmin, async (c) => {
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const includeTest = c.req.query('includeTest') === 'true';
  if (!q || q.length < 2) {
    return c.json({ users: [], releases: [], orders: [], tickets: [], actions: [] });
  }

  const snapshot = await loadLiveSnapshot(c.get('sql'), { includeTest });
  const matchedUsers = snapshot.users
    .filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q))
    .slice(0, 6)
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      accountStatus: u.accountStatus || 'active',
      kycStatus: u.kyc?.status || 'Not Submitted'
    }));

  const matchedReleases = snapshot.releases
    .filter((r) => r.title.toLowerCase().includes(q) || r.artist.toLowerCase().includes(q) || (r.upc || '').toLowerCase().includes(q))
    .slice(0, 6)
    .map((r) => ({ id: r.id, title: r.title, artist: r.artist, status: r.status, upc: r.upc || '' }));

  const matchedOrders = snapshot.orders
    .filter((o) => o.orderId.toLowerCase().includes(q) || (o.paymentId || '').toLowerCase().includes(q) || o.userEmail.toLowerCase().includes(q))
    .slice(0, 6)
    .map((o) => ({ orderId: o.orderId, paymentId: o.paymentId || '', userEmail: o.userEmail, planName: o.planName, amount: o.amount, status: o.status }));

  const tickets: any[] = [];
  for (const u of snapshot.users) {
    const dash = snapshot.dashboards.get(u.id);
    for (const t of dash?.tickets || []) {
      if (t.subject.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) {
        tickets.push({ id: t.id, subject: t.subject, userEmail: u.email, status: t.status || 'Open', sourceType: 'ticket' });
      }
    }
  }

  const actions = [
    { id: 'overview', label: 'Overview / Executive Dashboard', tab: 'overview', submenu: 'executive-overview' },
    { id: 'users', label: 'User Management & Accounts', tab: 'users', submenu: 'all-users' },
    { id: 'kyc', label: 'KYC Verification Queue', tab: 'users', submenu: 'kyc-pending' },
    { id: 'releases', label: 'Music & Release Management', tab: 'releases', submenu: 'all-releases' },
    { id: 'finance', label: 'Royalty & Finance / Payouts', tab: 'finance', submenu: 'financial-overview' },
    { id: 'settings', label: 'Settings, Email & Backups', tab: 'settings', submenu: 'general-settings' }
  ].filter((a) => a.label.toLowerCase().includes(q) || a.tab.includes(q));

  return c.json({ users: matchedUsers, releases: matchedReleases, orders: matchedOrders, tickets: tickets.slice(0, 6), actions });
});

superAdminRoutes.get('/api/super-admin/notifications', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [snapshot, approvals, emailQueue] = await Promise.all([
    loadLiveSnapshot(sql, { includeTest: false }),
    dbListApprovalRequests(sql),
    dbGetEmailQueueStats(sql)
  ]);

  const items: any[] = [];
  const pendingKyc = snapshot.users.filter((u) => u.kyc?.status === 'Pending');
  if (pendingKyc.length > 0) {
    items.push({
      id: 'n_kyc_pending',
      severity: 'high',
      title: `${pendingKyc.length} KYC Verification(s) Pending`,
      detail: `${pendingKyc[0].fullName} awaiting approval`,
      tab: 'users',
      submenu: 'kyc-pending',
      timestamp: pendingKyc[0].kyc?.submittedAt || pendingKyc[0].createdAt
    });
  }
  const pendingReleases = snapshot.releases.filter((r) => r.status === 'Submitted' || r.status === 'Under Review');
  if (pendingReleases.length > 0) {
    items.push({
      id: 'n_rel_pending',
      severity: 'high',
      title: `${pendingReleases.length} Release(s) Awaiting Review`,
      detail: `Latest: "${pendingReleases[0].title}"`,
      tab: 'releases',
      submenu: 'pending-releases',
      timestamp: pendingReleases[0].submittedAt || new Date().toISOString()
    });
  }
  const pendingApprovals = approvals.filter((a) => a.status === 'PENDING' || a.status === 'PENDING_OWNER_APPROVAL');
  if (pendingApprovals.length > 0) {
    items.push({
      id: 'n_apr_pending',
      severity: 'critical',
      title: `${pendingApprovals.length} Action(s) Need Owner Approval`,
      detail: pendingApprovals[0].title,
      tab: 'security',
      submenu: 'owner-approvals',
      timestamp: pendingApprovals[0].createdAt
    });
  }
  if (emailQueue.failed > 0) {
    items.push({
      id: 'n_email_failed',
      severity: 'high',
      title: `${emailQueue.failed} Failed Email Delivery Job(s)`,
      detail: 'Check Apps Script configuration in System Health',
      tab: 'health',
      submenu: 'email-status',
      timestamp: new Date().toISOString()
    });
  }

  return c.json({ items, unreadCount: items.length });
});

superAdminRoutes.get('/api/super-admin/system-health', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const emailDiag = getSafeEmailDiagnostics(c.env);
  const t0 = Date.now();
  let dbHealthy = true;
  let dbError: string | null = null;
  try {
    await sql.query('SELECT 1');
  } catch (err: any) {
    dbHealthy = false;
    dbError = err?.message || 'Database ping failed';
  }
  const [emailQueue, aiSettings, aiAuditLogs] = await Promise.all([
    dbGetEmailQueueStats(sql).catch(() => ({ queued: 0, sent: 0, failed: 0, recent: [] })),
    dbGetAiSettings(sql),
    dbListAiAuditLogs(sql, 40)
  ]);

  return c.json({
    checkedAt: new Date().toISOString(),
    runtime: {
      nodeVersion: 'cloudflare-workers-v8',
      platform: 'cloudflare-workers',
      uptimeSeconds: 0,
      environment: c.env.NODE_ENV || 'production',
      memoryMB: { rss: 0, heapUsed: 0, heapTotal: 0 }
    },
    database: {
      mode: resolveDatabaseUrl(c.env) ? 'postgresql' : 'mock-sql',
      provider: 'neon-postgresql-serverless',
      driver: 'neon-http-serverless',
      healthy: dbHealthy,
      latencyMs: Date.now() - t0,
      pool: null,
      poolSupported: false,
      poolStatus: 'Not Available in Cloudflare Workers',
      poolReason:
        'Cloudflare Workers executes stateless Neon HTTP queries and request-scoped transactions; persistent TCP pool counters are not supported.',
      error: dbError
    },
    storage: {
      provider: getStorageProviderName(c.env),
      s3Configured: Boolean(c.env.S3_BUCKET && c.env.S3_ACCESS_KEY_ID && c.env.S3_SECRET_ACCESS_KEY)
    },
    email: {
      ...emailDiag,
      queue: emailQueue
    },
    integrations: {
      razorpayConfigured: Boolean(c.env.RAZORPAY_KEY_ID?.trim() && c.env.RAZORPAY_KEY_SECRET?.trim()),
      razorpayWebhookConfigured: Boolean(c.env.RAZORPAY_WEBHOOK_SECRET?.trim()),
      geminiConfigured: Boolean(c.env.GEMINI_API_KEY?.trim()),
      geminiModel: aiSettings.geminiModel || 'gemini-3.5-flash-lite',
      acoustIdConfigured: Boolean(c.env.ACOUSTID_API_KEY?.trim()),
      ffmpeg: { installed: false, reason: 'Native binary unavailable in Cloudflare Workers isolate' },
      chromaprint: { installed: false, reason: 'Native binary unavailable in Cloudflare Workers isolate' }
    },
    serverLogs: aiAuditLogs.slice(0, 30)
  });
});

superAdminRoutes.get('/api/super-admin/distribution', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const snapshot = await loadLiveSnapshot(c.get('sql'), { includeTest });

  const deliveries = snapshot.releases.map((r) => ({
    releaseId: r.id,
    title: r.title,
    artist: r.artist,
    ownerEmail: r.ownerEmail,
    upc: r.upc || 'Not Assigned',
    tracksCount: Array.isArray(r.tracks) ? r.tracks.length : 1,
    releaseStatus: r.status,
    deliveryState:
      r.status === 'Rejected' || r.status === 'Action Required'
        ? 'Held / Action Required'
        : ['Live', 'Published', 'Delivered', 'Distributed'].includes(r.status)
          ? 'Internal Catalog Live (External DSP Feed Not Configured)'
          : r.status === 'Approved'
            ? 'Ready for Delivery Queue'
            : 'In Review Queue',
    submittedAt: r.submittedAt || r.releaseDate || '',
    lastUpdatedAt: r.lastReviewedAt || r.distributedAt || r.submittedAt || ''
  }));

  return c.json({
    aggregatorConfigured: false,
    providers: [
      { id: 'spotify', name: 'Spotify for Artists Feed', type: 'DSP Aggregator', status: 'Not Configured', details: 'Requires DDEX partner feed credentials.' },
      { id: 'apple', name: 'Apple Music / iTunes Producer', type: 'DSP Aggregator', status: 'Not Configured', details: 'Requires Apple delivery partner credentials.' },
      { id: 'youtube-oac', name: 'YouTube Data API v3', type: 'OAuth 2.0 Channel Link', status: c.env.YOUTUBE_CLIENT_ID ? 'Configured' : 'Not Configured', details: 'YouTube OAuth 2.0 channel verification.' }
    ],
    deliveries,
    summary: {
      totalReleases: deliveries.length,
      readyForQueue: deliveries.filter((d) => d.releaseStatus === 'Approved').length,
      catalogLive: deliveries.filter((d) => ['Live', 'Published', 'Delivered', 'Distributed'].includes(d.releaseStatus)).length,
      heldOrRejected: deliveries.filter((d) => d.releaseStatus === 'Rejected' || d.releaseStatus === 'Action Required').length
    }
  });
});

superAdminRoutes.get('/api/super-admin/security-overview', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const now = Date.now();
  const [sessions, loginAttempts, users, settings] = await Promise.all([
    dbListActiveSessions(sql, now),
    dbListLoginAttempts(sql),
    dbListUsers(sql),
    dbGetPlatformSettings(sql)
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const activeAdminSessions = sessions
    .filter((s) => userMap.get(s.userId)?.role === 'SUPER_ADMIN')
    .map((s) => {
      const u = userMap.get(s.userId)!;
      return {
        tokenPrefix: s.token.slice(0, 12) + '...',
        email: u.email,
        role: u.role,
        loginAt: new Date(s.createdAt || s.expiresAt).toISOString(),
        lastActivityAt: new Date(s.lastSeenAt || s.expiresAt).toISOString(),
        twoFactorVerified: Boolean(settings.adminTwoFactorEnabled)
      };
    });

  return c.json({
    activeAdminSessions,
    totalActiveUserSessions: sessions.length,
    twoFactorEnabled: Boolean(settings.adminTwoFactorEnabled && settings.adminTotpPinHash),
    failedLogins: loginAttempts.map((a) => ({
      key: a.email,
      count: a.count,
      locked: a.lockedUntil > now,
      lockedUntil: a.lockedUntil > now ? new Date(a.lockedUntil).toISOString() : null,
      lastAttempt: a.lastAttempt ? new Date(a.lastAttempt).toISOString() : new Date().toISOString()
    })),
    rbacMatrix: [
      { role: 'SUPER_ADMIN', scope: 'Full Platform Governance', dashboardAccess: true, kycReview: true, releaseReview: true, financeAndRefunds: true, settingsAndWebsite: true },
      { role: 'admin', scope: 'Standard Catalog Admin', dashboardAccess: false, kycReview: false, releaseReview: true, financeAndRefunds: false, settingsAndWebsite: false },
      { role: 'artist / label_manager', scope: 'Creator Workspace Only', dashboardAccess: false, kycReview: false, releaseReview: false, financeAndRefunds: false, settingsAndWebsite: false }
    ]
  });
});

// ==================== 11. ARTIST ONBOARDING, PROMOTIONS, FINANCE & INFRASTRUCTURE ====================

superAdminRoutes.get('/api/super-admin/artist-profiles', requireSuperAdmin, async (c) => {
  const includeTest = c.req.query('includeTest') === 'true';
  const statusFilter = String(c.req.query('status') || 'all').toLowerCase();
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const sql = c.get('sql');

  const [users, submissions, promotions, signedAgreements] = await Promise.all([
    dbListUsers(sql),
    dbListArtistProfileSubmissions(sql),
    dbListPromotions(sql),
    dbListSignedAgreements(sql).catch(() => [])
  ]);

  const subMap = new Map(submissions.map((s) => [s.userId, s]));
  const promoMap = new Map(promotions.map((p) => [p.userId, p]));
  const latestAgreementMap = new Map<string, any>();
  for (const sa of signedAgreements) {
    if (!latestAgreementMap.has(sa.userId)) {
      latestAgreementMap.set(sa.userId, {
        id: sa.id,
        accountType: sa.accountType,
        templateVersion: sa.templateVersion,
        templateTitle: sa.templateTitle,
        originalName: sa.originalName,
        sizeBytes: sa.sizeBytes,
        status: sa.status,
        rejectionReason: sa.rejectionReason || null,
        reviewNotes: sa.reviewNotes || null,
        reviewedBy: sa.reviewedBy || null,
        submittedAt: sa.submittedAt,
        reviewedAt: sa.reviewedAt || null
      });
    }
  }
  const sevenDaysAgo = Date.now() - 7 * 86_400_000;

  const enriched = users
    .filter((u) => u.role !== 'SUPER_ADMIN')
    .filter((u) => includeTest || !isTestOrDemoUser(u))
    .map((u) => {
      const sub = subMap.get(u.id);
      const profileData: any = sub?.profileData || u.artistProfile || {};
      const completion = computeArtistProfileCompletion(profileData);
      const normStatus = normalizeProfileStatus(sub?.status || u.artistProfileStatus);
      const accountType = resolveAgreementAccountType(u, profileData);
      const displayStatus =
        normStatus === 'APPROVED'
          ? 'Fully Approved'
          : normStatus === 'PROFILE_APPROVED'
            ? 'Profile Approved – Agreement Pending'
            : normStatus === 'AGREEMENT_UNDER_REVIEW'
              ? 'Agreement Under Review'
              : normStatus === 'AGREEMENT_REJECTED'
                ? 'Agreement Rejected'
                : normStatus === 'REJECTED'
                  ? 'Profile Rejected'
                  : normStatus === 'CHANGES_REQUIRED'
                    ? 'Changes Requested'
                    : normStatus === 'PENDING_REVIEW' || normStatus === 'UNDER_REVIEW'
                      ? 'Profile Under Review'
                      : 'Incomplete';
      const isResubmission = Boolean(profileData.isResubmission || Number(profileData.resubmissionCount || 0) > 0);
      const resubmissionCount = Number(profileData.resubmissionCount || 0);
      const profileCountry = String(profileData.country || u.country || '').trim();
      const latestAgreement = latestAgreementMap.get(u.id) || null;
      return {
        userId: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        accountType,
        artistTypeLabel: accountType === 'label' ? 'Label' : 'Artist',
        country: profileCountry || u.country,
        region: resolvePricingRegion(profileCountry || u.country),
        paymentGateway: resolvePaymentGateway(profileCountry || u.country),
        isActive: u.isActive,
        emailVerified: Boolean(u.isActive),
        accountStatus: u.accountStatus || 'active',
        createdAt: u.createdAt,
        displayName: profileData.displayName || profileData.stageName || u.fullName,
        legalName: profileData.legalName || u.fullName,
        primaryGenre: profileData.musicGenre || profileData.primaryGenre || '—',
        city: profileData.city || '—',
        completionPercent: completion.percent,
        missingFields: completion.missingFields,
        profileStatus: normStatus,
        displayStatus,
        profileData,
        artistProfile: profileData,
        submittedAt: sub?.submittedAt,
        reviewedAt: sub?.reviewedAt,
        reviewedBy: sub?.reviewedBy,
        reviewNotes: sub?.reviewNotes,
        rejectionReason: sub?.rejectionReason || profileData.lastAgreementRejectionReason || profileData.lastRejectionReason,
        latestAgreement,
        isResubmission,
        resubmissionCount,
        resubmittedAt: profileData.resubmittedAt,
        promoAllocation: promoMap.get(u.id) || null
      };
    });

  const counts = {
    totalArtists: enriched.length,
    newRegistrations: enriched.filter((x) => new Date(x.createdAt).getTime() >= sevenDaysAgo).length,
    incomplete: enriched.filter((x) => x.profileStatus === 'DRAFT').length,
    pendingReview: enriched.filter((x) => x.profileStatus === 'PENDING_REVIEW' || x.profileStatus === 'UNDER_REVIEW').length,
    agreementPending: enriched.filter((x) => x.profileStatus === 'PROFILE_APPROVED').length,
    agreementUnderReview: enriched.filter((x) => x.profileStatus === 'AGREEMENT_UNDER_REVIEW').length,
    agreementRejected: enriched.filter((x) => x.profileStatus === 'AGREEMENT_REJECTED').length,
    approved: enriched.filter((x) => x.profileStatus === 'APPROVED').length,
    rejectedOrChanges: enriched.filter((x) => x.profileStatus === 'REJECTED' || x.profileStatus === 'CHANGES_REQUIRED').length
  };

  const items = enriched.filter((x) => {
    if (statusFilter === 'new' && new Date(x.createdAt).getTime() < sevenDaysAgo) return false;
    if (statusFilter === 'incomplete' && x.profileStatus !== 'DRAFT') return false;
    if (
      (statusFilter === 'pending' || statusFilter === 'profile_under_review') &&
      x.profileStatus !== 'PENDING_REVIEW' &&
      x.profileStatus !== 'UNDER_REVIEW'
    )
      return false;
    if (
      (statusFilter === 'agreement_pending' || statusFilter === 'profile_approved') &&
      x.profileStatus !== 'PROFILE_APPROVED'
    )
      return false;
    if (statusFilter === 'agreement_under_review' && x.profileStatus !== 'AGREEMENT_UNDER_REVIEW') return false;
    if (statusFilter === 'agreement_rejected' && x.profileStatus !== 'AGREEMENT_REJECTED') return false;
    if ((statusFilter === 'approved' || statusFilter === 'fully_approved') && x.profileStatus !== 'APPROVED') return false;
    if (
      (statusFilter === 'rejected' || statusFilter === 'profile_rejected') &&
      x.profileStatus !== 'REJECTED' &&
      x.profileStatus !== 'CHANGES_REQUIRED'
    )
      return false;
    if (
      q &&
      !x.displayName.toLowerCase().includes(q) &&
      !x.legalName.toLowerCase().includes(q) &&
      !x.email.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return c.json({ items, counts, dataUnavailable: false });
});

superAdminRoutes.post('/api/super-admin/artist-profiles/:userId/review', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const { decision, reason, notes } = await parseJsonBody<{ decision?: string; reason?: string; notes?: string }>(c);
  if (!decision || !['approve', 'reject', 'request_changes', 'under_review'].includes(decision)) {
    return c.json({ error: 'Invalid profile review decision.' }, 400);
  }
  const result = await executeArtistProfileDecision({
    sql: c.get('sql'),
    env: c.env,
    fetcher: c.get('fetcher'),
    userId: c.req.param('userId'),
    decision,
    reason,
    notes,
    actorEmail: admin.email
  });
  return c.json(result.ok ? result.data : { error: result.error }, result.status as any);
});

superAdminRoutes.get('/api/super-admin/promotions', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [settings, promotions, users, submissions] = await Promise.all([
    dbGetPlatformSettings(sql),
    dbListPromotions(sql),
    dbListUsers(sql),
    dbListArtistProfileSubmissions(sql)
  ]);

  const totalSlots = settings.first10PromoLimit || 10;
  const allocatedUserIds = new Set(promotions.map((p) => p.userId));
  const subMap = new Map(submissions.map((s) => [s.userId, s]));

  const approvedPromotions = promotions.map((p) => ({
    ...p,
    artistDisplayName: p.artistName,
    activatedAt: p.grantedAt
  }));

  const eligibleApplications = users
    .filter((u) => u.role !== 'SUPER_ADMIN' && !isTestOrDemoUser(u) && !allocatedUserIds.has(u.id))
    .map((u) => {
      const sub = subMap.get(u.id);
      const norm = normalizeProfileStatus(sub?.status || u.artistProfileStatus);
      return {
        userId: u.id,
        displayName: (sub?.profileData as any)?.stageName || u.fullName,
        email: u.email,
        profileStatus: norm
      };
    })
    .filter((x) => x.profileStatus === 'PENDING_REVIEW' || x.profileStatus === 'UNDER_REVIEW');

  const slotsUsed = promotions.filter((p) => p.status !== 'REVOKED').length;

  return c.json({
    totalSlots,
    slotsUsed,
    slotsRemaining: Math.max(0, totalSlots - slotsUsed),
    activeCount: promotions.filter((p) => p.status === 'ACTIVE').length,
    expiredCount: promotions.filter((p) => p.status === 'EXPIRED').length,
    revokedCount: promotions.filter((p) => p.status === 'REVOKED').length,
    approvedPromotions,
    eligibleApplications
  });
});

superAdminRoutes.post('/api/super-admin/promotions/:userId/revoke', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const userId = c.req.param('userId');
  const { reason } = await parseJsonBody<{ reason?: string }>(c);
  if (!reason || !String(reason).trim()) {
    return c.json({ error: 'Revocation reason is required.' }, 400);
  }

  const revoked = await dbRevokePromoSlot(sql, userId, admin.email, reason.trim());
  if (!revoked) return c.json({ error: 'Promotional allocation not found for this artist.' }, 404);

  const user = await dbGetUserById(sql, userId);
  if (user) {
    const dash = await dbGetDashboard(sql, user);
    if (dash.subscription?.isPromotional || dash.subscription?.planId === 'promo-first-10-monthly') {
      dash.subscription.status = 'revoked';
      dash.subscription.revokedAt = new Date().toISOString();
      dash.subscription.revocationReason = reason.trim();
      await dbSaveDashboard(sql, user.id, dash);
    }
  }

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'PROMO_SLOT_REVOKED',
    entityType: 'promotional_allocation',
    entityId: userId,
    details: `Revoked promo slot #${revoked.slotNumber}. Reason: ${reason.trim()}`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, allocation: revoked });
});

superAdminRoutes.get('/api/super-admin/financial-governance', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const [users, statements, payouts] = await Promise.all([
    dbListUsers(sql),
    dbGetVerifiedRoyaltyStatements(sql),
    dbGetPayoutRequests(sql)
  ]);

  const artistBalances = await Promise.all(
    users
      .filter((u) => u.role !== 'SUPER_ADMIN' && !isTestOrDemoUser(u))
      .map(async (u) => {
        const fin = await computeRealFinancialSummary(sql, u.id);
        return {
          userId: u.id,
          displayName: (u.artistProfile as any)?.stageName || u.fullName,
          email: u.email,
          clearedBalance: fin.clearedBalance,
          pendingRoyalties: fin.pendingRoyalties,
          projectedRoyalties: 0,
          verifiedStreams: fin.verifiedStreams,
          totalNetRoyalties: fin.totalNetRoyalties,
          completedPayouts: fin.settledPayouts,
          pendingPayouts: fin.pendingPayouts
        };
      })
  );

  return c.json({
    artistBalances,
    pendingSettlements: payouts.filter((p) => p.status === 'Pending' || p.status === 'Processing'),
    successfulPayouts: payouts.filter((p) => p.status === 'Completed'),
    rejectedPayouts: payouts.filter((p) => p.status === 'Rejected'),
    verifiedStatements: statements.filter((s) => String(s.status || '') !== 'Projected')
  });
});

function sanitizeDspBreakdownInput(
  raw: Record<string, any> | undefined,
  netRoyalty: number
): { ok: true; value: Record<string, number> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: true, value: {} };
  const keyMap: Array<[string, string[]]> = [
    ['spotify', ['spotify', 'Spotify']],
    ['appleMusic', ['appleMusic', 'Apple Music']],
    ['youtubeMusic', ['youtubeMusic', 'YouTube Music']],
    ['jioSaavn', ['jioSaavn', 'JioSaavn']],
    ['amazonMusic', ['amazonMusic', 'Amazon Music']],
    ['otherDSPs', ['otherDSPs', 'Other DSPs']]
  ];
  const out: Record<string, number> = {};
  let sum = 0;
  for (const [canon, aliases] of keyMap) {
    let matched: any = undefined;
    for (const alias of aliases) {
      if (raw[alias] !== undefined && raw[alias] !== '') {
        matched = raw[alias];
        break;
      }
    }
    if (matched === undefined) continue;
    const val = Number(matched);
    if (!Number.isFinite(val) || val < 0) {
      return { ok: false, error: `Invalid negative or non-numeric amount for DSP "${canon}".` };
    }
    if (val > 0) {
      out[canon] = Math.round(val * 100) / 100;
      sum += out[canon];
    }
  }
  if (sum > netRoyalty + 0.01) {
    return { ok: false, error: `Sum of DSP splits (${sum.toFixed(2)}) exceeds netRoyalty (${netRoyalty.toFixed(2)}).` };
  }
  return { ok: true, value: out };
}

function parseStatementCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseCsvTextToObjects(csvText: string): Record<string, any>[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return [];
  const headers = parseStatementCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, '').trim());
  const rows: Record<string, any>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseStatementCsvLine(lines[i]);
    if (vals.every((v) => v === '')) continue;
    const obj: Record<string, any> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = vals[idx] ?? '';
    });
    rows.push(obj);
  }
  return rows;
}

superAdminRoutes.post('/api/super-admin/financial-governance/statements', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<{
    userId?: string;
    month?: string;
    monthLabel?: string;
    status?: string;
    grossRoyalty?: number;
    netRoyalty?: number;
    streams?: number;
    dspBreakdown?: Record<string, number>;
    statementRef?: string;
    payoutDate?: string;
  }>(c);
  if (!body.userId || !body.month || body.netRoyalty === undefined) {
    return c.json({ error: 'userId, month, and netRoyalty are required.' }, 400);
  }
  if (!/^\d{4}-\d{2}$/.test(String(body.month).trim())) {
    return c.json({ error: 'Reporting month must follow YYYY-MM format.' }, 400);
  }
  if (body.status === 'Projected') {
    return c.json({ error: 'Projected or simulated royalty statements are not permitted in live accounting.' }, 400);
  }
  const allowedStatuses = ['Cleared', 'In Clearance', 'Processing', 'Pending Verification'];
  const status = body.status ? String(body.status).trim() : 'In Clearance';
  if (!allowedStatuses.includes(status)) {
    return c.json({ error: `Invalid statement status. Allowed: ${allowedStatuses.join(', ')}.` }, 400);
  }

  const netRoyalty = Math.round(Number(body.netRoyalty) * 100) / 100;
  const grossRoyalty = body.grossRoyalty !== undefined ? Math.round(Number(body.grossRoyalty) * 100) / 100 : netRoyalty;
  const streams = body.streams !== undefined ? Number(body.streams) : 0;
  if (!Number.isFinite(netRoyalty) || netRoyalty <= 0) {
    return c.json({ error: 'netRoyalty must be a positive finite amount.' }, 400);
  }
  if (!Number.isFinite(grossRoyalty) || grossRoyalty < netRoyalty) {
    return c.json({ error: 'grossRoyalty must be a finite number greater than or equal to netRoyalty.' }, 400);
  }
  if (!Number.isFinite(streams) || streams < 0 || !Number.isInteger(streams)) {
    return c.json({ error: 'streams must be a non-negative integer.' }, 400);
  }
  const payoutDate = body.payoutDate ? String(body.payoutDate).trim() : '';
  if (payoutDate && !/^\d{4}-\d{2}-\d{2}$/.test(payoutDate)) {
    return c.json({ error: 'payoutDate must follow YYYY-MM-DD format when provided.' }, 400);
  }

  const dspCheck = sanitizeDspBreakdownInput(body.dspBreakdown, netRoyalty);
  if (!dspCheck.ok) {
    return c.json({ error: dspCheck.error }, 400);
  }

  const artist = (await dbGetUserById(sql, body.userId)) || (await dbGetUserByEmail(sql, String(body.userId).toLowerCase()));
  if (!artist) return c.json({ error: 'Artist user not found.' }, 404);

  const month = String(body.month).trim();
  const statementId = String(body.statementRef || `STMT-${month}-${randomHex(3).toUpperCase()}`).trim();

  await dbSaveVerifiedRoyaltyStatement(sql, {
    id: statementId,
    userId: artist.id,
    month,
    monthLabel: String(body.monthLabel || month).trim(),
    status,
    grossRoyalty,
    netRoyalty,
    streams,
    dspBreakdown: dspCheck.value,
    statementRef: statementId,
    payoutDate: payoutDate || undefined,
    verifiedBy: admin.email
  });

  await dbSaveLedgerEntry(sql, {
    id: `led_stmt_${statementId}`,
    userId: artist.id,
    entryType: status === 'Cleared' ? 'ROYALTY_CLEARED' : 'ROYALTY_PENDING',
    amountINR: netRoyalty,
    status: status === 'Cleared' ? 'CLEARED' : 'PENDING',
    referenceId: statementId,
    statementMonth: month,
    description: `DSP Royalty Statement (${String(body.monthLabel || month).trim()} · ${status})`,
    source: 'dsp_statement',
    createdBy: admin.email
  });

  const updatedSummary = await computeRealFinancialSummary(sql, artist.id);
  if (!updatedSummary.dataUnavailable) {
    const dash = await dbGetDashboard(sql, artist);
    dash.balance = updatedSummary.clearedBalance;
    dash.lastPayout = updatedSummary.lastPayout;
    dash.monthlyRoyalties = updatedSummary.monthlyRoyalties;
    dash.dspBreakdown = updatedSummary.dspBreakdown;
    dash.transactions = updatedSummary.transactions;
    await dbSaveDashboard(sql, artist.id, dash);
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'VERIFIED_ROYALTY_STATEMENT_RECORDED',
    entityType: 'RoyaltyStatement',
    entityId: statementId,
    details: `Recorded ${status} statement ${statementId} for ${artist.email} (₹${netRoyalty.toFixed(2)}, ${streams} streams)`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, statementId, status, financialSummary: updatedSummary });
});

superAdminRoutes.post('/api/super-admin/financial-governance/statements/import', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const body = await parseJsonBody<{ csvText?: string; rows?: Array<Record<string, any>> }>(c);

  const rawRows =
    Array.isArray(body.rows) && body.rows.length > 0
      ? body.rows
      : typeof body.csvText === 'string' && body.csvText.trim()
        ? parseCsvTextToObjects(body.csvText)
        : [];

  if (rawRows.length === 0) {
    return c.json({ error: 'Provide either non-empty rows array or csvText with a header row and data rows.' }, 400);
  }
  if (rawRows.length > 200) {
    return c.json({ error: 'Maximum 200 statement rows allowed per import batch.' }, 400);
  }

  const users = await dbListUsers(sql);
  const errors: string[] = [];
  const validated: Array<{
    statementId: string;
    artist: StoredUser;
    month: string;
    monthLabel: string;
    status: 'In Clearance' | 'Processing' | 'Pending Verification';
    grossRoyalty: number;
    netRoyalty: number;
    streams: number;
    dspBreakdown: Record<string, number>;
    payoutDate?: string;
  }> = [];

  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i] || {};
    const rowNum = i + 1;
    const rawUserKey = String(r.userId || r.userid || r.artistId || r.email || r.artistEmail || r.userEmail || '').trim();
    const artist = users.find(
      (u) =>
        u.role !== 'SUPER_ADMIN' &&
        (u.id === rawUserKey || u.email.toLowerCase() === rawUserKey.toLowerCase())
    );
    if (!artist) {
      errors.push(`Row ${rowNum}: Artist account "${rawUserKey || '(missing)'}" not found.`);
      continue;
    }

    const month = String(r.month || '').trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      errors.push(`Row ${rowNum}: Invalid month "${month}". Expected YYYY-MM.`);
      continue;
    }

    const rawStatus = String(r.status || '').trim();
    if (rawStatus === 'Projected') {
      errors.push(`Row ${rowNum}: Projected status is prohibited in verified statement imports.`);
      continue;
    }
    const status: 'In Clearance' | 'Processing' | 'Pending Verification' =
      rawStatus === 'Processing' || rawStatus === 'Pending Verification' ? rawStatus : 'In Clearance';

    const netRoyalty = Math.round(Number(r.netRoyalty ?? r.net ?? 0) * 100) / 100;
    const rawGross = r.grossRoyalty ?? r.gross;
    const grossRoyalty =
      rawGross !== undefined && rawGross !== '' ? Math.round(Number(rawGross) * 100) / 100 : netRoyalty;
    const streams = r.streams !== undefined && r.streams !== '' ? Number(r.streams) : 0;

    if (!Number.isFinite(netRoyalty) || netRoyalty <= 0) {
      errors.push(`Row ${rowNum}: netRoyalty must be a positive number.`);
      continue;
    }
    if (!Number.isFinite(grossRoyalty) || grossRoyalty < netRoyalty) {
      errors.push(`Row ${rowNum}: grossRoyalty must be >= netRoyalty.`);
      continue;
    }
    if (!Number.isFinite(streams) || streams < 0 || !Number.isInteger(streams)) {
      errors.push(`Row ${rowNum}: streams must be a non-negative integer.`);
      continue;
    }

    const payoutDate = String(r.payoutDate || '').trim();
    if (payoutDate && !/^\d{4}-\d{2}-\d{2}$/.test(payoutDate)) {
      errors.push(`Row ${rowNum}: payoutDate "${payoutDate}" must be YYYY-MM-DD.`);
      continue;
    }

    const dspSource =
      r.dspBreakdown && typeof r.dspBreakdown === 'object'
        ? r.dspBreakdown
        : {
            spotify: r.spotify,
            appleMusic: r.appleMusic,
            youtubeMusic: r.youtubeMusic,
            jioSaavn: r.jioSaavn,
            amazonMusic: r.amazonMusic,
            otherDSPs: r.otherDSPs
          };
    const dspCheck = sanitizeDspBreakdownInput(dspSource, netRoyalty);
    if (!dspCheck.ok) {
      errors.push(`Row ${rowNum}: ${dspCheck.error}`);
      continue;
    }

    const statementId = String(r.statementRef || r.statementId || r.reference || `STMT-${month}-${randomHex(3).toUpperCase()}`).trim();
    validated.push({
      statementId,
      artist,
      month,
      monthLabel: String(r.monthLabel || r.cycle || month).trim(),
      status,
      grossRoyalty,
      netRoyalty,
      streams,
      dspBreakdown: dspCheck.value,
      payoutDate: payoutDate || undefined
    });
  }

  if (errors.length > 0) {
    return c.json({ error: errors[0], validationErrors: errors }, 400);
  }

  const touchedArtists = new Map<string, StoredUser>();
  for (const item of validated) {
    await dbSaveVerifiedRoyaltyStatement(sql, {
      id: item.statementId,
      userId: item.artist.id,
      month: item.month,
      monthLabel: item.monthLabel,
      status: item.status,
      grossRoyalty: item.grossRoyalty,
      netRoyalty: item.netRoyalty,
      streams: item.streams,
      dspBreakdown: item.dspBreakdown,
      statementRef: item.statementId,
      payoutDate: item.payoutDate,
      verifiedBy: admin.email
    });

    await dbSaveLedgerEntry(sql, {
      id: `led_stmt_${item.statementId}`,
      userId: item.artist.id,
      entryType: 'ROYALTY_PENDING',
      amountINR: item.netRoyalty,
      status: 'PENDING',
      referenceId: item.statementId,
      statementMonth: item.month,
      description: `Imported DSP Statement (${item.monthLabel} · ${item.status} - Awaiting Verification)`,
      source: 'dsp_statement_import',
      createdBy: admin.email
    });

    touchedArtists.set(item.artist.id, item.artist);
  }

  for (const artist of touchedArtists.values()) {
    const updatedSummary = await computeRealFinancialSummary(sql, artist.id);
    if (!updatedSummary.dataUnavailable) {
      const dash = await dbGetDashboard(sql, artist);
      dash.balance = updatedSummary.clearedBalance;
      dash.lastPayout = updatedSummary.lastPayout;
      dash.monthlyRoyalties = updatedSummary.monthlyRoyalties;
      dash.dspBreakdown = updatedSummary.dspBreakdown;
      dash.transactions = updatedSummary.transactions;
      await dbSaveDashboard(sql, artist.id, dash);
    }
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'DSP_STATEMENTS_BULK_IMPORTED',
    entityType: 'RoyaltyStatement',
    entityId: validated.map((v) => v.statementId).slice(0, 5).join(','),
    details: `Imported ${validated.length} DSP statement(s) as In Clearance (awaiting verification).`,
    timestamp: new Date().toISOString()
  });

  return c.json({
    success: true,
    importedCount: validated.length,
    status: 'In Clearance',
    statementIds: validated.map((v) => v.statementId)
  });
});

superAdminRoutes.post('/api/super-admin/financial-governance/statements/:statementId/clear', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const stmtParam = c.req.param('statementId');
  const body = await parseJsonBody<{ payoutDate?: string; notes?: string }>(c);
  const payoutDate = body.payoutDate ? String(body.payoutDate).trim() : '';
  if (payoutDate && !/^\d{4}-\d{2}-\d{2}$/.test(payoutDate)) {
    return c.json({ error: 'payoutDate must follow YYYY-MM-DD format.' }, 400);
  }

  const statements = await dbGetVerifiedRoyaltyStatements(sql);
  const stmt = statements.find((s) => s.id === stmtParam || s.statementId === stmtParam);
  if (!stmt) {
    return c.json({ error: 'Royalty statement not found.' }, 404);
  }
  if (stmt.status === 'Projected') {
    return c.json({ error: 'Projected statements cannot be verified or cleared.' }, 400);
  }
  if (stmt.status === 'Cleared') {
    return c.json({ error: 'Statement is already verified and cleared.' }, 400);
  }

  await dbSaveVerifiedRoyaltyStatement(sql, {
    id: stmt.id,
    userId: stmt.userId,
    month: stmt.month,
    monthLabel: stmt.monthLabel,
    status: 'Cleared',
    grossRoyalty: stmt.grossRoyalty,
    netRoyalty: stmt.netRoyalty,
    streams: stmt.streams,
    dspBreakdown: stmt.dspBreakdown || {},
    statementRef: stmt.statementId || stmt.id,
    payoutDate: payoutDate || stmt.payoutDate || undefined,
    verifiedBy: admin.email
  });

  const userLedger = await dbGetLedgerEntries(sql, stmt.userId);
  const existingEntry = userLedger.find(
    (e) =>
      e.id === `led_stmt_${stmt.id}` ||
      e.referenceId === stmt.id ||
      (stmt.statementId && e.referenceId === stmt.statementId)
  );
  await dbSaveLedgerEntry(sql, {
    id: existingEntry?.id || `led_stmt_${stmt.id}`,
    userId: stmt.userId,
    entryType: 'ROYALTY_CLEARED',
    amountINR: stmt.netRoyalty,
    status: 'CLEARED',
    referenceId: stmt.statementId || stmt.id,
    statementMonth: stmt.month,
    description: `Verified & Cleared DSP Statement (${stmt.monthLabel || stmt.month})${body.notes ? ` - ${body.notes.trim()}` : ''}`,
    source: 'dsp_statement_clearance',
    createdBy: admin.email
  });

  const updatedSummary = await computeRealFinancialSummary(sql, stmt.userId);
  const artist = await dbGetUserById(sql, stmt.userId);
  if (artist && !updatedSummary.dataUnavailable) {
    const dash = await dbGetDashboard(sql, artist);
    dash.balance = updatedSummary.clearedBalance;
    dash.lastPayout = updatedSummary.lastPayout;
    dash.monthlyRoyalties = updatedSummary.monthlyRoyalties;
    dash.dspBreakdown = updatedSummary.dspBreakdown;
    dash.transactions = updatedSummary.transactions;
    await dbSaveDashboard(sql, artist.id, dash);
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'DSP_STATEMENT_CLEARED',
    entityType: 'RoyaltyStatement',
    entityId: stmt.id,
    details: `Verified and cleared statement ${stmt.statementId || stmt.id} (₹${Number(stmt.netRoyalty || 0).toFixed(2)}) for user ${stmt.userId}`,
    timestamp: new Date().toISOString()
  });

  return c.json({
    success: true,
    statementId: stmt.id,
    status: 'Cleared',
    financialSummary: updatedSummary
  });
});

superAdminRoutes.post('/api/super-admin/financial-governance/payouts/:payoutId/process', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const payouts = await dbGetPayoutRequests(sql);
  const payout = payouts.find((p) => p.id === c.req.param('payoutId'));
  if (!payout) return c.json({ error: 'Payout request not found.' }, 404);
  if (payout.status !== 'Pending' && payout.status !== 'Processing') {
    return c.json({ error: `Payout already finalized as ${payout.status}.` }, 400);
  }

  const { action, notes } = await parseJsonBody<{ action?: 'complete' | 'reject'; notes?: string }>(c);
  if (!action || !['complete', 'reject'].includes(action)) {
    return c.json({ error: 'Action must be complete or reject.' }, 400);
  }

  const isComplete = action === 'complete';
  payout.status = isComplete ? 'Completed' : 'Rejected';
  payout.processedBy = admin.email;
  payout.processedAt = new Date().toISOString();
  if (notes?.trim()) payout.notes = notes.trim();
  await dbSavePayoutRequest(sql, payout);

  const userLedger = await dbGetLedgerEntries(sql, payout.userId);
  const pendingEntry = userLedger.find(
    (e) =>
      e.id === `led_po_${payout.id}` ||
      (e.referenceId === payout.reference && String(e.entryType || '').toUpperCase() === 'PAYOUT_PENDING')
  );
  await dbSaveLedgerEntry(sql, {
    id: pendingEntry?.id || `led_po_${payout.id}`,
    userId: payout.userId,
    entryType: isComplete ? 'PAYOUT_SETTLED' : 'PAYOUT_REJECTED',
    amountINR: payout.amountINR,
    status: isComplete ? 'CLEARED' : 'REJECTED',
    referenceId: payout.reference,
    description: isComplete
      ? `Payout settled (${payout.method}) - ${payout.reference}`
      : `Payout rejected (${payout.method}) - ${payout.reference}${payout.notes ? ` - ${payout.notes}` : ''}`,
    source: 'payout_settlement',
    createdBy: admin.email
  });

  const updatedSummary = await computeRealFinancialSummary(sql, payout.userId);
  const artist = await dbGetUserById(sql, payout.userId);
  if (artist && !updatedSummary.dataUnavailable) {
    const dash = await dbGetDashboard(sql, artist);
    dash.balance = updatedSummary.clearedBalance;
    dash.lastPayout = updatedSummary.lastPayout;
    dash.transactions = updatedSummary.transactions;
    await dbSaveDashboard(sql, artist.id, dash);
  }

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: isComplete ? 'PAYOUT_COMPLETED' : 'PAYOUT_REJECTED',
    entityType: 'Payout',
    entityId: payout.id,
    details: `${payout.status} payout ${payout.reference} of ₹${Number(payout.amountINR || 0).toFixed(2)} for user ${payout.userId}`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, payout, financialSummary: updatedSummary });
});

superAdminRoutes.get('/api/super-admin/infrastructure', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const t0 = Date.now();
  const hasDbUrl = Boolean(resolveDatabaseUrl(c.env));
  const poolReason =
    'Cloudflare Workers executes stateless Neon HTTP queries and request-scoped transactions; persistent TCP pool counters are not supported.';

  try {
    await sql.query('SELECT 1');
    const pingLatencyMs = Date.now() - t0;

    const [settings, users, dashboards, orders, promotions, emailQueue] = await Promise.all([
      dbGetPlatformSettings(sql),
      dbListUsers(sql),
      dbListDashboards(sql),
      dbListOrders(sql),
      dbListPromotions(sql),
      dbGetEmailQueueStats(sql).catch(() => ({ queued: 0, sent: 0, failed: 0, recent: [] }))
    ]);

    const totalPromoSlots = settings.first10PromoLimit || 10;

    return c.json({
      checkedAt: new Date().toISOString(),
      runtime: 'cloudflare-workers',
      database: {
        connected: true,
        healthy: true,
        mode: hasDbUrl ? 'PostgreSQL Connected (Neon Serverless)' : 'PostgreSQL Mock SQL Driver',
        engine: hasDbUrl ? 'postgresql' : 'mock-sql',
        provider: 'neon-postgresql-serverless',
        driver: 'neon-http-serverless',
        latencyMs: pingLatencyMs,
        poolSupported: false,
        pool: null,
        poolStatus: 'Not Available in Cloudflare Workers',
        poolReason,
        error: null
      },
      counters: {
        users: users.length,
        dashboards: dashboards.length,
        orders: orders.length,
        promotionalSlots: promotions.length,
        releases: dashboards.reduce((s, d) => s + (d.data?.releases?.length || 0), 0)
      },
      promotionalSlots: {
        total: totalPromoSlots,
        used: promotions.length,
        remaining: Math.max(0, totalPromoSlots - promotions.length)
      },
      limits: {
        authRateLimitPer15Min: 15,
        maxAudioSizeMB: 150,
        maxArtworkSizeMB: 25,
        maxProfileImageSizeMB: 10
      },
      storageProvider: getStorageProviderName(c.env),
      emailQueue
    });
  } catch (err: any) {
    const dbError = err?.message || 'Database health check failed';
    return c.json(
      {
        checkedAt: new Date().toISOString(),
        runtime: 'cloudflare-workers',
        error: dbError,
        database: {
          connected: false,
          healthy: false,
          mode: 'PostgreSQL Connection Error',
          engine: hasDbUrl ? 'postgresql' : 'mock-sql',
          provider: 'neon-postgresql-serverless',
          driver: 'neon-http-serverless',
          latencyMs: Date.now() - t0,
          poolSupported: false,
          pool: null,
          poolStatus: 'Not Available in Cloudflare Workers',
          poolReason,
          error: dbError
        }
      },
      503
    );
  }
});

// Temporary read-only Super Admin endpoint to verify production database identity
// without exposing DATABASE_URL, credentials, connection strings, tokens, or secrets.
superAdminRoutes.get('/api/super-admin/database-identity', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  c.header('Cache-Control', 'no-store');
  try {
    const result = await sql.query<{
      database_name: string | null;
      schema_name: string | null;
      database_user: string | null;
    }>(`
      SELECT
        current_database() AS database_name,
        current_schema() AS schema_name,
        current_user AS database_user;
    `);
    const row = result.rows[0];
    return c.json({
      success: true,
      database_name: row?.database_name ?? null,
      schema_name: row?.schema_name ?? null,
      database_user: row?.database_user ?? null
    });
  } catch {
    return c.json(
      {
        success: false,
        error: 'Unable to read database identity.'
      },
      503
    );
  }
});

// Super Admin-only endpoint to approve/change a user's account type (ARTIST <-> LABEL)
superAdminRoutes.patch('/api/super-admin/users/:id/account-type', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const userId = c.req.param('id').trim();
  const body = await parseJsonBody<{ accountType?: string; reason?: string }>(c);
  const requestedType = String(body.accountType || '').trim().toUpperCase();

  if (requestedType !== 'ARTIST' && requestedType !== 'LABEL') {
    return c.json({ error: 'Invalid accountType. Allowed values: ARTIST or LABEL.' }, 400);
  }

  const targetUser = await dbGetUserById(sql, userId);
  if (!targetUser) {
    return c.json({ error: 'User not found.' }, 404);
  }

  const currentRoleUpper = String(targetUser.role || '').trim().toUpperCase();
  if (currentRoleUpper === 'SUPER_ADMIN' || currentRoleUpper === 'ADMIN') {
    return c.json({ error: 'Cannot change account type for Admin or Super Admin accounts.' }, 403);
  }

  const previousRole = targetUser.role;
  const nextArtistType: 'Individual Artist' | 'Label' = requestedType === 'LABEL' ? 'Label' : 'Individual Artist';
  const updatedProfile = {
    ...(targetUser.artistProfile || {}),
    artistType: nextArtistType,
    updatedAt: new Date().toISOString()
  };

  targetUser.role = requestedType as 'ARTIST' | 'LABEL';
  targetUser.artistProfile = updatedProfile;
  await dbUpsertUser(sql, targetUser);

  const existingSub = await dbGetArtistProfileSubmission(sql, targetUser.id);
  if (existingSub) {
    await dbSaveArtistProfileSubmission(sql, {
      ...existingSub,
      profileData: {
        ...(existingSub.profileData || {}),
        artistType: nextArtistType,
        updatedAt: new Date().toISOString()
      }
    });
  }

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'USER_ACCOUNT_TYPE_UPDATED',
    entityType: 'User',
    entityId: targetUser.id,
    details: `Super Admin changed account type for ${targetUser.email} from ${previousRole} to ${requestedType}${body.reason ? ` (Reason: ${String(body.reason).trim()})` : ''}.`,
    timestamp: new Date().toISOString()
  });

  return c.json({
    success: true,
    user: sanitizeUserForClient(targetUser),
    accountType: requestedType,
    previousRole
  });
});

superAdminRoutes.get('/api/super-admin/infrastructure/backup', requireSuperAdmin, async (c) => {
  const admin = (await getAuthenticatedUser(c))!;
  const sql = c.get('sql');
  const [users, dashboards, orders, statements, payouts, promotions, settings] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql),
    dbGetVerifiedRoyaltyStatements(sql),
    dbGetPayoutRequests(sql),
    dbListPromotions(sql),
    dbGetPlatformSettings(sql)
  ]);

  const safeSettings: any = { ...settings };
  delete safeSettings.adminTotpPinHash;

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'BACKUP_SNAPSHOT_EXPORTED',
    entityType: 'infrastructure',
    entityId: 'neon_backup',
    details: `Super Admin exported JSON platform snapshot (${users.length} users, ${orders.length} orders).`,
    timestamp: new Date().toISOString()
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: admin.email,
    users: users.map((u) => sanitizeUserForClient(u)),
    dashboards,
    orders,
    statements,
    payouts,
    promotions,
    settings: safeSettings
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="rudraatma_backup_${new Date().toISOString().split('T')[0]}.json"`,
      'Cache-Control': 'no-store'
    }
  });
});
