import { Hono } from 'hono';
import { AppHonoEnv, AuditLog, StoredNotification } from '../types';
import {
  dbGetDashboard,
  dbGetPlatformSetting,
  dbGetUserByEmail,
  dbListAuditLogs,
  dbListDashboards,
  dbListOrders,
  dbListUsers,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveNotification,
  dbSavePlatformSetting,
  dbSaveReviewHistory,
  dbUpsertUser
} from '../db/neon';
import { buildPlanCatalog, sanitizeUserForClient } from '../lib/catalog';
import { parseJsonBody } from '../lib/requestBody';
import { generateAdminReport, SUPER_ADMIN_REPORT_CATALOG } from '../lib/reportingService';
import { buildSpreadsheetResponse, validateExportFormat } from '../lib/xlsxGenerator';
import { getAuthenticatedUser, requireAdmin } from '../middleware/auth';

export const adminRoutes = new Hono<AppHonoEnv>();

adminRoutes.get('/api/admin/overview', requireAdmin, async (c) => {
  const sql = c.get('sql');
  const [users, dashboards, orders] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql)
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const allReleases: any[] = [];
  for (const row of dashboards) {
    const owner = userMap.get(row.userId);
    for (const rel of row.data?.releases || []) {
      allReleases.push({ ...rel, ownerName: owner?.fullName || 'Artist', ownerEmail: owner?.email || '' });
    }
  }

  return c.json({
    metrics: {
      totalUsers: users.length,
      activeUsers: users.filter((u) => u.isActive).length,
      totalReleases: allReleases.length,
      pendingReviewCount: allReleases.filter((r) => r.status === 'Under Review' || r.status === 'Submitted').length,
      approvedCount: allReleases.filter((r) => ['Approved', 'Distributed', 'Delivered', 'Live'].includes(r.status)).length,
      paidOrdersCount: orders.filter((o) => o.status === 'paid').length,
      totalRevenueINR: orders.filter((o) => o.status === 'paid').reduce((s, o) => s + Number(o.amount || 0), 0)
    }
  });
});

adminRoutes.get('/api/admin/releases', requireAdmin, async (c) => {
  const sql = c.get('sql');
  const [users, dashboards] = await Promise.all([dbListUsers(sql), dbListDashboards(sql)]);
  const userMap = new Map(users.map((u) => [u.id, u]));

  const releases: any[] = [];
  for (const row of dashboards) {
    const owner = userMap.get(row.userId);
    for (const rel of row.data?.releases || []) {
      releases.push({ ...rel, ownerName: owner?.fullName || 'Artist', ownerEmail: owner?.email || '' });
    }
  }

  return c.json({ releases });
});

