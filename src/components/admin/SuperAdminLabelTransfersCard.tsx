import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { apiUrl, parseJsonSafe } from '../../utils/api';

interface TransferItem {
  id: string;
  labelName: string;
  transferType: string;
  artistName: string;
  artistEmail: string;
  releaseTitles: string[];
  targetLabelName: string;
  reason: string;
  status: string;
  adminNotes: string | null;
  submittedByEmail: string;
  submittedAt: string;
}

interface Props {
  token: string | null;
  showToast: (type: 'ok' | 'err', text: string) => void;
}

export const SuperAdminLabelTransfersCard: React.FC<Props> = ({ token, showToast }) => {
  const [items, setItems] = useState<TransferItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/label-transfers'), {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await parseJsonSafe(res);
      if (res.ok && data) {
        setItems(data.transfers || []);
      }
    } catch (err: any) {
      showToast('err', err?.message || 'Failed to load label transfer requests.');
    } finally {
      setLoading(false);
    }
  }, [token, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReview = async (id: string, decision: 'approve' | 'reject' | 'under_review') => {
    if (!token) return;
    setReviewingId(id);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/label-transfers/${id}/review`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision, notes: notesById[id] || '' })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data?.error || 'Failed to review transfer request.');
      showToast('ok', `Transfer request marked ${decision.replace(/_/g, ' ')}.`);
      await load();
    } catch (err: any) {
      showToast('err', err?.message || 'Review failed.');
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-950/60 border border-blue-800/60 flex items-center justify-center">
            <ArrowLeftRight className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Label Catalogue Transfer Requests</h3>
            <p className="text-xs text-slate-400">
              Review incoming, outgoing, and label-switch catalogue transfers submitted from Label Dashboards.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#090a0e] border border-white/[0.08] text-slate-300 hover:text-white"
          title="Refresh transfer requests"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          No label catalogue transfer requests submitted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="p-4 rounded-xl bg-[#090a0e] border border-white/[0.07] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">
                    {item.labelName} · {String(item.transferType).replace(/_/g, ' ')}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Artist: {item.artistName || item.artistEmail || '—'} · Counterparty: {item.targetLabelName || '—'}
                  </div>
                  {item.releaseTitles?.length > 0 && (
                    <div className="text-[11px] text-slate-300 mt-0.5">Releases: {item.releaseTitles.join(', ')}</div>
                  )}
                  <p className="text-slate-300 mt-1">{item.reason}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${
                    item.status === 'APPROVED'
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60'
                      : item.status === 'REJECTED'
                        ? 'bg-rose-950/60 text-rose-300 border border-rose-800/60'
                        : 'bg-amber-950/60 text-amber-300 border border-amber-800/60'
                  }`}
                >
                  {item.status.replace(/_/g, ' ')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                <input
                  type="text"
                  value={notesById[item.id] ?? item.adminNotes ?? ''}
                  onChange={(e) => setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Super Admin review notes..."
                  className="flex-1 min-w-[200px] h-8 px-3 rounded-lg bg-[#111319] border border-white/[0.08] text-xs text-white"
                />
                <button
                  type="button"
                  disabled={reviewingId === item.id}
                  onClick={() => handleReview(item.id, 'under_review')}
                  className="h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold disabled:opacity-50"
                >
                  Mark Review
                </button>
                <button
                  type="button"
                  disabled={reviewingId === item.id}
                  onClick={() => handleReview(item.id, 'reject')}
                  className="h-8 px-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-300 font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  type="button"
                  disabled={reviewingId === item.id}
                  onClick={() => handleReview(item.id, 'approve')}
                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
