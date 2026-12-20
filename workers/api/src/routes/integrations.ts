import { Hono } from 'hono';
import {
  AppHonoEnv,
  StoredUser,
  UserDashboardData,
  UserDriveConnection,
  UserGmailConnection,
  WorkerEnv,
  YoutubeConnectionRecord
} from '../types';
import {
  dbConsumeOAuthState,
  dbDeleteDriveConnection,
  dbDeleteGmailConnection,
  dbDeleteYoutubeConnection,
  dbGetDashboard,
  dbGetDriveConnection,
  dbGetGmailConnection,
  dbGetYoutubeConnection,
  dbSaveDriveConnection,
  dbSaveGmailConnection,
  dbSaveOAuthState,
  dbSaveYoutubeConnection
} from '../db/neon';
import { base64EncodeText, randomHex } from '../lib/crypto';
import { parseJsonBody } from '../lib/requestBody';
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
<head><meta charset="utf-8" /><title>RUDRAATMAA Music Distribution — YouTube Connection</title></head>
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

// ==================== GOOGLE DRIVE INTEGRATION ====================

integrationRoutes.get('/api/drive/status', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    driveUser: {
      email: conn.email || '',
      displayName: conn.displayName || 'Google Drive User',
      photoUrl: conn.photoUrl || '',
      connectedAt: conn.connectedAt
    }
  });
});

integrationRoutes.post('/api/drive/connect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized. Please login.' }, 401);

  const { accessToken, email, displayName, photoUrl } = await parseJsonBody<Record<string, any>>(c);
  if (!accessToken) return c.json({ error: 'OAuth access token is required.' }, 400);

  const conn: UserDriveConnection = {
    userId: user.id,
    accessToken,
    email: email || '',
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || '',
    connectedAt: Date.now()
  };
  await dbSaveDriveConnection(c.get('sql'), conn);
  return c.json({ success: true, message: 'Google Drive connected and securely linked to your artist session.' });
});

integrationRoutes.post('/api/drive/disconnect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  await dbDeleteDriveConnection(c.get('sql'), user.id);
  return c.json({ success: true, message: 'Google Drive disconnected.' });
});

integrationRoutes.get('/api/drive/about', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected for this account.' }, 400);

  const driveRes = await c.get('fetcher')('https://www.googleapis.com/drive/v3/about?fields=user,storageQuota', {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: 'Google Drive authorization expired. Please reconnect.', code: 'TOKEN_EXPIRED' }, 401);
    }
    return c.json({ error: 'Drive API error', details: await driveRes.text() }, driveRes.status as any);
  }
  return c.json(await driveRes.json());
});

integrationRoutes.get('/api/drive/files', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected for this account.' }, 400);

  const folderId = c.req.query('folderId');
  const search = c.req.query('search');
  const category = c.req.query('category');
  const pageToken = c.req.query('pageToken');

  const queryParts: string[] = ['trashed = false'];
  if (search && search.trim()) {
    queryParts.push(`name contains '${search.replace(/'/g, "\\'")}'`);
  } else if (folderId && folderId !== 'root') {
    queryParts.push(`'${folderId.replace(/'/g, '')}' in parents`);
  } else {
    queryParts.push(`'root' in parents`);
  }

  if (category === 'audio') {
    queryParts.push(`(mimeType contains 'audio/' or name contains '.wav' or name contains '.mp3' or name contains '.flac' or name contains '.aiff' or name contains '.m4a')`);
  } else if (category === 'images') {
    queryParts.push(`(mimeType contains 'image/' or name contains '.jpg' or name contains '.png' or name contains '.jpeg' or name contains '.webp')`);
  } else if (category === 'documents') {
    queryParts.push(`(mimeType contains 'pdf' or mimeType contains 'document' or mimeType contains 'sheet' or mimeType contains 'text' or name contains '.pdf' or name contains '.doc')`);
  } else if (category === 'folders') {
    queryParts.push(`mimeType = 'application/vnd.google-apps.folder'`);
  }

  const params = new URLSearchParams({
    q: queryParts.join(' and '),
    fields: 'nextPageToken,files(id,name,mimeType,size,modifiedTime,createdTime,iconLink,thumbnailLink,webViewLink,webContentLink,parents)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: '50'
  });
  if (pageToken) params.append('pageToken', pageToken);

  const driveRes = await c.get('fetcher')(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: 'Google Drive authorization expired. Please reconnect.', code: 'TOKEN_EXPIRED' }, 401);
    }
    return c.json({ error: 'Drive API error', details: await driveRes.text() }, driveRes.status as any);
  }
  const data = (await driveRes.json()) as any;
  return c.json({ files: data.files || [], nextPageToken: data.nextPageToken });
});

