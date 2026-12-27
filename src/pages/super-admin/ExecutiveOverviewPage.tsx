import React from 'react';
import { ShieldCheck, Activity, CheckCircle2, Clock } from 'lucide-react';
import type { AdminTab, OwnerApprovalProposalInput } from '../../components/admin/adminTypes';
import { OwnerApprovalsQueue, PlatformIntelligencePanel } from '../../components/admin/CommandCenterViews';
import { normalizeOverviewKpis } from '../../components/admin/superAdminAnalytics';

interface ExecutiveOverviewPageProps {
  kpis: Record<string, any> | null;
  paymentSummary: Record<string, any> | null;
  intelligence: any;
  intelLoading: boolean;
  approvals: any[];
  dataUnavailable: boolean;
  onRefreshMeta: () => void;
  onNavigateTab: (tab: AdminTab, submenuId: string) => void;
  onTriggerApproval: (proposal: OwnerApprovalProposalInput) => void;
  onExecuteQueuedApproval: (id: string) => void;
  onDismissQueuedApproval: (id: string) => void;
}

export const ExecutiveOverviewPage: React.FC<ExecutiveOverviewPageProps> = ({
  kpis,
  paymentSummary,
  intelligence,
  intelLoading,
  approvals,
  dataUnavailable,
  onRefreshMeta,
  onNavigateTab,
  onTriggerApproval,
  onExecuteQueuedApproval,
  onDismissQueuedApproval
}) => {
  const norm = normalizeOverviewKpis(kpis);
  const pendingApprovals = approvals.filter(a => a.status === 'PENDING_OWNER_APPROVAL').length;
  const revenueINR = Number(paymentSummary?.totalRevenueINR ?? norm.totalRevenueINR ?? 0);
  const revenueUSD = Number(paymentSummary?.totalRevenueUSD ?? 0);

  const executiveKpis = [
    {
      label: 'Operational Status',
      value: dataUnavailable ? 'Degraded' : intelligence?.dataSource === 'postgresql-live' ? 'Live PostgreSQL' : 'Verified',
      sub: `${intelligence?.counts?.working ?? 0} verified subsystems`,
      icon: Activity,
      gold: !dataUnavailable
    },
    {
      label: 'Verified Creators',
      value: dataUnavailable ? 'Data Unavailable' : norm.approvedKyc.toLocaleString('en-IN'),
      sub: `${norm.totalUsers.toLocaleString('en-IN')} registered total`,
      icon: CheckCircle2,
      gold: false
    },
    {
      label: 'Catalog Live / Approved',
      value: dataUnavailable
        ? 'Data Unavailable'
        : `${norm.publishedReleases.toLocaleString('en-IN')} / ${norm.approvedReleases.toLocaleString('en-IN')}`,
      sub: `${norm.pendingReleaseReviews.toLocaleString('en-IN')} pending review`,
      icon: Clock,
      gold: false
    },
    {
      label: 'Verified Gross Revenue',
      value: dataUnavailable
        ? 'Data Unavailable'
        : revenueUSD > 0
          ? `₹${revenueINR.toLocaleString('en-IN')} · $${revenueUSD.toFixed(2)}`
          : `₹${revenueINR.toLocaleString('en-IN')}`,
      sub: `${norm.paidOrdersCount.toLocaleString('en-IN')} paid orders`,
      icon: ShieldCheck,
      gold: true
    },
    {
      label: 'Pending Owner Approvals',
      value: pendingApprovals.toLocaleString('en-IN'),
      sub: `${approvals.length.toLocaleString('en-IN')} total recorded`,
      icon: ShieldCheck,
      gold: pendingApprovals > 0
    }
  ];

  return (
    <div className="space-y-6" data-testid="super-admin-executive-overview">
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#d4af37]">Executive Command Briefing</p>
          <h1 className="text-xl font-bold text-white mt-0.5">Executive Overview</h1>
          <p className="text-xs text-slate-400 mt-1">
            Executive-level KPIs, verified operational posture, and owner-authorization governance insights.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab('overview', 'user-analytics')}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] hover:border-[#d4af37]/40 text-slate-200"
          >
            User Analytics
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('overview', 'release-analytics')}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] hover:border-[#d4af37]/40 text-slate-200"
          >
            Release Analytics
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('overview', 'revenue-analytics')}
            className="h-9 px-3 rounded-xl bg-[#090a0e] border border-white/[0.08] hover:border-[#d4af37]/40 text-slate-200"
          >
            Revenue Analytics
          </button>
        </div>
      </div>

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {executiveKpis.map(item => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`p-4 rounded-2xl bg-[#111319] border ${
                item.gold ? 'border-[#d4af37]/35' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-400">{item.label}</p>
                <Icon className={`w-3.5 h-3.5 ${item.gold ? 'text-[#d4af37]' : 'text-slate-500'}`} />
              </div>
              <p className={`text-lg font-bold tabular-nums mt-1.5 ${item.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
                {item.value}
              </p>
              <p className="text-[11px] text-slate-400 mt-1 tabular-nums">{item.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Verified Operational Insights & Recommendations */}
      <PlatformIntelligencePanel
        intelligence={intelligence}
        loading={intelLoading}
        onRefresh={onRefreshMeta}
        onNavigateTab={onNavigateTab}
        onTriggerApproval={onTriggerApproval}
      />

      {/* Owner Approval Queue */}
      <OwnerApprovalsQueue
        approvals={approvals}
        onExecute={onExecuteQueuedApproval}
        onDismiss={onDismissQueuedApproval}
        onRefresh={onRefreshMeta}
      />
    </div>
  );
};
