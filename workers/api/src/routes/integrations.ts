import { Hono } from 'hono';
import {
  AppHonoEnv,
  WorkerEnv,
  YoutubeConnectionRecord
} from '../types';
import {
  dbConsumeOAuthState,
  dbDeleteYoutubeConnection,
  dbGetYoutubeConnection,
  dbSaveOAuthState,
  dbSaveYoutubeConnection
} from '../db/neon';
import { randomHex } from '../lib/crypto';
import { getAuthenticatedUser } from '../middleware/auth';

export const integrationRoutes = new Hono<AppHonoEnv>();

const YOUTUBE_MIN_SCOPES = ['https://www.googleapis.com/auth/youtube.readonly'];

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveYoutubeConfig(env: WorkerEnv, requestUrl: string) {
  const clientId = (env.YOUTUBE_CLIENT_ID || '').trim();
  const clientSecret = (env.YOUTUBE_CLIENT_SECRET || '').trim();
  const explicitRedirect = (env.YOUTUBE_REDIRECT_URI || '').trim();
  const baseUrl = (env.API_BASE_URL || env.BACKEND_URL || new URL(requestUrl).origin).trim().replace(/\/+$/, '');
  const redirectUri = explicitRedirect || `${baseUrl}/api/youtube/callback`;
  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    redirectUri,
    missingVars: [
      ...(!clientId ? ['YOUTUBE_CLIENT_ID'] : []),
      ...(!clientSecret ? ['YOUTUBE_CLIENT_SECRET'] : [])
    ]
  };
}

function renderOAuthPopupHtml(params: {
  ok: boolean;
  message: string;
  targetOrigin: string;
  channel?: { channelId?: string; channelTitle?: string; channelThumbnail?: string };
}): string {
  const payload = JSON.stringify({
    type: 'RUDRAATMA_YOUTUBE_OAUTH',
    success: params.ok,
    message: params.message,
    channel: params.channel || null
  }).replace(/</g, '\\u003c');
  const safeOrigin = JSON.stringify(params.targetOrigin || '*').replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Naadferry Music Distribution — YouTube Connection</title></head>
<body style="background:#07070b;color:#f8fafc;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:440px;background:#11131a;border:1px solid ${params.ok ? '#16a34a' : '#dc2626'};border-radius:14px;padding:24px;text-align:center;">
    <h2 style="margin:0 0 8px 0;">${params.ok ? 'YouTube Channel Connected' : 'YouTube Authorization Failed'}</h2>
    <p style="font-size:14px;color:#cbd5e1;line-height:1.5;">${escapeHtml(params.message)}</p>
    <p style="font-size:12px;color:#64748b;">You may close this window if it does not close automatically.</p>
  </div>
  <script>
    try {
      if (window.opener) {
        window.opener.postMessage(${payload}, ${safeOrigin});
      }
    } catch (e) {}
    setTimeout(function() { try { window.close(); } catch (e) {} }, 1200);
  </script>
</body>
</html>`;
}

// ==================== YOUTUBE OAUTH 2.0 & DATA API v3 ====================

integrationRoutes.get('/api/youtube/auth', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required to connect YouTube.' }, 401);

  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.json(
      { error: `YouTube OAuth is not configured on the server (missing: ${cfg.missingVars.join(', ')}).`, missingVars: cfg.missingVars },
      503
    );
  }

  const state = randomHex(24);
  const appOrigin = (c.req.header('Origin') || c.env.FRONTEND_URL || c.env.APP_URL || '').trim();
  await dbSaveOAuthState(c.get('sql'), {
    state,
    userId: user.id,
    provider: 'youtube',
    redirectUri: cfg.redirectUri,
    appOrigin,
    expiresAt: Date.now() + 10 * 60 * 1000
  });

  const authParams = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    scope: YOUTUBE_MIN_SCOPES.join(' '),
    state
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`;
  return c.json({
    success: true,
    authUrl,
    redirectUri: cfg.redirectUri,
    scopes: YOUTUBE_MIN_SCOPES
  });
});

