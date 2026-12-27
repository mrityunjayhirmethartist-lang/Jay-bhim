export interface NormalizedKpis {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  suspendedUsers: number;
  terminatedUsers: number;
  pendingKyc: number;
  approvedKyc: number;
  totalReleases: number;
  draftReleases: number;
  pendingReleaseReviews: number;
  approvedReleases: number;
  publishedReleases: number;
  rejectedReleases: number;
  takedownRequestsCount: number;
  totalOrders: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  failedOrdersCount: number;
  refundedOrdersCount: number;
  totalRevenueINR: number;
  activeSubscriptions: number;
  openTickets: number;
  totalFeedbacks: number;
}

export function normalizeOverviewKpis(kpis: Record<string, any> | null | undefined): NormalizedKpis {
  const k = kpis || {};
  const totalUsers = Number(k.totalUsers ?? k.totalRegisteredUsers ?? 0);
  const activeUsers = Number(k.activeUsers ?? 0);
  return {
    totalUsers,
    activeUsers,
    inactiveUsers: Math.max(0, totalUsers - activeUsers),
    suspendedUsers: Number(k.suspendedUsers ?? 0),
    terminatedUsers: Number(k.terminatedUsers ?? k.terminatedAccounts ?? 0),
    pendingKyc: Number(k.pendingKyc ?? k.pendingKycVerification ?? 0),
    approvedKyc: Number(k.approvedKyc ?? k.approvedProfiles ?? 0),
    totalReleases: Number(k.totalReleases ?? 0),
    draftReleases: Number(k.draftReleases ?? 0),
    pendingReleaseReviews: Number(k.pendingReleaseReviews ?? 0),
    approvedReleases: Number(k.approvedReleases ?? 0),
    publishedReleases: Number(k.publishedReleases ?? 0),
    rejectedReleases: Number(k.rejectedReleases ?? 0),
    takedownRequestsCount: Number(k.takedownRequestsCount ?? 0),
    totalOrders: Number(k.totalOrders ?? 0),
    paidOrdersCount: Number(k.paidOrdersCount ?? k.successfulPayments ?? 0),
    pendingOrdersCount: Number(k.pendingOrdersCount ?? k.pendingPayments ?? 0),
    failedOrdersCount: Number(k.failedOrdersCount ?? k.failedPayments ?? 0),
    refundedOrdersCount: Number(k.refundedOrdersCount ?? 0),
    totalRevenueINR: Number(k.totalRevenue ?? 0),
    activeSubscriptions: Number(k.activeSubscriptions ?? 0),
    openTickets: Number(k.openTickets ?? k.openSupportTickets ?? 0),
    totalFeedbacks: Number(k.totalFeedbacks ?? 0)
  };
}