adminRoutes.post('/api/admin/releases/:id/review', requireAdmin, async (c) => {
  const adminUser = (await getAuthenticatedUser(c))!;
  const releaseId = c.req.param('id');
  const { decision, reason, notes } = await parseJsonBody<{ decision?: string; reason?: string; notes?: string }>(c);

  const normalized = String(decision || '').toLowerCase();
  let newStatus: 'Approved' | 'Changes Requested' | 'Rejected' = 'Approved';
  let notifType: 'approved' | 'changes_requested' | 'rejected' = 'approved';

  if (normalized === 'reject' || normalized === 'rejected') {
    newStatus = 'Rejected';
    notifType = 'rejected';
  } else if (normalized === 'changes' || normalized === 'changes_requested' || normalized === 'action_required') {
    newStatus = 'Changes Requested';
    notifType = 'changes_requested';
  }

  if ((newStatus === 'Rejected' || newStatus === 'Changes Requested') && !reason?.trim()) {
    return c.json({ error: 'A detailed reason is required when rejecting or requesting changes.' }, 400);
  }

  const sql = c.get('sql');
  const dashboards = await dbListDashboards(sql);
  for (const row of dashboards) {
    const idx = (row.data?.releases || []).findIndex((r) => r.id === releaseId);
    if (idx >= 0) {
      if (row.userId === adminUser.id) {
        return c.json({ error: 'Self-review forbidden: Administrators cannot approve their own releases.' }, 403);
      }

      const rel = row.data.releases[idx];
      const prevStatus = rel.status;
      rel.status = newStatus;
      rel.lastReviewedAt = new Date().toISOString();
      rel.reviewedByEmail = adminUser.email;
      rel.adminReviewNotes = notes?.trim() || reason?.trim() || '';
      if (newStatus === 'Rejected') {
        rel.adminRejectReason = reason?.trim();
        const sub = row.data.subscription;
        if (sub && sub.consumedReleaseId === rel.id) {
          const otherActive = (row.data.releases || []).some(
            (r) => r.id !== rel.id && r.status !== 'Draft' && r.status !== 'Rejected' && (!r.subscriptionOrderId || r.subscriptionOrderId === sub.orderId)
          );
          if (!otherActive) {
            sub.oneTimeUsed = false;
            sub.oneTimeUsedAt = undefined;
            sub.consumedReleaseId = undefined;
          }
        }
      }
      if (newStatus === 'Changes Requested') rel.adminChangesRequired = reason?.trim();

      await dbSaveDashboard(sql, row.userId, row.data);
      await dbSaveReviewHistory(sql, {
        id: 'revh_' + Date.now(),
        releaseId: rel.id,
        userId: row.userId,
        actorType: adminUser.role,
        actorEmail: adminUser.email,
        previousStatus: prevStatus,
        newStatus,
        action: `ADMIN_${newStatus.toUpperCase().replace(/\s+/g, '_')}`,
        reason: reason?.trim()
      });

      const notif: StoredNotification = {
        id: 'notif_' + Date.now(),
        recipient_user_id: row.userId,
        release_id: rel.id,
        notification_type: notifType,
        title: `Release ${newStatus}: ${rel.title}`,
        message: reason?.trim() || notes?.trim() || `Your release "${rel.title}" status is now ${newStatus}.`,
        admin_reason: reason?.trim(),
        release_title: rel.title,
        artist_name: rel.artist,
        artwork_url: rel.artworkUrl,
        created_at: new Date().toISOString(),
        expires_at: Date.now() + 48 * 3600 * 1000
      };
      await dbSaveNotification(sql, notif);

      await dbSaveAuditLog(sql, {
        id: 'aud_' + Date.now(),
        actorEmail: adminUser.email,
        actorRole: adminUser.role,
        action: `RELEASE_${newStatus.toUpperCase().replace(/\s+/g, '_')}`,
        entityType: 'Release',
        entityId: rel.id,
        details: `${adminUser.email} updated release "${rel.title}" (${rel.id}) from ${prevStatus} to ${newStatus}.`,
        timestamp: new Date().toISOString()
      });

      return c.json({ success: true, release: rel });
    }
  }

  return c.json({ error: 'Release not found.' }, 404);
});

adminRoutes.get('/api/admin/users', requireAdmin, async (c) => {
  const users = await dbListUsers(c.get('sql'));
  return c.json({ users: users.map((u) => sanitizeUserForClient(u)) });
});

adminRoutes.get('/api/admin/plans', requireAdmin, async (c) => {
  const overrides = await dbGetPlatformSetting<Record<string, any>>(c.get('sql'), 'plan_catalog_overrides');
  return c.json({ plans: Object.values(buildPlanCatalog(overrides || undefined)) });
});

adminRoutes.post('/api/admin/plans', requireAdmin, async (c) => {
  const adminUser = (await getAuthenticatedUser(c))!;
  const body = await parseJsonBody<{
    id?: string;
    name?: string;
    type?: string;
    priceINR?: number | string;
    billingText?: string;
    allowance?: string;
    description?: string;
    isSubscription?: boolean;
    validityDays?: number | string;
    enabled?: boolean;
    features?: string[] | string;
  }>(c);

  const { id, name, type, priceINR, billingText, allowance, description, isSubscription, validityDays, enabled, features } = body;
  if (!name || priceINR === undefined || !type) {
    return c.json({ error: 'Plan name, type, and price are required.' }, 400);
  }

  const planId = String(id || name.toLowerCase().replace(/[^a-z0-9]/g, '-')).trim();
  const price = Number(priceINR);
  if (Number.isNaN(price) || price < 0) {
    return c.json({ error: 'Valid price in INR is required.' }, 400);
  }

  const normalizedType = type === 'annual' ? 'annual' : type === 'monthly' ? 'monthly' : 'one-time';
  const sql = c.get('sql');
  const overrides = (await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')) || {};
  const catalog = buildPlanCatalog(overrides);
  const isExisting = Boolean(catalog[planId]);

  const plan = {
    id: planId,
    name: String(name).trim(),
    type: normalizedType,
    priceINR: price,
    amountPaise: Math.round(price * 100),
    billingText: billingText ? String(billingText).trim() : normalizedType === 'monthly' ? '/month' : normalizedType === 'annual' ? '/year' : 'one-time payment',
    allowance: allowance ? String(allowance).trim() : normalizedType === 'one-time' ? '1 release submission' : 'Standard allowance',
    description: description ? String(description).trim() : '',
    isSubscription: isSubscription !== undefined ? Boolean(isSubscription) : normalizedType !== 'one-time',
    validityDays: Number(validityDays) || (normalizedType === 'monthly' ? 30 : 365),
    enabled: enabled !== undefined ? Boolean(enabled) : true,
    features: Array.isArray(features) ? features : features ? String(features).split('\n').filter(Boolean) : []
  };

  overrides[planId] = plan;
  await dbSavePlatformSetting(sql, 'plan_catalog_overrides', overrides);

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: isExisting ? 'ADMIN_PLAN_UPDATED' : 'ADMIN_PLAN_CREATED',
    entityType: 'Plan',
    entityId: planId,
    details: `${isExisting ? 'Updated' : 'Created'} plan "${plan.name}" at ₹${plan.priceINR} (${plan.type}, ${plan.validityDays} days validity). Status: ${plan.enabled ? 'Enabled' : 'Disabled'}.`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, plan });
});