integrationRoutes.post('/api/drive/folders', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected.' }, 400);

  const { name, parentId } = await parseJsonBody<{ name?: string; parentId?: string }>(c);
  if (!name?.trim()) return c.json({ error: 'Folder name is required.' }, 400);

  const body: Record<string, any> = { name: name.trim(), mimeType: 'application/vnd.google-apps.folder' };
  if (parentId && parentId !== 'root') body.parents = [parentId];

  const driveRes = await c.get('fetcher')('https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,parents', {
    method: 'POST',
    headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!driveRes.ok) return c.json({ error: 'Failed to create folder on Drive', details: await driveRes.text() }, driveRes.status as any);
  return c.json(await driveRes.json());
});

integrationRoutes.patch('/api/drive/files/:fileId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected.' }, 400);

  const { name } = await parseJsonBody<{ name?: string }>(c);
  if (!name?.trim()) return c.json({ error: 'New name is required.' }, 400);

  const driveRes = await c.get('fetcher')(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(c.req.param('fileId'))}?fields=id,name,mimeType,modifiedTime,size`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim() })
    }
  );
  if (!driveRes.ok) return c.json({ error: 'Failed to rename Drive item', details: await driveRes.text() }, driveRes.status as any);
  return c.json(await driveRes.json());
});

integrationRoutes.delete('/api/drive/files/:fileId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected.' }, 400);

  const driveRes = await c.get('fetcher')(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(c.req.param('fileId'))}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!driveRes.ok) return c.json({ error: 'Failed to delete file from Drive', details: await driveRes.text() }, driveRes.status as any);
  return c.json({ success: true, message: 'Item deleted successfully from Google Drive.' });
});

integrationRoutes.post('/api/drive/upload', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected.' }, 400);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = formData?.get('file') as unknown;
  const file = rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function' ? (rawFile as File) : null;
  if (!file) {
    return c.json({ error: 'No file was provided for upload.' }, 400);
  }
  if (file.size > 100 * 1024 * 1024) return c.json({ error: 'Drive upload limit is 100MB.' }, 400);

  const parentId = formData?.get('parentId');
  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;
  const metadata: Record<string, any> = { name: file.name, mimeType: file.type || 'application/octet-stream' };
  if (typeof parentId === 'string' && parentId && parentId !== 'root') metadata.parents = [parentId];

  const encoder = new TextEncoder();
  const headerPart = encoder.encode(
    delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      `Content-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`
  );
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const tailPart = encoder.encode(closeDelimiter);
  const combined = new Uint8Array(headerPart.length + fileBytes.length + tailPart.length);
  combined.set(headerPart, 0);
  combined.set(fileBytes, headerPart.length);
  combined.set(tailPart, headerPart.length + fileBytes.length);

  const driveRes = await c.get('fetcher')(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,iconLink,thumbnailLink,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${conn.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: combined
    }
  );
  if (!driveRes.ok) return c.json({ error: 'Google Drive upload failed', details: await driveRes.text() }, driveRes.status as any);
  return c.json(await driveRes.json());
});

async function proxyDriveBinary(c: any, dispositionType: 'attachment' | 'inline') {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Drive is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('fileId'));
  const fetcher = c.get('fetcher');
  const metaRes = await fetcher(`https://www.googleapis.com/drive/v3/files/${safeId}?fields=id,name,mimeType,size`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!metaRes.ok) return c.json({ error: 'File metadata not found' }, metaRes.status as any);
  const meta = (await metaRes.json()) as any;

  const mediaRes = await fetcher(`https://www.googleapis.com/drive/v3/files/${safeId}?alt=media`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!mediaRes.ok) return c.json({ error: 'Unable to fetch file content from Drive.' }, mediaRes.status as any);

  const headers: Record<string, string> = {
    'Content-Type': meta.mimeType || (dispositionType === 'inline' ? 'audio/mpeg' : 'application/octet-stream')
  };
  if (dispositionType === 'attachment') {
    headers['Content-Disposition'] = `attachment; filename="${encodeURIComponent(meta.name)}"`;
  }
  return new Response(mediaRes.body, { status: 200, headers });
}

