import {
  computeRealFinancialSummary,
  dbGetAiUsageStats,
  dbGetDashboard,
  dbGetLatestAiResult,
  dbGetPayoutRequests,
  dbGetPlatformSetting,
  dbGetVerifiedRoyaltyStatements,
  dbListAiJobs,
  dbListAiResults,
  dbListArtistProfileSubmissions,
  dbListAuditLogs,
  dbListDashboards,
  dbListOrders,
  dbListSignedAgreements,
  dbListUsers
} from '../db/neon';
import { isTestOrDemoOrder, isTestOrDemoUser } from './automationHelpers';
import { evaluateArtistAccessState, resolveAgreementAccountType } from './catalog';
import { generateRoyaltyForecast } from './forecast';
import { filterMonthlyRoyalties } from './pdf';
import {
  SpreadsheetColumn,
  SpreadsheetMetadata,
  SpreadsheetSheetInput
} from './xlsxGenerator';
import {
  ForecastModelType,
  ForecastScenario,
  MonthlyRoyalty,
  RazorpayOrderRecord,
  SqlDriver,
  StoredUser,
  TrackRoyalty,
  UserDashboardData
} from '../types';

export type SuperAdminReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'users'
  | 'artists'
  | 'releases'
  | 'revenue'
  | 'royalties'
  | 'payments'
  | 'orders'
  | 'support'
  | 'security'
  | 'ai'
  | 'audit-trail';

export type ArtistReportType =
  | 'my-releases'
  | 'release-status'
  | 'revenue'
  | 'royalty-statement'
  | 'payment-history'
  | 'order-history'
  | 'subscription'
  | 'distribution';

export interface ReportFilterOptions {
  includeTest?: boolean;
  fromDate?: string;
  toDate?: string;
  status?: string;
  fromMonth?: string;
  toMonth?: string;
  month?: string;
}

export interface GeneratedReportResult {
  ok: true;
  reportType: string;
  title: string;
  generatedAt: string;
  dataSource: 'postgresql-live';
  windowDays?: number;
  filtersApplied: ReportFilterOptions;
  summary: Record<string, string | number>;
  headers: string[];
  columns: SpreadsheetColumn[];
  rows: Record<string, any>[];
  sheets: SpreadsheetSheetInput[];
  filenameBase: string;
  meta: SpreadsheetMetadata;
}

export const SUPER_ADMIN_REPORT_CATALOG: Array<{ id: SuperAdminReportType; label: string }> = [
  { id: 'daily', label: 'Daily Platform Report' },
  { id: 'weekly', label: 'Weekly Platform Report' },
  { id: 'monthly', label: 'Monthly Platform Report' },
  { id: 'users', label: 'User Registration Report' },
  { id: 'artists', label: 'Artist Reports' },
  { id: 'releases', label: 'Release Operations Report' },
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'royalties', label: 'Royalty Reports' },
  { id: 'payments', label: 'Payment Reports' },
  { id: 'orders', label: 'Order Reports' },
  { id: 'support', label: 'Support Reports' },
  { id: 'security', label: 'Security Report' },
  { id: 'ai', label: 'AI Activity Report' },
  { id: 'audit-trail', label: 'Audit Trail Reports' }
];

export const ARTIST_REPORT_CATALOG: Array<{ id: ArtistReportType; label: string }> = [
  { id: 'royalty-statement', label: 'Royalty Statement' },
  { id: 'revenue', label: 'Revenue Report' },
  { id: 'my-releases', label: 'My Releases Report' },
  { id: 'release-status', label: 'Release Status Report' },
  { id: 'payment-history', label: 'Payment History' },
  { id: 'order-history', label: 'Order History' },
  { id: 'subscription', label: 'Subscription Report' },
  { id: 'distribution', label: 'Distribution Report' }
];

const MAX_EXPORT_ROWS = 25_000;

function parseDateBounds(filters: ReportFilterOptions): { fromMs: number | null; toMs: number | null } {
  let fromMs: number | null = null;
  let toMs: number | null = null;
  if (filters.fromDate && /^\d{4}-\d{2}-\d{2}/.test(filters.fromDate.trim())) {
    const parsed = Date.parse(`${filters.fromDate.trim().slice(0, 10)}T00:00:00.000Z`);
    if (Number.isFinite(parsed)) fromMs = parsed;
  }
  if (filters.toDate && /^\d{4}-\d{2}-\d{2}/.test(filters.toDate.trim())) {
    const parsed = Date.parse(`${filters.toDate.trim().slice(0, 10)}T23:59:59.999Z`);
    if (Number.isFinite(parsed)) toMs = parsed;
  }
  return { fromMs, toMs };
}

function isWithinDateBounds(isoOrDate: unknown, bounds: { fromMs: number | null; toMs: number | null }): boolean {
  if (bounds.fromMs === null && bounds.toMs === null) return true;
  if (!isoOrDate) return false;
  const ms = new Date(String(isoOrDate)).getTime();
  if (!Number.isFinite(ms)) return false;
  if (bounds.fromMs !== null && ms < bounds.fromMs) return false;
  if (bounds.toMs !== null && ms > bounds.toMs) return false;
  return true;
}

function matchesStatusFilter(value: unknown, statusFilter?: string): boolean {
  const clean = String(statusFilter || '').trim().toLowerCase();
  if (!clean || clean === 'all') return true;
  return String(value || '').trim().toLowerCase() === clean;
}

function buildFilterSummary(filters: ReportFilterOptions): string {
  const parts: string[] = [];
  if (filters.fromDate) parts.push(`From: ${filters.fromDate}`);
  if (filters.toDate) parts.push(`To: ${filters.toDate}`);
  if (filters.fromMonth) parts.push(`From Month: ${filters.fromMonth}`);
  if (filters.toMonth) parts.push(`To Month: ${filters.toMonth}`);
  if (filters.month) parts.push(`Cycle: ${filters.month}`);
  if (filters.status && filters.status.toLowerCase() !== 'all') parts.push(`Status: ${filters.status}`);
  if (filters.includeTest !== undefined) parts.push(`Include Test Records: ${filters.includeTest ? 'Yes' : 'No'}`);
  return parts.length > 0 ? parts.join(' | ') : 'All Verified Records';
}

function normalizeSuperAdminReportType(raw: string): SuperAdminReportType {
  const t = String(raw || 'daily').trim().toLowerCase();
  if (t === 'audit' || t === 'audit_trail' || t === 'audit-trail' || t === 'auditlogs') return 'audit-trail';
  if (t === 'royalty') return 'royalties';
  if (t === 'payment') return 'payments';
  if (t === 'order') return 'orders';
  if (t === 'artist') return 'artists';
  if (t === 'user') return 'users';
  if (t === 'release') return 'releases';
  if (t === 'ticket' || t === 'tickets') return 'support';
  const valid: SuperAdminReportType[] = [
    'daily',
    'weekly',
    'monthly',
    'users',
    'artists',
    'releases',
    'revenue',
    'royalties',
    'payments',
    'orders',
    'support',
    'security',
    'ai',
    'audit-trail'
  ];
  return (valid.includes(t as SuperAdminReportType) ? t : 'daily') as SuperAdminReportType;
}

function normalizeArtistReportType(raw: string): ArtistReportType {
  const t = String(raw || 'royalty-statement').trim().toLowerCase();
  if (t === 'releases' || t === 'my_releases') return 'my-releases';
  if (t === 'release_status') return 'release-status';
  if (t === 'royalties' || t === 'royalty' || t === 'royalty_statement' || t === 'statements') return 'royalty-statement';
  if (t === 'payments' || t === 'payment_history') return 'payment-history';
  if (t === 'orders' || t === 'order_history') return 'order-history';
  if (t === 'subscriptions') return 'subscription';
  const valid: ArtistReportType[] = [
    'my-releases',
    'release-status',
    'revenue',
    'royalty-statement',
    'payment-history',
    'order-history',
    'subscription',
    'distribution'
  ];
  return (valid.includes(t as ArtistReportType) ? t : 'royalty-statement') as ArtistReportType;
}

function capRows<T>(rows: T[]): T[] {
  return rows.length > MAX_EXPORT_ROWS ? rows.slice(0, MAX_EXPORT_ROWS) : rows;
}

function finalizeReport(params: {
  reportType: string;
  title: string;
  sheetName: string;
  windowDays?: number;
  filters: ReportFilterOptions;
  summary: Record<string, string | number>;
  columns: SpreadsheetColumn[];
  rows: Record<string, any>[];
  extraSheets?: SpreadsheetSheetInput[];
  actorRole: string;
  actorEmail?: string;
  filenameBase: string;
}): GeneratedReportResult {
  const generatedAt = new Date().toISOString();
  const safeRows = capRows(params.rows);
  const primarySheet: SpreadsheetSheetInput = {
    name: params.sheetName,
    columns: params.columns,
    rows: safeRows,
    freezeHeader: true
  };
  const sheets = [primarySheet, ...(params.extraSheets || [])];
  const summaryMetrics = Object.entries(params.summary).map(
    ([k, v]) => [k, v] as [string, string | number]
  );

  return {
    ok: true,
    reportType: params.reportType,
    title: params.title,
    generatedAt,
    dataSource: 'postgresql-live',
    windowDays: params.windowDays,
    filtersApplied: params.filters,
    summary: params.summary,
    headers: params.columns.map((c) => c.header),
    columns: params.columns,
    rows: safeRows,
    sheets,
    filenameBase: params.filenameBase,
    meta: {
      title: params.title,
      category: params.reportType,
      generatedByRole: params.actorRole,
      generatedByEmail: params.actorEmail,
      generatedAt,
      filtersSummary: buildFilterSummary(params.filters),
      recordCount: safeRows.length,
      summaryMetrics
    }
  };
}

