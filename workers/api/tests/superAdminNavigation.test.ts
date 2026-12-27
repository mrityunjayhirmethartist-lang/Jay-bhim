import { describe, expect, it } from 'vitest';
import { ADMIN_NAV_CATEGORIES } from '../../../src/components/admin/adminTypes';
import {
  ALL_SUPER_ADMIN_ROUTES,
  getSuperAdminRoute,
  normalizeSuperAdminPath,
  resolveSuperAdminRoute
} from '../../../src/components/admin/superAdminRoutes';
import {
  buildPlatformActivityFeed,
  computeReleaseAnalytics,
  computeRevenueAnalytics,
  computeUserGrowthAnalytics,
  filterPlatformActivityEvents,
  normalizeOverviewKpis
} from '../../../src/components/admin/superAdminAnalytics';

describe('Super Admin Route Registry & Multi-Page Isolation', () => {
  it('assigns a unique dedicated route to every sidebar category and submenu item', () => {
    const totalSubmenus = ADMIN_NAV_CATEGORIES.reduce((sum, c) => sum + c.submenus.length, 0);
    expect(ALL_SUPER_ADMIN_ROUTES.length).toBe(totalSubmenus);

    const uniquePaths = new Set(ALL_SUPER_ADMIN_ROUTES.map(r => r.path));
    expect(uniquePaths.size).toBe(totalSubmenus);

    for (const cat of ADMIN_NAV_CATEGORIES) {
      for (const sub of cat.submenus) {
        const route = getSuperAdminRoute(cat.id, sub.id);
        const resolved = resolveSuperAdminRoute(route);
        expect(resolved.tab).toBe(cat.id);
        expect(resolved.submenu).toBe(sub.id);
        expect(resolved.canonicalPath).toBe(route);
        expect(resolved.isUnknownSubroute).toBe(false);
      }
    }
  });

  it('resolves dedicated primary overview, analytics, and platform activity routes cleanly', () => {
    expect(resolveSuperAdminRoute('/super-admin')).toMatchObject({
      tab: 'overview',
      submenu: 'dashboard-home',
      isOverviewHome: true,
      canonicalPath: '/super-admin'
    });

    expect(resolveSuperAdminRoute('/super-admin/executive-overview')).toMatchObject({
      tab: 'overview',
      submenu: 'executive-overview',
      isOverviewHome: false,
      canonicalPath: '/super-admin/executive-overview'
    });

    expect(resolveSuperAdminRoute('/super-admin/user-analytics')).toMatchObject({
      tab: 'overview',
      submenu: 'user-analytics',
      canonicalPath: '/super-admin/user-analytics'
    });

    expect(resolveSuperAdminRoute('/super-admin/release-analytics')).toMatchObject({
      tab: 'overview',
      submenu: 'release-analytics',
      canonicalPath: '/super-admin/release-analytics'
    });

    expect(resolveSuperAdminRoute('/super-admin/revenue-analytics')).toMatchObject({
      tab: 'overview',
      submenu: 'revenue-analytics',
      canonicalPath: '/super-admin/revenue-analytics'
    });

    expect(resolveSuperAdminRoute('/super-admin/platform-activity')).toMatchObject({
      tab: 'overview',
      submenu: 'platform-activity',
      canonicalPath: '/super-admin/platform-activity'
    });
  });

  it('normalizes trailing slashes, uppercase paths, and falls back safely on unknown subpaths', () => {
    expect(normalizeSuperAdminPath('/Super-Admin/Finance/Transactions/')).toBe(
      '/super-admin/finance/transactions'
    );

    const financeResolved = resolveSuperAdminRoute('/Super-Admin/Finance/Transactions/');
    expect(financeResolved.tab).toBe('finance');
    expect(financeResolved.submenu).toBe('transactions');
    expect(financeResolved.canonicalPath).toBe('/super-admin/finance/transactions');

    const unknownTab = resolveSuperAdminRoute('/super-admin/does-not-exist');
    expect(unknownTab.tab).toBe('overview');
    expect(unknownTab.submenu).toBe('dashboard-home');
    expect(unknownTab.canonicalPath).toBe('/super-admin');
    expect(unknownTab.isUnknownSubroute).toBe(true);

    const unknownSub = resolveSuperAdminRoute('/super-admin/users/bad-submenu');
    expect(unknownSub.tab).toBe('users');
    expect(unknownSub.submenu).toBe('all-users');
    expect(unknownSub.canonicalPath).toBe('/super-admin/users/all-users');
    expect(unknownSub.isUnknownSubroute).toBe(true);
  });
});

