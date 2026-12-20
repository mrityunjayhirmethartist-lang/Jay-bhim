import React, { useCallback, useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import {
  getYouTubeStatus,
  startYouTubeOAuth,
  waitForYouTubeOAuthPopup,
  disconnectYouTube,
  type YouTubeStatusResponse
} from '../../services/youtubeService';
import {
  Youtube,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  LogOut,
  Users,
  Video,
  Eye,
  Lock,
  Loader2,
  X
} from 'lucide-react';

function formatCompactCount(value?: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-IN').format(value);
}

export const YouTubePage: React.FC = () => {
  const { token } = useAuth();

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [disconnectModalOpen, setDisconnectModalOpen] = useState(false);

  const [statusData, setStatusData] = useState<YouTubeStatusResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [blockedAuthUrl, setBlockedAuthUrl] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [oacNotice, setOacNotice] = useState<string | null>(null);

  const loadStatus = useCallback(
    async (forceRefresh = false) => {
      if (!token) return;
      if (forceRefresh) setSyncing(true);
      else setLoading(true);

      try {
        const res = await getYouTubeStatus(token, forceRefresh);
        setStatusData(res);
        if (res.error) {
          setErrorMessage(res.error);
        }
        if (forceRefresh && res.connected && res.channel) {
          setSuccessMessage(`Synced YouTube channel "${res.channel.title}" successfully.`);
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to verify YouTube channel connection.');
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  const handleConnect = async () => {
    if (!token) return;
    setConnecting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setBlockedAuthUrl(null);

    try {
      const { authUrl } = await startYouTubeOAuth(token);
      const outcome = await waitForYouTubeOAuthPopup(authUrl);

      if (outcome.status === 'success') {
        await loadStatus(false);
        setSuccessMessage(
          outcome.channel?.title
            ? `YouTube channel "${outcome.channel.title}" connected securely.`
            : 'YouTube channel connected securely.'
        );
      } else if (outcome.status === 'error') {
        setErrorMessage(outcome.error);
      } else if (outcome.status === 'blocked') {
        setBlockedAuthUrl(outcome.authUrl);
        setErrorMessage(
          'Your browser blocked the Google authorization popup. Click "Open Google Authorization" below to continue.'
        );
      } else if (outcome.status === 'closed') {
        // Re-check status in case authorization completed right as popup closed
        const latest = await getYouTubeStatus(token, false);
        setStatusData(latest);
        if (latest.connected && latest.channel) {
          setSuccessMessage(`YouTube channel "${latest.channel.title}" connected securely.`);
        } else if (latest.error) {
          setErrorMessage(latest.error);
        } else {
          setErrorMessage('YouTube authorization window was closed before completion.');
        }
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to start YouTube OAuth authorization.');
    } finally {
      setConnecting(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!token) return;
    setDisconnecting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await disconnectYouTube(token);
      setDisconnectModalOpen(false);
      await loadStatus(false);
      setSuccessMessage('YouTube channel disconnected and OAuth tokens deleted.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to disconnect YouTube channel.');
    } finally {
      setDisconnecting(false);
    }
  };

  const handleCopyChannelId = async (channelId: string) => {
    try {
      await navigator.clipboard.writeText(channelId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const isConnected = Boolean(statusData?.connected && statusData?.channel);
  const needsReconnect = Boolean(statusData?.needsReconnect);
  const isConfigured = statusData?.configured ?? true;
  const channel = statusData?.channel || null;

  return (
    <DashboardLayout title="YouTube Integration">
      <div className="space-y-6">
        {/* Header Card */}
        <div className="bg-[#0b1222] border border-slate-800 rounded-2xl p-6 sm:p-7 relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold mb-3">
                <Youtube className="w-3.5 h-3.5" />
                <span>YouTube Data API v3 · Official OAuth 2.0</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-display">
                Connect YouTube Channel
              </h1>
              <p className="text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
                Link your artist YouTube channel using Google OAuth 2.0 to verify channel ownership, retrieve your Channel ID and metrics, and streamline Official Artist Channel (OAC) and Content ID workflows.
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {loading ? (
                <div className="inline-flex items-center gap-2 text-xs text-slate-400 px-3 py-2 rounded-xl bg-slate-900/70 border border-slate-800">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Checking channel link...</span>
                </div>
              ) : isConnected ? (
                <>
                  <button
                    onClick={() => loadStatus(true)}
                    disabled={syncing}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-amber-400' : ''}`} />
                    <span>{syncing ? 'Syncing...' : 'Sync Channel'}</span>
                  </button>
                  <button
                    onClick={() => setDisconnectModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-950/60 border border-rose-800/50 text-rose-300 text-xs font-semibold transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  onClick={handleConnect}
                  disabled={connecting || !isConfigured}
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {connecting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Youtube className="w-4 h-4" />
                  )}
                  <span>
                    {connecting
                      ? 'Waiting for Google consent...'
                      : needsReconnect
                      ? 'Reconnect YouTube Channel'
                      : 'Connect YouTube'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Missing Server Config Warning */}
        {!loading && !isConfigured && (
          <div className="p-4 rounded-2xl bg-amber-950/35 border border-amber-500/40 flex items-start gap-3 text-xs text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-amber-100">YouTube OAuth 2.0 Credentials Required</div>
              <p className="text-amber-200/80 mt-1 leading-relaxed">
                The backend server needs <span className="font-mono">GOOGLE_CLIENT_ID</span> and{' '}
                <span className="font-mono">GOOGLE_CLIENT_SECRET</span> configured in its environment variables before artists can authorize YouTube channels.
              </p>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 flex items-start justify-between gap-3 text-xs text-rose-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="leading-relaxed">{errorMessage}</p>
                {blockedAuthUrl && (
                  <button
                    onClick={() => waitForYouTubeOAuthPopup(blockedAuthUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Google Authorization</span>
                  </button>
                )}
              </div>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-300 hover:text-white p-1"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Sync Warning */}
        {statusData?.syncWarning && (
          <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-700/40 text-xs text-amber-200 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{statusData.syncWarning}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between gap-3 text-xs text-emerald-200">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMessage}</span>
            </div>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-300 hover:text-white p-1"
              aria-label="Dismiss message"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Connected Channel View */}
        {!loading && isConnected && channel && (
          <div className="bg-[#090e1a] border border-slate-800 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-6 border-b border-slate-800">
              <div className="flex items-center gap-4">
                {channel.thumbnail ? (
                  <img
                    src={channel.thumbnail}
                    alt={channel.title}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-500/50 bg-slate-900 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400 text-xl font-bold shrink-0">
                    {channel.title.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-white truncate font-display">{channel.title}</h2>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Connected
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    {channel.customUrl && (
                      <span className="text-amber-400 font-medium">{channel.customUrl}</span>
                    )}
                    <button
                      onClick={() => handleCopyChannelId(channel.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 font-mono text-[11px] text-slate-300 transition-colors"
                      title="Copy YouTube Channel ID"
                    >
                      <span>ID: {channel.id}</span>
                      {copiedId ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <a
                href={`https://www.youtube.com/channel/${encodeURIComponent(channel.id)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-white transition-colors self-start md:self-center"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
              </a>
            </div>

            {/* Channel Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#0d1424] border border-slate-800/90 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-400">Subscribers</div>
                  <div className="text-lg font-bold text-white">{formatCompactCount(channel.subscriberCount)}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0d1424] border border-slate-800/90 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-400">Public Videos</div>
                  <div className="text-lg font-bold text-white">{formatCompactCount(channel.videoCount)}</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0d1424] border border-slate-800/90 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-400">Total Channel Views</div>
                  <div className="text-lg font-bold text-white">{formatCompactCount(channel.viewCount)}</div>
                </div>
              </div>
            </div>

            {/* OAuth Security Summary */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Read-only scope (<span className="font-mono text-slate-200">youtube.readonly</span>) ·{' '}
                  {statusData?.hasRefreshToken
                    ? 'Automatic token refresh enabled'
                    : 'Session access active'}
                </span>
              </div>
              {statusData?.connectedAt && (
                <span className="text-slate-400">
                  Linked {new Date(statusData.connectedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Needs Reconnect / Disconnected Onboarding Card */}
        {!loading && !isConnected && (
          <div className="bg-[#090e1a] border border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center mx-auto">
              <Youtube className="w-8 h-8 text-rose-400" />
            </div>

            <div className="max-w-lg mx-auto space-y-2">
              <h2 className="text-xl font-bold text-white font-display">
                {needsReconnect ? 'Reconnect Your YouTube Channel' : 'Link Your Artist YouTube Channel'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {needsReconnect
                  ? 'Your previous YouTube authorization expired or was revoked in Google Account settings. Re-authorize below to restore channel verification.'
                  : 'Connect your official YouTube channel via Google OAuth 2.0. We request only read-only channel access to retrieve your verified Channel ID, channel title, and thumbnail.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-left text-xs">
              <div className="p-3.5 rounded-xl bg-[#0d1424] border border-slate-800">
                <Lock className="w-4 h-4 text-amber-400 mb-1.5" />
                <div className="font-semibold text-white">Minimum Scope</div>
                <div className="text-slate-400 mt-0.5">Read-only channel access (`youtube.readonly`). No upload or delete access.</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0d1424] border border-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1.5" />
                <div className="font-semibold text-white">Server-Side Tokens</div>
                <div className="text-slate-400 mt-0.5">Access and refresh tokens stay securely in PostgreSQL and never reach client JS.</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0d1424] border border-slate-800">
                <RefreshCw className="w-4 h-4 text-sky-400 mb-1.5" />
                <div className="font-semibold text-white">Auto-Refresh</div>
                <div className="text-slate-400 mt-0.5">OAuth tokens refresh automatically and can be revoked anytime with one click.</div>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={handleConnect}
                disabled={connecting || !isConfigured}
                className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 shrink-0">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>
                  {connecting
                    ? 'Connecting YouTube...'
                    : needsReconnect
                    ? 'Reconnect with Google'
                    : 'Connect YouTube Channel'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Official Artist Channel (OAC) & Content ID Guidelines */}
        <div className="p-6 rounded-2xl bg-[#090e1a] border border-slate-800 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
            <Youtube className="w-7 h-7 text-rose-500 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-white font-display">Official Artist Channel (OAC) & Content ID</h2>
              <span className="text-xs text-slate-400">
                Consolidate your Topic Channel and personal channel into an Official Artist Channel
              </span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
            <p>
              • <strong>Content ID Eligibility:</strong> To claim monetization on user-uploaded videos containing your sound recording, you must own 100% exclusive master and publishing rights. Releases with third-party loops, non-exclusive beats, or public domain samples are not eligible.
            </p>
            <p>
              • <strong>OAC Requirements:</strong> You must have at least 1 commercially delivered release live on YouTube Music and link your verified artist YouTube channel above.
            </p>
          </div>

          {oacNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-700/40 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{oacNotice}</span>
            </div>
          )}

          <div className="pt-1">
            <button
              onClick={() =>
                setOacNotice(
                  isConnected && channel
                    ? `Channel "${channel.title}" (${channel.id}) verified for OAC eligibility review.`
                    : 'Please connect your YouTube channel above first so our OAC desk can verify your Channel ID.'
                )
              }
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold transition-colors"
            >
              Verify OAC Channel Eligibility
            </button>
          </div>
        </div>
      </div>

      {/* Disconnect Confirmation Modal */}
      {disconnectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b1222] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Disconnect YouTube Channel?</h3>
              <button
                onClick={() => setDisconnectModalOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will revoke RUDRAATMAA Music Distribution&apos;s OAuth access to{' '}
              <span className="font-semibold text-white">{channel?.title || 'your YouTube channel'}</span>{' '}
              and delete all stored access and refresh tokens from our database. Your YouTube videos and channel remain unaffected.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDisconnectModalOpen(false)}
                disabled={disconnecting}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDisconnect}
                disabled={disconnecting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50"
              >
                {disconnecting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{disconnecting ? 'Disconnecting...' : 'Disconnect Channel'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
