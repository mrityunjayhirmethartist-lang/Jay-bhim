import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Crown,
  Disc3,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react';
import type { AdminTab } from '../../components/admin/adminTypes';
import { normalizeOverviewKpis } from '../../components/admin/superAdminAnalytics';

interface OverviewDashboardPageProps {
  kpis: Record<string, any> | null;
  paymentSummary: Record<string, any> | null;
  intelligence: any;
  dataUnavailable: boolean;
  onNavigateTab: (tab: AdminTab, submenuId: string) => void;
}

export const OverviewDashboardPage: React.FC<OverviewDashboardPageProps> = ({
  kpis,
  paymentSummary,
  intelligence,
  dataUnavailable,
  onNavigateTab
}) => {
  const norm = normalizeOverviewKpis(kpis);
  const revenueINR = Number(paymentSummary?.totalRevenueINR ?? norm.totalRevenueINR ?? 0);
  const revenueUSD = Number(paymentSummary?.totalRevenueUSD ?? 0);

  const primaryCards = [
    {
      label: 'Total Users',
      value: dataUnavailable ? 'Data Unavailable' : norm.totalUsers.toLocaleString('en-IN'),
      sub: `${norm.activeUsers.toLocaleString('en-IN')} active`,
      icon: Users,
      gold: false,
      onClick: () => onNavigateTab('users', 'all-users')
    },
    {
      label: 'Total Releases',
      value: dataUnavailable ? 'Data Unavailable' : norm.totalReleases.toLocaleString('en-IN'),
      sub: `${norm.publishedReleases.toLocaleString('en-IN')} live · ${norm.approvedReleases.toLocaleString('en-IN')} approved`,
      icon: Disc3,
      gold: false,
      onClick: () => onNavigateTab('releases', 'all-releases')
    },
    {
      label: 'Total Revenue',
      value: dataUnavailable
        ? 'Data Unavailable'
        : revenueUSD > 0
          ? `₹${revenueINR.toLocaleString('en-IN')} + $${revenueUSD.toFixed(2)}`
          : `₹${revenueINR.toLocaleString('en-IN')}`,
      sub: `${norm.paidOrdersCount.toLocaleString('en-IN')} verified paid orders`,
      icon: IndianRupee,
      gold: true,
      onClick: () => onNavigateTab('revenue-analytics' as any, 'revenue-analytics')
    },
    {
      label: 'Pending KYC',
      value: dataUnavailable ? 'Data Unavailable' : norm.pendingKyc.toLocaleString('en-IN'),
      sub: 'Awaiting identity verification',
      icon: ShieldCheck,
      gold: norm.pendingKyc > 0,
      onClick: () => onNavigateTab('users', 'kyc-pending')
    },
    {
      label: 'Approved Profiles',
      value: dataUnavailable ? 'Data Unavailable' : norm.approvedKyc.toLocaleString('en-IN'),
      sub: 'Verified & unlocked creators',
      icon: CheckCircle2,
      gold: false,
      onClick: () => onNavigateTab('users', 'approved-artists')
    },
    {
      label: 'Pending Release Reviews',
      value: dataUnavailable ? 'Data Unavailable' : norm.pendingReleaseReviews.toLocaleString('en-IN'),
      sub: 'Catalog submissions in queue',
      icon: Disc3,
      gold: norm.pendingReleaseReviews > 0,
      onClick: () => onNavigateTab('releases', 'pending-releases')
    },
    {
      label: 'Active Subscriptions',
      value: dataUnavailable ? 'Data Unavailable' : norm.activeSubscriptions.toLocaleString('en-IN'),
      sub: 'Current active distribution plans',
      icon: Crown,
      gold: false,
      onClick: () => onNavigateTab('subscriptions', 'active-subscriptions')
    },
    {
      label: 'Failed & Pending Orders',
      value: dataUnavailable
        ? 'Data Unavailable'
        : `${norm.failedOrdersCount.toLocaleString('en-IN')} / ${norm.pendingOrdersCount.toLocaleString('en-IN')}`,
      sub: `${norm.failedOrdersCount} failed · ${norm.pendingOrdersCount} pending`,
      icon: AlertTriangle,
      gold: false,
      onClick: () => onNavigateTab('finance', 'failed-payments')
    }
  ];

  // Ensure revenue card navigates cleanly to 'overview', 'revenue-analytics'
  primaryCards[2].onClick = () => onNavigateTab('overview', 'revenue-analytics');

  const executiveHighlights: string[] = [
    ...(intelligence?.completed || []),
    ...(intelligence?.working || [])
  ].slice(0, 5);

  const systemAlerts: string[] = [
    ...(intelligence?.notWorking || []),
    ...(intelligence?.needsConfiguration || []),
    ...(intelligence?.pending || [])
  ].slice(0, 5);

  const nextSteps: any[] = Array.isArray(intelligence?.nextSteps) ? intelligence.nextSteps.slice(0, 4) : [];

  return (
    <div className="space-y-6" data-testid="super-admin-overview-home">
      {/* Welcome & Current System Status */}
      <section className="rounded-2xl bg-gradient-to-br from-[#17150e] via-[#111319] to-[#0e1015] border border-[#d4af37]/25 p-5 sm:p-6 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#d4af37]">
              Naadferry Music Distribution · Platform Command Center
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Welcome, Super Admin
            </h1>
            <p className="text-sm text-slate-300">
              High-level summary of platform health, creator onboarding, catalog queue, and verified revenue.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#090a0e]/85 border border-white/[0.08] text-xs space-y-1 min-w-[230px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#d4af37]" /> Current System Status
              </span>
              <span
                className={`font-semibold ${
                  dataUnavailable ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {dataUnavailable ? 'Degraded' : 'Operational'}
              </span>
            </div>
            <p className="text-slate-300">
              Database:{' '}
              <span className="text-white font-medium">
                {intelligence?.dataSource === 'postgresql-live'
                  ? 'PostgreSQL Connected'
                  : dataUnavailable
                    ? 'Unavailable'
                    : 'Verified'}
              </span>
            </p>
            <p className="text-slate-400 tabular-nums">
              Open Support Queue: {norm.openTickets.toLocaleString('en-IN')} ticket(s)
            </p>
          </div>
        </div>
      </section>

      {/* Main Summary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {primaryCards.map(card => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              className={`text-left p-5 rounded-2xl bg-[#111319] border transition-colors hover:border-[#d4af37]/50 ${
                card.gold ? 'border-[#d4af37]/35' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-400">{card.label}</p>
                <Icon className={`w-4 h-4 ${card.gold ? 'text-[#d4af37]' : 'text-slate-500'}`} />
              </div>
              <p
                className={`text-2xl font-bold tabular-nums mt-2 tracking-tight ${
                  dataUnavailable
                    ? 'text-rose-300 text-sm'
                    : card.gold
                      ? 'text-[#f0cf65]'
                      : 'text-white'
                }`}
              >
                {card.value}
              </p>
              <p className="text-xs text-slate-400 tabular-nums mt-1.5">{card.sub}</p>
            </button>
          );
        })}
      </section>

      {/* Executive Summary, Important System Alerts & Recommended Next Steps */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
        {/* Executive Summary */}
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Executive Summary
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('overview', 'executive-overview')}
              className="text-xs font-medium text-[#f0cf65] inline-flex items-center gap-1 hover:underline"
            >
              Open <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {dataUnavailable ? (
            <p className="text-rose-300">Platform summary unavailable — verify database connectivity.</p>
          ) : executiveHighlights.length === 0 ? (
            <p className="text-slate-500">All verified operational systems nominal.</p>
          ) : (
            <ul className="space-y-2 text-slate-300 leading-relaxed">
              {executiveHighlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-emerald-400 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Important System Alerts */}
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300" /> Important System Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('health', 'infra-overview')}
              className="text-xs font-medium text-[#f0cf65] inline-flex items-center gap-1 hover:underline"
            >
              Health <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {dataUnavailable ? (
            <p className="text-rose-300">Unable to scan system alerts while database is unavailable.</p>
          ) : systemAlerts.length === 0 ? (
            <p className="text-emerald-300/90">No critical configuration warnings or operational alerts.</p>
          ) : (
            <ul className="space-y-2 text-amber-200/90 leading-relaxed">
              {systemAlerts.map((alert, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-amber-300 mt-0.5">•</span>
                  <span>{alert}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recommended Next Steps */}
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#d4af37]" /> Recommended Next Steps
            </h2>
            <span className="text-slate-400 tabular-nums">{nextSteps.length} priority</span>
          </div>
          {dataUnavailable ? (
            <p className="text-rose-300">Next steps unavailable until database telemetry recovers.</p>
          ) : nextSteps.length === 0 ? (
            <p className="text-slate-500">All pending operational queues are clear.</p>
          ) : (
            <div className="space-y-2.5">
              {nextSteps.map(step => (
                <div
                  key={step.id}
                  className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.06] flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-slate-200 font-medium truncate" title={step.title}>
                      <span className="text-[#d4af37] font-semibold tabular-nums">#{step.order}</span> {step.title}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{step.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (step.category === 'KYC Verification') onNavigateTab('users', 'kyc-pending');
                      else if (step.category === 'Release Operations') onNavigateTab('releases', 'pending-releases');
                      else if (step.category === 'Email & Auth') onNavigateTab('health', 'email-status');
                      else if (step.category === 'AI Copyright Compliance') onNavigateTab('ai-center', 'copyright-risk-analysis');
                      else onNavigateTab('overview', 'executive-overview');
                    }}
                    className="h-7 px-2.5 rounded-lg bg-[#161922] border border-white/[0.08] hover:border-[#d4af37]/50 text-xs text-[#f0cf65] shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