function startOfDayUtc(ms: number): Date {
  const d = new Date(ms);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export interface TimeSeriesPoint {
  label: string;
  newCount: number;
  cumulativeCount: number;
}

export interface UserGrowthAnalyticsSummary {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  suspendedUsers: number;
  terminatedUsers: number;
  newToday: number;
  newLast7Days: number;
  newLast30Days: number;
  kycPending: number;
  kycApproved: number;
  kycRejected: number;
  kycNotSubmitted: number;
  onboardingCounts: {
    incomplete: number;
    pendingReview: number;
    agreementPending: number;
    agreementUnderReview: number;
    agreementRejected: number;
    approved: number;
    rejectedOrChanges: number;
  };
  dailyTrend: TimeSeriesPoint[];
  weeklyTrend: TimeSeriesPoint[];
  monthlyTrend: TimeSeriesPoint[];
  countryBreakdown: Array<{ country: string; count: number }>;
}

export function computeUserGrowthAnalytics(
  users: any[],
  artistProfilesCounts: Record<string, any> | null,
  kpis: Record<string, any> | null,
  nowMs = Date.now()
): UserGrowthAnalyticsSummary {
  const normKpis = normalizeOverviewKpis(kpis);
  const safeUsers = Array.isArray(users) ? users : [];
  const totalUsers = safeUsers.length > 0 ? safeUsers.length : normKpis.totalUsers;
  const activeUsers =
    safeUsers.length > 0
      ? safeUsers.filter(u => (u.accountStatus || 'active') === 'active' && u.isActive !== false).length
      : normKpis.activeUsers;
  const suspendedUsers =
    safeUsers.length > 0
      ? safeUsers.filter(u => u.accountStatus === 'suspended').length
      : normKpis.suspendedUsers;
  const terminatedUsers =
    safeUsers.length > 0
      ? safeUsers.filter(u => u.accountStatus === 'terminated').length
      : normKpis.terminatedUsers;
  const inactiveUsers = Math.max(0, totalUsers - activeUsers);

  const dayMs = 86_400_000;
  const todayStartMs = startOfDayUtc(nowMs).getTime();
  const last7StartMs = todayStartMs - 6 * dayMs;
  const last30StartMs = todayStartMs - 29 * dayMs;

  const timestamps = safeUsers
    .map(u => new Date(u.createdAt || 0).getTime())
    .filter(ms => Number.isFinite(ms) && ms > 0);

  const newToday = timestamps.filter(ts => ts >= todayStartMs).length;
  const newLast7Days = timestamps.filter(ts => ts >= last7StartMs).length;
  const newLast30Days = timestamps.filter(ts => ts >= last30StartMs).length;

  // Daily trend (last 14 days)
  const dailyTrend: TimeSeriesPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const start = todayStartMs - i * dayMs;
    const end = start + dayMs - 1;
    const d = new Date(start);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
    const newCount = timestamps.filter(ts => ts >= start && ts <= end).length;
    const cumulativeCount = timestamps.filter(ts => ts <= end).length;
    dailyTrend.push({ label, newCount, cumulativeCount });
  }

  // Weekly trend (last 8 weeks)
  const weeklyTrend: TimeSeriesPoint[] = [];
  for (let w = 7; w >= 0; w--) {
    const end = todayStartMs + dayMs - 1 - w * 7 * dayMs;
    const start = end - 7 * dayMs + 1;
    const startDate = new Date(start);
    const label = `${startDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' })}`;
    const newCount = timestamps.filter(ts => ts >= start && ts <= end).length;
    const cumulativeCount = timestamps.filter(ts => ts <= end).length;
    weeklyTrend.push({ label, newCount, cumulativeCount });
  }

  // Monthly trend (last 6 months)
  const monthlyTrend: TimeSeriesPoint[] = [];
  const nowDate = new Date(nowMs);
  for (let m = 5; m >= 0; m--) {
    const start = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m, 1);
    const end = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m + 1, 0, 23, 59, 59, 999);
    const label = new Date(start).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const newCount = timestamps.filter(ts => ts >= start && ts <= end).length;
    const cumulativeCount = timestamps.filter(ts => ts <= end).length;
    monthlyTrend.push({ label, newCount, cumulativeCount });
  }

  const kycPending =
    safeUsers.length > 0
      ? safeUsers.filter(u => String(u.kycStatus || '').toLowerCase() === 'pending').length
      : normKpis.pendingKyc;
  const kycApproved =
    safeUsers.length > 0
      ? safeUsers.filter(u => String(u.kycStatus || '').toLowerCase() === 'approved').length
      : normKpis.approvedKyc;
  const kycRejected = safeUsers.filter(u =>
    ['rejected', 'reupload required'].includes(String(u.kycStatus || '').toLowerCase())
  ).length;
  const kycNotSubmitted = Math.max(0, totalUsers - kycPending - kycApproved - kycRejected);

  const countryMap = new Map<string, number>();
  for (const u of safeUsers) {
    const country = String(u.country || 'Unknown').trim() || 'Unknown';
    countryMap.set(country, (countryMap.get(country) || 0) + 1);
  }
  const countryBreakdown = Array.from(countryMap.entries())
    .map(([country, count]) => ({ country, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const apc = artistProfilesCounts || {};
  return {
    totalUsers,
    activeUsers,
    inactiveUsers,
    suspendedUsers,
    terminatedUsers,
    newToday,
    newLast7Days,
    newLast30Days,
    kycPending,
    kycApproved,
    kycRejected,
    kycNotSubmitted,
    onboardingCounts: {
      incomplete: Number(apc.incomplete ?? 0),
      pendingReview: Number(apc.pendingReview ?? 0),
      agreementPending: Number(apc.agreementPending ?? 0),
      agreementUnderReview: Number(apc.agreementUnderReview ?? 0),
      agreementRejected: Number(apc.agreementRejected ?? 0),
      approved: Number(apc.approved ?? normKpis.approvedKyc ?? 0),
      rejectedOrChanges: Number(apc.rejectedOrChanges ?? 0)
    },
    dailyTrend,
    weeklyTrend,
    monthlyTrend,
    countryBreakdown
  };
}

export interface ReleaseAnalyticsSummary {
  totalReleases: number;
  draftReleases: number;
  pendingReleases: number;
  approvedReleases: number;
  rejectedReleases: number;
  liveReleases: number;
  statusDistribution: Array<{ name: string; value: number; color: string }>;
  monthlyTrend: Array<{ label: string; submissions: number; live: number }>;
  weeklyTrend: Array<{ label: string; submissions: number; live: number }>;
  formatBreakdown: Array<{ format: string; count: number }>;
  genreBreakdown: Array<{ genre: string; count: number }>;
  totalTracks: number;
  totalStreams: number;
}

export function computeReleaseAnalytics(
  releases: any[],
  kpis: Record<string, any> | null,
  nowMs = Date.now()
): ReleaseAnalyticsSummary {
  const safeReleases = Array.isArray(releases) ? releases : [];
  const norm = normalizeOverviewKpis(kpis);

  const isLive = (s: string) => ['Live', 'Published', 'Delivered', 'Distributed'].includes(s);
  const isPending = (s: string) => s === 'Submitted' || s === 'Under Review';
  const isRejected = (s: string) => ['Rejected', 'Changes Requested', 'Action Required'].includes(s);

  const totalReleases = safeReleases.length > 0 ? safeReleases.length : norm.totalReleases;
  const draftReleases =
    safeReleases.length > 0 ? safeReleases.filter(r => r.status === 'Draft').length : norm.draftReleases;
  const pendingReleases =
    safeReleases.length > 0 ? safeReleases.filter(r => isPending(r.status)).length : norm.pendingReleaseReviews;
  const approvedReleases =
    safeReleases.length > 0 ? safeReleases.filter(r => r.status === 'Approved').length : norm.approvedReleases;
  const rejectedReleases =
    safeReleases.length > 0 ? safeReleases.filter(r => isRejected(r.status)).length : norm.rejectedReleases;
  const liveReleases =
    safeReleases.length > 0 ? safeReleases.filter(r => isLive(r.status)).length : norm.publishedReleases;

  const statusDistribution = [
    { name: 'Published / Live', value: liveReleases, color: '#10b981' },
    { name: 'Approved', value: approvedReleases, color: '#d4af37' },
    { name: 'Pending Review', value: pendingReleases, color: '#f59e0b' },
    { name: 'Rejected / Changes', value: rejectedReleases, color: '#ef4444' },
    { name: 'Draft', value: draftReleases, color: '#64748b' }
  ];

  const getTs = (r: any) => new Date(r.submittedAt || r.releaseDate || r.createdAt || 0).getTime();

  const nowDate = new Date(nowMs);
  const monthlyTrend: Array<{ label: string; submissions: number; live: number }> = [];
  for (let m = 5; m >= 0; m--) {
    const start = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m, 1);
    const end = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m + 1, 0, 23, 59, 59, 999);
    const label = new Date(start).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const inBucket = safeReleases.filter(r => {
      const ts = getTs(r);
      return Number.isFinite(ts) && ts >= start && ts <= end;
    });
    monthlyTrend.push({
      label,
      submissions: inBucket.length,
      live: inBucket.filter(r => isLive(r.status)).length
    });
  }

  const dayMs = 86_400_000;
  const todayStartMs = startOfDayUtc(nowMs).getTime();
  const weeklyTrend: Array<{ label: string; submissions: number; live: number }> = [];
  for (let w = 7; w >= 0; w--) {
    const end = todayStartMs + dayMs - 1 - w * 7 * dayMs;
    const start = end - 7 * dayMs + 1;
    const label = new Date(start).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });
    const inBucket = safeReleases.filter(r => {
      const ts = getTs(r);
      return Number.isFinite(ts) && ts >= start && ts <= end;
    });
    weeklyTrend.push({
      label,
      submissions: inBucket.length,
      live: inBucket.filter(r => isLive(r.status)).length
    });
  }

  const formatMap = new Map<string, number>();
  const genreMap = new Map<string, number>();
  let totalTracks = 0;
  let totalStreams = 0;
  for (const r of safeReleases) {
    const fmt = String(r.type || 'Single').trim() || 'Single';
    formatMap.set(fmt, (formatMap.get(fmt) || 0) + 1);
    const genre = String(r.primaryGenre || 'Unspecified').trim() || 'Unspecified';
    genreMap.set(genre, (genreMap.get(genre) || 0) + 1);
    totalTracks += Array.isArray(r.tracks) ? r.tracks.length : 1;
    totalStreams += Number(r.streams ?? r.totalStreams ?? 0);
  }

  return {
    totalReleases,
    draftReleases,
    pendingReleases,
    approvedReleases,
    rejectedReleases,
    liveReleases,
    statusDistribution,
    monthlyTrend,
    weeklyTrend,
    formatBreakdown: Array.from(formatMap.entries())
      .map(([format, count]) => ({ format, count }))
      .sort((a, b) => b.count - a.count),
    genreBreakdown: Array.from(genreMap.entries())
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    totalTracks,
    totalStreams
  };
}

