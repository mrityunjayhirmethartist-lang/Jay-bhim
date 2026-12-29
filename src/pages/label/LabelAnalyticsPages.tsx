import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import {
  EmptyState,
  ErrorBanner,
  LabelCard,
  LoadingBlock,
  PageHeader,
  StatTile,
  StatusBadge,
  downloadLabelCsv,
  formatInr,
  formatNumber,
  formatShortDate,
  labelFetch
} from '../../components/label/labelApi';
import { BarChart3, Disc3, Download, Landmark, LineChart, TrendingUp, Users, Wallet } from 'lucide-react';

function useLabelAnalytics() {
  const { token } = useAuth();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    labelFetch(token, '/api/label/analytics')
      .then((res) => setData(res))
      .catch((err: any) => setError(err?.message || 'Unable to load analytics data.'))
      .finally(() => setLoading(false));
  }, [token]);

  return { data, loading, error };
}

export const LabelPerformancePage: React.FC = () => {
  const { data, loading, error } = useLabelAnalytics();
  const summary = data?.labelSummary || {};
  const monthly = data?.financialReports?.monthly || [];

  return (
    <LabelLayout title="Label Performance">
      <PageHeader
        title="Label Performance"
        subtitle="High-level streaming, catalogue growth, and gross royalty performance across your entire label."
      />
      <ErrorBanner message={error} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Total Artists" value={formatNumber(summary.totalArtists)} hint={`${formatNumber(summary.activeArtists)} active`} icon={Users} tone="blue" />
        <StatTile label="Total Releases" value={formatNumber(summary.totalReleases)} hint={`${formatNumber(summary.liveReleases)} live`} icon={Disc3} tone="violet" />
        <StatTile label="Total Streams" value={formatNumber(summary.totalStreams)} icon={BarChart3} tone="emerald" />
        <StatTile label="Gross Royalty" value={formatInr(summary.totalGrossRoyaltyInr)} hint={`Paid out ${formatInr(summary.totalPaidOutInr)}`} icon={Wallet} tone="amber" />
      </div>

      <LabelCard>
        <h2 className="text-sm font-bold text-white mb-4">Monthly Revenue & Streams Trend</h2>
        {loading ? (
          <LoadingBlock label="Loading performance charts..." />
        ) : monthly.length === 0 ? (
          <EmptyState
            title="No monthly performance data yet"
            description="Once releases generate streaming or payout records, monthly trends will appear here."
          />
        ) : (
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="grossInr" name="Gross Royalty (₹)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="artistNetInr" name="Artist Net Paid (₹)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="labelShareInr" name="Label Share (₹)" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelArtistPerformancePage: React.FC = () => {
  const { data, loading, error } = useLabelAnalytics();
  const rows: any[] = data?.artistPerformance || [];
  const chartRows = rows.slice(0, 10);

  return (
    <LabelLayout title="Artist Performance">
      <PageHeader
        title="Artist Performance"
        subtitle="Compare streams, releases, gross royalties, and net earnings across your signed artists."
      />
      <ErrorBanner message={error} />

      <div className="space-y-6">
        <LabelCard>
          <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Top Artists by Streams
          </h2>
          {loading ? (
            <LoadingBlock label="Loading artist analytics..." />
          ) : chartRows.length === 0 ? (
            <EmptyState
              title="No artist analytics available"
              description="Invite artists and add releases to compare individual performance."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="artistName" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }}
                  />
                  <Bar dataKey="totalStreams" name="Streams" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </LabelCard>

        <LabelCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Artist</th>
                  <th className="pb-3 pr-4">Releases</th>
                  <th className="pb-3 pr-4">Streams</th>
                  <th className="pb-3 pr-4">Gross Royalty</th>
                  <th className="pb-3 pr-4">Label Share</th>
                  <th className="pb-3 pr-4">Artist Net</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {rows.map((a) => (
                  <tr key={a.artistLinkId}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{a.artistName}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{a.artistEmail}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono">{formatNumber(a.releaseCount)}</td>
                    <td className="py-3 pr-4 font-mono text-emerald-300">{formatNumber(a.totalStreams)}</td>
                    <td className="py-3 pr-4 font-mono">{formatInr(a.grossRoyaltyInr)}</td>
                    <td className="py-3 pr-4 font-mono text-violet-300">{formatInr(a.labelShareInr)} ({a.labelSharePct}%)</td>
                    <td className="py-3 pr-4 font-mono text-white">{formatInr(a.artistNetInr)}</td>
                    <td className="py-3"><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LabelCard>
      </div>
    </LabelLayout>
  );
};

export const LabelReleasePerformancePage: React.FC = () => {
  const { data, loading, error } = useLabelAnalytics();
  const [search, setSearch] = useState('');
  const releases: any[] = (data?.releasePerformance || []).filter((r: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(r.title || '').toLowerCase().includes(q) ||
      String(r.artistName || '').toLowerCase().includes(q) ||
      String(r.primaryGenre || '').toLowerCase().includes(q)
    );
  });

  return (
    <LabelLayout title="Release Performance">
      <PageHeader
        title="Release Performance"
        subtitle="Track top-performing singles, EPs, and albums across your label catalogue."
        actions={
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, artist, genre..."
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-blue-500 min-w-[220px]"
          />
        }
      />
      <ErrorBanner message={error} />

      <div className="space-y-6">
        {!loading && releases.length > 0 && (
          <LabelCard>
            <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <LineChart className="w-4 h-4 text-blue-400" />
              Top 8 Releases by Streams
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={releases.slice(0, 8)} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="title" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 12, fontSize: 12 }}
                  />
                  <Bar dataKey="streams" name="Streams" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </LabelCard>
        )}

        <LabelCard>
          {loading ? (
            <LoadingBlock label="Loading release metrics..." />
          ) : releases.length === 0 ? (
            <EmptyState
              title="No releases found"
              description="No releases match your filter yet."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                    <th className="pb-3 pr-4">Release</th>
                    <th className="pb-3 pr-4">Artist</th>
                    <th className="pb-3 pr-4">Type / Genre</th>
                    <th className="pb-3 pr-4">Release Date</th>
                    <th className="pb-3 pr-4">Streams</th>
                    <th className="pb-3 pr-4">Gross Royalty</th>
                    <th className="pb-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {releases.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-semibold text-white">{r.title}</td>
                      <td className="py-3 pr-4">{r.artistName}</td>
                      <td className="py-3 pr-4 text-slate-400">{r.releaseType} · {r.primaryGenre}</td>
                      <td className="py-3 pr-4 font-mono text-[11px]">{formatShortDate(r.releaseDate)}</td>
                      <td className="py-3 pr-4 font-mono text-blue-300">{formatNumber(r.streams)}</td>
                      <td className="py-3 pr-4 font-mono text-emerald-300">{formatInr(r.grossRoyaltyInr)}</td>
                      <td className="py-3"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </LabelCard>
      </div>
    </LabelLayout>
  );
};

export const LabelFinancialReportsPage: React.FC = () => {
  const { token } = useAuth();
  const { data, loading, error } = useLabelAnalytics();
  const [periodView, setPeriodView] = useState<'monthly' | 'yearly'>('monthly');
  const [dlError, setDlError] = useState<string | null>(null);

  const rows: any[] = data?.financialReports?.[periodView] || [];
  const summary = data?.labelSummary || {};

  const handleDownload = async (scope: 'label' | 'artist') => {
    setDlError(null);
    try {
      await downloadLabelCsv(
        token,
        `/api/label/royalties/reports?scope=${scope}&format=csv`,
        `naadferry-label-${scope}-financial-report.csv`
      );
    } catch (err: any) {
      setDlError(err?.message || 'Unable to download CSV report.');
    }
  };

  return (
    <LabelLayout title="Financial Reports">
      <PageHeader
        title="Financial Reports"
        subtitle="Monthly and yearly revenue summaries with formula-safe CSV exports."
        actions={
          <>
            <button
              type="button"
              onClick={() => handleDownload('label')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Release CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownload('artist')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Artist CSV</span>
            </button>
          </>
        }
      />
      <ErrorBanner message={error || dlError} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Cumulative Gross" value={formatInr(summary.totalGrossRoyaltyInr)} icon={Landmark} tone="blue" />
        <StatTile label="Total Paid to Artists" value={formatInr(summary.totalPaidOutInr)} icon={Wallet} tone="emerald" />
        <StatTile label="Total Streams" value={formatNumber(summary.totalStreams)} icon={BarChart3} tone="violet" />
      </div>

      <LabelCard>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-bold text-white">Period Breakdown</h2>
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1 text-xs">
            <button
              type="button"
              onClick={() => setPeriodView('monthly')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                periodView === 'monthly' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriodView('yearly')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                periodView === 'yearly' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Yearly
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingBlock label="Loading financial summaries..." />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No financial period records yet"
            description="Records will populate automatically from releases and payouts."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Period</th>
                  <th className="pb-3 pr-4">Streams</th>
                  <th className="pb-3 pr-4">Gross Royalty</th>
                  <th className="pb-3 pr-4">Label Commission</th>
                  <th className="pb-3">Artist Net Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {rows.map((r) => (
                  <tr key={r.period}>
                    <td className="py-3 pr-4 font-mono font-semibold text-white">{r.period}</td>
                    <td className="py-3 pr-4 font-mono">{formatNumber(r.streams)}</td>
                    <td className="py-3 pr-4 font-mono text-blue-300">{formatInr(r.grossInr)}</td>
                    <td className="py-3 pr-4 font-mono text-violet-300">{formatInr(r.labelShareInr)}</td>
                    <td className="py-3 font-mono text-emerald-300">{formatInr(r.artistNetInr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};
