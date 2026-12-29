import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import { EmptyState, ErrorBanner, LabelCard, LoadingBlock, PageHeader, StatTile, StatusBadge, SuccessBanner, formatInr, formatNumber, formatShortDate, labelFetch } from '../../components/label/labelApi';
import { BadgeCheck, Disc3, Eye, Mail, Search, Send, ShieldAlert, UserPlus, Users, XCircle } from 'lucide-react';

export const LabelArtistRosterPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const [artists, setArtists] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, suspended: 0, withRights: 0 });
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status !== 'ALL') params.set('status', status);
      const data = await labelFetch(token, `/api/label/artists?${params.toString()}`);
      setArtists(data.artists || []);
      setCounts(data.counts || { total: 0, active: 0, suspended: 0, withRights: 0 });
    } catch (err: any) { setError(err?.message || 'Unable to load artist roster.'); }
    finally { setLoading(false); }
  }, [token, q, status]);

  useEffect(() => { load(); }, [load]);

  return (
    <LabelLayout title="Artist Roster">
      <PageHeader title="Artist Roster" subtitle="Artists appear here only after accepting your invitation. Linking never automatically transfers music rights." actions={<button onClick={() => navigate('/label/artists/invite')} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" />Invite Artist</button>} />
      <ErrorBanner message={error} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Total Linked" value={counts.total} icon={Users} tone="blue" />
        <StatTile label="Active" value={counts.active} icon={Users} tone="emerald" />
        <StatTile label="Rights Authorized" value={counts.withRights} icon={BadgeCheck} tone="violet" />
        <StatTile label="Suspended" value={counts.suspended} icon={ShieldAlert} tone="rose" />
      </div>
      <LabelCard>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1"><Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by artist name, stage name, email, or genre..." className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500" /></div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white"><option value="ALL">All Status</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option><option value="REMOVED">Removed</option></select>
        </div>
        {loading ? <LoadingBlock /> : artists.length === 0 ? <EmptyState title="No artists in roster yet" description="Send an invitation from Add / Invite Artist. Once accepted, artists appear here." action={<button onClick={() => navigate('/label/artists/invite')} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Send First Invitation</button>} /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Genre</th><th className="pb-3 pr-4">Releases</th><th className="pb-3 pr-4">Agreement</th><th className="pb-3 pr-4">Rights</th><th className="pb-3 pr-4">Status</th><th className="pb-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-800/60">{artists.map((a) => (
            <tr key={a.id} className="hover:bg-slate-900/40"><td className="py-3 pr-4"><div className="font-semibold text-white">{a.artistName}</div><div className="text-[11px] text-slate-400 font-mono">{a.artistEmail}</div></td><td className="py-3 pr-4 text-slate-300">{a.primaryGenre || '—'}</td><td className="py-3 pr-4 font-mono text-slate-200">{a.releaseCount || 0}</td><td className="py-3 pr-4"><StatusBadge status={a.agreementStatus || 'NONE'} /></td><td className="py-3 pr-4"><span className={`text-[11px] font-mono ${a.rightsGranted ? 'text-emerald-400' : 'text-amber-400'}`}>{a.rightsGranted ? `Authorized (${a.activeRightsCount})` : 'Not Granted'}</span></td><td className="py-3 pr-4"><StatusBadge status={a.status} /></td><td className="py-3 text-right"><button onClick={() => navigate(`/label/artists/${a.id}`)} className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-blue-500 text-xs text-slate-200 inline-flex items-center gap-1"><Eye className="w-3.5 h-3.5 text-blue-400" />Details</button></td></tr>
          ))}</tbody></table></div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelInviteArtistPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const { can } = useLabelContext();
  const [artistName, setArtistName] = useState('');
  const [artistEmail, setArtistEmail] = useState('');
  const [proposedLabelSharePct, setProposedLabelSharePct] = useState('20');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const labelPct = Math.max(0, Math.min(100, Number(proposedLabelSharePct) || 0));
  const artistPct = Math.round((100 - labelPct) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setSuccess(null); setSubmitting(true);
    try {
      await labelFetch(token, '/api/label/invitations', { method: 'POST', body: JSON.stringify({ artistName, artistEmail, proposedLabelSharePct: labelPct, message }) });
      setSuccess(`Invitation sent to ${artistEmail}. No music rights are transferred automatically.`);
      setArtistName(''); setArtistEmail(''); setMessage('');
    } catch (err: any) { setError(err?.message || 'Failed to send invitation.'); }
    finally { setSubmitting(false); }
  };

  return (
    <LabelLayout title="Add / Invite Artist">
      <PageHeader title="Add / Invite Artist" subtitle="Send an official roster invitation. Artists must accept before joining your Label Roster." actions={<button onClick={() => navigate('/label/artists/invitations')} className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-blue-400" />View Invitations</button>} />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <LabelCard className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="block text-xs font-medium text-slate-300 mb-1.5">Artist / Stage Name *</label><input type="text" required value={artistName} onChange={(e) => setArtistName(e.target.value)} placeholder="e.g. Aarav Verma" className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white" /></div>
              <div><label className="block text-xs font-medium text-slate-300 mb-1.5">Artist Email Address *</label><input type="email" required value={artistEmail} onChange={(e) => setArtistEmail(e.target.value)} placeholder="artist@example.com" className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white" /></div>
            </div>
            <div><label className="block text-xs font-medium text-slate-300 mb-1.5">Proposed Revenue Share (Label % vs Artist %)</label><div className="flex items-center gap-4"><input type="number" min={0} max={100} step="0.5" value={proposedLabelSharePct} onChange={(e) => setProposedLabelSharePct(e.target.value)} className="w-32 px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white font-mono" /><div className="text-xs text-slate-300 font-mono">Label: <span className="text-blue-400 font-bold">{labelPct}%</span> · Artist: <span className="text-emerald-400 font-bold">{artistPct}%</span></div></div></div>
            <div><label className="block text-xs font-medium text-slate-300 mb-1.5">Invitation Message (Optional)</label><textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Include context about your label..." className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white" /></div>
            <button type="submit" disabled={submitting || !can('artists:invite')} className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2"><Send className="w-3.5 h-3.5" />{submitting ? 'Sending...' : 'Send Roster Invitation'}</button>
          </form>
        </LabelCard>
        <LabelCard className="space-y-3"><div className="text-xs font-bold text-white">Rights & Consent Rules</div><ul className="space-y-2 text-xs text-slate-400 list-disc pl-4"><li>Artists join your active roster only after accepting.</li><li>Accepting never automatically grants copyright or distribution rights.</li><li>Revenue share activates only after an Active Agreement or Rights Authorization.</li></ul></LabelCard>
      </div>
    </LabelLayout>
  );
};

export const LabelArtistInvitationsPage: React.FC = () => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const { can } = useLabelContext();
  const [invitations, setInvitations] = useState<any[]>([]);
  const [counts, setCounts] = useState({ total: 0, pending: 0, accepted: 0, rejected: 0, cancelled: 0 });
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const qs = status !== 'ALL' ? `?status=${status}` : '';
      const data = await labelFetch(token, `/api/label/invitations${qs}`);
      setInvitations(data.invitations || []);
      setCounts(data.counts || { total: 0, pending: 0, accepted: 0, rejected: 0, cancelled: 0 });
    } catch (err: any) { setError(err?.message || 'Unable to load invitations.'); }
    finally { setLoading(false); }
  }, [token, status]);

  useEffect(() => { load(); }, [load]);

  const handleCancel = async (id: string) => {
    setError(null); setSuccess(null);
    try { await labelFetch(token, `/api/label/invitations/${id}/cancel`, { method: 'POST' }); setSuccess('Invitation cancelled.'); await load(); }
    catch (err: any) { setError(err?.message || 'Failed to cancel invitation.'); }
  };

  return (
    <LabelLayout title="Artist Invitations">
      <PageHeader title="Artist Invitations" subtitle="Track pending, accepted, rejected, and cancelled invitations." actions={<button onClick={() => navigate('/label/artists/invite')} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"><UserPlus className="w-3.5 h-3.5" />New Invitation</button>} />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatTile label="Total Sent" value={counts.total} tone="blue" />
        <StatTile label="Pending" value={counts.pending} tone="amber" />
        <StatTile label="Accepted" value={counts.accepted} tone="emerald" />
        <StatTile label="Rejected / Cancelled" value={counts.rejected + counts.cancelled} tone="rose" />
      </div>
      <LabelCard>
        <div className="flex flex-wrap gap-2 mb-4">{['ALL', 'PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'].map((st) => (<button key={st} onClick={() => setStatus(st)} className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${status === st ? 'bg-blue-600/20 border-blue-500 text-blue-300' : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'}`}>{st}</button>))}</div>
        {loading ? <LoadingBlock /> : invitations.length === 0 ? <EmptyState title="No invitations found" description="Send an invitation to onboard an artist to your label." /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400"><th className="pb-3 pr-4">Artist</th><th className="pb-3 pr-4">Proposed Split</th><th className="pb-3 pr-4">Invited On</th><th className="pb-3 pr-4">Status</th><th className="pb-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-800/60">{invitations.map((inv) => (
            <tr key={inv.id}><td className="py-3 pr-4"><div className="font-semibold text-white">{inv.artistName}</div><div className="text-[11px] text-slate-400 font-mono">{inv.artistEmail}</div></td><td className="py-3 pr-4 font-mono text-slate-300">{inv.proposedLabelSharePct}% / {inv.proposedArtistSharePct}%</td><td className="py-3 pr-4 text-slate-400 font-mono">{formatShortDate(inv.invitedAt)}</td><td className="py-3 pr-4"><StatusBadge status={inv.status} /></td><td className="py-3 text-right">{inv.status === 'PENDING' && can('artists:invite') ? <button onClick={() => handleCancel(inv.id)} className="px-2.5 py-1.5 rounded-lg bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs inline-flex items-center gap-1"><XCircle className="w-3.5 h-3.5" />Cancel</button> : <span className="text-[11px] text-slate-500">{inv.respondedAt ? formatShortDate(inv.respondedAt) : '—'}</span>}</td></tr>
          ))}</tbody></table></div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelArtistDetailsPage: React.FC<{ artistId?: string }> = ({ artistId }) => {
  const { token } = useAuth();
  const { navigate } = useRouter();
  const { can } = useLabelContext();
  const [roster, setRoster] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState(artistId || '');
  const [detail, setDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [stageName, setStageName] = useState('');
  const [primaryGenre, setPrimaryGenre] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('ACTIVE');

  useEffect(() => { if (artistId) setSelectedId(artistId); }, [artistId]);
  useEffect(() => {
    if (!token) return;
    labelFetch(token, '/api/label/artists').then((res) => {
      const list = res.artists || [];
      setRoster(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].id);
    }).catch(() => {});
  }, [token]);

  const loadDetail = useCallback(async () => {
    if (!token || !selectedId) { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const data = await labelFetch(token, `/api/label/artists/${encodeURIComponent(selectedId)}`);
      setDetail(data);
      setStageName(data.artist?.stageName || ''); setPrimaryGenre(data.artist?.primaryGenre || ''); setNotes(data.artist?.notes || ''); setStatus(data.artist?.status || 'ACTIVE');
    } catch (err: any) { setError(err?.message || 'Unable to load artist details.'); setDetail(null); }
    finally { setLoading(false); }
  }, [token, selectedId]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedId) return;
    setSaving(true); setError(null); setSuccess(null);
    try { await labelFetch(token, `/api/label/artists/${encodeURIComponent(selectedId)}`, { method: 'PATCH', body: JSON.stringify({ stageName, primaryGenre, notes, status }) }); setSuccess('Artist profile updated.'); await loadDetail(); }
    catch (err: any) { setError(err?.message || 'Failed to update artist.'); }
    finally { setSaving(false); }
  };

  return (
    <LabelLayout title="Artist Details">
      <PageHeader title="Artist Details" subtitle="Inspect linked artist profile, releases, agreements, rights records, and payouts." actions={<div className="flex items-center gap-2">{roster.length > 0 && <select value={selectedId} onChange={(e) => { setSelectedId(e.target.value); navigate(`/label/artists/${e.target.value}`); }} className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white">{roster.map((a) => <option key={a.id} value={a.id}>{a.artistName}</option>)}</select>}<button onClick={() => navigate('/label/artists/roster')} className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200">Back to Roster</button></div>} />
      <ErrorBanner message={error} /><SuccessBanner message={success} />
      {loading ? <LoadingBlock /> : !detail?.artist ? <LabelCard><EmptyState title="Select an artist" description="Once an artist accepts your invitation, select them from your roster." action={<button onClick={() => navigate('/label/artists/roster')} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold">Open Artist Roster</button>} /></LabelCard> : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatTile label="Releases" value={formatNumber(detail.metrics?.releaseCount)} icon={Disc3} tone="violet" />
            <StatTile label="Total Streams" value={formatNumber(detail.metrics?.totalStreams)} tone="blue" />
            <StatTile label="Gross Royalties" value={formatInr(detail.metrics?.grossRoyaltyInr)} tone="emerald" />
            <StatTile label="Rights Status" value={detail.artist.rightsGranted ? 'Authorized' : 'Not Granted'} hint={`Agreement: ${detail.artist.agreementStatus}`} tone={detail.artist.rightsGranted ? 'emerald' : 'amber'} />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <LabelCard>
              <div className="text-sm font-bold text-white mb-4">Management Profile</div>
              <form onSubmit={handleSave} className="space-y-3">
                <div><div className="text-xs font-semibold text-white">{detail.artist.artistName}</div><div className="text-[11px] text-slate-400 font-mono">{detail.artist.artistEmail}</div></div>
                <input value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="Stage Name" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" />
                <input value={primaryGenre} onChange={(e) => setPrimaryGenre(e.target.value)} placeholder="Primary Genre" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" />
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"><option value="ACTIVE">ACTIVE</option><option value="SUSPENDED">SUSPENDED</option><option value="REMOVED">REMOVED</option></select>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Label Notes" className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white" />
                <button type="submit" disabled={saving || !can('artists:manage')} className="w-full px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold">{saving ? 'Saving...' : 'Save Changes'}</button>
              </form>
            </LabelCard>
            <div className="lg:col-span-2 space-y-6">
              <LabelCard><div className="text-sm font-bold text-white mb-3">Artist Releases ({detail.releases?.length || 0})</div>{!detail.releases?.length ? <p className="text-xs text-slate-400">No releases linked to this artist yet.</p> : <div className="space-y-2">{detail.releases.map((r: any) => (<div key={r.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-3"><div><div className="text-xs font-semibold text-white">{r.title}</div><div className="text-[11px] text-slate-400">{r.releaseType} · {r.primaryGenre} · {formatNumber(r.streams)} streams</div></div><StatusBadge status={r.status} /></div>))}</div>}</LabelCard>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LabelCard><div className="text-xs font-bold text-white mb-2">Agreements ({detail.agreements?.length || 0})</div>{!detail.agreements?.length ? <p className="text-xs text-slate-400">No agreements yet.</p> : <div className="space-y-2">{detail.agreements.map((ag: any) => (<div key={ag.id} className="text-xs p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-2"><span className="text-slate-200 truncate">{ag.title}</span><StatusBadge status={ag.status} /></div>))}</div>}</LabelCard>
                <LabelCard><div className="text-xs font-bold text-white mb-2">Rights Records ({detail.rights?.length || 0})</div>{!detail.rights?.length ? <p className="text-xs text-slate-400">No rights authorized yet.</p> : <div className="space-y-2">{detail.rights.map((rg: any) => (<div key={rg.id} className="text-xs p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between gap-2"><span className="text-slate-200 truncate">{rg.rightsType}</span><StatusBadge status={rg.status} /></div>))}</div>}</LabelCard>
              </div>
            </div>
          </div>
        </div>
      )}
    </LabelLayout>
  );
};
