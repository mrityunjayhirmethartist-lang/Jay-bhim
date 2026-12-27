import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { Disc3, Clock, CheckCircle2, XCircle, Radio, FileEdit } from 'lucide-react';
import { ExecutiveReportsPanel } from '../../components/admin/CommandCenterViews';
import { computeReleaseAnalytics } from '../../components/admin/superAdminAnalytics';

interface ReleaseAnalyticsPageProps {
  token: string | null;
  includeTest: boolean;
  releases: any[];
  kpis: Record<string, any> | null;
  distributionData: any | null;
  dataUnavailable: boolean;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export const ReleaseAnalyticsPage: React.FC<ReleaseAnalyticsPageProps> = ({
  token,
  includeTest,
  releases,
  kpis,
  distributionData,
  dataUnavailable,
  showToast
}) => {
  const [granularity, setGranularity] = useState<'weekly' | 'monthly'>('monthly');

  const summary = useMemo(
    () => computeReleaseAnalytics(releases, kpis),
    [releases, kpis]
  );

  const trendSeries = granularity === 'weekly' ? summary.weeklyTrend : summary.monthlyTrend;
  const hasTrendData = trendSeries.some(p => p.submissions > 0 || p.live > 0);
  const nonZeroStatus = summary.statusDistribution.filter(s => s.value > 0);
  const distSummary = distributionData?.summary || {};
  const providers: any[] = Array.isArray(distributionData?.providers) ? distributionData.providers : [];

  return (
    <div className="space-y-6" data-testid="super-admin-release-analytics">
      <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#d4af37]">Catalog Performance &amp; Pipeline</p>
          <h1 className="text-xl font-bold text-white mt-0.5">Release Analytics</h1>
          <p className="text-xs text-slate-400 mt-1">
            Release volume, review pipeline distribution, format &amp; genre breakdown, and DSP distribution status from verified catalog records.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090a0e] border border-white/[0.08] shrink-0">
          {([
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

      {/* Primary Release KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Total Releases', value: summary.totalReleases, icon: Disc3, gold: true },
          { label: 'Draft Releases', value: summary.draftReleases, icon: FileEdit },
          { label: 'Pending Review', value: summary.pendingReleases, icon: Clock },
          { label: 'Approved', value: summary.approvedReleases, icon: CheckCircle2 },
          { label: 'Rejected / Changes', value: summary.rejectedReleases, icon: XCircle },
          { label: 'Live / Published', value: summary.liveReleases, icon: Radio }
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

      {/* Charts: Submission Trends & Status Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <h2 className="text-sm font-semibold text-white mb-4">
            Release Submission &amp; Live Trend ({granularity === 'weekly' ? 'Weekly · Last 8 Weeks' : 'Monthly · Last 6 Months'})
          </h2>
          {!hasTrendData ? (
            <div className="h-64 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-500">
              No release submissions recorded in this window yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendSeries}>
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
                  <Bar dataKey="submissions" fill="#d4af37" radius={[4, 4, 0, 0]} name="Submitted / Updated" />
                  <Bar dataKey="live" fill="#10b981" radius={[4, 4, 0, 0]} name="Published / Live" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08]">
          <h2 className="text-sm font-semibold text-white mb-4">Release Status Distribution</h2>
          {nonZeroStatus.length === 0 ? (
            <div className="h-64 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-500">
              No releases found in the catalog yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatus}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {nonZeroStatus.map(entry => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#111319',
                        borderColor: 'rgba(212,175,55,0.4)',
                        borderRadius: '12px',
                        fontSize: 12
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {summary.statusDistribution.map(item => (
                  <div
                    key={item.name}
                    className="px-3 py-2 rounded-xl bg-[#090a0e] border border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="text-white font-semibold tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Format, Genre & DSP Distribution Statistics */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 text-xs">
        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">Catalog Format &amp; Genre Breakdown</h2>
            <span className="text-slate-400 tabular-nums">
              {summary.totalTracks.toLocaleString('en-IN')} tracks · {summary.totalStreams.toLocaleString('en-IN')} verified streams
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="font-medium text-slate-300">By Release Type</p>
              {summary.formatBreakdown.length === 0 ? (
                <p className="text-slate-500">No format data recorded.</p>
              ) : (
                <div className="space-y-1.5">
                  {summary.formatBreakdown.map(f => (
                    <div
                      key={f.format}
                      className="px-3 py-2 rounded-lg bg-[#090a0e] border border-white/[0.05] flex justify-between tabular-nums"
                    >
                      <span className="text-slate-300">{f.format}</span>
                      <span className="text-[#f0cf65] font-semibold">{f.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-medium text-slate-300">Top Primary Genres</p>
              {summary.genreBreakdown.length === 0 ? (
                <p className="text-slate-500">No genre data recorded.</p>
              ) : (
                <div className="space-y-1.5">
                  {summary.genreBreakdown.map(g => (
                    <div
                      key={g.genre}
                      className="px-3 py-2 rounded-lg bg-[#090a0e] border border-white/[0.05] flex justify-between tabular-nums"
                    >
                      <span className="text-slate-300 truncate">{g.genre}</span>
                      <span className="text-white font-semibold">{g.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-semibold text-white">DSP Distribution Statistics</h2>
            <span
              className={`font-medium ${
                distributionData?.aggregatorConfigured ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {distributionData?.aggregatorConfigured ? 'External Feed Active' : 'Internal Queue Only'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Ready for Delivery', val: Number(distSummary.readyForQueue ?? summary.approvedReleases) },
              { label: 'Catalog Live', val: Number(distSummary.catalogLive ?? summary.liveReleases) },
              { label: 'Held / Action Req', val: Number(distSummary.heldOrRejected ?? summary.rejectedReleases) }
            ].map(item => (
              <div key={item.label} className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.06]">
                <p className="text-slate-400">{item.label}</p>
                <p className="text-lg font-bold tabular-nums text-white mt-1">{item.val.toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {providers.length === 0 ? (
              <p className="text-slate-500">Loading DSP provider telemetry...</p>
            ) : (
              providers.map((p: any) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.05] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-slate-200 font-medium">{p.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{p.details}</p>
                  </div>
                  <span
                    className={`font-semibold shrink-0 ${
                      p.status === 'Configured' ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Release Operations Report Only */}
      <ExecutiveReportsPanel
        token={token}
        includeTest={includeTest}
        showToast={showToast}
        allowedTypes={['releases']}
        defaultType="releases"
        title="Release Operations & Catalog Report"
      />
    </div>
  );
};