export interface RevenueAnalyticsSummary {
  totalOrders: number;
  paidOrders: number;
  pendingPayments: number;
  failedPayments: number;
  refundedOrders: number;
  disputedOrders: number;
  totalRevenueINR: number;
  totalRevenueUSD: number;
  refundedINR: number;
  refundedUSD: number;
  oneTimePurchasesCount: number;
  oneTimeRevenueINR: number;
  oneTimeRevenueUSD: number;
  monthlySubscriptionsCount: number;
  monthlyRevenueINR: number;
  monthlyRevenueUSD: number;
  yearlySubscriptionsCount: number;
  yearlyRevenueINR: number;
  yearlyRevenueUSD: number;
  activeSubscriptionsCount: number;
  razorpayStats: {
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    failedOrders: number;
    refundedOrders: number;
    revenueINR: number;
  };
  paypalStats: {
    totalOrders: number;
    paidOrders: number;
    pendingOrders: number;
    failedOrders: number;
    refundedOrders: number;
    revenueUSD: number;
  };
  monthlyTrend: Array<{
    label: string;
    revenueINR: number;
    revenueUSD: number;
    paidOrders: number;
  }>;
  royaltySummary: {
    hasData: boolean;
    totalClearedINR: number;
    totalInClearanceINR: number;
    totalPaidOutINR: number;
    pendingPayoutsCount: number;
    pendingPayoutsINR: number;
    statementsCount: number;
    verifiedStreams: number;
  };
}