adminRoutes.post('/api/admin/plans/:id/toggle', requireAdmin, async (c) => {
  const adminUser = (await getAuthenticatedUser(c))!;
  const planId = c.req.param('id');
  const sql = c.get('sql');
  const overrides = (await dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')) || {};
  const catalog = buildPlanCatalog(overrides);
  if (!catalog[planId]) return c.json({ error: 'Plan not found.' }, 404);

  const nextEnabled = !catalog[planId].enabled;
  overrides[planId] = { ...(overrides[planId] || {}), enabled: nextEnabled };
  await dbSavePlatformSetting(sql, 'plan_catalog_overrides', overrides);

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: nextEnabled ? 'PLAN_ENABLED' : 'PLAN_DISABLED',
    entityType: 'Plan',
    entityId: planId,
    details: `${adminUser.email} set plan ${planId} enabled=${nextEnabled}.`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, plan: { ...catalog[planId], enabled: nextEnabled } });
});

adminRoutes.get('/api/admin/customers', requireAdmin, async (c) => {
  const sql = c.get('sql');
  const [users, dashboards, orders] = await Promise.all([
    dbListUsers(sql),
    dbListDashboards(sql),
    dbListOrders(sql)
  ]);
  const dashMap = new Map(dashboards.map((d) => [d.userId, d.data]));

  const customers = users
    .filter((u) => u.role !== 'SUPER_ADMIN' && u.role !== 'admin')
    .map((u) => {
      const dash = dashMap.get(u.id);
      const userOrders = orders.filter((o) => o.userId === u.id && o.status === 'paid');
      return {
        ...sanitizeUserForClient(u),
        releasesCount: dash?.releases?.length || 0,
        subscription: dash?.subscription || null,
        totalSpentINR: userOrders.reduce((s, o) => s + Number(o.amount || 0), 0)
      };
    });

  return c.json({ customers });
});

