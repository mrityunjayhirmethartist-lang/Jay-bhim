import express from 'express';
import crypto from 'crypto';
import { google } from 'googleapis';
import {
  dbSaveOAuthState,
  dbConsumeOAuthState,
  dbSaveYoutubeConnection,
  dbGetYoutubeConnection,
  dbDeleteYoutubeConnection,
  type YoutubeConnectionRecord
} from './db';

export const YOUTUBE_CALLBACK_PATH = '/api/youtube/callback';

// Minimum necessary scope for reading the user's YouTube channel ID, name, thumbnail, and stats.
export const YOUTUBE_OAUTH_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly'];

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000; // Refresh tokens 5 minutes before expiry

interface YoutubeRouteDeps {
  getAuthenticatedUser: (req: express.Request) => { id: string; fullName: string; email: string } | null;
  isOriginAllowed: (origin?: string) => boolean;
}

function getOAuthCredentials(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function isAllowedHostHeader(hostHeader: string): boolean {
  const host = hostHeader.trim().toLowerCase();
  if (!host) return false;
  const hostname = host.split(':')[0];
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === 'rudraatma-music-w7ql.onrender.com' ||
    /^rudraatma[^.]*\.(onrender\.com|netlify\.app)$/i.test(hostname) ||
    /^ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(hostname) ||
    hostname === 'rudraatmamusic.com' ||
    hostname === 'www.rudraatmamusic.com'
  ) {
    return true;
  }
  const appHost = extractHostname(process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '');
  return Boolean(appHost && hostname === appHost);
}

