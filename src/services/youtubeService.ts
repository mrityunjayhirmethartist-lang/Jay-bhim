import { API_BASE_URL, apiUrl, parseJsonSafe } from '../utils/api';

export interface YouTubeChannelInfo {
  id: string;
  title: string;
  thumbnail: string;
  customUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
  viewCount?: number;
}

export interface YouTubeStatusResponse {
  configured: boolean;
  connected: boolean;
  needsReconnect?: boolean;
  error?: string;
  syncWarning?: string;
  scope?: string;
  tokenExpiresAt?: number;
  connectedAt?: number;
  hasRefreshToken?: boolean;
  channel: YouTubeChannelInfo | null;
}

export interface YouTubeAuthStartResult {
  authUrl: string;
  redirectUri: string;
  scopes: string[];
  expiresInSeconds: number;
}

export type YouTubePopupOutcome =
  | { status: 'success'; channel: YouTubeChannelInfo | null }
  | { status: 'error'; code?: string; error: string }
  | { status: 'blocked'; authUrl: string }
  | { status: 'closed' };

function isTrustedCallbackOrigin(origin: string): boolean {
  if (!origin) return false;
  if (typeof window !== 'undefined' && origin === window.location.origin) return true;
  if (API_BASE_URL) {
    try {
      if (origin === new URL(API_BASE_URL).origin) return true;
    } catch {
      // ignore invalid URL
    }
  }
  return (
    /^https:\/\/rudraatma[^.]*\.(onrender\.com|netlify\.app)$/i.test(origin) ||
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(origin) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  );
}

export async function getYouTubeStatus(
  authToken: string,
  forceRefresh = false
): Promise<YouTubeStatusResponse> {
  const path = forceRefresh ? '/api/youtube/status?refresh=1' : '/api/youtube/status';
  const res = await fetch(apiUrl(path), {
    headers: {
      Authorization: `Bearer ${authToken}`,
      Accept: 'application/json'
    }
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to check YouTube connection status.');
  }
  return data as YouTubeStatusResponse;
}

export async function startYouTubeOAuth(authToken: string): Promise<YouTubeAuthStartResult> {
  const originParam = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
  const url = apiUrl(`/api/youtube/auth?mode=json${originParam ? `&origin=${originParam}` : ''}`);
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${authToken}`,
      Accept: 'application/json'
    }
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data?.authUrl) {
    const err: any = new Error(data?.error || 'Failed to initiate YouTube OAuth 2.0 authorization.');
    err.code = data?.code;
    throw err;
  }
  return data as YouTubeAuthStartResult;
}

export function waitForYouTubeOAuthPopup(authUrl: string): Promise<YouTubePopupOutcome> {
  return new Promise((resolve) => {
    const width = 540;
    const height = 680;
    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
    const top = Math.max(0, Math.round((window.screen.height - height) / 2));

    const popup = window.open(
      authUrl,
      'rudraatma_youtube_oauth',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );

    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      resolve({ status: 'blocked', authUrl });
      return;
    }

    let settled = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;

    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (timeoutTimer !== null) window.clearTimeout(timeoutTimer);
    };

    const finish = (outcome: YouTubePopupOutcome) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(outcome);
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedCallbackOrigin(event.origin)) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'YOUTUBE_OAUTH_SUCCESS') {
        finish({ status: 'success', channel: msg.channel || null });
      } else if (msg.type === 'YOUTUBE_OAUTH_ERROR') {
        finish({
          status: 'error',
          code: msg.code,
          error: msg.error || 'YouTube authorization failed.'
        });
      }
    };

    window.addEventListener('message', handleMessage);

    pollTimer = window.setInterval(() => {
      if (popup.closed) {
        // Give postMessage a tiny tick in case message & close race
        window.setTimeout(() => {
          finish({ status: 'closed' });
        }, 250);
      }
    }, 450);

    // 10-minute safety timeout matching server CSRF state TTL
    timeoutTimer = window.setTimeout(() => {
      try {
        if (!popup.closed) popup.close();
      } catch {
        // ignore
      }
      finish({
        status: 'error',
        code: 'OAUTH_TIMEOUT',
        error: 'YouTube authorization timed out. Please try connecting again.'
      });
    }, 10 * 60 * 1000);
  });
}

export async function disconnectYouTube(authToken: string): Promise<void> {
  const res = await fetch(apiUrl('/api/youtube/disconnect'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${authToken}`,
      Accept: 'application/json'
    }
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to disconnect YouTube channel.');
  }
}