adminRoutes.post('/api/admin/subscriptions/grant', requireAdmin, async (c) => {
  const adminUser = (await getAuthenticatedUser(c))!;
  const { userEmail, planId, durationDays, reason } = await parseJsonBody<{
    userEmail?: string;
    planId?: string;
    durationDays?: number;
    reason?: string;
  }>(c);
  if (!userEmail || !planId) return c.json({ error: 'Customer email and planId are required.' }, 400);

  const sql = c.get('sql');
  const [targetUser, overrides] = await Promise.all([
    dbGetUserByEmail(sql, userEmail.trim().toLowerCase()),
    dbGetPlatformSetting<Record<string, any>>(sql, 'plan_catalog_overrides')
  ]);
  if (!targetUser) return c.json({ error: 'No registered customer found with email ' + userEmail.trim().toLowerCase() }, 404);

  const catalog = buildPlanCatalog(overrides || undefined);
  const plan = catalog[planId];
  if (!plan) return c.json({ error: 'Invalid planId.' }, 400);

  const days = Number(durationDays) > 0 ? Number(durationDays) : plan.validityDays || 30;
  const now = new Date();
  const expiresAtIso = new Date(now.getTime() + days * 86_400_000).toISOString();
  const renewsAtDate = expiresAtIso.split('T')[0];
  const grantRef = `GRANT-${Date.now().toString().slice(-6)}`;

  targetUser.selectedPlanId = plan.id;
  const db = await dbGetDashboard(sql, targetUser);
  db.planId = plan.id;
  db.subscription = {
    status: 'active',
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtIso,
    renewsAt: renewsAtDate,
    orderId: grantRef,
    paymentId: grantRef,
    amount: 0,
    autoRenew: false,
    paymentStatus: 'Administrative Grant',
    daysRemaining: days
  };
  db.transactions.unshift({
    id: 'tx-grant-' + Date.now().toString().slice(-6),
    type: 'Credit',
    amount: 0,
    description: `Administrative Plan Grant: ${plan.name} (${days} days) - ${reason || 'Admin Authorized'}`,
    status: 'Completed',
    reference: grantRef,
    date: now.toISOString().split('T')[0]
  });

  await Promise.all([
    dbUpsertUser(sql, targetUser),
    dbSaveDashboard(sql, targetUser.id, db),
    dbSaveAuditLog(sql, {
      id: 'aud_' + Date.now(),
      actorEmail: adminUser.email,
      actorRole: adminUser.role,
      action: 'SUBSCRIPTION_MANUALLY_GRANTED',
      entityType: 'UserSubscription',
      entityId: targetUser.id,
      details: `Granted "${plan.name}" (${days} days until ${renewsAtDate}) to ${targetUser.email}. Reason: ${reason || 'Administrative Grant'}.`,
      timestamp: now.toISOString()
    } as AuditLog)
  ]);

  return c.json({
    success: true,
    message: `Successfully granted "${plan.name}" to ${targetUser.email} for ${days} days.`,
    subscription: db.subscription
  });
});

adminRoutes.post('/api/admin/subscriptions/revoke', requireAdmin, async (c) => {
  const adminUser = (await getAuthenticatedUser(c))!;
  const { userEmail, reason } = await parseJsonBody<{ userEmail?: string; reason?: string }>(c);
  if (!userEmail) return c.json({ error: 'Customer email is required.' }, 400);

  const sql = c.get('sql');
  const targetUser = await dbGetUserByEmail(sql, userEmail.trim().toLowerCase());
  if (!targetUser) return c.json({ error: 'No registered customer found with email ' + userEmail.trim().toLowerCase() }, 404);

  const db = await dbGetDashboard(sql, targetUser);
  const prevPlan = db.subscription?.planName || 'Current Plan';
  if (db.subscription) {
    db.subscription.status = 'revoked';
    db.subscription.revokedAt = new Date().toISOString();
    db.subscription.revocationReason = reason || 'Revoked by Super Admin';
    db.subscription.daysRemaining = 0;
  }

  await dbSaveDashboard(sql, targetUser.id, db);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: 'SUBSCRIPTION_MANUALLY_REVOKED',
    entityType: 'UserSubscription',
    entityId: targetUser.id,
    details: `Revoked "${prevPlan}" from ${targetUser.email}. Reason: ${reason || 'Administrative Revocation'}.`,
    timestamp: new Date().toISOString()
  });

  return c.json({
    success: true,
    message: `Successfully revoked subscription for ${targetUser.email}.`,
    subscription: db.subscription
  });
});

adminRoutes.get('/api/admin/audit-logs', requireAdmin, async (c) => {
  return c.json({ auditLogs: await dbListAuditLogs(c.get('sql')) });
});

adminRoutes.get('/api/admin/payments', requireAdmin, async (c) => {
  return c.json({ orders: await dbListOrders(c.get('sql')) });
});

adminRoutes.get('/api/admin/reports', requireAdmin, async (c) => {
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
        summary: report.summary,
        headers: report.headers,
        columns: report.columns,
        rows: report.rows,
        filtersApplied: report.filtersApplied,
        catalog: SUPER_ADMIN_REPORT_CATALOG.filter((item) => item.id !== 'security' && item.id !== 'audit-trail')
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
    return c.json({ error: err?.message || 'Failed to generate admin report.' }, statusCode as any);
  }
});

adminRoutes.get('/api/admin/reports', requireAdmin, async (c) => {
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
        summary: report.summary,
        headers: report.headers,
        columns: report.columns,
        rows: report.rows,
        filtersApplied: report.filtersApplied,
        catalog: SUPER_ADMIN_REPORT_CATALOG.filter((item) => item.id !== 'security' && item.id !== 'audit-trail')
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
    return c.json({ error: err?.message || 'Failed to generate admin report.' }, statusCode as any);
  }
});