function classifyOrderCadence(order: any): 'one_time' | 'monthly' | 'yearly' {
  const id = String(order.planId || '').toLowerCase();
  const name = String(order.planName || '').toLowerCase();
  const type = String(order.planType || order.billingFrequency || '').toLowerCase();
  const combined = `${id} ${name} ${type}`;
  if (combined.includes('year') || combined.includes('annual')) return 'yearly';
  if (combined.includes('month')) return 'monthly';
  return 'one_time';
}

export function computeRevenueAnalytics(
  orders: any[],
  subscriptions: any[],
  paymentSummary: Record<string, any> | null,
  financialGovernance: Record<string, any> | null,
  nowMs = Date.now()
): RevenueAnalyticsSummary {
  const safeOrders = Array.isArray(orders) ? orders : [];
  const safeSubs = Array.isArray(subscriptions) ? subscriptions : [];
  const ps = paymentSummary || {};

  const paidOrdersList = safeOrders.filter(o => o.status === 'paid');
  const pendingOrdersList = safeOrders.filter(o => ['created', 'pending', 'approved'].includes(o.status));
  const failedOrdersList = safeOrders.filter(o => o.status === 'failed' || o.status === 'cancelled');
  const refundedOrdersList = safeOrders.filter(o => o.status === 'refunded');
  const disputedOrdersList = safeOrders.filter(o => o.status === 'disputed' || o.disputeStatus === 'OPEN');

  const curOf = (o: any) =>
    String(o.currency || (o.gateway === 'PAYPAL' ? 'USD' : 'INR')).toUpperCase();
  const gwOf = (o: any) =>
    String(o.gateway || (curOf(o) === 'USD' ? 'PAYPAL' : 'RAZORPAY')).toUpperCase();

  const sumByCur = (list: any[], cur: 'INR' | 'USD') => {
    const raw = list
      .filter(o => curOf(o) === cur)
      .reduce((s, o) => s + Number(o.amount || 0), 0);
    return cur === 'USD' ? Math.round(raw * 100) / 100 : Math.round(raw * 100) / 100;
  };

  const totalRevenueINR =
    safeOrders.length > 0
      ? sumByCur(paidOrdersList, 'INR')
      : Number(ps.totalRevenueINR ?? ps.totalRevenue ?? 0);
  const totalRevenueUSD =
    safeOrders.length > 0 ? sumByCur(paidOrdersList, 'USD') : Number(ps.totalRevenueUSD ?? 0);

  const oneTimePaid = paidOrdersList.filter(o => classifyOrderCadence(o) === 'one_time');
  const monthlyPaid = paidOrdersList.filter(o => classifyOrderCadence(o) === 'monthly');
  const yearlyPaid = paidOrdersList.filter(o => classifyOrderCadence(o) === 'yearly');

  const razorpayOrders = safeOrders.filter(o => gwOf(o) === 'RAZORPAY');
  const paypalOrders = safeOrders.filter(o => gwOf(o) === 'PAYPAL');

  const nowDate = new Date(nowMs);
  const monthlyTrend: Array<{ label: string; revenueINR: number; revenueUSD: number; paidOrders: number }> = [];
  for (let m = 5; m >= 0; m--) {
    const start = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m, 1);
    const end = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - m + 1, 0, 23, 59, 59, 999);
    const label = new Date(start).toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const inBucket = paidOrdersList.filter(o => {
      const ts = new Date(o.paidAt || o.createdAt || 0).getTime();
      return Number.isFinite(ts) && ts >= start && ts <= end;
    });
    monthlyTrend.push({
      label,
      revenueINR: sumByCur(inBucket, 'INR'),
      revenueUSD: sumByCur(inBucket, 'USD'),
      paidOrders: inBucket.length
    });
  }

  const gov = financialGovernance || {};
  const balances: any[] = Array.isArray(gov.artistBalances) ? gov.artistBalances : [];
  const pendingSettlements: any[] = Array.isArray(gov.pendingSettlements) ? gov.pendingSettlements : [];
  const successfulPayouts: any[] = Array.isArray(gov.successfulPayouts) ? gov.successfulPayouts : [];
  const verifiedStatements: any[] = Array.isArray(gov.verifiedStatements) ? gov.verifiedStatements : [];

  return {
    totalOrders: safeOrders.length > 0 ? safeOrders.length : Number(ps.totalOrders ?? 0),
    paidOrders: safeOrders.length > 0 ? paidOrdersList.length : Number(ps.paidOrders ?? 0),
    pendingPayments: safeOrders.length > 0 ? pendingOrdersList.length : Number(ps.pendingOrders ?? 0),
    failedPayments: safeOrders.length > 0 ? failedOrdersList.length : Number(ps.failedOrders ?? 0),
    refundedOrders: safeOrders.length > 0 ? refundedOrdersList.length : Number(ps.refundedOrders ?? 0),
    disputedOrders: safeOrders.length > 0 ? disputedOrdersList.length : Number(ps.disputedOrders ?? 0),
    totalRevenueINR,
    totalRevenueUSD,
    refundedINR: sumByCur(refundedOrdersList, 'INR'),
    refundedUSD: sumByCur(refundedOrdersList, 'USD'),
    oneTimePurchasesCount: oneTimePaid.length,
    oneTimeRevenueINR: sumByCur(oneTimePaid, 'INR'),
    oneTimeRevenueUSD: sumByCur(oneTimePaid, 'USD'),
    monthlySubscriptionsCount: monthlyPaid.length,
    monthlyRevenueINR: sumByCur(monthlyPaid, 'INR'),
    monthlyRevenueUSD: sumByCur(monthlyPaid, 'USD'),
    yearlySubscriptionsCount: yearlyPaid.length,
    yearlyRevenueINR: sumByCur(yearlyPaid, 'INR'),
    yearlyRevenueUSD: sumByCur(yearlyPaid, 'USD'),
    activeSubscriptionsCount: safeSubs.filter(s => s.status === 'active').length,
    razorpayStats: {
      totalOrders: razorpayOrders.length,
      paidOrders: razorpayOrders.filter(o => o.status === 'paid').length,
      pendingOrders: razorpayOrders.filter(o => ['created', 'pending', 'approved'].includes(o.status)).length,
      failedOrders: razorpayOrders.filter(o => o.status === 'failed' || o.status === 'cancelled').length,
      refundedOrders: razorpayOrders.filter(o => o.status === 'refunded').length,
      revenueINR: sumByCur(razorpayOrders.filter(o => o.status === 'paid'), 'INR')
    },
    paypalStats: {
      totalOrders: paypalOrders.length,
      paidOrders: paypalOrders.filter(o => o.status === 'paid').length,
      pendingOrders: paypalOrders.filter(o => ['created', 'pending', 'approved'].includes(o.status)).length,
      failedOrders: paypalOrders.filter(o => o.status === 'failed' || o.status === 'cancelled').length,
      refundedOrders: paypalOrders.filter(o => o.status === 'refunded').length,
      revenueUSD: sumByCur(paypalOrders.filter(o => o.status === 'paid'), 'USD')
    },
    monthlyTrend,
    royaltySummary: {
      hasData: Boolean(financialGovernance),
      totalClearedINR: balances.reduce((s, b) => s + Number(b.clearedBalance || 0), 0),
      totalInClearanceINR: balances.reduce((s, b) => s + Number(b.pendingRoyalties || 0), 0),
      totalPaidOutINR:
        successfulPayouts.length > 0
          ? successfulPayouts.reduce((s, p) => s + Number(p.amountINR || 0), 0)
          : balances.reduce((s, b) => s + Number(b.completedPayouts || 0), 0),
      pendingPayoutsCount: pendingSettlements.length,
      pendingPayoutsINR: pendingSettlements.reduce((s, p) => s + Number(p.amountINR || 0), 0),
      statementsCount: verifiedStatements.length,
      verifiedStreams: balances.reduce((s, b) => s + Number(b.verifiedStreams || 0), 0)
    }
  };
}