integrationRoutes.get('/api/drive/files/:fileId/download', (c) => proxyDriveBinary(c, 'attachment'));
integrationRoutes.get('/api/drive/files/:fileId/stream', (c) => proxyDriveBinary(c, 'inline'));

// ==================== GOOGLE SHEETS INTEGRATION ====================

function generateUserSheetData(user: StoredUser, dashboard: UserDashboardData) {
  const artists = dashboard.artists || [];
  const labels = dashboard.labels || [];
  const releases = dashboard.releases || [];
  const royalties = dashboard.monthlyRoyalties || [];
  const dspBreakdown = dashboard.dspBreakdown || [];
  const totalRoyalties = royalties.reduce((sum, r) => sum + (r.netRoyalty || 0), 0);
  const totalStreams = royalties.reduce((sum, r) => sum + (r.streams || 0), 0);

  return [
    {
      range: 'Overview!A1:D13',
      values: [
        ['RUDRAATMAA Music Distribution – ARTIST CATALOG & REVENUE MASTER'],
        ['Account Holder:', user.fullName, 'Account Email:', user.email],
        ['Portal Synchronized:', new Date().toISOString(), 'Platform:', 'RUDRAATMAA Music Distribution'],
        [],
        ['SUMMARY METRICS', 'CURRENT VALUE', 'STATUS / NOTES'],
        ['Active Artists & Performers', String(artists.length), 'Registered under account'],
        ['Approved Record Labels', String(labels.length), 'Verified label profiles'],
        ['Total Releases In Catalog', String(releases.length), 'Singles, EPs & Albums'],
        ['Cumulative Net Royalties', `₹${totalRoyalties.toLocaleString('en-IN')}`, '100% Artist Keep Payouts'],
        ['Total Reconciled Streams', String(totalStreams.toLocaleString('en-IN')), 'Aggregated DSP Streams'],
        ['Current Subscription Plan', dashboard.subscription?.planName || 'None', dashboard.subscription?.status || 'Inactive']
      ]
    },
    {
      range: `Releases!A1:I${Math.max(releases.length + 1, 2)}`,
      values: [
        ['Release ID', 'Release Title', 'Primary Artist', 'Record Label', 'UPC / Barcode', 'Release Date', 'Status', 'Tracks', 'Language'],
        ...(releases.length > 0
          ? releases.map((r) => [r.id, r.title, r.artist, r.label, r.upc || 'Processing', r.releaseDate, r.status, String(r.tracks?.length || 1), r.language || 'Hindi'])
          : [['—', 'No releases uploaded yet', '—', '—', '—', '—', 'Empty', '0', '—']])
      ]
    },
    {
      range: `Royalties!A1:G${Math.max(royalties.length + 1, 2)}`,
      values: [
        ['Month Code', 'Statement Period', 'Gross Royalties (INR)', 'Platform Fee (INR)', 'Net Artist Share (INR)', 'Stream Count', 'Payout Status'],
        ...(royalties.length > 0
          ? royalties.map((m) => [m.month, m.monthLabel || m.month, String(m.grossRoyalty || 0), String((m.grossRoyalty || 0) - (m.netRoyalty || 0)), String(m.netRoyalty || 0), String(m.streams || 0), m.status || 'Cleared'])
          : [['—', 'No statements yet', '0', '0', '0', '0', 'Awaiting DSP Feed']])
      ]
    },
    {
      range: `Streaming!A1:E${Math.max(dspBreakdown.length + 1, 2)}`,
      values: [
        ['DSP', 'Royalties (INR)', 'Streams', 'Market Share', 'Currency'],
        ...(dspBreakdown.length > 0
          ? dspBreakdown.map((d) => [d.name, String(d.royalties || 0), String(d.streams || 0), `${d.percentage}%`, 'INR'])
          : [['—', '0', '0', '0%', 'INR']])
      ]
    }
  ];
}

