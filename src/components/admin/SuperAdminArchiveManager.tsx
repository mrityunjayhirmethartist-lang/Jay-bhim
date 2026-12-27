import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Link2,
  Unlink,
  Download,
  RotateCcw,
  ShieldCheck,
  Search,
  FlaskConical,
  FolderTree,
  Clock
} from 'lucide-react';
import { apiUrl } from '../../utils/api';
import type { AdminTab } from './adminTypes';

interface Props {
  token: string | null;
  activeSubmenu: string;
  onSelectSubmenu?: (tab: AdminTab, submenuId: string) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

interface ArchiveStatusResponse {
  configured: boolean;
  encryptionConfigured: boolean;
  missingVars: string[];
  redirectUri: string;
  scopes: string[];
  connection: {
    status: 'connected' | 'needs_reconnect' | 'disconnected' | 'error';
    connected: boolean;
    googleAccountEmail: string | null;
    googleAccountName: string | null;
    rootFolderName: string;
    rootFolderConfigured: boolean;
    hasRefreshToken: boolean;
    scope: string | null;
    lastError: string | null;
    connectedAt: string | null;
    updatedAt: string | null;
  };
  quota: {
    limitBytes: number | null;
    usageBytes: number | null;
    availableBytes: number | null;
    usageInDriveBytes: number | null;
    usageInTrashBytes: number | null;
    checkedAt: string | null;
    limitLabel: string;
    usageLabel: string;
    availableLabel: string;
  };
  summary: {
    totalFiles: number;
    totalArchivedFiles: number;
    failedUploads: number;
    pendingUploads: number;
    verifiedChecksums: number;
    archivedBytes: number;
    archivedSizeLabel: string;
    artistCount: number;
    labelCount: number;
  };
  byArtist: Array<{ entityId: string; ownerUserId: string; count: number; failed: number; totalBytes: number }>;
  byLabel: Array<{ entityId: string; ownerUserId: string; count: number; failed: number; totalBytes: number }>;
}

interface ArchiveFileRow {
  id: string;
  ownerUserId: string;
  entityType: 'artist' | 'label';
  entityId: string;
  releaseId: string | null;
  trackNumber: number | null;
  fileKind: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sizeLabel: string;
  checksumSha256: string | null;
  checksumMd5: string | null;
  driveFileId: string | null;
  driveFolderPath: string | null;
  status: string;
  verified: boolean;
  verifiedAt: string | null;
  attempts: number;
  lastError: string | null;
  duplicateOfId: string | null;
  createdAt: string;
}

interface ArchiveLogRow {
  id: string;
  archiveFileId: string | null;
  actorEmail: string | null;
  actorRole: string;
  action: string;
  status: string;
  details: string;
  createdAt: string;
}

function fmtBytesLocal(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(2)} ${units[i]}`;
}

export const SuperAdminArchiveManager: React.FC<Props> = ({ token, activeSubmenu, onSelectSubmenu, showToast }) => {
  const [view, setView] = useState<'overview' | 'files' | 'logs'>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusData, setStatusData] = useState<ArchiveStatusResponse | null>(null);
  const [files, setFiles] = useState<ArchiveFileRow[]>([]);
  const [logs, setLogs] = useState<ArchiveLogRow[]>([]);
  const [fileStatusFilter, setFileStatusFilter] = useState<string>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [selfTestResult, setSelfTestResult] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);

  useEffect(() => {
    if (activeSubmenu === 'archive-files') {
      setView('files');
      setFileStatusFilter('all');
    } else if (activeSubmenu === 'archive-failed') {
      setView('files');
      setFileStatusFilter('failed');
    } else if (activeSubmenu === 'archive-logs') {
      setView('logs');
    } else {
      setView('overview');
    }
  }, [activeSubmenu]);

  const authHeaders = useCallback((): HeadersInit => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/status'), { headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setStatusData(data);
      } else {
        showToast(data.error || 'Failed to load archive status.', 'error');
      }
    } catch {
      showToast('Network error loading archive status.', 'error');
    }
  }, [authHeaders, showToast]);

  const fetchFiles = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        status: fileStatusFilter,
        entityType: entityFilter,
        q: searchQuery.trim()
      });
      const res = await fetch(apiUrl(`/api/super-admin/archive/files?${params.toString()}`), {
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setFiles(data.files || []);
      }
    } catch {
      showToast('Failed to load archive files.', 'error');
    }
  }, [authHeaders, fileStatusFilter, entityFilter, searchQuery, showToast]);

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/logs?limit=150'), { headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setLogs(data.logs || []);
      }
    } catch {
      showToast('Failed to load archive logs.', 'error');
    }
  }, [authHeaders, showToast]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchStatus(), fetchFiles(), fetchLogs()]);
    setLoading(false);
  }, [fetchStatus, fetchFiles, fetchLogs]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (view === 'files') {
      fetchFiles();
    }
  }, [view, fileStatusFilter, entityFilter, fetchFiles]);

  // Listen for OAuth popup completion securely
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== 'NAADFERRY_ARCHIVE_OAUTH') return;
      let expectedApiOrigin = window.location.origin;
      try {
        expectedApiOrigin = new URL(apiUrl('/api/health'), window.location.origin).origin;
      } catch {
        // Fallback to window origin
      }
      if (event.origin !== expectedApiOrigin && event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      if (data.success) {
        showToast(data.message || 'Archive storage connected.', 'success');
      } else {
        showToast(data.message || 'Archive authorization failed.', 'error');
      }
      setBusy(false);
      refreshAll();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [refreshAll, showToast]);

  const handleConnect = async () => {
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/oauth/start'), { headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.authUrl) {
        showToast(data.error || 'OAuth configuration missing on backend.', 'error');
        setBusy(false);
        return;
      }
      const win = window.open(data.authUrl, 'naadferry_archive_oauth', 'width=560,height=680');
      if (!win) {
        showToast('Popup blocked. Please allow popups for this site and try again.', 'error');
        setBusy(false);
        return;
      }
      popupRef.current = win;
      const poll = window.setInterval(() => {
        if (win.closed) {
          window.clearInterval(poll);
          setBusy(false);
          refreshAll();
        }
      }, 600);
    } catch {
      showToast('Unable to start archive authorization.', 'error');
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/disconnect'), {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(data.message || 'Archive storage disconnected.', 'success');
        await refreshAll();
      } else {
        showToast(data.error || 'Disconnect failed.', 'error');
      }
    } catch {
      showToast('Network error disconnecting archive.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshQuota = async () => {
    setBusy(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/refresh-quota'), {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('Storage capacity refreshed.', 'success');
        await fetchStatus();
      } else {
        showToast(data.error || 'Unable to refresh quota.', 'error');
      }
    } catch {
      showToast('Network error refreshing quota.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRunSelfTest = async () => {
    setBusy(true);
    setSelfTestResult(null);
    try {
      const res = await fetch(apiUrl('/api/super-admin/archive/test'), {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSelfTestResult(`PASS — Uploaded, checksum-verified, downloaded & cleaned probe (${data.bytesVerified} bytes).`);
        showToast('Live archive upload & download test passed.', 'success');
      } else {
        setSelfTestResult(`FAIL — ${data.error || 'Test failed.'}`);
        showToast(data.error || 'Live archive test failed.', 'error');
      }
      await fetchLogs();
    } catch {
      setSelfTestResult('FAIL — Network error running live test.');
      showToast('Network error running test.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyFile = async (fileId: string) => {
    setActionBusyId(fileId);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/archive/files/${fileId}/verify`), {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.verified) {
        showToast('Checksum and file size verified.', 'success');
      } else {
        showToast(data.error || 'Verification failed.', 'error');
      }
      await Promise.all([fetchFiles(), fetchStatus(), fetchLogs()]);
    } catch {
      showToast('Network error verifying file.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRetryFile = async (fileId: string) => {
    setActionBusyId(fileId);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/archive/files/${fileId}/retry`), {
        method: 'POST',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast('Archive upload retried and verified.', 'success');
      } else {
        showToast(data.error || 'Retry failed.', 'error');
      }
      await Promise.all([fetchFiles(), fetchStatus(), fetchLogs()]);
    } catch {
      showToast('Network error retrying upload.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDownloadFile = async (file: ArchiveFileRow) => {
    setActionBusyId(file.id);
    try {
      const res = await fetch(apiUrl(`/api/super-admin/archive/files/${file.id}/download`), {
        headers: authHeaders()
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Download failed.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await fetchLogs();
    } catch {
      showToast('Network error downloading archived file.', 'error');
    } finally {
      setActionBusyId(null);
    }
  };

  const conn = statusData?.connection;
  const quota = statusData?.quota;
  const summary = statusData?.summary;

  const usagePercent =
    quota && quota.limitBytes && quota.usageBytes !== null
      ? Math.min(100, Math.round((quota.usageBytes / quota.limitBytes) * 100))
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 bg-[#11131a] border border-white/[0.08] rounded-2xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center">
              <HardDrive className="w-4 h-4 text-[#d4af37]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Private Storage Archive (Super Admin Only)</h2>
              <p className="text-xs text-slate-400">
                Server-side Google Workspace Drive archive. Completely invisible to Artists and Labels.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['overview', 'files', 'logs'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => {
                setView(tab);
                const subId =
                  tab === 'overview'
                    ? 'archive-overview'
                    : tab === 'files'
                      ? 'archive-files'
                      : 'archive-logs';
                onSelectSubmenu?.('archive', subId);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                view === tab
                  ? 'bg-[#d4af37]/20 text-[#f0cf65] border border-[#d4af37]/40'
                  : 'bg-[#171a24] text-slate-300 border border-white/[0.06] hover:text-white'
              }`}
            >
              {tab === 'overview' ? 'Connection & Capacity' : tab === 'files' ? 'Archived Files' : 'Logs'}
            </button>
          ))}
          <button
            onClick={refreshAll}
            disabled={loading || busy}
            className="p-2 rounded-xl bg-[#171a24] border border-white/[0.08] text-slate-300 hover:text-white"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Missing Config Notice */}
      {statusData && !statusData.configured && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-2">
          <div className="flex items-center gap-2 font-semibold text-amber-100">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Cloudflare Worker Secrets Required Before Connecting
          </div>
          <p>
            Missing secrets: <span className="font-mono text-amber-100">{statusData.missingVars.join(', ')}</span>
          </p>
          <p>
            Authorized Redirect URI: <span className="font-mono text-white break-all">{statusData.redirectUri}</span>
          </p>
        </div>
      )}

      {/* Connection Status Card */}
      {view === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-2">
              <div className="text-xs text-slate-400">Connection Status</div>
              <div className="flex items-center gap-2">
                {conn?.connected ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                ) : conn?.status === 'needs_reconnect' ? (
                  <AlertTriangle className="w-5 h-5 text-amber-400" />
                ) : (
                  <XCircle className="w-5 h-5 text-slate-500" />
                )}
                <span className="text-base font-semibold text-white capitalize">
                  {conn?.connected ? 'Connected' : conn?.status === 'needs_reconnect' ? 'Reconnect Required' : 'Not Connected'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {conn?.googleAccountEmail || 'No Workspace account linked'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-2">
              <div className="text-xs text-slate-400">Archived Files (Verified)</div>
              <div className="text-2xl font-bold text-white tabular-nums">{summary?.totalArchivedFiles ?? 0}</div>
              <div className="text-[11px] text-emerald-400">
                {summary?.verifiedChecksums ?? 0} checksum verified · {summary?.archivedSizeLabel || '0 B'}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-2">
              <div className="text-xs text-slate-400">Drive Storage Usage</div>
              <div className="text-lg font-bold text-white tabular-nums">
                {quota?.usageLabel || 'Unavailable'} / {quota?.limitLabel || 'Unavailable'}
              </div>
              <div className="text-[11px] text-slate-400">
                Available: <span className="text-slate-200">{quota?.availableLabel || 'Unavailable'}</span>
              </div>
              {usagePercent !== null && (
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#d4af37]" style={{ width: `${usagePercent}%` }} />
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-2">
              <div className="text-xs text-slate-400">Failed / Pending Uploads</div>
              <div className="text-2xl font-bold text-white tabular-nums">
                <span className={(summary?.failedUploads ?? 0) > 0 ? 'text-rose-400' : 'text-white'}>
                  {summary?.failedUploads ?? 0}
                </span>
                <span className="text-sm font-normal text-slate-400"> / {summary?.pendingUploads ?? 0}</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Artists: {summary?.artistCount ?? 0} · Labels: {summary?.labelCount ?? 0}
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="p-5 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-white">Workspace Drive Connection Controls</h3>
                <p className="text-xs text-slate-400">
                  Root Folder: <span className="font-mono text-slate-200">{conn?.rootFolderName || 'Naadferry Artist Archive'}</span>
                  {' · '}Scope: <span className="font-mono text-slate-300">drive.file</span> (least privilege)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleConnect}
                  disabled={busy || !statusData?.configured}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#d4af37] hover:bg-[#e3c255] disabled:opacity-40 text-black text-xs font-semibold transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {conn?.connected ? 'Reconnect Drive' : 'Connect Google Drive'}
                </button>
                {conn?.connected && (
                  <>
                    <button
                      onClick={handleRefreshQuota}
                      disabled={busy}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#171a24] border border-white/[0.1] text-slate-200 hover:text-white text-xs font-medium"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh Quota
                    </button>
                    <button
                      onClick={handleRunSelfTest}
                      disabled={busy}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium"
                    >
                      <FlaskConical className="w-3.5 h-3.5" /> Run Upload/Download Test
                    </button>
                    <button
                      onClick={handleDisconnect}
                      disabled={busy}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 hover:bg-rose-500/25 text-xs font-medium"
                    >
                      <Unlink className="w-3.5 h-3.5" /> Disconnect
                    </button>
                  </>
                )}
              </div>
            </div>

            {conn?.lastError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200">
                Last status note: {conn.lastError}
              </div>
            )}

            {selfTestResult && (
              <div
                className={`p-3 rounded-xl border text-xs font-mono ${
                  selfTestResult.startsWith('PASS')
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {selfTestResult}
              </div>
            )}

            <div className="text-[11px] text-slate-400 space-y-1 pt-2 border-t border-white/[0.06]">
              <div>
                OAuth Redirect URI: <span className="font-mono text-slate-200 break-all">{statusData?.redirectUri}</span>
              </div>
              <div>
                Folder Hierarchy: <span className="font-mono text-slate-300">Naadferry Artist Archive/Artists/{'{ARTIST_ID}'}/{'{RELEASE_ID}'}/</span> and{' '}
                <span className="font-mono text-slate-300">Labels/{'{LABEL_ID}'}/{'{RELEASE_ID}'}/</span>
              </div>
            </div>
          </div>

          {/* Breakdown by Artist & Label */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FolderTree className="w-4 h-4 text-[#d4af37]" /> Archive by Artist
              </div>
              {statusData?.byArtist.length ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {statusData.byArtist.map(a => (
                    <div key={a.entityId} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0b0d14] border border-white/[0.05] text-xs">
                      <span className="font-mono text-slate-200 truncate">{a.entityId}</span>
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        {a.count} files · {fmtBytesLocal(a.totalBytes)}
                        {a.failed > 0 && <span className="text-rose-400 ml-2">({a.failed} failed)</span>}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No archived artist files yet.</p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <FolderTree className="w-4 h-4 text-[#d4af37]" /> Archive by Label
              </div>
              {statusData?.byLabel.length ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {statusData.byLabel.map(l => (
                    <div key={l.entityId} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0b0d14] border border-white/[0.05] text-xs">
                      <span className="font-mono text-slate-200 truncate">{l.entityId}</span>
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        {l.count} files · {fmtBytesLocal(l.totalBytes)}
                        {l.failed > 0 && <span className="text-rose-400 ml-2">({l.failed} failed)</span>}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No archived label files yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Archived Files Queue */}
      {view === 'files' && (
        <div className="p-5 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && fetchFiles()}
                placeholder="Search file name, release ID, artist/label ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0b0d14] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-[#d4af37]/50"
              />
            </div>
            <select
              value={fileStatusFilter}
              onChange={e => setFileStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0b0d14] border border-white/[0.08] text-xs text-white"
            >
              <option value="all">All Statuses</option>
              <option value="archived">Archived (Verified)</option>
              <option value="failed">Failed</option>
              <option value="uploading">Uploading</option>
              <option value="verifying">Verifying</option>
              <option value="pending">Pending</option>
            </select>
            <select
              value={entityFilter}
              onChange={e => setEntityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0b0d14] border border-white/[0.08] text-xs text-white"
            >
              <option value="all">Artists & Labels</option>
              <option value="artist">Artists Only</option>
              <option value="label">Labels Only</option>
            </select>
            <button
              onClick={fetchFiles}
              className="px-3 py-2 rounded-xl bg-[#171a24] border border-white/[0.08] text-xs text-slate-200 hover:text-white"
            >
              Apply
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400">
                  <th className="py-2.5 pr-3">File / Folder</th>
                  <th className="py-2.5 pr-3">Owner</th>
                  <th className="py-2.5 pr-3">Kind / Size</th>
                  <th className="py-2.5 pr-3">Status & Checksum</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {files.map(f => (
                  <tr key={f.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 max-w-[260px]">
                      <div className="font-medium text-white truncate">{f.originalName}</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">{f.driveFolderPath || '—'}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="text-slate-200 capitalize">{f.entityType}: <span className="font-mono">{f.entityId}</span></div>
                      <div className="text-[11px] font-mono text-slate-500">{f.releaseId || 'Unassigned'}</div>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="text-slate-200 capitalize">{f.fileKind}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">{f.sizeLabel}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-1.5">
                        {f.verified && f.status === 'archived' ? (
                          <span className="text-emerald-400 font-medium">Archived & Verified</span>
                        ) : f.status === 'failed' ? (
                          <span className="text-rose-400 font-medium">Failed (try {f.attempts})</span>
                        ) : (
                          <span className="text-amber-300 font-medium capitalize">{f.status}</span>
                        )}
                      </div>
                      {f.checksumSha256 && (
                        <div className="text-[10px] font-mono text-slate-500 truncate max-w-[180px]" title={f.checksumSha256}>
                          SHA256: {f.checksumSha256.slice(0, 14)}...
                        </div>
                      )}
                      {f.lastError && <div className="text-[11px] text-rose-300 mt-0.5">{f.lastError}</div>}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                      {f.driveFileId && (
                        <button
                          onClick={() => handleVerifyFile(f.id)}
                          disabled={actionBusyId === f.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#171a24] border border-white/[0.1] text-slate-200 hover:text-white"
                          title="Verify checksum & size"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" /> Verify
                        </button>
                      )}
                      {(f.status === 'failed' || f.status === 'pending') && (
                        <button
                          onClick={() => handleRetryFile(f.id)}
                          disabled={actionBusyId === f.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-200 hover:bg-amber-500/25"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry
                        </button>
                      )}
                      {f.driveFileId && f.verified && (
                        <button
                          onClick={() => handleDownloadFile(f)}
                          disabled={actionBusyId === f.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#d4af37]/15 border border-[#d4af37]/40 text-[#f0cf65] hover:bg-[#d4af37]/25"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {!files.length && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No archive entries match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Archive & Download Logs */}
      {view === 'logs' && (
        <div className="p-5 rounded-2xl bg-[#11131a] border border-white/[0.08] space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="w-4 h-4 text-[#d4af37]" /> Archive & Download Audit Logs
          </div>
          <div className="space-y-2 max-h-[540px] overflow-y-auto">
            {logs.map(l => (
              <div
                key={l.id}
                className="p-3 rounded-xl bg-[#0b0d14] border border-white/[0.06] flex flex-wrap items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-semibold ${l.status === 'error' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {l.action}
                    </span>
                    <span className="text-slate-500">· {l.actorRole}</span>
                    {l.actorEmail && <span className="text-slate-400 truncate">({l.actorEmail})</span>}
                  </div>
                  <div className="text-slate-300">{l.details}</div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                  {new Date(l.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
            {!logs.length && <p className="text-xs text-slate-500 py-6 text-center">No archive logs recorded yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
};