export type PlatformEventCategory =
  | 'super_admin_login'
  | 'otp_auth'
  | 'admin_handoff'
  | 'artist_registration'
  | 'profile_approval'
  | 'release_submission'
  | 'payment_event'
  | 'security_event'
  | 'admin_action';

export interface PlatformActivityEvent {
  id: string;
  category: PlatformEventCategory;
  categoryLabel: string;
  action: string;
  actorEmail: string;
  actorRole: string;
  details: string;
  timestamp: string;
  source: 'audit_log' | 'platform_record';
}

export function classifyAuditAction(action: string, details = ''): { category: PlatformEventCategory; label: string } {
  const up = `${action} ${details}`.toUpperCase();
  if (up.includes('HANDOFF')) return { category: 'admin_handoff', label: 'Admin Handoff' };
  if (up.includes('OTP')) return { category: 'otp_auth', label: 'OTP Auth' };
  if (up.includes('SUPER_ADMIN_LOGIN') || (up.includes('LOGIN') && up.includes('SUPER_ADMIN'))) {
    return { category: 'super_admin_login', label: 'Super Admin Login' };
  }
  if (up.includes('FAILED') || up.includes('LOCK') || up.includes('SUSPEND') || up.includes('TERMINAT') || up.includes('SECURITY') || up.includes('2FA')) {
    return { category: 'security_event', label: 'Security Event' };
  }
  if (up.includes('PROFILE') || up.includes('KYC') || up.includes('AGREEMENT')) {
    return { category: 'profile_approval', label: 'Profile & KYC' };
  }
  if (up.includes('RELEASE') || up.includes('TAKEDOWN')) {
    return { category: 'release_submission', label: 'Release Event' };
  }
  if (up.includes('PAYMENT') || up.includes('REFUND') || up.includes('ORDER') || up.includes('PAYOUT') || up.includes('ROYALTY')) {
    return { category: 'payment_event', label: 'Payment Event' };
  }
  if (up.includes('SIGNUP') || up.includes('REGISTER')) {
    return { category: 'artist_registration', label: 'Artist Registration' };
  }
  return { category: 'admin_action', label: 'Admin Action' };
}