integrationRoutes.get('/api/sheets/status', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    sheetsUser: { email: conn.email || '', displayName: conn.displayName || 'Google Account', photoUrl: conn.photoUrl || '', connectedAt: conn.connectedAt }
  });
});

integrationRoutes.post('/api/sheets/connect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const { accessToken, email, displayName, photoUrl } = await parseJsonBody<Record<string, any>>(c);
  if (!accessToken) return c.json({ error: 'OAuth access token is required.' }, 400);

  await dbSaveDriveConnection(c.get('sql'), {
    userId: user.id,
    accessToken,
    email: email || '',
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || '',
    connectedAt: Date.now()
  });
  return c.json({ success: true, message: 'Google Sheets connected securely to your session.' });
});

integrationRoutes.post('/api/sheets/disconnect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  await dbDeleteDriveConnection(c.get('sql'), user.id);
  return c.json({ success: true, message: 'Google Sheets disconnected.' });
});

integrationRoutes.get('/api/sheets/list', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const sql = c.get('sql');
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected for this account.' }, 400);

  const driveRes = await c.get('fetcher')(
    "https://www.googleapis.com/drive/v3/files?q=mimeType='application/vnd.google-apps.spreadsheet' and trashed=false&fields=files(id,name,webViewLink,createdTime,modifiedTime)&orderBy=modifiedTime desc&pageSize=50",
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!driveRes.ok) {
    if (driveRes.status === 401) {
      await dbDeleteDriveConnection(sql, user.id);
      return c.json({ error: 'Google authorization expired. Please reconnect.', code: 'TOKEN_EXPIRED' }, 401);
    }
    return c.json({ error: 'Drive error listing sheets', details: await driveRes.text() }, driveRes.status as any);
  }
  const data = (await driveRes.json()) as any;
  return c.json({ spreadsheets: data.files || [] });
});

integrationRoutes.post('/api/sheets/create', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const sql = c.get('sql');
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const { title, type } = await parseJsonBody<{ title?: string; type?: string }>(c);
  const spreadSheetTitle = title?.trim() || `RUDRAATMAA Music Distribution – Master Catalog & Royalties (${user.fullName})`;
  const isMasterCatalog = type !== 'blank';
  const sheetsToCreate = isMasterCatalog
    ? ['Overview', 'Artists', 'Labels', 'Releases', 'Royalties', 'Streaming'].map((t) => ({ properties: { title: t, gridProperties: { frozenRowCount: 1 } } }))
    : [{ properties: { title: 'Sheet1', gridProperties: { frozenRowCount: 1 } } }];

  const fetcher = c.get('fetcher');
  const createRes = await fetcher('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ properties: { title: spreadSheetTitle }, sheets: sheetsToCreate })
  });
  if (!createRes.ok) return c.json({ error: 'Failed to create spreadsheet on Google Sheets', details: await createRes.text() }, createRes.status as any);

  const createdSheet = (await createRes.json()) as any;
  const spreadsheetId = createdSheet.spreadsheetId;
  if (isMasterCatalog) {
    const dashboard = await dbGetDashboard(sql, user);
    await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: generateUserSheetData(user, dashboard) })
    });
  }

  return c.json({
    spreadsheetId,
    title: spreadSheetTitle,
    webViewLink: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets: (createdSheet.sheets || []).map((s: any) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount,
      columnCount: s.properties.gridProperties?.columnCount
    }))
  });
});

integrationRoutes.get('/api/sheets/:spreadsheetId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const sheetRes = await c.get('fetcher')(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=spreadsheetId,properties.title,sheets.properties(sheetId,title,gridProperties)`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!sheetRes.ok) return c.json({ error: 'Failed to get spreadsheet details', details: await sheetRes.text() }, sheetRes.status as any);
  const data = (await sheetRes.json()) as any;
  return c.json({
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Spreadsheet',
    webViewLink: `https://docs.google.com/spreadsheets/d/${safeId}/edit`,
    sheets: (data.sheets || []).map((s: any) => ({
      sheetId: s.properties.sheetId,
      title: s.properties.title,
      rowCount: s.properties.gridProperties?.rowCount,
      columnCount: s.properties.gridProperties?.columnCount
    }))
  });
});