function extractHostname(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function resolveYoutubeRedirectUri(req: express.Request): string {
  const explicit = (process.env.YOUTUBE_REDIRECT_URI || '').trim();
  if (explicit) return explicit;

  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim().toLowerCase();

  if (rawHost && isAllowedHostHeader(rawHost)) {
    const isLocal = rawHost.startsWith('localhost') || rawHost.startsWith('127.0.0.1');
    const proto = isLocal ? (rawProto === 'https' ? 'https' : 'http') : 'https';
    return `${proto}://${rawHost}${YOUTUBE_CALLBACK_PATH}`;
  }

  const envOrigin = (
    process.env.RENDER_EXTERNAL_URL ||
    process.env.APP_URL ||
    'https://rudraatma-music.onrender.com'
  )
    .trim()
    .replace(/\/+$/, '');

  return `${envOrigin}${YOUTUBE_CALLBACK_PATH}`;
}

function resolveValidatedAppOrigin(req: express.Request, isOriginAllowed: (o?: string) => boolean): string {
  const candidate =
    String(req.query.origin || '').trim() ||
    String(req.headers.origin || '').trim();

  if (candidate && isOriginAllowed(candidate)) {
    return candidate.replace(/\/+$/, '');
  }

  const fallback = (
    process.env.FRONTEND_URL ||
    process.env.APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  return fallback;
}

function createOAuthClient(redirectUri: string) {
  const creds = getOAuthCredentials();
  if (!creds) {
    throw new Error('YouTube OAuth 2.0 credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not configured.');
  }
  return new google.auth.OAuth2(creds.clientId, creds.clientSecret, redirectUri);
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function buildPopupCallbackHtml(params: {
  success: boolean;
  title: string;
  message: string;
  code?: string;
  channel?: {
    id: string;
    title: string;
    thumbnail: string;
    customUrl?: string;
  };
  appOrigin?: string;
}): string {
  const targetOrigin = params.appOrigin && /^https?:\/\//i.test(params.appOrigin) ? params.appOrigin : '*';
  const payload = params.success
    ? {
        type: 'YOUTUBE_OAUTH_SUCCESS',
        channel: params.channel || null
      }
    : {
        type: 'YOUTUBE_OAUTH_ERROR',
        code: params.code || 'OAUTH_ERROR',
        error: params.message
      };

  const dashboardRedirect = params.appOrigin
    ? `${params.appOrigin.replace(/\/+$/, '')}/dashboard/youtube`
    : '/dashboard/youtube';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)} — RUDRAATMAA Music Distribution</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #070b14;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 24px;
    }
    .card {
      max-width: 420px;
      width: 100%;
      background: #0d1424;
      border: 1px solid ${params.success ? '#10b98144' : '#f43f5e44'};
      border-radius: 16px;
      padding: 28px;
      text-align: center;
      box-shadow: 0 24px 48px rgba(0,0,0,0.5);
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 14px;
      background: ${params.success ? '#10b98120' : '#f43f5e20'};
      color: ${params.success ? '#34d399' : '#fb7185'};
    }
    h1 { font-size: 18px; margin: 0 0 10px; color: #ffffff; }
    p { font-size: 13px; color: #94a3b8; line-height: 1.55; margin: 0 0 20px; }
    .btn {
      display: inline-block;
      padding: 10px 18px;
      border-radius: 10px;
      background: #d4af37;
      color: #070b14;
      font-weight: 700;
      font-size: 13px;
      text-decoration: none;
      cursor: pointer;
      border: 0;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${params.success ? 'Authorization Complete' : 'Authorization Failed'}</div>
    <h1>${escapeHtml(params.title)}</h1>
    <p>${escapeHtml(params.message)}</p>
    <a class="btn" href="${escapeHtml(dashboardRedirect)}">Return to Artist Dashboard</a>
  </div>
  <script>
    (function() {
      var payload = ${safeJsonForScript(payload)};
      var targetOrigin = ${safeJsonForScript(targetOrigin)};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(payload, targetOrigin);
          setTimeout(function() { window.close(); }, 350);
        }
      } catch (e) {
        // Fallback: user can click Return to Artist Dashboard button
      }
    })();
  </script>
</body>
</html>`;
}

function toSanitizedStatus(conn: YoutubeConnectionRecord | null, configured: boolean) {
  if (!conn) {
    return {
      configured,
      connected: false,
      needsReconnect: false,
      channel: null
    };
  }

  const isConnected = conn.status === 'connected' && Boolean(conn.accessToken);

  return {
    configured,
    connected: isConnected,
    needsReconnect: conn.status === 'needs_reconnect',
    error: conn.lastError || undefined,
    scope: conn.scope || YOUTUBE_OAUTH_SCOPES[0],
    tokenExpiresAt: conn.expiryDate || undefined,
    connectedAt: conn.connectedAt,
    hasRefreshToken: Boolean(conn.refreshToken),
    channel: conn.channelId
      ? {
          id: conn.channelId,
          title: conn.channelTitle || 'YouTube Channel',
          thumbnail: conn.channelThumbnail || '',
          customUrl: conn.channelCustomUrl || undefined,
          subscriberCount: conn.subscriberCount,
          videoCount: conn.videoCount,
          viewCount: conn.viewCount
        }
      : null
  };
}

function isRevokedTokenError(err: any): boolean {
  const status = Number(err?.code || err?.status || err?.response?.status || 0);
  const raw = String(err?.response?.data?.error || err?.message || '').toLowerCase();
  return (
    status === 401 ||
    raw.includes('invalid_grant') ||
    raw.includes('invalid_token') ||
    raw.includes('token has been expired or revoked') ||
    raw.includes('unauthorized_client') ||
    raw.includes('invalid credentials')
  );
}

async function fetchAuthorizedChannel(oauth2Client: InstanceType<typeof google.auth.OAuth2>) {
  const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
  const response = await youtube.channels.list({
    part: ['snippet', 'statistics'],
    mine: true
  });

  const item = response.data.items?.[0];
  if (!item || !item.id) {
    return null;
  }

  const thumbs = item.snippet?.thumbnails;
  const thumbnail =
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    '';

  return {
    channelId: item.id,
    channelTitle: item.snippet?.title || 'YouTube Channel',
    channelThumbnail: thumbnail,
    channelCustomUrl: item.snippet?.customUrl || undefined,
    subscriberCount: item.statistics?.subscriberCount ? Number(item.statistics.subscriberCount) : undefined,
    videoCount: item.statistics?.videoCount ? Number(item.statistics.videoCount) : undefined,
    viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : undefined
  };
}

export function registerYoutubeRoutes(app: express.Express, deps: YoutubeRouteDeps) {
  const { getAuthenticatedUser, isOriginAllowed } = deps;

  // 1. Start YouTube OAuth 2.0 flow
  app.get('/api/youtube/auth', async (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized. Please login first.' });
    }

    const creds = getOAuthCredentials();
    if (!creds) {
      return res.status(503).json({
        error: 'YouTube OAuth 2.0 is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.',
        code: 'YOUTUBE_OAUTH_NOT_CONFIGURED'
      });
    }

    try {
      const redirectUri = resolveYoutubeRedirectUri(req);
      const appOrigin = resolveValidatedAppOrigin(req, isOriginAllowed);
      const state = crypto.randomBytes(32).toString('hex');

      await dbSaveOAuthState({
        state,
        userId: user.id,
        provider: 'youtube',
        redirectUri,
        appOrigin: appOrigin || undefined,
        expiresAt: Date.now() + OAUTH_STATE_TTL_MS
      });

      const oauth2Client = createOAuthClient(redirectUri);
      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: YOUTUBE_OAUTH_SCOPES,
        state,
        prompt: 'consent',
        include_granted_scopes: true
      });

      const wantsJson =
        req.query.mode === 'json' ||
        String(req.headers.accept || '').toLowerCase().includes('application/json');

      if (wantsJson) {
        return res.json({
          authUrl,
          redirectUri,
          scopes: YOUTUBE_OAUTH_SCOPES,
          expiresInSeconds: Math.floor(OAUTH_STATE_TTL_MS / 1000)
        });
      }

      return res.redirect(authUrl);
    } catch (err: any) {
      console.error('[YouTube OAuth] Failed to initiate authorization:', err?.message || err);
      return res.status(500).json({ error: 'Failed to generate YouTube OAuth authorization URL.' });
    }
  });

  // 2. YouTube OAuth 2.0 Callback Handler (supports both /api/youtube/callback and /api/youtube/callback/)
  app.get(['/api/youtube/callback', '/api/youtube/callback/'], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

    const rawState = String(req.query.state || '').trim();
    const rawCode = String(req.query.code || '').trim();
    const oauthError = String(req.query.error || '').trim();
    const oauthErrorDescription = String(req.query.error_description || '').trim();

    if (!rawState) {
      return res.status(400).type('html').send(
        buildPopupCallbackHtml({
          success: false,
          title: 'Invalid OAuth Request',
          code: 'MISSING_STATE',
          message: 'Missing OAuth security state parameter. Please start YouTube connection from your dashboard again.'
        })
      );
    }

    const stateRecord = await dbConsumeOAuthState(rawState, 'youtube');
    if (!stateRecord) {
      return res.status(400).type('html').send(
        buildPopupCallbackHtml({
          success: false,
          title: 'Session Verification Failed',
          code: 'INVALID_OR_EXPIRED_STATE',
          message: 'OAuth security verification failed or expired (CSRF protection). Please close this window and try connecting YouTube again.'
        })
      );
    }

    if (oauthError) {
      const denied = oauthError === 'access_denied';
      return res.status(400).type('html').send(
        buildPopupCallbackHtml({
          success: false,
          title: denied ? 'YouTube Access Cancelled' : 'YouTube Authorization Error',
          code: denied ? 'ACCESS_DENIED' : 'OAUTH_PROVIDER_ERROR',
          message: denied
            ? 'You denied or cancelled YouTube permissions. You can reconnect anytime from your dashboard.'
            : oauthErrorDescription || `Google returned an authorization error (${oauthError}).`,
          appOrigin: stateRecord.appOrigin
        })
      );
    }

    if (!rawCode) {
      return res.status(400).type('html').send(
        buildPopupCallbackHtml({
          success: false,
          title: 'Missing Authorization Code',
          code: 'MISSING_CODE',
          message: 'Google did not return an authorization code. Please try connecting YouTube again.',
          appOrigin: stateRecord.appOrigin
        })
      );
    }

    try {
      const oauth2Client = createOAuthClient(stateRecord.redirectUri);
      const { tokens } = await oauth2Client.getToken(rawCode);

      if (!tokens?.access_token) {
        return res.status(502).type('html').send(
          buildPopupCallbackHtml({
            success: false,
            title: 'Token Exchange Failed',
            code: 'MISSING_ACCESS_TOKEN',
            message: 'Google OAuth succeeded but did not issue an access token. Please retry.',
            appOrigin: stateRecord.appOrigin
          })
        );
      }

      oauth2Client.setCredentials(tokens);

      const channel = await fetchAuthorizedChannel(oauth2Client);
      if (!channel) {
        // Best-effort revoke since no YouTube channel exists on this Google account
        try {
          await oauth2Client.revokeToken(tokens.refresh_token || tokens.access_token);
        } catch {
          // ignore revocation error
        }
        return res.status(404).type('html').send(
          buildPopupCallbackHtml({
            success: false,
            title: 'No YouTube Channel Found',
            code: 'NO_YOUTUBE_CHANNEL',
            message: 'The selected Google account does not have an active YouTube channel yet. Please create a YouTube channel or sign in with your artist Google account.',
            appOrigin: stateRecord.appOrigin
          })
        );
      }

      await dbSaveYoutubeConnection({
        userId: stateRecord.userId,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || undefined,
        tokenType: tokens.token_type || 'Bearer',
        scope: tokens.scope || YOUTUBE_OAUTH_SCOPES.join(' '),
        expiryDate: typeof tokens.expiry_date === 'number' ? tokens.expiry_date : Date.now() + 3600 * 1000,
        channelId: channel.channelId,
        channelTitle: channel.channelTitle,
        channelThumbnail: channel.channelThumbnail,
        channelCustomUrl: channel.channelCustomUrl,
        subscriberCount: channel.subscriberCount,
        videoCount: channel.videoCount,
        viewCount: channel.viewCount,
        status: 'connected',
        lastError: undefined,
        connectedAt: Date.now()
      });

      return res.status(200).type('html').send(
        buildPopupCallbackHtml({
          success: true,
          title: 'YouTube Channel Connected',
          message: `Successfully linked "${channel.channelTitle}" to your RUDRAATMAA Music Distribution account. You may close this window.`,
          channel: {
            id: channel.channelId,
            title: channel.channelTitle,
            thumbnail: channel.channelThumbnail,
            customUrl: channel.channelCustomUrl
          },
          appOrigin: stateRecord.appOrigin
        })
      );
    } catch (err: any) {
      console.error('[YouTube OAuth] Callback processing failed:', err?.message || err);
      const isRedirectMismatch = String(err?.message || '').toLowerCase().includes('redirect_uri_mismatch');
      return res.status(500).type('html').send(
        buildPopupCallbackHtml({
          success: false,
          title: 'YouTube Connection Failed',
          code: isRedirectMismatch ? 'REDIRECT_URI_MISMATCH' : 'CALLBACK_EXCHANGE_FAILED',
          message: isRedirectMismatch
            ? 'Redirect URI mismatch with Google Cloud Console configuration. Verify Authorized Redirect URIs in Google Cloud Console.'
            : 'Unable to complete YouTube authorization and channel lookup. Please try again.',
          appOrigin: stateRecord.appOrigin
        })
      );
    }
  });

  // 3. Get Connection Status & Automatically Refresh Access Token When Needed
  app.get('/api/youtube/status', async (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const creds = getOAuthCredentials();
    const configured = Boolean(creds);
    const conn = await dbGetYoutubeConnection(user.id);

    if (!conn) {
      return res.json(toSanitizedStatus(null, configured));
    }

    if (conn.status !== 'connected' || !conn.accessToken) {
      return res.json(toSanitizedStatus(conn, configured));
    }

    const forceSync = req.query.refresh === '1' || req.query.sync === 'true';
    const isTokenExpiring = !conn.expiryDate || conn.expiryDate <= Date.now() + TOKEN_REFRESH_BUFFER_MS;

    if (!isTokenExpiring && !forceSync) {
      return res.json(toSanitizedStatus(conn, configured));
    }

    if (!creds) {
      return res.json(toSanitizedStatus(conn, configured));
    }

    // If token expired and no refresh token is stored, mark for reconnect cleanly
    if (isTokenExpiring && !conn.refreshToken) {
      if (conn.expiryDate && conn.expiryDate <= Date.now()) {
        const updated: YoutubeConnectionRecord = {
          ...conn,
          accessToken: '',
          status: 'needs_reconnect',
          lastError: 'YouTube access token expired and no refresh token was issued. Please reconnect your YouTube channel.'
        };
        await dbSaveYoutubeConnection(updated);
        return res.json(toSanitizedStatus(updated, configured));
      }
      return res.json(toSanitizedStatus(conn, configured));
    }

    try {
      const oauth2Client = createOAuthClient(resolveYoutubeRedirectUri(req));
      oauth2Client.setCredentials({
        access_token: conn.accessToken,
        refresh_token: conn.refreshToken,
        expiry_date: conn.expiryDate
      });

      let updatedAccessToken = conn.accessToken;
      let updatedRefreshToken = conn.refreshToken;
      let updatedExpiryDate = conn.expiryDate;
      let updatedScope = conn.scope;

      if (isTokenExpiring && conn.refreshToken) {
        const refreshRes = await oauth2Client.refreshAccessToken();
        const credsOut = refreshRes.credentials;
        if (credsOut.access_token) updatedAccessToken = credsOut.access_token;
        if (credsOut.refresh_token) updatedRefreshToken = credsOut.refresh_token;
        if (typeof credsOut.expiry_date === 'number') updatedExpiryDate = credsOut.expiry_date;
        if (credsOut.scope) updatedScope = credsOut.scope;
        oauth2Client.setCredentials(credsOut);
      }

      let channelPatch: Partial<YoutubeConnectionRecord> = {};
      if (forceSync || !conn.channelId) {
        const freshChannel = await fetchAuthorizedChannel(oauth2Client);
        if (freshChannel) {
          channelPatch = {
            channelId: freshChannel.channelId,
            channelTitle: freshChannel.channelTitle,
            channelThumbnail: freshChannel.channelThumbnail,
            channelCustomUrl: freshChannel.channelCustomUrl,
            subscriberCount: freshChannel.subscriberCount,
            videoCount: freshChannel.videoCount,
            viewCount: freshChannel.viewCount
          };
        }
      }

      const refreshedConn: YoutubeConnectionRecord = {
        ...conn,
        ...channelPatch,
        accessToken: updatedAccessToken,
        refreshToken: updatedRefreshToken,
        expiryDate: updatedExpiryDate,
        scope: updatedScope,
        status: 'connected',
        lastError: undefined
      };

      await dbSaveYoutubeConnection(refreshedConn);
      return res.json(toSanitizedStatus(refreshedConn, configured));
    } catch (err: any) {
      if (isRevokedTokenError(err)) {
        const revokedConn: YoutubeConnectionRecord = {
          ...conn,
          accessToken: '',
          refreshToken: undefined,
          status: 'needs_reconnect',
          lastError: 'Your YouTube permissions were revoked or expired. Please reconnect your YouTube channel.'
        };
        await dbSaveYoutubeConnection(revokedConn);
        return res.json(toSanitizedStatus(revokedConn, configured));
      }

      console.error('[YouTube OAuth] Status refresh error:', err?.message || err);
      // Preserve connection on transient network/quota errors while surfacing a safe status note
      return res.json({
        ...toSanitizedStatus(conn, configured),
        syncWarning: 'Unable to reach YouTube Data API right now. Cached channel details shown.'
      });
    }
  });

  // 4. Disconnect YouTube Channel & Revoke Stored Tokens
  app.post('/api/youtube/disconnect', async (req, res) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    try {
      const conn = await dbGetYoutubeConnection(user.id);
      const tokenToRevoke = conn?.refreshToken || conn?.accessToken;
      if (tokenToRevoke && getOAuthCredentials()) {
        try {
          const oauth2Client = createOAuthClient(resolveYoutubeRedirectUri(req));
          await oauth2Client.revokeToken(tokenToRevoke);
        } catch {
          // Proceed with local deletion even if Google token was already revoked
        }
      }

      await dbDeleteYoutubeConnection(user.id);
      return res.json({
        success: true,
        message: 'YouTube channel disconnected and OAuth tokens removed.'
      });
    } catch (err: any) {
      console.error('[YouTube OAuth] Disconnect error:', err?.message || err);
      return res.status(500).json({ error: 'Failed to disconnect YouTube channel.' });
    }
  });
}