export function buildPlatformActivityFeed(params: {
  auditLogs?: any[];
  users?: any[];
  releases?: any[];
  orders?: any[];
}): PlatformActivityEvent[] {
  const events: PlatformActivityEvent[] = [];

  for (const l of params.auditLogs || []) {
    if (!l?.timestamp) continue;
    const classified = classifyAuditAction(String(l.action || ''), String(l.details || ''));
    events.push({
      id: `aud_${l.id}`,
      category: classified.category,
      categoryLabel: classified.label,
      action: String(l.action || 'AUDIT_EVENT'),
      actorEmail: String(l.actorEmail || 'system'),
      actorRole: String(l.actorRole || 'SYSTEM'),
      details: String(l.details || '—'),
      timestamp: String(l.timestamp),
      source: 'audit_log'
    });
  }

  for (const u of params.users || []) {
    if (!u?.createdAt) continue;
    events.push({
      id: `usr_${u.id}`,
      category: 'artist_registration',
      categoryLabel: 'Artist Registration',
      action: 'ARTIST_REGISTERED',
      actorEmail: String(u.email || '—'),
      actorRole: String(u.role || 'artist').toUpperCase(),
      details: `${u.fullName || 'Artist'} registered (${u.country || 'Unknown'}) · Account: ${u.accountStatus || 'active'}`,
      timestamp: String(u.createdAt),
      source: 'platform_record'
    });
  }

  for (const r of params.releases || []) {
    const ts = r.lastReviewedAt || r.submittedAt || r.releaseDate;
    if (!ts) continue;
    events.push({
      id: `rel_${r.id}`,
      category: 'release_submission',
      categoryLabel: 'Release Event',
      action: `RELEASE_${String(r.status || 'SUBMITTED').toUpperCase().replace(/\s+/g, '_')}`,
      actorEmail: String(r.ownerEmail || r.artist || '—'),
      actorRole: 'ARTIST',
      details: `"${r.title || 'Untitled'}" by ${r.artist || 'Unknown'} (${r.type || 'Single'}) · Status: ${r.status}`,
      timestamp: String(ts),
      source: 'platform_record'
    });
  }

  for (const o of params.orders || []) {
    const ts = o.paidAt || o.createdAt;
    if (!ts) continue;
    const cur = String(o.currency || (o.gateway === 'PAYPAL' ? 'USD' : 'INR')).toUpperCase();
    const sym = cur === 'USD' ? '$' : '₹';
    events.push({
      id: `ord_${o.orderId}`,
      category: 'payment_event',
      categoryLabel: 'Payment Event',
      action: `ORDER_${String(o.status || 'CREATED').toUpperCase()}`,
      actorEmail: String(o.userEmail || '—'),
      actorRole: 'ARTIST',
      details: `${o.orderId} · ${o.planName || o.planId} · ${sym}${Number(o.amount || 0).toLocaleString('en-IN')} ${cur} (${o.gateway || (cur === 'USD' ? 'PAYPAL' : 'RAZORPAY')})`,
      timestamp: String(ts),
      source: 'platform_record'
    });
  }

  return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function filterPlatformActivityEvents(
  events: PlatformActivityEvent[],
  filters: {
    category: string;
    actorQuery: string;
    searchQuery: string;
    dateFrom: string;
    dateTo: string;
  }
): PlatformActivityEvent[] {
  const actorQ = filters.actorQuery.trim().toLowerCase();
  const q = filters.searchQuery.trim().toLowerCase();
  const fromMs = filters.dateFrom ? new Date(`${filters.dateFrom}T00:00:00`).getTime() : null;
  const toMs = filters.dateTo ? new Date(`${filters.dateTo}T23:59:59.999`).getTime() : null;

  return events.filter(ev => {
    if (filters.category !== 'all' && ev.category !== filters.category) return false;
    if (actorQ && !ev.actorEmail.toLowerCase().includes(actorQ)) return false;
    if (
      q &&
      !ev.action.toLowerCase().includes(q) &&
      !ev.details.toLowerCase().includes(q) &&
      !ev.actorEmail.toLowerCase().includes(q) &&
      !ev.categoryLabel.toLowerCase().includes(q)
    ) {
      return false;
    }
    const ts = new Date(ev.timestamp).getTime();
    if (fromMs !== null && Number.isFinite(ts) && ts < fromMs) return false;
    if (toMs !== null && Number.isFinite(ts) && ts > toMs) return false;
    return true;
  });
}
