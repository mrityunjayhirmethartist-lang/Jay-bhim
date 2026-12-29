import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { EmptyState, ErrorBanner, LabelCard, LoadingBlock, PageHeader, StatTile, StatusBadge, formatInr, formatNumber, formatShortDate, labelFetch } from '../../components/label/labelApi';
import { Activity, ArrowLeftRight, ArrowRight, BadgeCheck, Disc3, FileSignature, Mail, ShieldCheck, UploadCloud, UserPlus, Users, Wallet } from 'lucide-react';

export const LabelOverviewPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try { setData(await labelFetch(token, '/api/label/overview')); }
    catch (err: any) { setError(err?.message || 'Unable to load label overview.'); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);
  const s = data?.summary || {};

  return (
    <LabelLayout title="Label Overview">
      <PageHeader
        title={data?.labelName ? `${data.labelName} — Label Dashboard` : 'Label Dashboard'}
        subtitle="Manage your artist roster, catalogue, royalties, team permissions, rights, and audit logs from one workspace."
        actions={
          <>
            <button onClick={() => navigate('/label/artists/invite')} className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" />Invite Artist</button>
            <button onClick={() => navigate('/label/catalogue/bulk-upload')} className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"><UploadCloud className="w-3.5 h-3.5" />Bulk Upload</button>
          </>
        }
      />
      <ErrorBanner message={error} />
      {loading ? <LoadingBlock label="Loading label overview..." /> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatTile label="Active Artists" value={formatNumber(s.activeArtistsCount)} hint={`${formatNumber(s.pendingInvitationsCount)} pending invitations`} icon={Users} tone="blue" />
            <StatTile label="Total Releases" value={formatNumber(s.totalReleasesCount)} hint={`${formatNumber(s.liveReleasesCount)} live / approved`} icon={Disc3} tone="violet" />
            <StatTile label="Gross Royalties" value={formatInr(s.totalGrossRoyaltyInr)} hint={`${formatNumber(s.totalStreams)} total streams`} icon={Wallet} tone="emerald" />
            <StatTile label="Paid Out" value={formatInr(s.totalPaidOutInr)} hint={`${formatNumber(s.activeSplitsCount)} active revenue splits`} icon={BadgeCheck} tone="amber" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Agreements', value: s.activeAgreementsCount || 0, href: '/label/rights/agreements', icon: FileSignature },
              { label: 'Rights Records', value: s.activeRightsCount || 0, href: '/label/rights/management', icon: BadgeCheck },
              { label: 'Team Members', value: s.teamMembersCount || 1, href: '/label/team/members', icon: ShieldCheck },
              { label: 'Pending Transfers', value: s.pendingTransfersCount || 0, href: '/label/requests/history', icon: ArrowLeftRight }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.label} onClick={() => navigate(item.href)} className="p-4 rounded-xl bg-[#090e1a] border border-slate-800 hover:border-blue-700/60 text-left transition-colors">
                  <div className="flex items-center justify-between text-slate-400"><span className="text-[11px] font-mono uppercase">{item.label}</span><Icon className="w-4 h-4 text-blue-400" /></div>
                  <div className="text-lg font-bold text-white mt-1.5">{formatNumber(item.value)}</div>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <LabelCard>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-white flex items-center gap-2"><Disc3 className="w-4 h-4 text-blue-400" />Recent Label Releases</h2>
                <button onClick={() => navigate('/label/catalogue')} className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1">View all <ArrowRight className="w-3 h-3" /></button>
              </div>
              {!data?.topReleases?.length ? <EmptyState title="No releases yet" description="Upload singles, EPs, or albums via Releases or Bulk Release Upload." /> : (
                <div className="space-y-2.5">{data.topReleases.map((r: any) => (
                  <div key={r.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between gap-3">
                    <div className="min-w-0"><div className="text-xs font-semibold text-white truncate">{r.title}</div><div className="text-[11px] text-slate-400 truncate">{r.artistName} · {r.releaseType} · {formatNumber(r.streams)} streams</div></div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}</div>
              )}
            </LabelCard>
            <LabelCard>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-white flex items-center gap-2"><Activity className="w-4 h-4 text-emerald-400" />Recent Activity</h2>
                <button onClick={() => navigate('/label/audit/activity')} className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1">Full log <ArrowRight className="w-3 h-3" /></button>
              </div>
              {!data?.recentActivity?.length ? <EmptyState title="No activity recorded yet" description="Invitations, bulk uploads, split updates, and team changes will appear here automatically." /> : (
                <div className="space-y-2.5">{data.recentActivity.slice(0, 6).map((a: any) => (
                  <div key={a.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80">
                    <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-mono text-blue-400 uppercase">{a.module}</span><span className="text-[10px] font-mono text-slate-500">{formatShortDate(a.createdAt)}</span></div>
                    <div className="text-xs text-slate-200 mt-1">{a.summary}</div>
                    <div className="text-[10px] text-slate-500 mt-1">{a.actorEmail} ({a.actorRole})</div>
                  </div>
                ))}</div>
              )}
            </LabelCard>
          </div>
          <LabelCard>
            <div className="text-xs font-semibold text-white mb-3">Quick Navigation</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'Artist Roster', href: '/label/artists/roster', icon: Users },
                { label: 'Invitations', href: '/label/artists/invitations', icon: Mail },
                { label: 'Revenue Splits', href: '/label/royalties/distribution', icon: Wallet },
                { label: 'Roles & Permissions', href: '/label/team/roles', icon: ShieldCheck }
              ].map((q) => {
                const Icon = q.icon;
                return <button key={q.href} onClick={() => navigate(q.href)} className="p-3 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 flex items-center gap-2 transition-colors"><Icon className="w-3.5 h-3.5 text-blue-400" /><span className="truncate">{q.label}</span></button>;
              })}
            </div>
          </LabelCard>
        </div>
      )}
    </LabelLayout>
  );
};
