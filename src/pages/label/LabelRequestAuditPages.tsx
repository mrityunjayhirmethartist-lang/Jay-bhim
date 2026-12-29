import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LabelLayout } from '../../components/label/LabelLayout';
import { useLabelContext } from '../../components/label/LabelContext';
import {
  EmptyState,
  ErrorBanner,
  LabelCard,
  LoadingBlock,
  PageHeader,
  StatTile,
  StatusBadge,
  SuccessBanner,
  formatShortDate,
  labelFetch
} from '../../components/label/labelApi';
import { Activity, ArrowLeftRight, GitCompare, History, Send } from 'lucide-react';

export const LabelTransferRequestsPage: React.FC = () => {
  const { token } = useAuth();
  const { can } = useLabelContext();
  const [transfers, setTransfers] = useState<any[]>([]);
  const [artists, setArtists] = useState<any[]>([]);
  const [releases, setReleases] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [transferType, setTransferType] = useState<'INCOMING' | 'OUTGOING' | 'LABEL_SWITCH'>('INCOMING');
  const [artistLinkId, setArtistLinkId] = useState('');
  const [artistName, setArtistName] = useState('');
  const [artistEmail, setArtistEmail] = useState('');
  const [targetLabelName, setTargetLabelName] = useState('');
  const [selectedReleaseIds, setSelectedReleaseIds] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [authorizationConfirmed, setAuthorizationConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await labelFetch(token, '/api/label/transfers');
      setTransfers(data.transfers || []);
      setArtists(data.artists || []);
      setReleases(data.releases || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load transfer requests.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRelease = (id: string) => {
    setSelectedReleaseIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleArtistSelect = (id: string) => {
    setArtistLinkId(id);
    const match = artists.find((a) => a.id === id);
    if (match) {
      setArtistName(match.artistName || '');
      setArtistEmail(match.artistEmail || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await labelFetch(token, '/api/label/transfers', {
        method: 'POST',
        body: JSON.stringify({
          transferType,
          artistLinkId: artistLinkId || null,
          artistName: artistName.trim(),
          artistEmail: artistEmail.trim(),
          targetLabelName: targetLabelName.trim(),
          releaseIds: selectedReleaseIds,
          reason: reason.trim(),
          authorizationConfirmed
        })
      });
      setSuccess('Catalogue transfer request submitted for Super Admin review.');
      setSelectedReleaseIds([]);
      setReason('');
      setAuthorizationConfirmed(false);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit transfer request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LabelLayout title="Catalogue Transfer Requests">
      <PageHeader
        title="Catalogue Transfer Requests"
        subtitle="Submit incoming, outgoing, or label-switch catalogue transfer requests for Super Admin review."
      />
      <ErrorBanner message={error} />
      <SuccessBanner message={success} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <StatTile label="Total Requests" value={transfers.length} icon={ArrowLeftRight} tone="blue" />
        <StatTile label="Pending / Review" value={transfers.filter((t) => t.status === 'PENDING' || t.status === 'UNDER_REVIEW').length} tone="amber" />
        <StatTile label="Approved" value={transfers.filter((t) => t.status === 'APPROVED').length} tone="emerald" />
      </div>

      {can('transfers:create') ? (
        <LabelCard>
          <h2 className="text-sm font-bold text-white mb-4">Submit New Transfer Request</h2>
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-300 mb-1">Transfer Type *</label>
                <select
                  value={transferType}
                  onChange={(e) => setTransferType(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
                >
                  <option value="INCOMING">Incoming to My Label</option>
                  <option value="OUTGOING">Outgoing from My Label</option>
                  <option value="LABEL_SWITCH">Label-to-Label Switch</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Existing Roster Artist (optional)</label>
                <select
                  value={artistLinkId}
                  onChange={(e) => handleArtistSelect(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
                >
                  <option value="">Select Artist</option>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>{a.artistName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Counterparty Label Name</label>
                <input
                  type="text"
                  value={targetLabelName}
                  onChange={(e) => setTargetLabelName(e.target.value)}
                  placeholder="Previous or destination label"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Artist Name</label>
                <input
                  type="text"
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  placeholder="Artist name"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Artist Email</label>
                <input
                  type="email"
                  value={artistEmail}
                  onChange={(e) => setArtistEmail(e.target.value)}
                  placeholder="artist@email.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
                />
              </div>
            </div>

            {releases.length > 0 && (
              <div>
                <label className="block text-slate-300 mb-2">Select Releases to Transfer (optional)</label>
                <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
                  {releases.map((rel) => (
                    <label key={rel.id} className="flex items-center gap-2 text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedReleaseIds.includes(rel.id)}
                        onChange={() => toggleRelease(rel.id)}
                        className="accent-blue-500"
                      />
                      <span className="truncate">{rel.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-slate-300 mb-1">Reason & Details *</label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the transfer request, NOC/agreement reference, and timeline..."
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white"
              />
            </div>

            <label className="flex items-start gap-2.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={authorizationConfirmed}
                onChange={(e) => setAuthorizationConfirmed(e.target.checked)}
                className="mt-0.5 accent-blue-500"
              />
              <span>
                I confirm that valid signed rights authorization / NOC exists for this catalogue transfer request.
              </span>
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !reason.trim() || !authorizationConfirmed}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting...' : 'Submit Transfer Request'}</span>
              </button>
            </div>
          </form>
        </LabelCard>
      ) : (
        <LabelCard>
          <EmptyState
            title="Read-only Access"
            description="Your role does not have permission to submit catalogue transfer requests."
          />
        </LabelCard>
      )}

      {loading && <LoadingBlock label="Loading transfer context..." />}
    </LabelLayout>
  );
};

export const LabelRequestHistoryPage: React.FC = () => {
  const { token } = useAuth();
  const [transfers, setTransfers] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    labelFetch(token, '/api/label/transfers')
      .then((res) => setTransfers(res.transfers || []))
      .catch((err: any) => setError(err?.message || 'Unable to load request history.'))
      .finally(() => setLoading(false));
  }, [token]);

  const filtered = transfers.filter((t) => statusFilter === 'ALL' || t.status === statusFilter);

  return (
    <LabelLayout title="Request History">
      <PageHeader
        title="Transfer Request History"
        subtitle="Audit all past and pending catalogue transfer requests and Super Admin decisions."
        actions={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        }
      />
      <ErrorBanner message={error} />

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading request history..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No transfer requests found"
            description="Submitted transfer requests and their review decisions will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-mono text-[11px]">
                  <th className="pb-3 pr-4">Type & Artist</th>
                  <th className="pb-3 pr-4">Releases</th>
                  <th className="pb-3 pr-4">Counterparty</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Admin Notes</th>
                  <th className="pb-3">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {filtered.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-white">{String(t.transferType).replace(/_/g, ' ')}</div>
                      <div className="text-[11px] text-slate-400">{t.artistName || t.artistEmail || '—'}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {Array.isArray(t.releaseTitles) && t.releaseTitles.length > 0 ? t.releaseTitles.join(', ') : `${t.releaseIds?.length || 0} release(s)`}
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{t.targetLabelName || '—'}</td>
                    <td className="py-3 pr-4"><StatusBadge status={t.status} /></td>
                    <td className="py-3 pr-4 text-slate-400 max-w-[220px]">{t.adminNotes || '—'}</td>
                    <td className="py-3 font-mono text-[11px] text-slate-400">{formatShortDate(t.submittedAt)}</td>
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

export const LabelActivityLogPage: React.FC = () => {
  const { token } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    labelFetch(token, '/api/label/audit/activity')
      .then((res) => setLogs(res.logs || []))
      .catch((err: any) => setError(err?.message || 'Unable to load activity log.'))
      .finally(() => setLoading(false));
  }, [token]);

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(l.summary || '').toLowerCase().includes(q) ||
      String(l.module || '').toLowerCase().includes(q) ||
      String(l.actorEmail || '').toLowerCase().includes(q) ||
      String(l.action || '').toLowerCase().includes(q)
    );
  });

  return (
    <LabelLayout title="Activity Log">
      <PageHeader
        title="Activity Log"
        subtitle="Chronological audit trail of actions performed inside your Label Dashboard."
        actions={
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, actor, module..."
            className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white min-w-[220px]"
          />
        }
      />
      <ErrorBanner message={error} />

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading activity trail..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No activity recorded yet"
            description="Label invitations, bulk uploads, split updates, and team actions are logged here automatically."
          />
        ) : (
          <div className="space-y-2.5">
            {filtered.map((log) => (
              <div key={log.id} className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 flex flex-wrap items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Activity className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-white font-semibold">{log.summary}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      {log.module} · {log.action} · {log.actorEmail} ({log.actorRole})
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                  {formatShortDate(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};

export const LabelChangeHistoryPage: React.FC = () => {
  const { token } = useAuth();
  const [changes, setChanges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    labelFetch(token, '/api/label/audit/changes')
      .then((res) => setChanges(res.changes || []))
      .catch((err: any) => setError(err?.message || 'Unable to load change history.'))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <LabelLayout title="Change History">
      <PageHeader
        title="Change History"
        subtitle="Inspect before-and-after field snapshots for metadata edits, artist updates, and revenue split changes."
      />
      <ErrorBanner message={error} />

      <LabelCard>
        {loading ? (
          <LoadingBlock label="Loading change snapshots..." />
        ) : changes.length === 0 ? (
          <EmptyState
            title="No field-level changes recorded"
            description="Edits to artist profiles, bulk metadata, and revenue splits will appear here with before/after diffs."
          />
        ) : (
          <div className="space-y-4">
            {changes.map((chg) => (
              <div key={chg.id} className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitCompare className="w-4 h-4 text-violet-400" />
                    <span className="font-semibold text-white">{chg.entityLabel || chg.entityId}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">{chg.changeType}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {chg.actorEmail} · {formatShortDate(chg.createdAt)}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-[11px]">
                  <div className="p-3 rounded-lg bg-rose-950/25 border border-rose-900/50 overflow-x-auto">
                    <div className="text-rose-300 font-semibold mb-1">Before</div>
                    <pre className="text-slate-300 whitespace-pre-wrap break-all">{JSON.stringify(chg.oldValue || {}, null, 2)}</pre>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-950/25 border border-emerald-900/50 overflow-x-auto">
                    <div className="text-emerald-300 font-semibold mb-1">After</div>
                    <pre className="text-slate-300 whitespace-pre-wrap break-all">{JSON.stringify(chg.newValue || {}, null, 2)}</pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </LabelCard>
    </LabelLayout>
  );
};