integrationRoutes.get('/api/sheets/:spreadsheetId/values', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const range = c.req.query('range') || 'A1:Z100';
  const valRes = await c.get('fetcher')(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!valRes.ok) return c.json({ error: 'Failed to read sheet values', details: await valRes.text() }, valRes.status as any);
  const data = (await valRes.json()) as any;
  return c.json({ range: data.range, majorDimension: data.majorDimension, values: data.values || [] });
});

integrationRoutes.put('/api/sheets/:spreadsheetId/values', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const { range, values } = await parseJsonBody<{ range?: string; values?: any[][] }>(c);
  if (!range || !values) return c.json({ error: 'Range and values array are required.' }, 400);

  const updateRes = await c.get('fetcher')(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ range, majorDimension: 'ROWS', values })
    }
  );
  if (!updateRes.ok) return c.json({ error: 'Failed to update sheet values', details: await updateRes.text() }, updateRes.status as any);
  const data = (await updateRes.json()) as any;
  return c.json({ updatedCells: data.updatedCells || 0, updatedRows: data.updatedRows || 0 });
});

integrationRoutes.post('/api/sheets/:spreadsheetId/append', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const { sheetName, values } = await parseJsonBody<{ sheetName?: string; values?: any[][] }>(c);
  if (!sheetName || !values) return c.json({ error: 'sheetName and values array are required.' }, 400);

  const appendRes = await c.get('fetcher')(
    `https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values/${encodeURIComponent(sheetName)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ majorDimension: 'ROWS', values })
    }
  );
  if (!appendRes.ok) return c.json({ error: 'Failed to append row', details: await appendRes.text() }, appendRes.status as any);
  return c.json(await appendRes.json());
});

integrationRoutes.post('/api/sheets/:spreadsheetId/sync', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const sql = c.get('sql');
  const conn = await dbGetDriveConnection(sql, user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const fetcher = c.get('fetcher');
  const metaRes = await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}?fields=sheets.properties.title`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!metaRes.ok) return c.json({ error: 'Failed to read spreadsheet structure.' }, metaRes.status as any);
  const metaData = (await metaRes.json()) as any;
  const existingTitles = new Set((metaData.sheets || []).map((s: any) => s.properties.title));
  const addSheetRequests = ['Overview', 'Artists', 'Labels', 'Releases', 'Royalties', 'Streaming']
    .filter((t) => !existingTitles.has(t))
    .map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } }));

  if (addSheetRequests.length > 0) {
    await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}:batchUpdate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests: addSheetRequests })
    });
  }

  const dashboard = await dbGetDashboard(sql, user);
  const updateRes = await fetcher(`https://sheets.googleapis.com/v4/spreadsheets/${safeId}/values:batchUpdate`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: generateUserSheetData(user, dashboard) })
  });
  if (!updateRes.ok) return c.json({ error: 'Failed to write sync data to Google Sheets', details: await updateRes.text() }, updateRes.status as any);
  return c.json({
    success: true,
    message: 'Google Spreadsheet successfully synchronized with your latest catalog and royalty statements.',
    lastSynced: new Date().toISOString()
  });
});

integrationRoutes.get('/api/sheets/:spreadsheetId/export', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetDriveConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Google Sheets is not connected.' }, 400);

  const safeId = encodeURIComponent(c.req.param('spreadsheetId'));
  const format = (c.req.query('format') || 'xlsx').toLowerCase();
  const mime =
    format === 'pdf'
      ? 'application/pdf'
      : format === 'csv'
        ? 'text/csv'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const expRes = await c.get('fetcher')(
    `https://www.googleapis.com/drive/v3/files/${safeId}/export?mimeType=${encodeURIComponent(mime)}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!expRes.ok) return c.json({ error: 'Failed to export Google Sheet.' }, expRes.status as any);
  return new Response(expRes.body, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="RUDRAATMAA_Sheet_Export.${format}"`
    }
  });
});