integrationRoutes.get('/api/youtube/callback', async (c) => {
  const code = c.req.query('code') || '';
  const state = c.req.query('state') || '';
  const errParam = c.req.query('error') || '';
  const defaultOrigin = (c.env.FRONTEND_URL || c.env.APP_URL || '*').trim();

  if (errParam) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: `Google authorization was cancelled (${errParam}).`, targetOrigin: defaultOrigin }),
      400
    );
  }
  if (!code || !state) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: 'Missing OAuth code or CSRF state token.', targetOrigin: defaultOrigin }),
      400
    );
  }

  const sql = c.get('sql');
  const stateRec = await dbConsumeOAuthState(sql, state, 'youtube');
  if (!stateRec) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: 'Invalid or expired OAuth state token. Please try connecting again.', targetOrigin: defaultOrigin }),
      400
    );
  }

  const targetOrigin = stateRec.appOrigin || defaultOrigin;
  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: 'YouTube OAuth credentials missing on backend.', targetOrigin }),
      503
    );
  }

  const fetcher = c.get('fetcher');
  const tokenRes = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: stateRec.redirectUri || cfg.redirectUri,
      grant_type: 'authorization_code'
    }).toString()
  });

  if (!tokenRes.ok) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: `Google token exchange failed (HTTP ${tokenRes.status}).`, targetOrigin }),
      502
    );
  }

  const tokens = (await tokenRes.json()) as any;
  const accessToken = String(tokens.access_token || '');
  if (!accessToken) {
    return c.html(
      renderOAuthPopupHtml({ ok: false, message: 'Google did not return a valid access token.', targetOrigin }),
      502
    );
  }

  // Fetch channel profile via YouTube Data API v3
  const chRes = await fetcher(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const chData = chRes.ok ? ((await chRes.json()) as any) : {};
  const ch = chData?.items?.[0];

  const conn: YoutubeConnectionRecord = {
    userId: stateRec.userId,
    accessToken,
    refreshToken: tokens.refresh_token || undefined,
    tokenType: tokens.token_type || 'Bearer',
    scope: tokens.scope || YOUTUBE_MIN_SCOPES.join(' '),
    expiryDate: tokens.expires_in ? Date.now() + Number(tokens.expires_in) * 1000 : undefined,
    channelId: ch?.id,
    channelTitle: ch?.snippet?.title || 'YouTube Channel',
    channelThumbnail:
      ch?.snippet?.thumbnails?.high?.url || ch?.snippet?.thumbnails?.medium?.url || ch?.snippet?.thumbnails?.default?.url,
    channelCustomUrl: ch?.snippet?.customUrl,
    subscriberCount: ch?.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : undefined,
    videoCount: ch?.statistics?.videoCount ? Number(ch.statistics.videoCount) : undefined,
    viewCount: ch?.statistics?.viewCount ? Number(ch.statistics.viewCount) : undefined,
    status: 'connected',
    connectedAt: Date.now()
  };

  await dbSaveYoutubeConnection(sql, conn);

  return c.html(
    renderOAuthPopupHtml({
      ok: true,
      message: `Connected ${conn.channelTitle || 'YouTube channel'} successfully.`,
      targetOrigin,
      channel: {
        channelId: conn.channelId,
        channelTitle: conn.channelTitle,
        channelThumbnail: conn.channelThumbnail
      }
    })
  );
});

async function refreshYoutubeTokenIfNeeded(
  c: any,
  conn: YoutubeConnectionRecord
): Promise<YoutubeConnectionRecord> {
  if (!conn.expiryDate || Date.now() < conn.expiryDate - 60_000) return conn;
  if (!conn.refreshToken) {
    conn.status = 'needs_reconnect';
    await dbSaveYoutubeConnection(c.get('sql'), conn);
    return conn;
  }

  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  if (!cfg.configured) return conn;

  const res = await c.get('fetcher')('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: conn.refreshToken,
      grant_type: 'refresh_token'
    }).toString()
  });

  if (!res.ok) {
    conn.status = 'needs_reconnect';
    conn.lastError = `Token refresh returned HTTP ${res.status}`;
    await dbSaveYoutubeConnection(c.get('sql'), conn);
    return conn;
  }

  const refreshed = (await res.json()) as any;
  conn.accessToken = refreshed.access_token || conn.accessToken;
  conn.expiryDate = refreshed.expires_in ? Date.now() + Number(refreshed.expires_in) * 1000 : conn.expiryDate;
  conn.status = 'connected';
  conn.lastError = undefined;
  await dbSaveYoutubeConnection(c.get('sql'), conn);
  return conn;
}

integrationRoutes.get('/api/youtube/status', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const cfg = resolveYoutubeConfig(c.env, c.req.url);
  const existing = await dbGetYoutubeConnection(c.get('sql'), user.id);
  if (!existing) {
    return c.json({
      connected: false,
      configured: cfg.configured,
      redirectUri: cfg.redirectUri,
      missingVars: cfg.missingVars
    });
  }

  const conn = await refreshYoutubeTokenIfNeeded(c, existing);
  return c.json({
    connected: conn.status === 'connected',
    status: conn.status,
    configured: cfg.configured,
    redirectUri: cfg.redirectUri,
    channel: {
      channelId: conn.channelId || '',
      channelTitle: conn.channelTitle || '',
      channelThumbnail: conn.channelThumbnail || '',
      channelCustomUrl: conn.channelCustomUrl || '',
      subscriberCount: conn.subscriberCount,
      videoCount: conn.videoCount,
      viewCount: conn.viewCount,
      connectedAt: conn.connectedAt
    },
    lastError: conn.lastError
  });
});

integrationRoutes.post('/api/youtube/disconnect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetYoutubeConnection(sql, user.id);
  if (existing?.accessToken) {
    await c.get('fetcher')(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(existing.accessToken)}`,
      { method: 'POST' }
    ).catch(() => null);
  }
  await dbDeleteYoutubeConnection(sql, user.id);
  return c.json({ success: true, message: 'YouTube channel disconnected cleanly.' });
});
