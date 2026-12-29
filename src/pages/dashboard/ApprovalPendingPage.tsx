import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Lock,
  CheckCircle2,
  FileText,
  RefreshCw,
  LogOut,
  LifeBuoy,
  Download,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { apiUrl } from '../../utils/api';
import { deriveArtistAccessState, getPortalBasePath } from '../../utils/artistAccess';

interface SignedHistoryItem {
  id: string;
  originalName: string;
  accountType: 'artist' | 'label';
  templateVersion: number;
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
}

export const ApprovalPendingPage: React.FC = () => {
  const { user, token, refreshSession, logout } = useAuth();
  const { navigate } = useRouter();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<SignedHistoryItem[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const access = user?.artistAccess;
  const state = deriveArtistAccessState(user);
  const portalBase = getPortalBasePath(user);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadAgreementHistory = useCallback(async () => {
    if (!token) return;
    if (state === 'PENDING_APPROVAL') return;
    try {
      const res = await fetch(apiUrl('/api/artist/agreement/status'), {
        headers: authHeaders,
        credentials: 'include'
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (Array.isArray(data?.history)) {
        setHistory(data.history);
      }
    } catch {
      // Non-fatal
    }
  }, [token, state, authHeaders]);

  useEffect(() => {
    loadAgreementHistory();
  }, [loadAgreementHistory]);

  const submittedAt = access?.submittedAt
    ? new Date(access.submittedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  const handleCheckStatus = async () => {
    setChecking(true);
    setNotice(null);
    try {
      const updated = await refreshSession();
      const nextState = deriveArtistAccessState(updated);
      if (nextState === 'APPROVED') {
        navigate(getPortalBasePath(updated || user), { replace: true });
        return;
      }
      if (nextState === 'REJECTED' || nextState === 'PROFILE_INCOMPLETE') {
        navigate(`${getPortalBasePath(updated || user)}/profile`, { replace: true });
        return;
      }
      await loadAgreementHistory();
      if (nextState === 'AGREEMENT_PENDING') {
        setNotice('Stage 1 approved! Please download, sign, and upload your official Distribution Agreement in the popup.');
      } else if (nextState === 'AGREEMENT_UNDER_REVIEW') {
        setNotice('Your signed Distribution Agreement is still under Super Admin review.');
      } else if (nextState === 'AGREEMENT_REJECTED') {
        setNotice('Your signed Distribution Agreement was rejected. Please re-upload a corrected PDF.');
      } else {
        setNotice('Your profile is still awaiting Super Admin approval. You will receive an email once reviewed.');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleDownloadOwnSigned = async (item: SignedHistoryItem) => {
    setDownloadingId(item.id);
    setDownloadError(null);
    try {
      const res = await fetch(apiUrl(`/api/artist/agreement/signed/${item.id}/download?disposition=attachment`), {
        headers: authHeaders,
        credentials: 'include'
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setDownloadError(data?.error || 'Unable to download your signed agreement PDF.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.originalName || 'signed-agreement.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError('Network error while downloading your signed agreement.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isAgreementPending = state === 'AGREEMENT_PENDING';
  const isAgreementReview = state === 'AGREEMENT_UNDER_REVIEW';
  const isAgreementRejected = state === 'AGREEMENT_REJECTED';

  const heading = isAgreementPending
    ? 'Profile Approved – Agreement Pending'
    : isAgreementReview
      ? 'Agreement Under Review'
      : isAgreementRejected
        ? 'Agreement Rejected — Re-upload Required'
        : 'Profile Under Review';

  const subtitle = isAgreementPending
    ? 'Your profile passed Stage 1 review! Complete the Distribution Agreement popup to upload your signed PDF for final activation.'
    : isAgreementReview
      ? 'Thank you for uploading your signed Distribution Agreement. Our Super Admin team is verifying your signed PDF before unlocking your full dashboard.'
      : isAgreementRejected
        ? 'Your signed Distribution Agreement could not be approved. Please check the rejection reason and submit a corrected signed PDF.'
        : 'Thank you for completing your Artist Profile. Our Super Admin team is reviewing your details before moving you to the Distribution Agreement stage.';

  const badgeLabel = isAgreementPending
    ? 'Profile Approved – Agreement Pending'
    : isAgreementReview
      ? 'Agreement Under Review'
      : isAgreementRejected
        ? 'Agreement Rejected'
        : 'Profile Under Review';

  const latestSigned = history[0] || null;
  const rejectionReason =
    access?.agreementRejectionReason || access?.rejectionReason || latestSigned?.rejectionReason;

  return (
    <DashboardLayout title="Approval Status">
      <div className="max-w-3xl mx-auto space-y-6">
        <div
          className={`p-7 sm:p-9 rounded-2xl bg-[#090e1a] border shadow-2xl space-y-6 ${
            isAgreementPending
              ? 'border-emerald-500/35'
              : isAgreementRejected
                ? 'border-rose-500/35'
                : 'border-blue-500/30'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                  isAgreementPending
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : isAgreementRejected
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                      : 'bg-blue-500/15 border-blue-500/40 text-blue-400'
                }`}
              >
                {isAgreementPending ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : isAgreementRejected ? (
                  <AlertCircle className="w-6 h-6" />
                ) : (
                  <Clock className="w-6 h-6" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white font-display">{heading}</h1>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-xl">{subtitle}</p>
              </div>
            </div>
            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                isAgreementPending
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                  : isAgreementRejected
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    : 'bg-blue-950/60 border-blue-500/40 text-blue-300'
              }`}
            >
              {badgeLabel}
            </span>
          </div>

          {/* Two-step progress indicator */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div
              className={`p-3.5 rounded-xl border ${
                isAgreementPending || isAgreementReview || isAgreementRejected
                  ? 'bg-emerald-950/25 border-emerald-500/40'
                  : 'bg-blue-950/25 border-blue-500/40'
              }`}
            >
              <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Stage 1
              </div>
              <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                {isAgreementPending || isAgreementReview || isAgreementRejected ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Profile Approved</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-blue-400" />
                    <span>Profile Under Review</span>
                  </>
                )}
              </div>
            </div>

            <div
              className={`p-3.5 rounded-xl border ${
                isAgreementReview
                  ? 'bg-blue-950/25 border-blue-500/40'
                  : isAgreementRejected
                    ? 'bg-rose-950/25 border-rose-500/40'
                    : isAgreementPending
                      ? 'bg-amber-950/25 border-amber-500/40'
                      : 'bg-slate-900/50 border-slate-800'
              }`}
            >
              <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Stage 2
              </div>
              <div className="text-white font-semibold mt-1 flex items-center gap-1.5">
                {isAgreementReview ? (
                  <>
                    <Clock className="w-4 h-4 text-blue-400" />
                    <span>Signed Agreement Under Review</span>
                  </>
                ) : isAgreementRejected ? (
                  <>
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                    <span>Agreement Rejected</span>
                  </>
                ) : isAgreementPending ? (
                  <>
                    <FileText className="w-4 h-4 text-amber-400" />
                    <span>Sign &amp; Upload Agreement</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-slate-500" />
                    <span className="text-slate-400">Unlocked After Stage 1</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {isAgreementRejected && rejectionReason && (
            <div className="p-4 rounded-xl bg-rose-950/45 border border-rose-500/40 text-xs text-rose-200">
              <div className="font-semibold text-rose-300 mb-1">Rejection Reason</div>
              <p className="leading-relaxed">{rejectionReason}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Account Email</div>
              <div className="text-white font-semibold mt-1 truncate">{user?.email || '—'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">Account Type</div>
              <div className="text-white font-semibold mt-1 capitalize">
                {access?.accountType === 'label' ? 'Label Account' : 'Artist Account'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="text-slate-400">
                {access?.isResubmission ? `Resubmitted (#${access.resubmissionCount})` : 'Submitted Date'}
              </div>
              <div className="text-white font-medium mt-1 tabular-nums">
                {submittedAt || 'Recently submitted'}
              </div>
            </div>
          </div>

          {history.length > 0 && (
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-white">Submitted Signed Agreements</div>
              <div className="space-y-2">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="text-white font-medium truncate flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                        <span className="truncate">{item.originalName}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        Template v{item.templateVersion} · {new Date(item.submittedAt).toLocaleString('en-IN')} ·{' '}
                        <span
                          className={
                            item.status === 'APPROVED'
                              ? 'text-emerald-400'
                              : item.status === 'REJECTED'
                                ? 'text-rose-400'
                                : 'text-blue-400'
                          }
                        >
                          {item.status.replace('_', ' ')}
                        </span>
                      </div>
                      {item.status === 'REJECTED' && item.rejectionReason && (
                        <div className="text-[11px] text-rose-300 mt-1">Reason: {item.rejectionReason}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadOwnSigned(item)}
                      disabled={downloadingId === item.id}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs inline-flex items-center gap-1.5 shrink-0"
                    >
                      {downloadingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </div>
              {downloadError && <div className="text-[11px] text-rose-300">{downloadError}</div>}
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" />
              Actions Locked Until Final Agreement Approval
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-400">
              <li>• Uploading audio masters &amp; cover artwork</li>
              <li>• Creating or submitting music releases</li>
              <li>• Purchasing distribution plans &amp; payments</li>
              <li>• Activating monthly subscriptions</li>
              <li>• Paid distribution services &amp; smart links</li>
              <li>• Wallet, royalty exports &amp; payout requests</li>
            </ul>
          </div>

          {notice && (
            <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-800/70 text-xs text-blue-200">
              {notice}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCheckStatus}
                disabled={checking}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking...' : 'Check Approval Status'}
              </button>
              <button
                type="button"
                onClick={() => navigate(`${portalBase}/profile`)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5" />
                View Submitted Profile
              </button>
              <button
                type="button"
                onClick={() => navigate(`${portalBase}/support`)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 text-xs font-medium inline-flex items-center gap-2"
              >
                <LifeBuoy className="w-3.5 h-3.5" />
                Support
              </button>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2.5 rounded-xl text-rose-400 hover:bg-rose-950/30 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
