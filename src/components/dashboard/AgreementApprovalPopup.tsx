import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Upload,
  FileText,
  AlertCircle,
  Loader2,
  ShieldCheck,
  LogOut
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from '../../context/RouterContext';
import { apiUrl } from '../../utils/api';
import { deriveArtistAccessState, getPortalBasePath, isPrivilegedUser } from '../../utils/artistAccess';

interface ActiveTemplateMeta {
  id: string;
  agreementType: 'artist' | 'label';
  title: string;
  description: string;
  version: number;
  originalName: string;
  sizeBytes: number;
  updatedAt: string;
}

interface AgreementStatusPayload {
  accountType: 'artist' | 'label';
  accessState: string;
  canDownloadTemplate: boolean;
  canUploadSigned: boolean;
  activeTemplate: ActiveTemplateMeta | null;
  templateMissing: boolean;
  latestSignedAgreement: {
    id: string;
    originalName: string;
    status: string;
    rejectionReason?: string | null;
    submittedAt: string;
  } | null;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AgreementApprovalPopup: React.FC = () => {
  const { user, token, refreshSession, logout } = useAuth();
  const { navigate } = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusData, setStatusData] = useState<AgreementStatusPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const accessState = deriveArtistAccessState(user);
  const shouldShow =
    Boolean(user && token) &&
    !isPrivilegedUser(user) &&
    (accessState === 'AGREEMENT_PENDING' || accessState === 'AGREEMENT_REJECTED');

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadStatus = useCallback(async () => {
    if (!shouldShow) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/artist/agreement/status'), {
        headers: authHeaders,
        credentials: 'include'
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Unable to load your official Distribution Agreement right now.');
        return;
      }
      setStatusData(data);
    } catch {
      setError('Network error while checking your Distribution Agreement status.');
    } finally {
      setLoading(false);
    }
  }, [shouldShow, authHeaders]);

  useEffect(() => {
    if (shouldShow) {
      loadStatus();
    }
  }, [shouldShow, loadStatus]);

  if (!shouldShow) return null;

  const isRejected = accessState === 'AGREEMENT_REJECTED';
  const accountType = statusData?.accountType || user?.artistAccess?.accountType || 'artist';
  const agreementLabel = accountType === 'label' ? 'Label Agreement' : 'Artist Agreement';
  const rejectionReason =
    user?.artistAccess?.agreementRejectionReason ||
    user?.artistAccess?.rejectionReason ||
    statusData?.latestSignedAgreement?.rejectionReason;
  const activeTemplate = statusData?.activeTemplate || null;

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/artist/agreement/template/download?disposition=attachment'), {
        headers: authHeaders,
        credentials: 'include'
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'Official agreement PDF is not available yet.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeTemplate?.originalName || `Naadferry-${accountType}-Distribution-Agreement.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download the official Distribution Agreement.');
    } finally {
      setDownloading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0] || null;
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are accepted. Please upload your signed Distribution Agreement as a PDF.');
      e.target.value = '';
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('File exceeds the 20 MB maximum upload limit.');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async () => {
    if (!selectedFile) {
      setError('Please upload your signed Distribution Agreement PDF before submitting.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await fetch(apiUrl('/api/artist/agreement/upload'), {
        method: 'POST',
        headers: authHeaders,
        credentials: 'include',
        body: fd
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Could not upload your signed Distribution Agreement.');
        return;
      }
      setSuccessMsg('Signed Distribution Agreement uploaded! Redirecting to review status...');
      setSelectedFile(null);
      await refreshSession();
      navigate(`${getPortalBasePath(user)}/approval-pending`, { replace: true });
    } catch {
      setError('Network error while uploading your signed Distribution Agreement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Mandatory non-dismissible backdrop */}
      <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />

      <div className="relative w-full max-w-xl bg-[#090e1a] border border-emerald-500/40 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
              isRejected
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
            }`}
          >
            {isRejected ? <AlertCircle className="w-6 h-6" /> : <CheckCircle2 className="w-6 h-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Stage 2 · Official {agreementLabel}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white font-display mt-0.5">
              {isRejected ? 'Signed Agreement Requires Re-upload' : 'Your Profile Has Been Approved!'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
              Before activating your Naadferry account, you must download, read, sign and upload your official Distribution Agreement.
            </p>
          </div>
        </div>

        {isRejected && rejectionReason && (
          <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200">
            <div className="font-semibold text-rose-300 mb-1">Super Admin Rejection Reason:</div>
            <p className="leading-relaxed">{rejectionReason}</p>
          </div>
        )}

        {/* Active Agreement Template Card */}
        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-5 h-5 text-blue-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {activeTemplate ? activeTemplate.title : `Official ${agreementLabel}`}
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {loading
                    ? 'Checking official template...'
                    : activeTemplate
                      ? `${activeTemplate.originalName} · v${activeTemplate.version} · ${formatBytes(activeTemplate.sizeBytes)}`
                      : 'Template awaiting upload by Super Admin'}
                </div>
              </div>
            </div>
          </div>

          {statusData?.templateMissing && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
              Naadferry has not published the official {agreementLabel} PDF yet. Please check back shortly or contact{' '}
              <span className="font-mono text-amber-100">support@naadferry.online</span>.
            </div>
          )}

          {/* Side-by-side Download Agreement & Upload Signed PDF */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading || !activeTemplate || loading}
              className="w-full px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{downloading ? 'Downloading...' : 'Download Agreement'}</span>
            </button>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={submitting || !activeTemplate || loading}
                className="w-full px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4 text-emerald-400" />
                <span>{selectedFile ? 'Change Signed PDF' : 'Upload Signed PDF'}</span>
              </button>
            </div>
          </div>

          {selectedFile && (
            <div className="p-2.5 rounded-lg bg-emerald-950/35 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0 text-emerald-200">
                <FileText className="w-4 h-4 shrink-0 text-emerald-400" />
                <span className="truncate font-medium">{selectedFile.name}</span>
              </div>
              <span className="text-[11px] font-mono text-emerald-300 shrink-0">
                {formatBytes(selectedFile.size)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Your signed PDF is stored securely and reviewed directly by Naadferry Super Admin. Music uploads, releases, subscriptions, and payment features unlock only after final agreement approval.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl text-rose-400 hover:bg-rose-950/30 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Log Out</span>
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !selectedFile || !activeTemplate}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{submitting ? 'Submitting...' : 'Submit Signed Agreement'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
