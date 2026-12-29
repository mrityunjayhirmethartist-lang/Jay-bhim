import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiUrl, parseJsonSafe } from '../../utils/api';
import { CheckCircle2, Mail, ShieldAlert, XCircle } from 'lucide-react';

interface ArtistLabelInvitation {
  id: string;
  labelName: string;
  invitedByEmail: string;
  proposedLabelSharePct: number;
  proposedArtistSharePct: number;
  message: string;
  status: string;
  invitedAt: string;
}

export const LabelInvitationsBanner: React.FC = () => {
  const { token } = useAuth();
  const [invitations, setInvitations] = useState<ArtistLabelInvitation[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(apiUrl('/api/artist/label-invitations'), {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await parseJsonSafe(res);
      setInvitations((data?.invitations || []).filter((i: ArtistLabelInvitation) => i.status === 'PENDING'));
    } catch {
      // fail silently on banner load
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRespond = async (id: string, decision: 'accept' | 'reject') => {
    if (!token) return;
    setBusyId(id);
    setFeedback(null);
    try {
      const res = await fetch(apiUrl(`/api/artist/label-invitations/${id}/respond`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ decision })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data?.error || 'Could not process invitation response.');
      setFeedback({
        type: 'ok',
        text: data?.message || (decision === 'accept' ? 'Invitation accepted.' : 'Invitation declined.')
      });
      await load();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Action failed.' });
    } finally {
      setBusyId(null);
    }
  };

  if (invitations.length === 0 && !feedback) return null;

  return (
    <div className="p-5 rounded-2xl bg-[#090e1a] border border-blue-800/60 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-950/60 border border-blue-800/70">
            <Mail className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">Pending Label Roster Invitations</h2>
            <p className="text-xs text-slate-400">
              Accepting a roster invitation connects your profile only. Music rights are never transferred automatically.
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            feedback.type === 'ok'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200'
              : 'bg-rose-950/40 border-rose-800/60 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-3">
        {invitations.map((inv) => (
          <div key={inv.id} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-white">{inv.labelName}</div>
              <div className="text-[11px] text-slate-400">
                Proposed split: <span className="font-mono text-slate-200">{inv.proposedLabelSharePct}% Label / {inv.proposedArtistSharePct}% Artist</span>
                {' · '}From {inv.invitedByEmail}
              </div>
              {inv.message && <p className="text-slate-300 italic">"{inv.message}"</p>}
              <div className="inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Separate signed agreement required before any rights or split activation.</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyId === inv.id}
                onClick={() => handleRespond(inv.id, 'reject')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-800/70 text-rose-300 font-semibold disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                disabled={busyId === inv.id}
                onClick={() => handleRespond(inv.id, 'accept')}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Accept Invite</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
