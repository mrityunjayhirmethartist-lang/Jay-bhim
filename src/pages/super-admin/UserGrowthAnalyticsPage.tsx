import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { Users, UserCheck, UserPlus, UserX, ShieldCheck } from 'lucide-react';
import { ExecutiveReportsPanel } from '../../components/admin/CommandCenterViews';
import { computeUserGrowthAnalytics } from '../../components/admin/superAdminAnalytics';

interface UserGrowthAnalyticsPageProps {
  token: string | null;
  includeTest: boolean;
  users: any[];
  artistProfileCounts: Record<string, any> | null;
  kpis: Record<string, any> | null;
  dataUnavailable: boolean;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export const UserGrowthAnalyticsPage: React.FC<UserGrowthAnalyticsPageProps> = ({
  token,
  includeTest,
  users,
  artistProfileCounts,
  kpis,
  dataUnavailable,
  showToast
}) => {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('monthly');

  const summary = useMemo(
    () => computeUserGrowthAnalytics(users, artistProfileCounts, kpis),
    [users, artistProfileCounts, kpis]
  );

  const activeSeries =
    granularity === 'daily'
      ? summary.dailyTrend
      : granularity === 'weekly'
        ? summary.weeklyTrend
        : summary.monthlyTrend;

  const hasChartData = activeSeries.some(p => p.newCount > 0 || p.cumulativeCount > 0);

  return (
    <div className="space-y-6" data-testid="super-admin-user-analytics">
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#d4af37]">Creator Acquisition & Verification</p>
          <h1 className="text-xl font-bold text-white mt-0.5">User Growth Analytics</h1>
          <p className="text-xs text-slate-400 mt-1">
            Registration trends, active vs inactive creators, and artist onboarding &amp; KYC profile statistics from verified database records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090a0e] border border-white/[0.08] shrink-0">
          {([
            { id: 'daily', label: 'Daily (14d)' },
            { id: 'weekly', label: 'Weekly (8w)' },
            { id: 'monthly', label: 'Monthly (6m)' }
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGranularity(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                granularity === opt.id
                  ? 'bg-[#d4af37] text-[#090a0e] font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Primary User Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Registered Users', value: summary.totalUsers, icon: Users, gold: true },
          { label: 'New Users (7 Days)', value: summary.newLast7Days, icon: UserPlus },
          { label: 'New Users (30 Days)', value: summary.newLast30Days, icon: UserPlus },
          { label: 'Active Users', value: summary.activeUsers, icon: UserCheck },
          { label: 'Inactive / Unverified', value: summary.inactiveUsers, icon: UserX },
          { label: 'Suspended / Terminated', value: summary.suspendedUsers + summary.terminatedUsers, icon: ShieldCheck }
        ].map(card => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`p-4 rounded-2xl bg-[#111319] border ${
                card.gold ? 'border-[#d4af37]/35' : 'border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-400">{card.label}</p>
                <Icon className={`w-3.5 h-3.5 ${card.gold ? 'text-[#d4af37]' : 'text-slate-500'}`} />
              </div>
              <p className={`text-2xl font-bold tabular-nums mt-1.5 ${card.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
                {dataUnavailable ? '—' : card.value.toLocaleString('en-IN')}
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <h2 className="text-sm font-semibold text-white mb-4">
            Cumulative User Growth ({granularity === 'daily' ? 'Daily · Last 14 Days' : granularity === 'weekly' ? 'Weekly · Last 8 Weeks' : 'Monthly · Last 6 Months'})
          </h2>
          {!hasChartData ? (
            <div className="h-64 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-500">
              No user registration data recorded yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111319',
                      borderColor: 'rgba(212,175,55,0.4)',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                  />
                  <Area type="monotone" dataKey="cumulativeCount" stroke="#d4af37" fill="#d4af37" fillOpacity={0.18} name="Total Users" />
                  <Area type="monotone" dataKey="newCount" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.14} name="New Signups" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <h2 className="text-sm font-semibold text-white mb-4">
            New Registrations per Period ({granularity})
          </h2>
          {!hasChartData ? (
            <div className="h-64 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-500">
              No new user signups recorded in this window.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111319',
                      borderColor: 'rgba(212,175,55,0.4)',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                  />
                  <Bar dataKey="newCount" fill="#38bdf8" radius={[4, 4, 0, 0]} name="New Registrations" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Artist Onboarding & Profile Verification Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 text-xs">
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
          <h2 className="text-sm font-semibold text-white">Artist Onboarding &amp; Profile Pipeline</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'Incomplete Profiles', val: summary.onboardingCounts.incomplete },
              { label: 'Profile Under Review', val: summary.onboardingCounts.pendingReview, gold: true },
              { label: 'Agreement Pending', val: summary.onboardingCounts.agreementPending },
              { label: 'Agreement Under Review', val: summary.onboardingCounts.agreementUnderReview, gold: true },
              { label: 'Fully Approved Profiles', val: summary.onboardingCounts.approved },
              { label: 'Rejected / Changes Req', val: summary.onboardingCounts.rejectedOrChanges + summary.onboardingCounts.agreementRejected }
            ].map(item => (
              <div key={item.label} className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                <p className="text-slate-400">{item.label}</p>
                <p className={`text-lg font-bold tabular-nums mt-1 ${item.gold ? 'text-[#f0cf65]' : 'text-white'}`}>
                  {item.val.toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
          <h2 className="text-sm font-semibold text-white">KYC &amp; Geographic Breakdown</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'KYC Approved', val: summary.kycApproved, tone: 'text-emerald-300' },
              { label: 'KYC Pending', val: summary.kycPending, tone: 'text-[#f0cf65]' },
              { label: 'KYC Rejected', val: summary.kycRejected, tone: 'text-rose-300' },
              { label: 'Not Submitted', val: summary.kycNotSubmitted, tone: 'text-slate-300' }
            ].map(k => (
              <div key={k.label} className="p-3.5 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                <p className="text-slate-400">{k.label}</p>
                <p className={`text-lg font-bold tabular-nums mt-1 ${k.tone}`}>{k.val.toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <p className="font-medium text-slate-300">Top Registered Countries</p>
            {summary.countryBreakdown.length === 0 ? (
              <p className="text-slate-500">No country records available yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {summary.countryBreakdown.map(c => (
                  <div key={c.country} className="px-3 py-2 rounded-lg bg-[#090a0e] border border-white/[0.05] flex justify-between gap-2 tabular-nums">
                    <span className="text-slate-300 truncate">{c.country}</span>
                    <span className="text-[#f0cf65] font-semibold">{c.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* User Growth Report Export Only */}
      <ExecutiveReportsPanel
        token={token}
        includeTest={includeTest}
        showToast={showToast}
        allowedTypes={['users', 'artists']}
        defaultType="users"
        title="User Growth & Artist Directory Reports"
      />
    </div>
  );
};