// ==================== SUPER ADMIN & ADMIN REPORT GENERATOR ====================

export async function generateAdminReport(params: {
  sql: SqlDriver;
  rawType: string;
  actorUser: StoredUser;
  filters?: ReportFilterOptions;
}): Promise<GeneratedReportResult> {
  const type = normalizeSuperAdminReportType(params.rawType);
  const filters: ReportFilterOptions = params.filters || {};
  const includeTest = Boolean(filters.includeTest);
  const bounds = parseDateBounds(filters);
  const actorRoleUpper = String(params.actorUser.role || 'ADMIN').toUpperCase();

  // Admin role operational guard: ADMIN without full SUPER_ADMIN clearance cannot export Super Admin security/audit logs unless SUPER_ADMIN
  if (actorRoleUpper !== 'SUPER_ADMIN' && (type === 'security' || type === 'audit-trail')) {
    throw Object.assign(new Error('Forbidden: Super Admin privileges are required to export Security & Audit Trail reports.'), {
      statusCode: 403
    });
  }

  const [
    rawUsers,
    rawDashboards,
    rawOrders,
    rawAuditLogs,
    rawStatements,
    rawPayouts,
    submissions,
    agreements,
    aiStats,
    aiJobs,
    aiResults,
    contactSubmissions
  ] = await Promise.all([
    dbListUsers(params.sql),
    dbListDashboards(params.sql),
    dbListOrders(params.sql),
    dbListAuditLogs(params.sql, 1000),
    dbGetVerifiedRoyaltyStatements(params.sql).catch(() => []),
    dbGetPayoutRequests(params.sql).catch(() => []),
    dbListArtistProfileSubmissions(params.sql).catch(() => []),
    dbListSignedAgreements(params.sql).catch(() => []),
    type === 'ai' ? dbGetAiUsageStats(params.sql) : Promise.resolve({ logs: [], totalTokens: 0 }),
    type === 'ai' || type === 'daily' || type === 'weekly' || type === 'monthly'
      ? dbListAiJobs(params.sql, 500).catch(() => [])
      : Promise.resolve([]),
    type === 'ai' || type === 'daily' || type === 'weekly' || type === 'monthly'
      ? dbListAiResults(params.sql, 500).catch(() => [])
      : Promise.resolve([]),
    type === 'support' ? dbGetPlatformSetting<any[]>(params.sql, 'contact_submissions').catch(() => []) : Promise.resolve([])
  ]);

  const dashboardsMap = new Map<string, UserDashboardData>();
  for (const row of rawDashboards) {
    dashboardsMap.set(row.userId, row.data);
  }

  const testUserIds = new Set<string>();
  const nonAdminUsers: StoredUser[] = [];
  for (const u of rawUsers) {
    if (isTestOrDemoUser(u)) testUserIds.add(u.id);
    if (String(u.role || '').toUpperCase() !== 'SUPER_ADMIN') nonAdminUsers.push(u);
  }
  const users = includeTest ? nonAdminUsers : nonAdminUsers.filter((u) => !isTestOrDemoUser(u));
  const userById = new Map(rawUsers.map((u) => [u.id, u]));

  const releases: Array<any> = [];
  for (const u of users) {
    const dash = dashboardsMap.get(u.id);
    for (const rel of dash?.releases || []) {
      releases.push({
        ...rel,
        ownerId: u.id,
        ownerName: u.fullName,
        ownerEmail: u.email
      });
    }
  }

  const orders: RazorpayOrderRecord[] = rawOrders.filter((o) => includeTest || !isTestOrDemoOrder(o, testUserIds));
  const paidOrders = orders.filter((o) => o.status === 'paid');
  const todaySlug = new Date().toISOString().slice(0, 10);

  if (type === 'daily' || type === 'weekly' || type === 'monthly') {
    const windowDays = type === 'daily' ? 1 : type === 'weekly' ? 7 : 30;
    const cutoffMs = Date.now() - windowDays * 86_400_000;
    const usersInWindow = users.filter(
      (u) => new Date(u.createdAt).getTime() >= cutoffMs && isWithinDateBounds(u.createdAt, bounds)
    );
    const releasesInWindow = releases.filter(
      (r) =>
        new Date(r.submittedAt || r.releaseDate || 0).getTime() >= cutoffMs &&
        isWithinDateBounds(r.submittedAt || r.releaseDate, bounds)
    );
    const paidInWindow = paidOrders.filter(
      (o) =>
        new Date(o.paidAt || o.createdAt).getTime() >= cutoffMs &&
        isWithinDateBounds(o.paidAt || o.createdAt, bounds)
    );
    const revenueINR = paidInWindow
      .filter((o) => String(o.currency || 'INR').toUpperCase() === 'INR')
      .reduce((s, o) => s + Number(o.amount || 0), 0);
    const revenueUSD = paidInWindow
      .filter((o) => String(o.currency || 'INR').toUpperCase() === 'USD')
      .reduce((s, o) => s + Number(o.amount || 0), 0);

    const rows = [
      { metric: 'New Registered Artists & Labels (Window)', value: usersInWindow.length, unit: 'Users' },
      { metric: 'Total Active Platform Accounts', value: users.length, unit: 'Users' },
      { metric: 'Releases Submitted (Window)', value: releasesInWindow.length, unit: 'Releases' },
      { metric: 'Total Catalog Releases', value: releases.length, unit: 'Releases' },
      { metric: 'Verified Paid Orders (Window)', value: paidInWindow.length, unit: 'Orders' },
      { metric: 'Verified Paid Revenue (INR, Window)', value: Number(revenueINR.toFixed(2)), unit: 'INR' },
      { metric: 'Verified Paid Revenue (USD, Window)', value: Number(revenueUSD.toFixed(2)), unit: 'USD' },
      { metric: 'Pending KYC Queue', value: users.filter((u) => u.kyc?.status === 'Pending').length, unit: 'Profiles' },
      { metric: 'Completed AI Compliance Scans', value: aiResults.length, unit: 'Scans' }
    ];

    const title = `${type.charAt(0).toUpperCase() + type.slice(1)} Platform Report`;
    return finalizeReport({
      reportType: type,
      title,
      sheetName: `${type.charAt(0).toUpperCase() + type.slice(1)} Summary`,
      windowDays,
      filters,
      summary: {
        newUsers: usersInWindow.length,
        releasesSubmitted: releasesInWindow.length,
        paidOrders: paidInWindow.length,
        paidRevenueINR: Number(revenueINR.toFixed(2)),
        paidRevenueUSD: Number(revenueUSD.toFixed(2))
      },
      columns: [
        { key: 'metric', header: 'Metric', type: 'string', width: 38 },
        { key: 'value', header: 'Verified Value', type: 'number', width: 18 },
        { key: 'unit', header: 'Unit', type: 'string', width: 14 }
      ],
      rows,
      extraSheets: [
        {
          name: 'Orders in Window',
          columns: [
            { key: 'orderId', header: 'Order ID', type: 'string', width: 22 },
            { key: 'userEmail', header: 'Customer Email', type: 'string', width: 28 },
            { key: 'planName', header: 'Plan', type: 'string', width: 24 },
            { key: 'currency', header: 'Currency', type: 'string', width: 10 },
            { key: 'amount', header: 'Amount', type: 'number', width: 14 },
            { key: 'gateway', header: 'Gateway', type: 'string', width: 14 },
            { key: 'paidAt', header: 'Paid At (UTC)', type: 'datetime', width: 22 }
          ],
          rows: paidInWindow.map((o) => ({
            orderId: o.orderId,
            userEmail: o.userEmail,
            planName: o.planName,
            currency: o.currency || 'INR',
            amount: Number(o.amount || 0),
            gateway: o.gateway || 'RAZORPAY',
            paidAt: o.paidAt || o.createdAt
          }))
        }
      ],
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_${type}_Platform_Report_${todaySlug}`
    });
  }

  if (type === 'users') {
    const rows = users
      .filter((u) => isWithinDateBounds(u.createdAt, bounds) && matchesStatusFilter(u.accountStatus || 'active', filters.status))
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        role: String(u.role || 'artist').toUpperCase(),
        country: u.country || '—',
        accountStatus: u.accountStatus || 'active',
        kycStatus: u.kyc?.status || 'Not Submitted',
        emailVerified: u.isActive ? 'Verified' : 'Unverified',
        createdAt: u.createdAt
      }));
    return finalizeReport({
      reportType: 'users',
      title: 'User Registration Report',
      sheetName: 'User Registrations',
      filters,
      summary: {
        totalUsers: rows.length,
        activeUsers: rows.filter((r) => r.accountStatus === 'active').length,
        kycApproved: rows.filter((r) => r.kycStatus === 'Approved').length
      },
      columns: [
        { key: 'id', header: 'User ID', type: 'string', width: 22 },
        { key: 'fullName', header: 'Full Name', type: 'string', width: 24 },
        { key: 'email', header: 'Email Address', type: 'string', width: 28 },
        { key: 'role', header: 'Role', type: 'string', width: 14 },
        { key: 'country', header: 'Country', type: 'string', width: 16 },
        { key: 'accountStatus', header: 'Account Status', type: 'string', width: 16 },
        { key: 'kycStatus', header: 'KYC Status', type: 'string', width: 16 },
        { key: 'emailVerified', header: 'Email Verification', type: 'string', width: 18 },
        { key: 'createdAt', header: 'Registered At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_User_Registration_Report_${todaySlug}`
    });
  }

  if (type === 'artists') {
    const subMap = new Map(submissions.map((s) => [s.userId, s]));
    const agrMap = new Map<string, any>();
    for (const a of agreements) {
      if (!agrMap.has(a.userId)) agrMap.set(a.userId, a);
    }
    const rows = users
      .filter((u) => isWithinDateBounds(u.createdAt, bounds))
      .map((u) => {
        const dash = dashboardsMap.get(u.id);
        const sub = subMap.get(u.id);
        const agr = agrMap.get(u.id);
        const access = evaluateArtistAccessState(u, sub);
        const acctType = resolveAgreementAccountType(u, sub?.profileData || u.artistProfile);
        const relCount = dash?.releases?.length || 0;
        const userStmts = rawStatements.filter((st) => st.userId === u.id);
        const totalNetRoyalty = userStmts.reduce((s, st) => s + Number(st.netRoyalty || 0), 0);
        return {
          userId: u.id,
          artistName: (sub?.profileData as any)?.stageName || u.fullName,
          email: u.email,
          accountType: acctType === 'label' ? 'LABEL' : 'ARTIST',
          country: u.country || '—',
          profileStatus: access.rawStatus,
          agreementStatus: agr?.status || 'NOT_UPLOADED',
          kycStatus: u.kyc?.status || 'Not Submitted',
          activePlan: dash?.subscription?.planName || 'None',
          releasesCount: relCount,
          verifiedNetRoyaltyINR: Number(totalNetRoyalty.toFixed(2)),
          accountStatus: u.accountStatus || 'active',
          createdAt: u.createdAt
        };
      })
      .filter((r) => matchesStatusFilter(r.profileStatus, filters.status));

    return finalizeReport({
      reportType: 'artists',
      title: 'Artist & Label Directory Report',
      sheetName: 'Artists & Labels',
      filters,
      summary: {
        totalArtistsAndLabels: rows.length,
        approvedAccounts: rows.filter((r) => r.profileStatus === 'APPROVED' && r.agreementStatus === 'APPROVED').length,
        totalCatalogReleases: rows.reduce((s, r) => s + r.releasesCount, 0)
      },
      columns: [
        { key: 'userId', header: 'User ID', type: 'string', width: 22 },
        { key: 'artistName', header: 'Artist / Label Name', type: 'string', width: 24 },
        { key: 'email', header: 'Email Address', type: 'string', width: 28 },
        { key: 'accountType', header: 'Account Type', type: 'string', width: 14 },
        { key: 'country', header: 'Country', type: 'string', width: 15 },
        { key: 'profileStatus', header: 'Profile Status', type: 'string', width: 18 },
        { key: 'agreementStatus', header: 'Agreement Status', type: 'string', width: 18 },
        { key: 'kycStatus', header: 'KYC Status', type: 'string', width: 16 },
        { key: 'activePlan', header: 'Active Plan', type: 'string', width: 22 },
        { key: 'releasesCount', header: 'Releases', type: 'integer', width: 12 },
        { key: 'verifiedNetRoyaltyINR', header: 'Verified Net Royalty (INR)', type: 'currency_inr', width: 24 },
        { key: 'accountStatus', header: 'Account Status', type: 'string', width: 15 },
        { key: 'createdAt', header: 'Joined At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Artist_Report_${todaySlug}`
    });
  }

  if (type === 'releases') {
    const rows = releases
      .filter((r) => isWithinDateBounds(r.submittedAt || r.releaseDate, bounds) && matchesStatusFilter(r.status, filters.status))
      .map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        ownerEmail: r.ownerEmail,
        format: r.type || 'Single',
        genre: r.primaryGenre || '—',
        upc: r.upc || 'Pending',
        tracksCount: r.tracks?.length || 0,
        status: r.status,
        releaseDate: r.releaseDate || '',
        submittedAt: r.submittedAt || ''
      }));

    return finalizeReport({
      reportType: 'releases',
      title: 'Release Operations Report',
      sheetName: 'Release Operations',
      filters,
      summary: {
        totalReleases: rows.length,
        liveReleases: rows.filter((r) => ['Live', 'Distributed', 'Delivered'].includes(r.status)).length,
        pendingReview: rows.filter((r) => ['Submitted', 'Under Review'].includes(r.status)).length
      },
      columns: [
        { key: 'id', header: 'Release ID', type: 'string', width: 22 },
        { key: 'title', header: 'Release Title', type: 'string', width: 28 },
        { key: 'artist', header: 'Primary Artist', type: 'string', width: 24 },
        { key: 'ownerEmail', header: 'Owner Email', type: 'string', width: 28 },
        { key: 'format', header: 'Format', type: 'string', width: 12 },
        { key: 'genre', header: 'Genre', type: 'string', width: 16 },
        { key: 'upc', header: 'UPC', type: 'string', width: 18 },
        { key: 'tracksCount', header: 'Tracks', type: 'integer', width: 10 },
        { key: 'status', header: 'Status', type: 'string', width: 18 },
        { key: 'releaseDate', header: 'Release Date', type: 'date', width: 14 },
        { key: 'submittedAt', header: 'Submitted At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Release_Operations_Report_${todaySlug}`
    });
  }

  if (type === 'revenue') {
    const filteredOrders = orders.filter(
      (o) => isWithinDateBounds(o.paidAt || o.createdAt, bounds) && matchesStatusFilter(o.status, filters.status)
    );
    const rows = filteredOrders.map((o) => {
      const currency = String(o.currency || 'INR').toUpperCase();
      const amt = Number(o.amount || 0);
      return {
        orderId: o.orderId,
        paymentId: o.paymentId || '—',
        userEmail: o.userEmail,
        planName: o.planName,
        gateway: o.gateway || 'RAZORPAY',
        currency,
        amountINR: currency === 'INR' ? Number(amt.toFixed(2)) : 0,
        amountUSD: currency === 'USD' ? Number(amt.toFixed(2)) : 0,
        status: o.status,
        countedInRevenue: o.status === 'paid' ? 'YES' : 'NO',
        createdAt: o.paidAt || o.createdAt
      };
    });

    const paidFiltered = filteredOrders.filter((o) => o.status === 'paid');
    const verifiedINR = paidFiltered
      .filter((o) => String(o.currency || 'INR').toUpperCase() === 'INR')
      .reduce((s, o) => s + Number(o.amount || 0), 0);
    const verifiedUSD = paidFiltered
      .filter((o) => String(o.currency || 'INR').toUpperCase() === 'USD')
      .reduce((s, o) => s + Number(o.amount || 0), 0);

    return finalizeReport({
      reportType: 'revenue',
      title: 'Verified Revenue Report',
      sheetName: 'Revenue Ledger',
      filters,
      summary: {
        totalOrders: rows.length,
        paidOrders: paidFiltered.length,
        verifiedPaidRevenueINR: Number(verifiedINR.toFixed(2)),
        verifiedPaidRevenueUSD: Number(verifiedUSD.toFixed(2))
      },
      columns: [
        { key: 'orderId', header: 'Order ID', type: 'string', width: 22 },
        { key: 'paymentId', header: 'Payment ID', type: 'string', width: 22 },
        { key: 'userEmail', header: 'Customer Email', type: 'string', width: 28 },
        { key: 'planName', header: 'Plan Name', type: 'string', width: 24 },
        { key: 'gateway', header: 'Gateway', type: 'string', width: 14 },
        { key: 'currency', header: 'Currency', type: 'string', width: 10 },
        { key: 'amountINR', header: 'Amount (INR)', type: 'currency_inr', width: 16 },
        { key: 'amountUSD', header: 'Amount (USD)', type: 'currency_usd', width: 16 },
        { key: 'status', header: 'Order Status', type: 'string', width: 14 },
        { key: 'countedInRevenue', header: 'Counted in Revenue', type: 'string', width: 18 },
        { key: 'createdAt', header: 'Timestamp (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Revenue_Report_${todaySlug}`
    });
  }

  if (type === 'royalties') {
    const filteredStmts = rawStatements.filter((st) => {
      const owner = userById.get(st.userId);
      if (!includeTest && owner && isTestOrDemoUser(owner)) return false;
      const dateStr = st.month ? `${st.month}-01T00:00:00.000Z` : st.createdAt;
      if (!isWithinDateBounds(dateStr, bounds)) return false;
      if (!matchesStatusFilter(st.status, filters.status)) return false;
      return true;
    });

    const rows = filteredStmts.map((st) => {
      const owner = userById.get(st.userId);
      const dsp = st.dspBreakdown || {};
      return {
        statementId: st.statementRef || st.id,
        artistName: owner?.fullName || 'Artist',
        artistEmail: owner?.email || '—',
        month: st.month,
        monthLabel: st.monthLabel || st.month,
        status: st.status || 'Cleared',
        streams: Number(st.streams || 0),
        grossRoyaltyINR: Number(st.grossRoyalty || 0),
        netRoyaltyINR: Number(st.netRoyalty || 0),
        spotifyINR: Number(dsp.spotify || 0),
        appleMusicINR: Number(dsp.appleMusic || 0),
        youtubeMusicINR: Number(dsp.youtubeMusic || 0),
        jioSaavnINR: Number(dsp.jioSaavn || 0),
        amazonMusicINR: Number(dsp.amazonMusic || 0),
        payoutDate: st.payoutDate || ''
      };
    });

    return finalizeReport({
      reportType: 'royalties',
      title: 'Platform Royalty Statements Report',
      sheetName: 'Royalty Statements',
      filters,
      summary: {
        totalStatements: rows.length,
        totalStreams: rows.reduce((s, r) => s + r.streams, 0),
        totalGrossINR: Number(rows.reduce((s, r) => s + r.grossRoyaltyINR, 0).toFixed(2)),
        totalNetINR: Number(rows.reduce((s, r) => s + r.netRoyaltyINR, 0).toFixed(2))
      },
      columns: [
        { key: 'statementId', header: 'Statement Ref', type: 'string', width: 20 },
        { key: 'artistName', header: 'Artist Name', type: 'string', width: 22 },
        { key: 'artistEmail', header: 'Artist Email', type: 'string', width: 28 },
        { key: 'month', header: 'Month Code', type: 'string', width: 12 },
        { key: 'monthLabel', header: 'Reporting Cycle', type: 'string', width: 16 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'streams', header: 'Verified Streams', type: 'integer', width: 16 },
        { key: 'grossRoyaltyINR', header: 'Gross Royalty (INR)', type: 'currency_inr', width: 20 },
        { key: 'netRoyaltyINR', header: 'Net Artist Share (INR)', type: 'currency_inr', width: 22 },
        { key: 'spotifyINR', header: 'Spotify (INR)', type: 'currency_inr', width: 16 },
        { key: 'appleMusicINR', header: 'Apple Music (INR)', type: 'currency_inr', width: 18 },
        { key: 'youtubeMusicINR', header: 'YouTube Music (INR)', type: 'currency_inr', width: 18 },
        { key: 'jioSaavnINR', header: 'JioSaavn (INR)', type: 'currency_inr', width: 16 },
        { key: 'amazonMusicINR', header: 'Amazon Music (INR)', type: 'currency_inr', width: 18 },
        { key: 'payoutDate', header: 'Settlement Date', type: 'date', width: 16 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Royalty_Report_${todaySlug}`
    });
  }

  if (type === 'payments') {
    const paymentRows: any[] = [];
    for (const o of orders) {
      if (!isWithinDateBounds(o.paidAt || o.createdAt, bounds)) continue;
      if (!matchesStatusFilter(o.status, filters.status)) continue;
      const currency = String(o.currency || 'INR').toUpperCase();
      paymentRows.push({
        referenceId: o.paymentId || o.orderId,
        orderId: o.orderId,
        category: 'Incoming Order Payment',
        partyEmail: o.userEmail,
        planOrMethod: o.planName,
        gateway: o.gateway || 'RAZORPAY',
        currency,
        amountINR: currency === 'INR' ? Number(o.amount || 0) : 0,
        amountUSD: currency === 'USD' ? Number(o.amount || 0) : 0,
        status: o.status,
        timestamp: o.paidAt || o.createdAt
      });
    }
    for (const p of rawPayouts) {
      const owner = userById.get(p.userId);
      if (!includeTest && owner && isTestOrDemoUser(owner)) continue;
      const ts = p.paidAt || p.processedAt || p.requestedAt || p.createdAt;
      if (!isWithinDateBounds(ts, bounds)) continue;
      if (!matchesStatusFilter(p.status, filters.status)) continue;
      paymentRows.push({
        referenceId: p.reference || p.id,
        orderId: p.id,
        category: 'Artist Royalty Payout',
        partyEmail: owner?.email || '—',
        planOrMethod: p.method || 'Bank Transfer',
        gateway: 'BANK_SETTLEMENT',
        currency: 'INR',
        amountINR: Number(p.amountINR || 0),
        amountUSD: 0,
        status: p.status,
        timestamp: ts
      });
    }

    return finalizeReport({
      reportType: 'payments',
      title: 'Payments & Settlements Report',
      sheetName: 'Payments & Payouts',
      filters,
      summary: {
        totalRecords: paymentRows.length,
        incomingPaymentsCount: paymentRows.filter((r) => r.category === 'Incoming Order Payment').length,
        payoutRequestsCount: paymentRows.filter((r) => r.category === 'Artist Royalty Payout').length
      },
      columns: [
        { key: 'referenceId', header: 'Payment / Reference ID', type: 'string', width: 24 },
        { key: 'orderId', header: 'Order / Payout ID', type: 'string', width: 22 },
        { key: 'category', header: 'Transaction Category', type: 'string', width: 22 },
        { key: 'partyEmail', header: 'User Email', type: 'string', width: 28 },
        { key: 'planOrMethod', header: 'Plan / Method', type: 'string', width: 24 },
        { key: 'gateway', header: 'Gateway / Channel', type: 'string', width: 18 },
        { key: 'currency', header: 'Currency', type: 'string', width: 10 },
        { key: 'amountINR', header: 'Amount (INR)', type: 'currency_inr', width: 16 },
        { key: 'amountUSD', header: 'Amount (USD)', type: 'currency_usd', width: 16 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'timestamp', header: 'Timestamp (UTC)', type: 'datetime', width: 22 }
      ],
      rows: paymentRows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Payment_Report_${todaySlug}`
    });
  }

  if (type === 'orders') {
    const rows = orders
      .filter((o) => isWithinDateBounds(o.createdAt, bounds) && matchesStatusFilter(o.status, filters.status))
      .map((o) => {
        const currency = String(o.currency || 'INR').toUpperCase();
        return {
          orderId: o.orderId,
          gatewayOrderId: o.gatewayOrderId || '—',
          paymentId: o.paymentId || '—',
          userEmail: o.userEmail,
          planId: o.planId,
          planName: o.planName,
          gateway: o.gateway || 'RAZORPAY',
          currency,
          amount: Number(o.amount || 0),
          refundedAmount: Number(o.refundedAmount || 0),
          status: o.status,
          createdAt: o.createdAt,
          paidAt: o.paidAt || ''
        };
      });

    return finalizeReport({
      reportType: 'orders',
      title: 'Platform Orders Report',
      sheetName: 'Orders Ledger',
      filters,
      summary: {
        totalOrders: rows.length,
        paidOrders: rows.filter((r) => r.status === 'paid').length,
        pendingOrders: rows.filter((r) => r.status === 'created').length,
        failedOrders: rows.filter((r) => r.status === 'failed' || r.status === 'cancelled').length,
        refundedOrders: rows.filter((r) => r.status === 'refunded').length
      },
      columns: [
        { key: 'orderId', header: 'Order ID', type: 'string', width: 22 },
        { key: 'gatewayOrderId', header: 'Gateway Order ID', type: 'string', width: 22 },
        { key: 'paymentId', header: 'Payment ID', type: 'string', width: 22 },
        { key: 'userEmail', header: 'Customer Email', type: 'string', width: 28 },
        { key: 'planId', header: 'Plan ID', type: 'string', width: 20 },
        { key: 'planName', header: 'Plan Name', type: 'string', width: 24 },
        { key: 'gateway', header: 'Gateway', type: 'string', width: 14 },
        { key: 'currency', header: 'Currency', type: 'string', width: 10 },
        { key: 'amount', header: 'Amount', type: 'number', width: 14 },
        { key: 'refundedAmount', header: 'Refunded Amount', type: 'number', width: 16 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'createdAt', header: 'Created At (UTC)', type: 'datetime', width: 22 },
        { key: 'paidAt', header: 'Paid At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Order_Report_${todaySlug}`
    });
  }

  if (type === 'support') {
    const ticketRows: any[] = [];
    for (const u of users) {
      const dash = dashboardsMap.get(u.id);
      for (const t of dash?.tickets || []) {
        const created = t.updatedAt || '';
        if (!isWithinDateBounds(created, bounds)) continue;
        if (!matchesStatusFilter(t.status, filters.status)) continue;
        ticketRows.push({
          ticketId: t.id,
          source: 'Artist Support Ticket',
          userName: u.fullName,
          userEmail: u.email,
          subject: t.subject || 'Support Request',
          category: t.category || 'General',
          priority: t.priority || 'Normal',
          status: t.status || 'Open',
          replyCount: Array.isArray(t.messages) ? t.messages.length : 0,
          createdAt: created
        });
      }
    }
    const contactList = Array.isArray(contactSubmissions) ? contactSubmissions : [];
    for (const cItem of contactList) {
      const created = cItem.createdAt || '';
      if (!isWithinDateBounds(created, bounds)) continue;
      if (!matchesStatusFilter(cItem.status || 'Open', filters.status)) continue;
      ticketRows.push({
        ticketId: cItem.id || `contact_${ticketRows.length + 1}`,
        source: 'Public Contact Inquiry',
        userName: cItem.name || 'Visitor',
        userEmail: cItem.email || '—',
        subject: cItem.subject || cItem.message?.slice(0, 80) || 'Contact Message',
        category: cItem.category || 'Inquiry',
        priority: 'Normal',
        status: cItem.status || 'Open',
        replyCount: 0,
        createdAt: created
      });
    }

    return finalizeReport({
      reportType: 'support',
      title: 'Support & Tickets Report',
      sheetName: 'Support Tickets',
      filters,
      summary: {
        totalTickets: ticketRows.length,
        openTickets: ticketRows.filter((r) => String(r.status).toLowerCase() !== 'resolved' && String(r.status).toLowerCase() !== 'closed').length,
        resolvedTickets: ticketRows.filter((r) => String(r.status).toLowerCase() === 'resolved' || String(r.status).toLowerCase() === 'closed').length
      },
      columns: [
        { key: 'ticketId', header: 'Ticket ID', type: 'string', width: 20 },
        { key: 'source', header: 'Source', type: 'string', width: 22 },
        { key: 'userName', header: 'Requester Name', type: 'string', width: 22 },
        { key: 'userEmail', header: 'Requester Email', type: 'string', width: 28 },
        { key: 'subject', header: 'Subject', type: 'string', width: 34 },
        { key: 'category', header: 'Category', type: 'string', width: 16 },
        { key: 'priority', header: 'Priority', type: 'string', width: 12 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'replyCount', header: 'Replies', type: 'integer', width: 10 },
        { key: 'createdAt', header: 'Created At (UTC)', type: 'datetime', width: 22 }
      ],
      rows: ticketRows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: `Naadferry_Support_Report_${todaySlug}`
    });
  }

  if (type === 'security' || type === 'audit-trail') {
    const isSecurityOnly = type === 'security';
    const securityRegex = /(LOGIN|OTP|AUTH|LOCK|SUSPEND|TERMINAT|PASSWORD|HANDOFF|SESSION|TOKEN|ROLE|ADMIN)/i;
    const rows = rawAuditLogs
      .filter((l) => {
        if (!isWithinDateBounds(l.timestamp, bounds)) return false;
        if (isSecurityOnly && !securityRegex.test(String(l.action || '')) && !securityRegex.test(String(l.entityType || ''))) {
          return false;
        }
        return true;
      })
      .map((l) => ({
        id: l.id,
        timestamp: l.timestamp,
        actorEmail: l.actorEmail,
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId || '—',
        details: l.details
      }));

    return finalizeReport({
      reportType: type,
      title: isSecurityOnly ? 'Security & Authentication Report' : 'Immutable Audit Trail Report',
      sheetName: isSecurityOnly ? 'Security Events' : 'Audit Trail',
      filters,
      summary: {
        totalLoggedEvents: rows.length
      },
      columns: [
        { key: 'id', header: 'Event ID', type: 'string', width: 22 },
        { key: 'timestamp', header: 'Timestamp (UTC)', type: 'datetime', width: 22 },
        { key: 'actorEmail', header: 'Actor Email', type: 'string', width: 28 },
        { key: 'actorRole', header: 'Actor Role', type: 'string', width: 16 },
        { key: 'action', header: 'Action', type: 'string', width: 28 },
        { key: 'entityType', header: 'Entity Type', type: 'string', width: 18 },
        { key: 'entityId', header: 'Entity ID', type: 'string', width: 20 },
        { key: 'details', header: 'Details', type: 'string', width: 44 }
      ],
      rows,
      actorRole: actorRoleUpper,
      actorEmail: params.actorUser.email,
      filenameBase: isSecurityOnly ? `Naadferry_Security_Report_${todaySlug}` : `Naadferry_Audit_Trail_Report_${todaySlug}`
    });
  }

  // Default / 'ai': AI Activity & Usage Report
  const aiLogs = (aiStats.logs || [])
    .filter((l: any) => isWithinDateBounds(l.createdAt, bounds))
    .map((l: any) => ({
      id: l.id,
      feature: l.feature,
      model: l.model,
      totalTokens: Number(l.totalTokens || 0),
      actorEmail: l.actorEmail || 'system',
      success: l.success ? 'Success' : 'Failed',
      createdAt: l.createdAt
    }));

  return finalizeReport({
    reportType: 'ai',
    title: 'AI Activity & Usage Report',
    sheetName: 'AI Usage Logs',
    filters,
    summary: {
      totalAiReviewScans: aiJobs.length,
      completedReviews: aiResults.length,
      assistantAndApiCalls: aiLogs.length,
      totalTokensLogged: aiStats.totalTokens || 0
    },
    columns: [
      { key: 'id', header: 'Log ID', type: 'string', width: 22 },
      { key: 'feature', header: 'AI Feature', type: 'string', width: 24 },
      { key: 'model', header: 'Model', type: 'string', width: 24 },
      { key: 'totalTokens', header: 'Total Tokens', type: 'integer', width: 14 },
      { key: 'actorEmail', header: 'Actor', type: 'string', width: 28 },
      { key: 'success', header: 'Outcome', type: 'string', width: 12 },
      { key: 'createdAt', header: 'Timestamp (UTC)', type: 'datetime', width: 22 }
    ],
    rows: aiLogs,
    actorRole: actorRoleUpper,
    actorEmail: params.actorUser.email,
    filenameBase: `Naadferry_AI_Activity_Report_${todaySlug}`
  });
}

// ==================== ARTIST / LABEL SCOPED REPORT GENERATOR ====================

export async function generateArtistReport(params: {
  sql: SqlDriver;
  rawType: string;
  user: StoredUser;
  filters?: ReportFilterOptions;
}): Promise<GeneratedReportResult> {
  const type = normalizeArtistReportType(params.rawType);
  const filters: ReportFilterOptions = params.filters || {};
  const bounds = parseDateBounds(filters);
  const user = params.user;
  const roleLabel =
    String(user.role || '').toLowerCase() === 'label_manager' ? 'LABEL' : String(user.role || 'ARTIST').toUpperCase();
  const todaySlug = new Date().toISOString().slice(0, 10);

  const [dashboard, orders, realFinance, payouts] = await Promise.all([
    dbGetDashboard(params.sql, user),
    dbListOrders(params.sql, user.id),
    computeRealFinancialSummary(params.sql, user.id),
    dbGetPayoutRequests(params.sql, user.id).catch(() => [])
  ]);

  if (realFinance.dataUnavailable && (type === 'revenue' || type === 'royalty-statement' || type === 'payment-history')) {
    throw Object.assign(new Error('Data Unavailable: Unable to query verified royalty statements.'), {
      statusCode: 503
    });
  }

  const releases = dashboard.releases || [];

  if (type === 'my-releases') {
    const rows = releases
      .filter((r) => isWithinDateBounds(r.submittedAt || r.releaseDate, bounds) && matchesStatusFilter(r.status, filters.status))
      .map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        type: r.type || 'Single',
        genre: r.primaryGenre || '—',
        upc: r.upc || 'Pending',
        tracksCount: r.tracks?.length || 0,
        releaseDate: r.releaseDate || '',
        status: r.status || 'Draft',
        streams: Number((r as any).streams || 0),
        submittedAt: r.submittedAt || ''
      }));

    return finalizeReport({
      reportType: 'my-releases',
      title: 'My Releases Report',
      sheetName: 'My Releases',
      filters,
      summary: {
        totalReleases: rows.length,
        liveOrApproved: rows.filter((r) => ['Approved', 'Live', 'Distributed', 'Delivered'].includes(r.status)).length,
        totalTracks: rows.reduce((s, r) => s + r.tracksCount, 0)
      },
      columns: [
        { key: 'id', header: 'Release ID', type: 'string', width: 22 },
        { key: 'title', header: 'Release Title', type: 'string', width: 28 },
        { key: 'artist', header: 'Primary Artist', type: 'string', width: 24 },
        { key: 'type', header: 'Format', type: 'string', width: 12 },
        { key: 'genre', header: 'Primary Genre', type: 'string', width: 16 },
        { key: 'upc', header: 'UPC', type: 'string', width: 18 },
        { key: 'tracksCount', header: 'Tracks', type: 'integer', width: 10 },
        { key: 'releaseDate', header: 'Release Date', type: 'date', width: 14 },
        { key: 'status', header: 'Status', type: 'string', width: 18 },
        { key: 'streams', header: 'Streams', type: 'integer', width: 14 },
        { key: 'submittedAt', header: 'Submitted At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase: `Naadferry_My_Releases_Report_${todaySlug}`
    });
  }

  if (type === 'release-status') {
    const filteredRels = releases.filter(
      (r) => isWithinDateBounds(r.submittedAt || r.releaseDate, bounds) && matchesStatusFilter(r.status, filters.status)
    );
    const aiResults = await Promise.all(filteredRels.map((r) => dbGetLatestAiResult(params.sql, r.id).catch(() => null)));
    const rows = filteredRels.map((r, idx) => {
      const ai = aiResults[idx];
      const riskLevel = ai
        ? ai.riskScore >= 65 || ai.decision === 'rejected'
          ? 'HIGH'
          : ai.riskScore >= 25
            ? 'MEDIUM'
            : 'LOW'
        : 'Pending';
      return {
        releaseId: r.id,
        title: r.title,
        status: r.status || 'Draft',
        aiRiskLevel: riskLevel,
        aiDecision: ai?.recommendedAction || ai?.decision || '—',
        reviewNotes: r.adminChangesRequired || r.adminRejectReason || r.adminReviewNotes || 'None',
        lastReviewedAt: r.lastReviewedAt || ai?.createdAt || '',
        submittedAt: r.submittedAt || ''
      };
    });

    return finalizeReport({
      reportType: 'release-status',
      title: 'Release Status & Review Report',
      sheetName: 'Release Status',
      filters,
      summary: {
        totalReleases: rows.length,
        approvedOrLive: rows.filter((r) => ['Approved', 'Live', 'Distributed', 'Delivered'].includes(r.status)).length,
        actionRequiredOrRejected: rows.filter((r) => ['Rejected', 'Changes Requested', 'Action Required'].includes(r.status)).length
      },
      columns: [
        { key: 'releaseId', header: 'Release ID', type: 'string', width: 22 },
        { key: 'title', header: 'Release Title', type: 'string', width: 28 },
        { key: 'status', header: 'Current Status', type: 'string', width: 18 },
        { key: 'aiRiskLevel', header: 'AI Risk Level', type: 'string', width: 14 },
        { key: 'aiDecision', header: 'AI Recommendation', type: 'string', width: 20 },
        { key: 'reviewNotes', header: 'Reviewer Notes / Feedback', type: 'string', width: 38 },
        { key: 'lastReviewedAt', header: 'Last Reviewed At (UTC)', type: 'datetime', width: 22 },
        { key: 'submittedAt', header: 'Submitted At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase: `Naadferry_Release_Status_Report_${todaySlug}`
    });
  }

  if (type === 'revenue' || type === 'royalty-statement') {
    const baseRecords = filterMonthlyRoyalties(realFinance.monthlyRoyalties || [], {
      month: filters.month,
      fromMonth: filters.fromMonth,
      toMonth: filters.toMonth,
      status: filters.status
    }).filter((r) => {
      if (bounds.fromMs === null && bounds.toMs === null) return true;
      return isWithinDateBounds(`${r.month}-01T00:00:00.000Z`, bounds);
    });

    const rows = buildRoyaltyRows(baseRecords);
    const totalStreams = baseRecords.reduce((s, r) => s + Number(r.streams || 0), 0);
    const totalGross = baseRecords.reduce((s, r) => s + Number(r.grossRoyalty || 0), 0);
    const totalNet = baseRecords.reduce((s, r) => s + Number(r.netRoyalty || 0), 0);

    const trackRows = (realFinance.topTracks || []).map((t: TrackRoyalty, idx: number) => ({
      rank: idx + 1,
      title: t.title,
      artist: t.artist || user.fullName,
      topPlatform: t.topPlatform || 'Spotify',
      streams: Number(t.streams || 0),
      royaltiesINR: Number(t.royalties || 0)
    }));

    return finalizeReport({
      reportType: type,
      title: type === 'revenue' ? 'Artist Revenue Report' : 'Royalty Statement Report',
      sheetName: type === 'revenue' ? 'Monthly Revenue' : 'Royalty Statement',
      filters,
      summary: {
        statementCycles: baseRecords.length,
        totalStreams,
        totalGrossRoyaltyINR: Number(totalGross.toFixed(2)),
        totalNetRoyaltyINR: Number(totalNet.toFixed(2))
      },
      columns: ROYALTY_COLUMNS,
      rows,
      extraSheets:
        trackRows.length > 0
          ? [
              {
                name: 'Top Tracks',
                columns: [
                  { key: 'rank', header: 'Rank', type: 'integer', width: 8 },
                  { key: 'title', header: 'Track Title', type: 'string', width: 28 },
                  { key: 'artist', header: 'Artist', type: 'string', width: 24 },
                  { key: 'topPlatform', header: 'Top Platform', type: 'string', width: 16 },
                  { key: 'streams', header: 'Streams', type: 'integer', width: 14 },
                  { key: 'royaltiesINR', header: 'Net Royalty (INR)', type: 'currency_inr', width: 18 }
                ],
                rows: trackRows
              }
            ]
          : undefined,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase:
        type === 'revenue'
          ? `Naadferry_Artist_Revenue_Report_${todaySlug}`
          : `Naadferry_Royalty_Statement_${todaySlug}`
    });
  }

  if (type === 'payment-history') {
    const rows: any[] = [];
    for (const o of orders) {
      if (o.status !== 'paid' && o.status !== 'refunded' && o.status !== 'disputed') continue;
      const ts = o.paidAt || o.createdAt;
      if (!isWithinDateBounds(ts, bounds)) continue;
      if (!matchesStatusFilter(o.status, filters.status)) continue;
      const currency = String(o.currency || 'INR').toUpperCase();
      rows.push({
        referenceId: o.paymentId || o.orderId,
        orderId: o.orderId,
        entryType: 'Order Payment',
        description: o.planName,
        gateway: o.gateway || 'RAZORPAY',
        currency,
        amountINR: currency === 'INR' ? Number(o.amount || 0) : 0,
        amountUSD: currency === 'USD' ? Number(o.amount || 0) : 0,
        status: o.status,
        timestamp: ts
      });
    }
    for (const p of payouts) {
      const ts = p.paidAt || p.processedAt || p.requestedAt || p.createdAt;
      if (!isWithinDateBounds(ts, bounds)) continue;
      if (!matchesStatusFilter(p.status, filters.status)) continue;
      rows.push({
        referenceId: p.reference || p.id,
        orderId: p.id,
        entryType: 'Royalty Payout',
        description: `${p.method || 'Bank Transfer'} Settlement`,
        gateway: 'BANK_TRANSFER',
        currency: 'INR',
        amountINR: Number(p.amountINR || 0),
        amountUSD: 0,
        status: p.status,
        timestamp: ts
      });
    }
    rows.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());

    return finalizeReport({
      reportType: 'payment-history',
      title: 'Payment & Payout History Report',
      sheetName: 'Payment History',
      filters,
      summary: {
        totalTransactions: rows.length,
        orderPayments: rows.filter((r) => r.entryType === 'Order Payment').length,
        royaltyPayouts: rows.filter((r) => r.entryType === 'Royalty Payout').length
      },
      columns: [
        { key: 'referenceId', header: 'Payment / Reference ID', type: 'string', width: 24 },
        { key: 'orderId', header: 'Order / Payout ID', type: 'string', width: 22 },
        { key: 'entryType', header: 'Entry Type', type: 'string', width: 16 },
        { key: 'description', header: 'Plan / Settlement Method', type: 'string', width: 28 },
        { key: 'gateway', header: 'Gateway', type: 'string', width: 16 },
        { key: 'currency', header: 'Currency', type: 'string', width: 10 },
        { key: 'amountINR', header: 'Amount (INR)', type: 'currency_inr', width: 16 },
        { key: 'amountUSD', header: 'Amount (USD)', type: 'currency_usd', width: 16 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'timestamp', header: 'Timestamp (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase: `Naadferry_Payment_History_${todaySlug}`
    });
  }

  if (type === 'order-history') {
    const rows = orders
      .filter((o) => isWithinDateBounds(o.createdAt, bounds) && matchesStatusFilter(o.status, filters.status))
      .map((o) => ({
        orderId: o.orderId,
        gatewayOrderId: o.gatewayOrderId || '—',
        paymentId: o.paymentId || '—',
        planName: o.planName,
        gateway: o.gateway || 'RAZORPAY',
        currency: o.currency || 'INR',
        amount: Number(o.amount || 0),
        status: o.status,
        createdAt: o.createdAt,
        paidAt: o.paidAt || ''
      }));

    return finalizeReport({
      reportType: 'order-history',
      title: 'Order History Report',
      sheetName: 'Order History',
      filters,
      summary: {
        totalOrders: rows.length,
        paidOrders: rows.filter((r) => r.status === 'paid').length,
        pendingOrFailed: rows.filter((r) => r.status !== 'paid').length
      },
      columns: [
        { key: 'orderId', header: 'Order ID', type: 'string', width: 22 },
        { key: 'gatewayOrderId', header: 'Gateway Order ID', type: 'string', width: 22 },
        { key: 'paymentId', header: 'Payment ID', type: 'string', width: 22 },
        { key: 'planName', header: 'Plan Name', type: 'string', width: 24 },
        { key: 'gateway', header: 'Gateway', type: 'string', width: 14 },
        { key: 'currency', header: 'Currency', type: 'string', width: 10 },
        { key: 'amount', header: 'Amount', type: 'number', width: 14 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'createdAt', header: 'Created At (UTC)', type: 'datetime', width: 22 },
        { key: 'paidAt', header: 'Paid At (UTC)', type: 'datetime', width: 22 }
      ],
      rows,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase: `Naadferry_Order_History_${todaySlug}`
    });
  }

  if (type === 'subscription') {
    const sub = dashboard.subscription;
    const paidPlanOrders = orders.filter((o) => o.status === 'paid');
    const rows: any[] = [];
    if (sub) {
      rows.push({
        planId: sub.planId,
        planName: sub.planName,
        billingFrequency: sub.billingFrequency || 'one-time',
        allowance: sub.autoRenew ? 'Auto-Renew Enabled' : 'Standard / One-Time',
        status: sub.status,
        renewalStatus: sub.renewalStatus || 'active',
        startedAt: sub.startedAt || '',
        expiresAt: sub.expiresAt || '',
        daysRemaining: sub.daysRemaining ?? 0,
        orderId: sub.orderId || '—'
      });
    }
    for (const o of paidPlanOrders) {
      if (sub && o.orderId === sub.orderId) continue;
      rows.push({
        planId: o.planId,
        planName: o.planName,
        billingFrequency: 'historical',
        allowance: 'Linked Plan Order',
        status: o.status,
        renewalStatus: '—',
        startedAt: o.paidAt || o.createdAt,
        expiresAt: '',
        daysRemaining: 0,
        orderId: o.orderId
      });
    }

    return finalizeReport({
      reportType: 'subscription',
      title: 'Subscription & Plan Entitlements Report',
      sheetName: 'Subscriptions',
      filters,
      summary: {
        activePlan: sub?.planName || 'None',
        activeStatus: sub?.status || 'Inactive',
        totalPlanRecords: rows.length
      },
      columns: [
        { key: 'planId', header: 'Plan ID', type: 'string', width: 22 },
        { key: 'planName', header: 'Plan Name', type: 'string', width: 26 },
        { key: 'billingFrequency', header: 'Billing Frequency', type: 'string', width: 18 },
        { key: 'allowance', header: 'Renewal Mode / Plan Type', type: 'string', width: 24 },
        { key: 'status', header: 'Status', type: 'string', width: 14 },
        { key: 'renewalStatus', header: 'Renewal Status', type: 'string', width: 16 },
        { key: 'startedAt', header: 'Started At (UTC)', type: 'datetime', width: 22 },
        { key: 'expiresAt', header: 'Expires At (UTC)', type: 'datetime', width: 22 },
        { key: 'daysRemaining', header: 'Days Remaining', type: 'integer', width: 16 },
        { key: 'orderId', header: 'Order ID', type: 'string', width: 22 }
      ],
      rows,
      actorRole: roleLabel,
      actorEmail: user.email,
      filenameBase: `Naadferry_Subscription_Report_${todaySlug}`
    });
  }

  // 'distribution' — Distribution Manifest Report
  const distRows: any[] = [];
  for (const rel of releases) {
    if (!isWithinDateBounds(rel.releaseDate || rel.submittedAt, bounds)) continue;
    if (!matchesStatusFilter(rel.status, filters.status)) continue;
    const stores =
      Array.isArray(rel.distributionPlatforms) && rel.distributionPlatforms.length > 0
        ? rel.distributionPlatforms.join(', ')
        : 'All Major DSPs';
    const tracks = rel.tracks || [];
    if (tracks.length === 0) {
      distRows.push({
        releaseId: rel.id,
        releaseTitle: rel.title,
        releaseStatus: rel.status,
        upc: rel.upc || 'Pending',
        trackNumber: 1,
        trackTitle: rel.title,
        primaryArtist: rel.artist,
        featuredArtists: '—',
        isrc: 'Pending',
        stores,
        releaseDate: rel.releaseDate || ''
      });
    } else {
      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i];
        distRows.push({
          releaseId: rel.id,
          releaseTitle: rel.title,
          releaseStatus: rel.status,
          upc: rel.upc || 'Pending',
          trackNumber: t.trackNumber || i + 1,
          trackTitle: t.title || rel.title,
          primaryArtist: t.primaryArtist || rel.artist,
          featuredArtists: Array.isArray(t.featuredArtists) ? t.featuredArtists.join(', ') : t.featuredArtists || '—',
          isrc: t.isrc || 'Pending',
          stores,
          releaseDate: rel.releaseDate || ''
        });
      }
    }
  }

  return finalizeReport({
    reportType: 'distribution',
    title: 'DSP Distribution Manifest Report',
    sheetName: 'Distribution Manifest',
    filters,
    summary: {
      totalTrackDeliveries: distRows.length,
      distinctReleases: new Set(distRows.map((d) => d.releaseId)).size
    },
    columns: [
      { key: 'releaseId', header: 'Release ID', type: 'string', width: 22 },
      { key: 'releaseTitle', header: 'Release Title', type: 'string', width: 28 },
      { key: 'releaseStatus', header: 'Delivery Status', type: 'string', width: 16 },
      { key: 'upc', header: 'UPC', type: 'string', width: 18 },
      { key: 'trackNumber', header: 'Track #', type: 'integer', width: 10 },
      { key: 'trackTitle', header: 'Track Title', type: 'string', width: 28 },
      { key: 'primaryArtist', header: 'Primary Artist', type: 'string', width: 22 },
      { key: 'featuredArtists', header: 'Featured Artists', type: 'string', width: 22 },
      { key: 'isrc', header: 'ISRC', type: 'string', width: 16 },
      { key: 'stores', header: 'Selected DSPs', type: 'string', width: 32 },
      { key: 'releaseDate', header: 'Release Date', type: 'date', width: 14 }
    ],
    rows: distRows,
    actorRole: roleLabel,
    actorEmail: user.email,
    filenameBase: `Naadferry_Distribution_Report_${todaySlug}`
  });
}

// ==================== SHARED ROYALTY EXPORT BUILDER ====================

export const ROYALTY_COLUMNS: SpreadsheetColumn[] = [
  { key: 'statementId', header: 'Statement ID', type: 'string', width: 20 },
  { key: 'month', header: 'Month Code', type: 'string', width: 12 },
  { key: 'monthLabel', header: 'Reporting Cycle', type: 'string', width: 16 },
  { key: 'status', header: 'Status', type: 'string', width: 12 },
  { key: 'streams', header: 'Verified Streams', type: 'integer', width: 16 },
  { key: 'grossRoyalty', header: 'Gross Royalty (INR)', type: 'currency_inr', width: 20 },
  { key: 'netRoyalty', header: 'Artist Net Share (INR)', type: 'currency_inr', width: 22 },
  { key: 'avgRpm', header: 'Avg RPM (INR)', type: 'currency_inr', width: 16 },
  { key: 'spotify', header: 'Spotify (INR)', type: 'currency_inr', width: 16 },
  { key: 'appleMusic', header: 'Apple Music (INR)', type: 'currency_inr', width: 18 },
  { key: 'youtubeMusic', header: 'YouTube Music (INR)', type: 'currency_inr', width: 18 },
  { key: 'jioSaavn', header: 'JioSaavn (INR)', type: 'currency_inr', width: 16 },
  { key: 'amazonMusic', header: 'Amazon Music (INR)', type: 'currency_inr', width: 18 },
  { key: 'otherDSPs', header: 'Other DSPs (INR)', type: 'currency_inr', width: 16 },
  { key: 'payoutDate', header: 'Settlement Date', type: 'string', width: 20 }
];

export function buildRoyaltyRows(records: MonthlyRoyalty[]): Record<string, any>[] {
  const rows: Record<string, any>[] = records.map((r) => {
    const rpm = r.streams > 0 ? (r.netRoyalty / r.streams) * 1000 : 0;
    return {
      statementId: r.statementId,
      month: r.month,
      monthLabel: r.monthLabel,
      status: r.status,
      streams: Math.round(r.streams || 0),
      grossRoyalty: Number((r.grossRoyalty || 0).toFixed(2)),
      netRoyalty: Number((r.netRoyalty || 0).toFixed(2)),
      avgRpm: Number(rpm.toFixed(2)),
      spotify: Number((r.spotify || 0).toFixed(2)),
      appleMusic: Number((r.appleMusic || 0).toFixed(2)),
      youtubeMusic: Number((r.youtubeMusic || 0).toFixed(2)),
      jioSaavn: Number((r.jioSaavn || 0).toFixed(2)),
      amazonMusic: Number((r.amazonMusic || 0).toFixed(2)),
      otherDSPs: Number((r.otherDSPs || 0).toFixed(2)),
      payoutDate: r.payoutDate || 'In Clearance Pipeline'
    };
  });

  if (records.length > 0) {
    const totals = records.reduce(
      (acc, r) => {
        acc.streams += r.streams || 0;
        acc.gross += r.grossRoyalty || 0;
        acc.net += r.netRoyalty || 0;
        acc.spotify += r.spotify || 0;
        acc.apple += r.appleMusic || 0;
        acc.youtube += r.youtubeMusic || 0;
        acc.jio += r.jioSaavn || 0;
        acc.amazon += r.amazonMusic || 0;
        acc.other += r.otherDSPs || 0;
        return acc;
      },
      { streams: 0, gross: 0, net: 0, spotify: 0, apple: 0, youtube: 0, jio: 0, amazon: 0, other: 0 }
    );
    const totalRpm = totals.streams > 0 ? (totals.net / totals.streams) * 1000 : 0;
    rows.push({
      statementId: 'SUMMARY TOTAL',
      month: '',
      monthLabel: `${records.length} Month(s)`,
      status: '',
      streams: Math.round(totals.streams),
      grossRoyalty: Number(totals.gross.toFixed(2)),
      netRoyalty: Number(totals.net.toFixed(2)),
      avgRpm: Number(totalRpm.toFixed(2)),
      spotify: Number(totals.spotify.toFixed(2)),
      appleMusic: Number(totals.apple.toFixed(2)),
      youtubeMusic: Number(totals.youtube.toFixed(2)),
      jioSaavn: Number(totals.jio.toFixed(2)),
      amazonMusic: Number(totals.amazon.toFixed(2)),
      otherDSPs: Number(totals.other.toFixed(2)),
      payoutDate: ''
    });
  }

  return rows;
}

export function buildForecastExportSpec(params: {
  monthlyRoyalties: MonthlyRoyalty[];
  modelType: ForecastModelType;
  scenario: ForecastScenario;
  confidenceLevel: 80 | 90 | 95;
  plannedReleases: number;
  playlistTraction: boolean;
  user: StoredUser;
}) {
  const forecast = generateRoyaltyForecast(params.monthlyRoyalties, {
    modelType: params.modelType,
    scenario: params.scenario,
    confidenceLevel: params.confidenceLevel,
    plannedReleases: params.plannedReleases,
    playlistTraction: params.playlistTraction
  });
  if (!forecast.available) {
    return { available: false as const, reason: forecast.unavailableReason };
  }

  const columns: SpreadsheetColumn[] = [
    { key: 'month', header: 'Month', type: 'string', width: 12 },
    { key: 'cycleLabel', header: 'Cycle Label', type: 'string', width: 16 },
    { key: 'recordType', header: 'Record Type', type: 'string', width: 24 },
    { key: 'statusOrModel', header: 'Status / Model', type: 'string', width: 26 },
    { key: 'netRoyalty', header: 'Projected / Actual Net Royalty (INR)', type: 'currency_inr', width: 28 },
    { key: 'lowerBound', header: `Lower Bound (${params.confidenceLevel}% CI)`, type: 'currency_inr', width: 22 },
    { key: 'upperBound', header: `Upper Bound (${params.confidenceLevel}% CI)`, type: 'currency_inr', width: 22 },
    { key: 'projectedStreams', header: 'Projected Streams', type: 'integer', width: 18 }
  ];

  const rows = forecast.combinedChartData.map((pt) => ({
    month: pt.month,
    cycleLabel: pt.monthLabel,
    recordType: pt.isForecast ? 'Forecast (ML Projections)' : 'Historical Actuals',
    statusOrModel: pt.isForecast ? `${params.modelType.toUpperCase()} (${params.scenario})` : pt.status || 'Verified',
    netRoyalty: Number(((pt.isForecast ? pt.forecastNet : pt.actualNet) || 0).toFixed(2)),
    lowerBound: pt.lowerBound !== undefined ? Number(pt.lowerBound.toFixed(2)) : '',
    upperBound: pt.upperBound !== undefined ? Number(pt.upperBound.toFixed(2)) : '',
    projectedStreams: Math.round((pt.isForecast ? pt.forecastStreams : pt.actualStreams) || 0)
  }));

  const projectionColumns: SpreadsheetColumn[] = [
    { key: 'monthLabel', header: 'Projected Cycle', type: 'string', width: 18 },
    { key: 'projectedNetRoyalty', header: 'Expected Net Royalty (INR)', type: 'currency_inr', width: 24 },
    { key: 'lowerBound', header: `Lower Bound (${params.confidenceLevel}% CI)`, type: 'currency_inr', width: 22 },
    { key: 'upperBound', header: `Upper Bound (${params.confidenceLevel}% CI)`, type: 'currency_inr', width: 22 },
    { key: 'projectedStreams', header: 'Projected Streams', type: 'integer', width: 18 },
    { key: 'spotify', header: 'Spotify (INR)', type: 'currency_inr', width: 16 },
    { key: 'appleMusic', header: 'Apple Music (INR)', type: 'currency_inr', width: 16 },
    { key: 'youtubeMusic', header: 'YouTube (INR)', type: 'currency_inr', width: 16 },
    { key: 'jioSaavn', header: 'JioSaavn (INR)', type: 'currency_inr', width: 16 },
    { key: 'amazonMusic', header: 'Amazon Music (INR)', type: 'currency_inr', width: 16 },
    { key: 'projectedPayoutDate', header: 'Estimated Settlement Window', type: 'string', width: 24 }
  ];

  const projectionRows = forecast.forecastMonths.map((m) => ({
    monthLabel: m.monthLabel,
    projectedNetRoyalty: Number(m.projectedNetRoyalty.toFixed(2)),
    lowerBound: Number(m.lowerBound.toFixed(2)),
    upperBound: Number(m.upperBound.toFixed(2)),
    projectedStreams: Math.round(m.projectedStreams),
    spotify: Number(m.spotify.toFixed(2)),
    appleMusic: Number(m.appleMusic.toFixed(2)),
    youtubeMusic: Number(m.youtubeMusic.toFixed(2)),
    jioSaavn: Number(m.jioSaavn.toFixed(2)),
    amazonMusic: Number(m.amazonMusic.toFixed(2)),
    projectedPayoutDate: m.projectedPayoutDate
  }));

  const generatedAt = new Date().toISOString();
  return {
    available: true as const,
    sheets: [
      { name: 'ML Forecast Series', columns, rows, freezeHeader: true },
      { name: 'Next Quarter Projections', columns: projectionColumns, rows: projectionRows, freezeHeader: true }
    ],
    meta: {
      title: 'ML Royalty Forecast Report',
      category: 'ml-royalty-forecast',
      generatedByRole: String(params.user.role || 'ARTIST').toUpperCase(),
      generatedByEmail: params.user.email,
      generatedAt,
      filtersSummary: `Model: ${params.modelType} | Scenario: ${params.scenario} | Confidence: ${params.confidenceLevel}%`,
      recordCount: rows.length,
      summaryMetrics: [
        ['Projected Quarter Net (INR)', Number(forecast.projectedQuarterNetTotal.toFixed(2))],
        ['Projected Quarter Streams', Math.round(forecast.projectedQuarterStreams)],
        ['Model R-Squared (%)', Number((forecast.rSquared * 100).toFixed(1))]
      ] as Array<[string, string | number]>
    }
  };
}

export function buildComplianceReportSpec(params: {
  releaseId: string;
  release?: { title?: string; artist?: string } | null;
  report: Record<string, any>;
  history: any[];
  viewer: StoredUser;
}) {
  const { releaseId, release, report, history, viewer } = params;
  const isPrivileged = String(viewer.role || '').toUpperCase() === 'SUPER_ADMIN' || String(viewer.role || '').toLowerCase() === 'admin';
  const generatedAt = new Date().toISOString();

  const resolvedTitle = report.releaseTitle || report.title || report.metadataAudit?.title || release?.title || '—';
  const resolvedArtist = report.artist || report.metadataAudit?.artist || release?.artist || '—';
  const resolvedStatus = report.overallStatus || report.recommendedDecision || '—';
  const metadataScore = report.metadataAudit?.score ?? report.overallScore ?? report.score ?? '—';
  const audioScore = report.audioAudit?.score ?? '—';
  const artworkScore = report.artworkAudit?.score ?? '—';
  const copyrightStatus = report.copyrightAudit?.status || '—';

  const derivedFindings: Array<{ category: string; severity: string; title: string; message: string }> = Array.isArray(report.findings)
    ? [...report.findings]
    : [];
  if (derivedFindings.length === 0) {
    if (report.metadataAudit) {
      derivedFindings.push({
        category: 'Metadata Audit',
        severity: Number(report.metadataAudit.score ?? 100) < 60 ? 'WARN' : 'INFO',
        title: `Metadata Score: ${metadataScore}`,
        message: `Title: ${resolvedTitle} | Artist: ${resolvedArtist}`
      });
    }
    if (report.audioAudit) {
      derivedFindings.push({
        category: 'Audio Audit',
        severity: Number(report.audioAudit.score ?? 100) < 60 ? 'WARN' : 'INFO',
        title: `Audio Compliance Score: ${audioScore}`,
        message: `Tracks Checked: ${report.audioAudit.trackCount ?? 0}`
      });
    }
    if (report.artworkAudit) {
      derivedFindings.push({
        category: 'Artwork Audit',
        severity: Number(report.artworkAudit.score ?? 100) < 60 ? 'WARN' : 'INFO',
        title: `Artwork Compliance Score: ${artworkScore}`,
        message: `Artwork Present: ${report.artworkAudit.hasArtwork ? 'Yes' : 'No'}`
      });
    }
    if (report.copyrightAudit) {
      derivedFindings.push({
        category: 'Copyright Audit',
        severity: report.copyrightAudit.rightsConfirmed ? 'INFO' : 'WARN',
        title: `Copyright Status: ${copyrightStatus}`,
        message: `Rights Confirmed: ${report.copyrightAudit.rightsConfirmed ? 'Yes' : 'No'}`
      });
    }
  }

  const summarySheet: SpreadsheetSheetInput = {
    name: 'Compliance Summary',
    columns: [
      { key: 'field', header: 'Compliance Field', type: 'string', width: 28 },
      { key: 'value', header: 'Verified Detail', type: 'string', width: 52 }
    ],
    rows: [
      { field: 'Release ID', value: releaseId },
      { field: 'Release Title', value: resolvedTitle },
      { field: 'Artist Name', value: resolvedArtist },
      { field: 'Overall Compliance Status', value: resolvedStatus },
      { field: 'Report Version', value: String(report.reportVersion ?? 1) },
      { field: 'Metadata Score', value: String(metadataScore) },
      { field: 'Audio Compliance Score', value: String(audioScore) },
      { field: 'Artwork Compliance Score', value: String(artworkScore) },
      { field: 'Copyright Audit Status', value: String(copyrightStatus) },
      {
        field: 'Duplicate Audit Status',
        value: isPrivileged
          ? `${report.duplicateAudit?.duplicateMatches?.length ? 'MATCHES_FOUND' : 'CLEAR'} (${report.duplicateAudit?.duplicateMatches?.length || 0} internal matches)`
          : report.duplicateAudit?.duplicateMatches?.length
            ? 'DUPLICATE_CHECKED (Internal details restricted)'
            : 'CLEAR'
      },
      { field: 'Summary Notes', value: report.summary || report.notes || '—' },
      { field: 'Generated At (UTC)', value: report.generatedAt || generatedAt }
    ],
    freezeHeader: true
  };

  const findingsSheet: SpreadsheetSheetInput = {
    name: 'Audit Findings',
    columns: [
      { key: 'category', header: 'Check Category', type: 'string', width: 22 },
      { key: 'severity', header: 'Severity', type: 'string', width: 14 },
      { key: 'title', header: 'Finding', type: 'string', width: 32 },
      { key: 'message', header: 'Explanation', type: 'string', width: 48 }
    ],
    rows: derivedFindings.map((f: any) => ({
      category: f.category || f.type || 'Compliance',
      severity: f.severity || f.level || 'INFO',
      title: f.title || f.code || 'Check',
      message: f.message || f.details || ''
    })),
    freezeHeader: true
  };

  const historySheet: SpreadsheetSheetInput = {
    name: 'Review History',
    columns: [
      { key: 'action', header: 'Action', type: 'string', width: 24 },
      { key: 'previousStatus', header: 'Previous Status', type: 'string', width: 18 },
      { key: 'newStatus', header: 'New Status', type: 'string', width: 18 },
      { key: 'actorEmail', header: 'Actor', type: 'string', width: 28 },
      { key: 'reason', header: 'Notes / Reason', type: 'string', width: 36 },
      { key: 'createdAt', header: 'Timestamp (UTC)', type: 'datetime', width: 22 }
    ],
    rows: (history || []).map((h: any) => ({
      action: h.action || 'UPDATE',
      previousStatus: h.previousStatus || '—',
      newStatus: h.newStatus || '—',
      actorEmail: isPrivileged ? h.actorEmail || 'system' : h.actorType === 'SUPER_ADMIN' || h.actorType === 'admin' ? 'Compliance Team' : h.actorEmail || 'Artist',
      reason: h.reason || '—',
      createdAt: h.createdAt || h.timestamp || ''
    })),
    freezeHeader: true
  };

  return {
    sheets: [summarySheet, findingsSheet, historySheet],
    meta: {
      title: `Release AI Compliance Report (${releaseId})`,
      category: 'ai-compliance-report',
      generatedByRole: String(viewer.role || 'ARTIST').toUpperCase(),
      generatedByEmail: viewer.email,
      generatedAt,
      filtersSummary: `Release ID: ${releaseId}`,
      recordCount: derivedFindings.length
    }
  };
}