describe('Super Admin Analytics & Activity Aggregators', () => {
  it('normalizes overview KPIs cleanly across legacy and current keys', () => {
    const kpis = normalizeOverviewKpis({
      totalRegisteredUsers: 24,
      activeUsers: 19,
      pendingKycVerification: 3,
      approvedProfiles: 14,
      totalReleases: 42,
      approvedReleases: 20,
      publishedReleases: 15,
      pendingReleaseReviews: 5,
      activeSubscriptions: 9,
      successfulPayments: 12,
      failedPayments: 2,
      pendingPayments: 1,
      totalRevenue: 45000,
      openSupportTickets: 4
    });

    expect(kpis.totalUsers).toBe(24);
    expect(kpis.inactiveUsers).toBe(5);
    expect(kpis.pendingKyc).toBe(3);
    expect(kpis.approvedKyc).toBe(14);
    expect(kpis.paidOrdersCount).toBe(12);
    expect(kpis.failedOrdersCount).toBe(2);
    expect(kpis.pendingOrdersCount).toBe(1);
    expect(kpis.totalRevenueINR).toBe(45000);
  });

  it('computes daily, weekly, monthly user growth & onboarding counts from real records', () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    const day = 86_400_000;
    const users = [
      { id: 'u1', accountStatus: 'active', isActive: true, kycStatus: 'Approved', country: 'India', createdAt: new Date(now - 1 * day).toISOString() },
      { id: 'u2', accountStatus: 'active', isActive: true, kycStatus: 'Pending', country: 'India', createdAt: new Date(now - 10 * day).toISOString() },
      { id: 'u3', accountStatus: 'suspended', isActive: false, kycStatus: 'Rejected', country: 'USA', createdAt: new Date(now - 45 * day).toISOString() }
    ];

    const summary = computeUserGrowthAnalytics(
      users,
      { incomplete: 2, pendingReview: 1, agreementPending: 1, approved: 1 },
      null,
      now
    );

    expect(summary.totalUsers).toBe(3);
    expect(summary.activeUsers).toBe(2);
    expect(summary.suspendedUsers).toBe(1);
    expect(summary.inactiveUsers).toBe(1);
    expect(summary.newLast7Days).toBe(1);
    expect(summary.newLast30Days).toBe(2);
    expect(summary.dailyTrend.length).toBe(14);
    expect(summary.weeklyTrend.length).toBe(8);
    expect(summary.monthlyTrend.length).toBe(6);
    expect(summary.onboardingCounts.pendingReview).toBe(1);
    expect(summary.countryBreakdown[0]).toEqual({ country: 'India', count: 2 });
  });

  it('computes release status distribution, genres, and formats accurately', () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    const releases = [
      { id: 'r1', status: 'Draft', type: 'Single', primaryGenre: 'Classical', tracks: [{}], submittedAt: new Date(now).toISOString() },
      { id: 'r2', status: 'Submitted', type: 'EP', primaryGenre: 'Indie', tracks: [{}, {}], submittedAt: new Date(now).toISOString() },
      { id: 'r3', status: 'Approved', type: 'Single', primaryGenre: 'Indie', tracks: [{}], submittedAt: new Date(now).toISOString() },
      { id: 'r4', status: 'Distributed', type: 'Album', primaryGenre: 'Devotional', tracks: [{}, {}, {}], streams: 1200, submittedAt: new Date(now).toISOString() },
      { id: 'r5', status: 'Rejected', type: 'Single', primaryGenre: 'Pop', tracks: [{}], submittedAt: new Date(now).toISOString() }
    ];

    const relSummary = computeReleaseAnalytics(releases, null, now);
    expect(relSummary.totalReleases).toBe(5);
    expect(relSummary.draftReleases).toBe(1);
    expect(relSummary.pendingReleases).toBe(1);
    expect(relSummary.approvedReleases).toBe(1);
    expect(relSummary.liveReleases).toBe(1);
    expect(relSummary.rejectedReleases).toBe(1);
    expect(relSummary.totalTracks).toBe(8);
    expect(relSummary.totalStreams).toBe(1200);
    expect(relSummary.genreBreakdown[0]).toEqual({ genre: 'Indie', count: 2 });
  });

  it('keeps INR and USD revenues strictly separated and classifies plan cadences', () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    const orders = [
      { orderId: 'o1', status: 'paid', currency: 'INR', gateway: 'RAZORPAY', amount: 1499, planId: 'single_release', planName: 'Single Release', paidAt: new Date(now).toISOString() },
      { orderId: 'o2', status: 'paid', currency: 'INR', gateway: 'RAZORPAY', amount: 499, planId: 'pro_monthly', planName: 'Pro Monthly', paidAt: new Date(now).toISOString() },
      { orderId: 'o3', status: 'paid', currency: 'USD', gateway: 'PAYPAL', amount: 49.5, planId: 'label_annual', planName: 'Label Yearly Plan', paidAt: new Date(now).toISOString() },
      { orderId: 'o4', status: 'failed', currency: 'INR', gateway: 'RAZORPAY', amount: 999, planId: 'single_release', createdAt: new Date(now).toISOString() },
      { orderId: 'o5', status: 'refunded', currency: 'USD', gateway: 'PAYPAL', amount: 19, planId: 'single_release', createdAt: new Date(now).toISOString() }
    ];
    const subscriptions = [{ userId: 'u1', status: 'active' }];

    const rev = computeRevenueAnalytics(orders, subscriptions, null, null, now);
    expect(rev.totalRevenueINR).toBe(1998);
    expect(rev.totalRevenueUSD).toBe(49.5);
    expect(rev.oneTimePurchasesCount).toBe(1);
    expect(rev.oneTimeRevenueINR).toBe(1499);
    expect(rev.monthlySubscriptionsCount).toBe(1);
    expect(rev.monthlyRevenueINR).toBe(499);
    expect(rev.yearlySubscriptionsCount).toBe(1);
    expect(rev.yearlyRevenueUSD).toBe(49.5);
    expect(rev.razorpayStats.revenueINR).toBe(1998);
    expect(rev.paypalStats.revenueUSD).toBe(49.5);
    expect(rev.failedPayments).toBe(1);
    expect(rev.refundedOrders).toBe(1);
    expect(rev.activeSubscriptionsCount).toBe(1);
  });

  it('builds and filters unified Platform Activity feed across audit logs and records', () => {
    const events = buildPlatformActivityFeed({
      auditLogs: [
        {
          id: 'a1',
          action: 'SUPER_ADMIN_LOGIN',
          actorEmail: 'owner@naadferry.in',
          actorRole: 'SUPER_ADMIN',
          details: 'Super Admin signed in cleanly',
          timestamp: '2026-12-20T10:00:00.000Z'
        },
        {
          id: 'a2',
          action: 'OTP_VERIFIED',
          actorEmail: 'artist@example.com',
          actorRole: 'ARTIST',
          details: 'OTP authentication verified',
          timestamp: '2026-12-19T10:00:00.000Z'
        }
      ],
      users: [
        {
          id: 'u1',
          email: 'newartist@example.com',
          fullName: 'Aarav',
          role: 'artist',
          country: 'India',
          accountStatus: 'active',
          createdAt: '2026-12-18T10:00:00.000Z'
        }
      ],
      releases: [],
      orders: []
    });

    expect(events.length).toBe(3);
    expect(events[0].category).toBe('super_admin_login');

    const onlyOtp = filterPlatformActivityEvents(events, {
      category: 'otp_auth',
      actorQuery: '',
      searchQuery: '',
      dateFrom: '',
      dateTo: ''
    });
    expect(onlyOtp).toHaveLength(1);
    expect(onlyOtp[0].action).toBe('OTP_VERIFIED');
  });
});
