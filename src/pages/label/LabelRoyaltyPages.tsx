import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import { EmptyState, ErrorBanner, LabelCard, LoadingBlock, PageHeader, StatTile, StatusBadge, SuccessBanner, downloadLabelCsv, formatInr, formatNumber, formatShortDate, labelFetch } from '../../components/label/labelApi';
import { Download, PieChart, Plus, Receipt, ShieldAlert, Wallet } from 'lucide-react';

export const LabelArtistRoyaltiesPage: React.FC = () => {
  const { token } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [totals, setTotals] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return; setLoading(true);
    labelFetch(token, '/api/label/royalties/by-artist').then((res) => { setRows(res.rows || []); setTotals(res.totals || {}); }).catch((err: any) => setError(err?.message || 'Unable to load artist royalties.')).finally(() => setLoading(false));
  }, [token]);

  return (
    <LabelLayout title="Artist-wise Royalties">
      <PageHeader title="Artist-wise Royalties" subtitle="Track gross royalties, label share, artist net earnings, paid amounts, and pending balances." />
      <ErrorBanner message={error} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Gross Royalty" value={formatInr(totals.grossRoyaltyInr)} icon={Wallet} tone="blue" />
        <StatTile label="Label Share" value={formatInr(totals.labelShareInr)} tone="violet" />
        <StatTile label="Artist Net" value={formatInr(totals.artistNetInr)} tone="emerald" />
        <StatTile label="Pending Balance" value={formatInr(totals.pendingBalanceInr)} tone="amber" />
      </div>
      <LabelCard>
        {loading ? <LoadingBlock /> : rows.length === 0 ? <EmptyState title="No artist royalty rows yet" description="Once artists join your roster and earn royalties, their breakdown appears here." /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Releases</th><th className="pb-3 pr-4">Streams</th><th className="pb-3 pr-4">Split</th><th className="pb-3 pr-4">Gross</th><th className="pb-3 pr-4">Artist Net</th><th className="pb-3 pr-4">Paid</th><th className="pb-3">Pending</th></tr></thead><tbody className="divide-y divide-slate-800/60 font-mono">{rows.map((r) => (
            <tr key={r.artistLinkId}><td className="py-3 pr-4 font-sans"><div className="font-semibold text-white">{r.artistName}</div><div className="text-[11px] text-slate-400">{r.artistEmail}</div></td><td className="py-3 pr-4 text-slate-300">{r.releaseCount}</td><td className="py-3 pr-4 text-slate-300">{formatNumber(r.totalStreams)}</td><td className="py-3 pr-4 text-blue-300">{r.labelSharePct}% / {r.artistSharePct}%</td><td className="py-3 pr-4 text-slate-200">{formatInr(r.grossRoyaltyInr)}</td><td className="py-3 pr-4 text-emerald-300">{formatInr(r.artistNetInr)}</td><td className="py-3 pr-4 text-slate-300">{formatInr(r.totalPaidInr)}</td><td className="py-3 text-amber-300">{formatInr(r.pendingBalanceInr)}</td></tr>
          ))}</tbody></table></div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelRevenueDistributionPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [splits, setSplits] = useState<any[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [artistLinkId, setArtistLinkId] = useState('');
  const [labelSharePct, setLabelSharePct] = useState('20');
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE'>('DRAFT');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return; setLoading(true);
    try {
      const res = await labelFetch(token, '/api/label/royalties/splits');
      setSplits(res.splits || []); setArtists(res.artists || []);
      if (!artistLinkId && res.artists?.length) setArtistLinkId(res.artists[0].id);
    } catch (err: any) { setError(err?.message || 'Unable to load revenue splits.'); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setSuccess(null); setSaving(true);
    try { await labelFetch(token, '/api/label/royalties/splits', { method: 'POST', body: JSON.stringify({ artistLinkId, labelSharePct: Number(labelSharePct), status, notes }) }); setSuccess('Revenue split saved.'); setNotes(''); await load(); }
    catch (err: any) { setError(err?.message || 'Failed to save split.'); }
    finally { setSaving(false); }
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    setError(null); setSuccess(null);
    try { await labelFetch(token, `/api/label/royalties/splits/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); setSuccess(`Split updated to ${nextStatus}.`); await load(); }
    catch (err: any) { setError(err?.message || 'Failed to update split.'); }
  };

  const labelPct = Math.max(0, Math.min(100, Number(labelSharePct) || 0));

  return (
    <LabelLayout title="Revenue Distribution">
      <PageHeader title="Revenue Distribution" subtitle="Configure Label vs Artist royalty split percentages. Active splits require an Active Agreement or Rights Authorization." />
      <div className="mb-5 p-3.5 rounded-xl bg-amber-950/30 border border-amber-800/60 text-xs text-amber-200 flex items-start gap-2.5"><ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /><span>Backend protection enforced: Revenue splits cannot be marked <strong>ACTIVE</strong> until the artist has an Active Agreement or Active Rights Authorization record.</span></div>
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <LabelCard>
          <div className="text-sm font-bold text-white mb-4 flex items-center gap-2"><PieChart className="w-4 h-4 text-blue-400" />Configure Split</div>
          <form onSubmit={handleCreate} className="space-y-3">
            <select required value={artistLinkId} onChange={(e) => setArtistLinkId(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="">Select artist...</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.artistName}</option>)}</select>
            <input type="number" min={0} max={100} step="0.5" value={labelSharePct} onChange={(e) => setLabelSharePct(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono" />
            <div className="text-[11px] font-mono text-slate-400">Label: <span className="text-blue-400">{labelPct}%</span> · Artist: <span className="text-emerald-400">{Math.round((100 - labelPct) * 100) / 100}%</span></div>
            <select value={status} onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'ACTIVE')} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="DRAFT">DRAFT</option><option value="ACTIVE">ACTIVE (requires agreement/rights)</option></select>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" />
            <button type="submit" disabled={saving || !can('royalties:manage') || !artistLinkId} className="w-full px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold">{saving ? 'Saving...' : 'Save Revenue Split'}</button>
          </form>
        </LabelCard>
        <LabelCard className="lg:col-span-2">
          <div className="text-sm font-bold text-white mb-4">Configured Splits ({splits.length})</div>
          {loading ? <LoadingBlock /> : splits.length === 0 ? <EmptyState title="No revenue splits yet" description="Create a draft split for an artist to prepare royalty distribution." /> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Split</th><th className="pb-3 pr-4">Effective</th><th className="pb-3 pr-4">Status</th><th className="pb-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-800/60">{splits.map((s) => (
              <tr key={s.id}><td className="py-3 pr-4 font-semibold text-white">{s.artistName}</td><td className="py-3 pr-4 font-mono text-blue-300">{s.labelSharePct}% L / {s.artistSharePct}% A</td><td className="py-3 pr-4 text-slate-400 font-mono">{s.effectiveFrom || '—'}</td><td className="py-3 pr-4"><StatusBadge status={s.status} /></td><td className="py-3 text-right space-x-2">{s.status === 'DRAFT' && can('royalties:manage') && <button onClick={() => handleStatusChange(s.id, 'ACTIVE')} className="px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-800/70 text-emerald-300 text-[11px]">Activate</button>}{s.status === 'ACTIVE' && can('royalties:manage') && <button onClick={() => handleStatusChange(s.id, 'TERMINATED')} className="px-2.5 py-1 rounded-lg bg-rose-950/50 border border-rose-800/70 text-rose-300 text-[11px]">Terminate</button>}</td></tr>
            ))}</tbody></table></div>
          )}
        </LabelCard>
      </div>
    </LabelLayout>
  );
};

export const LabelRoyaltyReportsPage: React.FC = () => {
  const { token } = useAuth();
  const [scope, setScope] = useState<'label' | 'artist'>('artist');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return; setLoading(true); setError(null);
    try { setData(await labelFetch(token, `/api/label/royalties/reports?scope=${scope}`)); }
    catch (err: any) { setError(err?.message || 'Unable to load reports.'); }
    finally { setLoading(false); }
  }, [token, scope]);

  useEffect(() => { load(); }, [load]);

  const handleExport = async () => {
    try { await downloadLabelCsv(token, `/api/label/royalties/reports?scope=${scope}&format=csv`, `naadferry-label-${scope}-royalty-report.csv`); }
    catch (err: any) { setError(err?.message || 'CSV export failed.'); }
  };

  return (
    <LabelLayout title="Royalty Reports">
      <PageHeader title="Royalty Reports" subtitle="Generate and download CSV royalty statements scoped by Artist or Release." actions={<button onClick={handleExport} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"><Download className="w-3.5 h-3.5" />Export CSV</button>} />
      <ErrorBanner message={error} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Total Artists" value={formatNumber(data?.labelTotals?.totalArtists)} tone="blue" />
        <StatTile label="Total Releases" value={formatNumber(data?.labelTotals?.totalReleases)} tone="violet" />
        <StatTile label="Gross Royalty" value={formatInr(data?.labelTotals?.grossRoyaltyInr)} tone="emerald" />
        <StatTile label="Paid Out" value={formatInr(data?.labelTotals?.totalPaidInr)} tone="amber" />
      </div>
      <LabelCard>
        <div className="flex gap-2 mb-4">{(['artist', 'label'] as const).map((s) => (<button key={s} onClick={() => setScope(s)} className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${scope === s ? 'bg-blue-600/20 border-blue-500 text-blue-300' : 'bg-slate-900 border-slate-800 text-slate-400'}`}>{s === 'artist' ? 'By Artist' : 'By Release'}</button>))}</div>
        {loading ? <LoadingBlock /> : scope === 'artist' ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Streams</th><th className="pb-3 pr-4">Gross</th><th className="pb-3 pr-4">Label Share</th><th className="pb-3 pr-4">Artist Net</th><th className="pb-3">Pending</th></tr></thead><tbody className="divide-y divide-slate-800/60 font-mono">{(data?.artistSummary || []).map((r: any) => (<tr key={r.artistLinkId}><td className="py-3 pr-4 font-sans font-semibold text-white">{r.artistName}</td><td className="py-3 pr-4 text-slate-300">{formatNumber(r.totalStreams)}</td><td className="py-3 pr-4 text-slate-200">{formatInr(r.grossRoyaltyInr)}</td><td className="py-3 pr-4 text-blue-300">{formatInr(r.labelShareInr)}</td><td className="py-3 pr-4 text-emerald-300">{formatInr(r.artistNetInr)}</td><td className="py-3 text-amber-300">{formatInr(r.pendingBalanceInr)}</td></tr>))}</tbody></table></div>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Release</th><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Type</th><th className="pb-3 pr-4">Streams</th><th className="pb-3 pr-4">Gross</th><th className="pb-3">Status</th></tr></thead><tbody className="divide-y divide-slate-800/60">{(data?.releaseSummary || []).map((r: any) => (<tr key={r.releaseId}><td className="py-3 pr-4 font-semibold text-white">{r.title}</td><td className="py-3 pr-4 text-slate-300">{r.artistName}</td><td className="py-3 pr-4 text-slate-400">{r.releaseType}</td><td className="py-3 pr-4 font-mono text-slate-200">{formatNumber(r.streams)}</td><td className="py-3 pr-4 font-mono text-emerald-300">{formatInr(r.grossRoyaltyInr)}</td><td className="py-3"><StatusBadge status={r.status} /></td></tr>))}</tbody></table></div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelPayoutRecordsPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [payouts, setPayouts] = useState<any[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [totals, setTotals] = useState<any>({});
  const [artistLinkId, setArtistLinkId] = useState('');
  const [periodLabel, setPeriodLabel] = useState('Q4 2026');
  const [grossAmountInr, setGrossAmountInr] = useState('');
  const [status, setStatus] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return; setLoading(true);
    try {
      const res = await labelFetch(token, '/api/label/payouts');
      setPayouts(res.payouts || []); setArtists(res.artists || []); setTotals(res.totals || {});
      if (!artistLinkId && res.artists?.length) setArtistLinkId(res.artists[0].id);
    } catch (err: any) { setError(err?.message || 'Unable to load payouts.'); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setSuccess(null); setSaving(true);
    try { await labelFetch(token, '/api/label/payouts', { method: 'POST', body: JSON.stringify({ artistLinkId, periodLabel, grossAmountInr: Number(grossAmountInr), status }) }); setSuccess('Payout recorded.'); setGrossAmountInr(''); await load(); }
    catch (err: any) { setError(err?.message || 'Failed to record payout.'); }
    finally { setSaving(false); }
  };

  const markCompleted = async (id: string) => {
    try { await labelFetch(token, `/api/label/payouts/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }) }); setSuccess('Payout marked COMPLETED.'); await load(); }
    catch (err: any) { setError(err?.message || 'Failed to update payout.'); }
  };

  return (
    <LabelLayout title="Payout Records">
      <PageHeader title="Payout Records" subtitle="Record and settle artist royalty payouts with automatic commission calculation." />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Total Paid Out" value={formatInr(totals.totalPaidInr)} icon={Receipt} tone="emerald" />
        <StatTile label="Pending / Processing" value={formatInr(totals.totalPendingInr)} tone="amber" />
        <StatTile label="Label Commission" value={formatInr(totals.totalCommissionInr)} tone="blue" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <LabelCard>
          <div className="text-sm font-bold text-white mb-4 flex items-center gap-2"><Plus className="w-4 h-4 text-blue-400" />Record Payout</div>
          <form onSubmit={handleRecord} className="space-y-3">
            <select required value={artistLinkId} onChange={(e) => setArtistLinkId(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="">Select artist...</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.artistName}</option>)}</select>
            <input required value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} placeholder="Period (e.g. Q4 2026)" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" />
            <input required type="number" min="1" step="0.01" value={grossAmountInr} onChange={(e) => setGrossAmountInr(e.target.value)} placeholder="Gross amount (INR)" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white font-mono" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="PENDING">PENDING</option><option value="PROCESSING">PROCESSING</option><option value="COMPLETED">COMPLETED</option></select>
            <button type="submit" disabled={saving || !can('payouts:manage') || !artistLinkId} className="w-full px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold">{saving ? 'Recording...' : 'Save Payout'}</button>
          </form>
        </LabelCard>
        <LabelCard className="lg:col-span-2">
          <div className="text-sm font-bold text-white mb-4">Payout Ledger ({payouts.length})</div>
          {loading ? <LoadingBlock /> : payouts.length === 0 ? <EmptyState title="No payout records yet" description="Record artist payouts on the left to build your settlement history." /> : (
            <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist / Period</th><th className="pb-3 pr-4">Gross</th><th className="pb-3 pr-4">Commission</th><th className="pb-3 pr-4">Net Paid</th><th className="pb-3 pr-4">Status</th><th className="pb-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-800/60">{payouts.map((p) => (
              <tr key={p.id}><td className="py-3 pr-4"><div className="font-semibold text-white">{p.artistName}</div><div className="text-[11px] text-slate-400 font-mono">{p.periodLabel} · {formatShortDate(p.createdAt)}</div></td><td className="py-3 pr-4 font-mono text-slate-300">{formatInr(p.grossAmountInr)}</td><td className="py-3 pr-4 font-mono text-blue-300">{formatInr(p.labelCommissionInr)}</td><td className="py-3 pr-4 font-mono text-emerald-300">{formatInr(p.artistNetAmountInr)}</td><td className="py-3 pr-4"><StatusBadge status={p.status} /></td><td className="py-3 text-right">{p.status !== 'COMPLETED' && can('payouts:manage') ? <button onClick={() => markCompleted(p.id)} className="px-2.5 py-1 rounded-lg bg-emerald-950/50 border border-emerald-800/70 text-emerald-300 text-[11px]">Mark Paid</button> : <span className="text-[11px] font-mono text-slate-500">{p.reference}</span>}</td></tr>
            ))}</tbody></table></div>
          )}
        </LabelCard>
      </div>
    </LabelLayout>
  );
};