// ==================== GMAIL INTEGRATION ====================

integrationRoutes.get('/api/gmail/status', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ connected: false });
  return c.json({
    connected: true,
    gmailUser: { email: conn.email || '', displayName: conn.displayName || 'Gmail Account', photoUrl: conn.photoUrl || '', connectedAt: conn.connectedAt }
  });
});

integrationRoutes.post('/api/gmail/connect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const { accessToken, refreshToken, expiryDate, email, displayName, photoUrl } = await parseJsonBody<Record<string, any>>(c);
  if (!accessToken) return c.json({ error: 'OAuth access token is required.' }, 400);

  const conn: UserGmailConnection = {
    userId: user.id,
    accessToken,
    refreshToken,
    expiryDate,
    email: email || '',
    displayName: displayName || user.fullName,
    photoUrl: photoUrl || '',
    connectedAt: Date.now()
  };
  await dbSaveGmailConnection(c.get('sql'), conn);
  return c.json({ success: true, message: 'Gmail connected securely.' });
});

integrationRoutes.post('/api/gmail/disconnect', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  await dbDeleteGmailConnection(c.get('sql'), user.id);
  return c.json({ success: true });
});

integrationRoutes.get('/api/gmail/profile', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: 'Failed to load Gmail profile.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.get('/api/gmail/labels', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: 'Failed to load Gmail labels.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.post('/api/gmail/labels', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const { name } = await parseJsonBody<{ name?: string }>(c);
  if (!name || !String(name).trim()) {
    return c.json({ error: 'Label name is required.' }, 400);
  }

  const res = await c.get('fetcher')('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${conn.accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: String(name).trim(),
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show'
    })
  });
  if (!res.ok) {
    const details = await res.text().catch(() => '');
    return c.json({ error: 'Failed to create Gmail label', details }, res.status as any);
  }
  return c.json(await res.json());
});

integrationRoutes.get('/api/gmail/messages', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const params = new URLSearchParams({ maxResults: c.req.query('maxResults') || '20' });
  if (c.req.query('q')) params.set('q', c.req.query('q')!);
  if (c.req.query('labelIds')) params.set('labelIds', c.req.query('labelIds')!);
  if (c.req.query('pageToken')) params.set('pageToken', c.req.query('pageToken')!);

  const res = await c.get('fetcher')(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${conn.accessToken}` }
  });
  if (!res.ok) return c.json({ error: 'Failed to fetch Gmail messages.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.get('/api/gmail/messages/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param('id'))}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: 'Message not found.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.get('/api/gmail/messages/:messageId/attachments/:attachmentId', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param('messageId'))}/attachments/${encodeURIComponent(c.req.param('attachmentId'))}`,
    { headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: 'Attachment not found.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.post('/api/gmail/send', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const { to, subject, body, threadId } = await parseJsonBody<{ to?: string; subject?: string; body?: string; threadId?: string }>(c);
  if (!to || !subject) return c.json({ error: 'Recipient and subject are required.' }, 400);

  const mimeLines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body || ''
  ];
  const raw = base64EncodeText(mimeLines.join('\r\n')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const res = await c.get('fetcher')('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw, ...(threadId ? { threadId } : {}) })
  });
  if (!res.ok) return c.json({ error: 'Failed to send Gmail message.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.post('/api/gmail/messages/:id/modify', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const body = await parseJsonBody(c);
  const res = await c.get('fetcher')(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param('id'))}/modify`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }
  );
  if (!res.ok) return c.json({ error: 'Failed to modify message.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.post('/api/gmail/messages/:id/trash', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param('id'))}/trash`,
    { method: 'POST', headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: 'Failed to trash message.' }, res.status as any);
  return c.json(await res.json());
});

integrationRoutes.delete('/api/gmail/messages/:id', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);
  const conn = await dbGetGmailConnection(c.get('sql'), user.id);
  if (!conn) return c.json({ error: 'Gmail is not connected.' }, 400);

  const res = await c.get('fetcher')(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(c.req.param('id'))}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${conn.accessToken}` } }
  );
  if (!res.ok) return c.json({ error: 'Failed to delete message.' }, res.status as any);
  return c.json({ success: true });
});
