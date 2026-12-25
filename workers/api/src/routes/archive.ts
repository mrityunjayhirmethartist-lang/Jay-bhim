import { Hono } from 'hono';
import { AppHonoEnv, DriveArchiveEntityType, DriveArchiveFileRecord } from '../types';
import {
  dbConsumeOAuthState,
  dbGetDashboard,
  dbGetDriveArchiveConnection,
  dbGetDriveArchiveFileById,
  dbGetDriveArchiveFileBySourceId,
  dbGetUploadedFile,
  dbInsertDriveArchiveFile,
  dbInsertUploadedFile,
  dbListDriveArchiveFiles,
  dbListDriveArchiveLogs,
  dbSaveAuditLog,
  dbSaveOAuthState,
  dbUpdateDriveArchiveFile,
  dbUpsertDriveArchiveConnection
} from '../db/neon';
import { decryptSecret, encryptSecret, randomHex, sha256Hex } from '../lib/crypto';
import {
  DRIVE_ARCHIVE_SCOPES,
  DRIVE_RESUMABLE_CHUNK_SIZE,
  archiveBytesToGoogleDrive,
  driveApiFetch,
  ensureArchiveFolderPath,
  fetchDriveAboutQuota,
  formatBytes,
  getValidDriveAccessToken,
  initiateDriveResumableSession,
  isDriveArchiveReady,
  logArchiveEvent,
  resolveDriveOAuthConfig,
  saveEncryptedDriveTokens,
  streamDriveArchiveFile,
  verifyDriveUploadedFile
} from '../lib/driveArchive';
import { parseJsonBody } from '../lib/requestBody';
import { getStoredMedia } from '../lib/storage';
import { getAuthenticatedUser, requireApprovedArtist, requireSuperAdmin } from '../middleware/auth';

export const archiveRoutes = new Hono<AppHonoEnv>();

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractMediaFileId(url?: string | null): string | null {
  if (!url) return null;
  const match = String(url).match(/\/api\/media\/([a-zA-Z0-9._-]+)/);
  return match ? match[1] : null;
}

function renderArchiveOAuthPopupHtml(params: { ok: boolean; message: string; targetOrigin: string }): string {
  const payload = JSON.stringify({
    type: 'NAADFERRY_ARCHIVE_OAUTH',
    success: params.ok,
    message: params.message
  }).replace(/</g, '\\u003c');
  const safeOrigin = JSON.stringify(params.targetOrigin || '*').replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Naadferry — Archive Storage Authorization</title></head>
<body style="background:#07070b;color:#f8fafc;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:460px;background:#11131a;border:1px solid ${params.ok ? '#16a34a' : '#dc2626'};border-radius:14px;padding:24px;text-align:center;">
    <h2 style="margin:0 0 8px 0;">${params.ok ? 'Archive Storage Connected' : 'Authorization Failed'}</h2>
    <p style="font-size:14px;color:#cbd5e1;line-height:1.5;">${escapeHtml(params.message)}</p>
    <p style="font-size:12px;color:#64748b;">This window closes automatically. You may close it manually if needed.</p>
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

// =========================================================================
// 1. SUPER ADMIN ONLY — PRIVATE GOOGLE DRIVE ARCHIVE MANAGEMENT
// =========================================================================

archiveRoutes.get('/api/super-admin/archive/status', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);
  const [conn, files] = await Promise.all([dbGetDriveArchiveConnection(sql), dbListDriveArchiveFiles(sql)]);

  const archived = files.filter((f) => f.status === 'archived' && f.verified);
  const failed = files.filter((f) => f.status === 'failed');
  const pending = files.filter((f) => f.status === 'pending' || f.status === 'uploading' || f.status === 'verifying');
  const verifiedChecksums = archived.filter((f) => Boolean(f.checksumSha256 || f.checksumMd5)).length;
  const archivedBytes = archived.reduce((acc, f) => acc + (Number(f.sizeBytes) || 0), 0);

  // Aggregate by artist & label
  const artistMap = new Map<string, { entityId: string; ownerUserId: string; count: number; failed: number; totalBytes: number }>();
  const labelMap = new Map<string, { entityId: string; ownerUserId: string; count: number; failed: number; totalBytes: number }>();
  for (const f of files) {
    const map = f.entityType === 'label' ? labelMap : artistMap;
    const prev = map.get(f.entityId) || { entityId: f.entityId, ownerUserId: f.ownerUserId, count: 0, failed: 0, totalBytes: 0 };
    if (f.status === 'archived' && f.verified) {
      prev.count += 1;
      prev.totalBytes += Number(f.sizeBytes) || 0;
    } else if (f.status === 'failed') {
      prev.failed += 1;
    }
    map.set(f.entityId, prev);
  }

  const limitBytes = conn?.quotaLimitBytes ?? null;
  const usageBytes = conn?.quotaUsageBytes ?? null;
  const availableBytes =
    limitBytes !== null && usageBytes !== null ? Math.max(0, limitBytes - usageBytes) : null;

  return c.json({
    success: true,
    configured: cfg.configured,
    encryptionConfigured: cfg.encryptionConfigured,
    missingVars: cfg.missingVars,
    redirectUri: cfg.redirectUri,
    scopes: DRIVE_ARCHIVE_SCOPES,
    connection: {
      status: conn?.status || 'disconnected',
      connected: conn?.status === 'connected' && Boolean(conn?.accessTokenEnc || conn?.refreshTokenEnc),
      googleAccountEmail: conn?.googleAccountEmail || null,
      googleAccountName: conn?.googleAccountName || null,
      rootFolderName: conn?.rootFolderName || cfg.rootFolderName,
      rootFolderConfigured: Boolean(conn?.rootFolderId),
      hasRefreshToken: Boolean(conn?.refreshTokenEnc),
      scope: conn?.scope || null,
      lastError: conn?.lastError || null,
      connectedBy: conn?.connectedBy || null,
      connectedAt: conn?.connectedAt || null,
      updatedAt: conn?.updatedAt || null
    },
    quota: {
      limitBytes,
      usageBytes,
      availableBytes,
      usageInDriveBytes: conn?.quotaUsageDriveBytes ?? null,
      usageInTrashBytes: conn?.quotaUsageTrashBytes ?? null,
      checkedAt: conn?.quotaCheckedAt || null,
      limitLabel: formatBytes(limitBytes),
      usageLabel: formatBytes(usageBytes),
      availableLabel: formatBytes(availableBytes)
    },
    summary: {
      totalFiles: files.length,
      totalArchivedFiles: archived.length,
      failedUploads: failed.length,
      pendingUploads: pending.length,
      verifiedChecksums,
      archivedBytes,
      archivedSizeLabel: formatBytes(archivedBytes),
      artistCount: artistMap.size,
      labelCount: labelMap.size
    },
    byArtist: [...artistMap.values()].sort((a, b) => b.totalBytes - a.totalBytes),
    byLabel: [...labelMap.values()].sort((a, b) => b.totalBytes - a.totalBytes)
  });
});

archiveRoutes.get('/api/super-admin/archive/oauth/start', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.json(
      {
        error: `Google Drive archive OAuth is not configured on the Worker (missing: ${cfg.missingVars.join(', ')}).`,
        missingVars: cfg.missingVars,
        redirectUri: cfg.redirectUri
      },
      503
    );
  }

  const state = randomHex(24);
  const appOrigin = (c.req.header('Origin') || c.env.ADMIN_LOGIN_URL || c.env.FRONTEND_URL || c.env.APP_URL || '').trim();
  await dbSaveOAuthState(c.get('sql'), {
    state,
    userId: admin.id,
    provider: 'gdrive_archive',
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
    include_granted_scopes: 'false',
    scope: DRIVE_ARCHIVE_SCOPES.join(' '),
    state
  });

  return c.json({
    success: true,
    authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
    redirectUri: cfg.redirectUri,
    scopes: DRIVE_ARCHIVE_SCOPES
  });
});

archiveRoutes.get('/api/super-admin/archive/oauth/callback', async (c) => {
  const code = c.req.query('code') || '';
  const state = c.req.query('state') || '';
  const errParam = c.req.query('error') || '';
  const defaultOrigin = (c.env.ADMIN_LOGIN_URL || c.env.FRONTEND_URL || c.env.APP_URL || '*').trim();

  if (errParam) {
    return c.html(
      renderArchiveOAuthPopupHtml({ ok: false, message: `Authorization cancelled (${errParam}).`, targetOrigin: defaultOrigin }),
      400
    );
  }
  if (!code || !state) {
    return c.html(
      renderArchiveOAuthPopupHtml({ ok: false, message: 'Missing OAuth authorization code or state parameter.', targetOrigin: defaultOrigin }),
      400
    );
  }

  const sql = c.get('sql');
  const stateRec = await dbConsumeOAuthState(sql, state, 'gdrive_archive');
  if (!stateRec) {
    return c.html(
      renderArchiveOAuthPopupHtml({ ok: false, message: 'Invalid or expired OAuth CSRF state. Please retry from Super Admin.', targetOrigin: defaultOrigin }),
      400
    );
  }

  const targetOrigin = stateRec.appOrigin || defaultOrigin;
  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);
  if (!cfg.configured) {
    return c.html(
      renderArchiveOAuthPopupHtml({ ok: false, message: `Missing Worker secrets: ${cfg.missingVars.join(', ')}.`, targetOrigin }),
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
      renderArchiveOAuthPopupHtml({ ok: false, message: `Google token exchange failed (HTTP ${tokenRes.status}).`, targetOrigin }),
      502
    );
  }

  const tokens = (await tokenRes.json()) as any;
  const accessToken = String(tokens.access_token || '');
  if (!accessToken) {
    return c.html(
      renderArchiveOAuthPopupHtml({ ok: false, message: 'Google did not return a valid access token.', targetOrigin }),
      502
    );
  }

  const existing = await dbGetDriveArchiveConnection(sql);
  await saveEncryptedDriveTokens({
    sql,
    env: c.env,
    requestUrl: c.req.url,
    accessToken,
    refreshToken: tokens.refresh_token || null,
    expiresInSeconds: Number(tokens.expires_in) || 3600,
    scope: tokens.scope || DRIVE_ARCHIVE_SCOPES.join(' '),
    tokenType: tokens.token_type || 'Bearer',
    connectedBy: stateRec.userId,
    existing
  });

  let accountLabel = 'Google Workspace Drive';
  try {
    const about = await fetchDriveAboutQuota(c.env, sql, c.req.url, fetcher);
    if (about.email) accountLabel = about.email;
  } catch {
    // Non-fatal; quota can be refreshed separately
  }

  try {
    await ensureArchiveFolderPath(
      c.env,
      sql,
      c.req.url,
      { entityType: 'artist', entityId: '_system', releaseId: '_init', fileKind: 'metadata' },
      fetcher
    );
  } catch {
    // Folder creation will retry automatically on first upload
  }

  await logArchiveEvent(sql, {
    actorUserId: stateRec.userId,
    actorEmail: accountLabel,
    actorRole: 'SUPER_ADMIN',
    action: 'DRIVE_ARCHIVE_CONNECTED',
    status: 'ok',
    details: `Connected private archive storage (${accountLabel}) with least-privilege scope.`
  });

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: accountLabel,
    actorRole: 'SUPER_ADMIN',
    action: 'DRIVE_ARCHIVE_CONNECTED',
    entityType: 'DriveArchive',
    entityId: 'primary',
    details: `Super Admin connected Google Workspace Drive archive (${accountLabel}). Tokens stored encrypted.`,
    timestamp: new Date().toISOString()
  }).catch(() => {});

  return c.html(
    renderArchiveOAuthPopupHtml({
      ok: true,
      message: `Connected ${accountLabel} as Naadferry's private archive storage.`,
      targetOrigin
    })
  );
});

archiveRoutes.post('/api/super-admin/archive/disconnect', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetDriveArchiveConnection(sql);
  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);

  if (existing?.refreshTokenEnc && cfg.encryptionConfigured) {
    try {
      const rt = await decryptSecret(existing.refreshTokenEnc, cfg.encryptionKey);
      await c.get('fetcher')(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(rt)}`, { method: 'POST' }).catch(() => null);
    } catch {
      // Best-effort revocation
    }
  } else if (existing?.accessTokenEnc && cfg.encryptionConfigured) {
    try {
      const at = await decryptSecret(existing.accessTokenEnc, cfg.encryptionKey);
      await c.get('fetcher')(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(at)}`, { method: 'POST' }).catch(() => null);
    } catch {
      // Best-effort revocation
    }
  }

  // Never delete archived files or Drive folders on disconnect — only clear credentials
  await dbUpsertDriveArchiveConnection(sql, {
    status: 'disconnected',
    accessTokenEnc: null,
    refreshTokenEnc: null,
    expiryDate: null,
    googleAccountEmail: existing?.googleAccountEmail || null,
    googleAccountName: existing?.googleAccountName || null,
    rootFolderId: existing?.rootFolderId || null,
    rootFolderName: existing?.rootFolderName || cfg.rootFolderName,
    quotaLimitBytes: existing?.quotaLimitBytes ?? null,
    quotaUsageBytes: existing?.quotaUsageBytes ?? null,
    quotaUsageDriveBytes: existing?.quotaUsageDriveBytes ?? null,
    quotaUsageTrashBytes: existing?.quotaUsageTrashBytes ?? null,
    quotaCheckedAt: existing?.quotaCheckedAt ?? null,
    lastError: 'Disconnected by Super Admin. Existing archived files remain intact.',
    connectedBy: existing?.connectedBy || null,
    connectedAt: existing?.connectedAt || null
  });

  await logArchiveEvent(sql, {
    actorUserId: admin.id,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'DRIVE_ARCHIVE_DISCONNECTED',
    status: 'ok',
    details: 'Disconnected Drive archive credentials. No archived files were deleted.'
  });

  await dbSaveAuditLog(sql, {
    id: `aud_${Date.now()}_${randomHex(3)}`,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'DRIVE_ARCHIVE_DISCONNECTED',
    entityType: 'DriveArchive',
    entityId: 'primary',
    details: 'Super Admin disconnected Google Workspace Drive archive credentials (archived files preserved).',
    timestamp: new Date().toISOString()
  }).catch(() => {});

  return c.json({ success: true, message: 'Archive storage disconnected cleanly. All archived files remain preserved.' });
});

archiveRoutes.post('/api/super-admin/archive/refresh-quota', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  try {
    const quota = await fetchDriveAboutQuota(c.env, sql, c.req.url, c.get('fetcher'));
    return c.json({ success: true, quota });
  } catch (err: any) {
    return c.json({ error: err?.message || 'Unable to refresh storage quota.' }, 502);
  }
});

archiveRoutes.get('/api/super-admin/archive/files', requireSuperAdmin, async (c) => {
  const statusFilter = (c.req.query('status') || 'all').trim().toLowerCase();
  const entityFilter = (c.req.query('entityType') || 'all').trim().toLowerCase();
  const query = (c.req.query('q') || '').trim().toLowerCase();

  const all = await dbListDriveArchiveFiles(c.get('sql'));
  const filtered = all.filter((f) => {
    if (statusFilter !== 'all' && f.status !== statusFilter) return false;
    if (entityFilter !== 'all' && f.entityType !== entityFilter) return false;
    if (query) {
      const hay = `${f.originalName} ${f.releaseId || ''} ${f.entityId} ${f.ownerUserId} ${f.driveFolderPath || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  // Note: Super Admin view includes verification status & folder path, never raw encrypted tokens
  return c.json({
    success: true,
    total: filtered.length,
    files: filtered.map((f) => ({
      id: f.id,
      ownerUserId: f.ownerUserId,
      entityType: f.entityType,
      entityId: f.entityId,
      releaseId: f.releaseId,
      trackNumber: f.trackNumber,
      fileKind: f.fileKind,
      sourceFileId: f.sourceFileId,
      originalName: f.originalName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      sizeLabel: formatBytes(f.sizeBytes),
      checksumSha256: f.checksumSha256,
      checksumMd5: f.checksumMd5,
      driveFileId: f.driveFileId,
      driveFolderPath: f.driveFolderPath,
      status: f.status,
      verified: f.verified,
      verifiedAt: f.verifiedAt,
      attempts: f.attempts,
      lastError: f.lastError,
      duplicateOfId: f.duplicateOfId,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt
    }))
  });
});

archiveRoutes.post('/api/super-admin/archive/files/:id/verify', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const rec = await dbGetDriveArchiveFileById(sql, c.req.param('id'));
  if (!rec) return c.json({ error: 'Archive entry not found.' }, 404);
  if (!rec.driveFileId) return c.json({ error: 'No remote Drive file is linked to this entry yet.' }, 400);

  const verify = await verifyDriveUploadedFile(
    c.env,
    sql,
    c.req.url,
    { driveFileId: rec.driveFileId, expectedSizeBytes: rec.sizeBytes, expectedSha256: rec.checksumSha256 },
    c.get('fetcher')
  );

  if (verify.ok) {
    const nowIso = new Date().toISOString();
    await dbUpdateDriveArchiveFile(sql, rec.id, {
      status: 'archived',
      verified: true,
      verifiedAt: nowIso,
      checksumMd5: verify.md5Checksum || rec.checksumMd5,
      checksumSha256: verify.sha256Checksum || rec.checksumSha256,
      lastError: null
    });
    await logArchiveEvent(sql, {
      archiveFileId: rec.id,
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'ARCHIVE_MANUAL_VERIFY_OK',
      status: 'ok',
      details: `Checksum and size verified for "${rec.originalName}".`
    });
    return c.json({ success: true, verified: true, checksumMd5: verify.md5Checksum, checksumSha256: verify.sha256Checksum, sizeBytes: verify.sizeBytes });
  }

  await dbUpdateDriveArchiveFile(sql, rec.id, {
    status: 'failed',
    verified: false,
    lastError: verify.reason || 'Verification failed.'
  });
  await logArchiveEvent(sql, {
    archiveFileId: rec.id,
    actorUserId: admin.id,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'ARCHIVE_MANUAL_VERIFY_FAILED',
    status: 'error',
    details: verify.reason || 'Manual verification failed.'
  });
  return c.json({ success: false, verified: false, error: verify.reason || 'Verification failed.' }, 422);
});

archiveRoutes.post('/api/super-admin/archive/files/:id/retry', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const rec = await dbGetDriveArchiveFileById(sql, c.req.param('id'));
  if (!rec) return c.json({ error: 'Archive entry not found.' }, 404);
  if (!rec.sourceFileId) return c.json({ error: 'No local source copy is linked for retry.' }, 400);

  const source = await getStoredMedia(c.env, sql, rec.sourceFileId, c.get('fetcher'));
  if (!source) {
    return c.json({ error: 'Source file copy is unavailable for retry.' }, 404);
  }

  const res = await archiveBytesToGoogleDrive(
    c.env,
    sql,
    c.req.url,
    {
      ownerUserId: rec.ownerUserId,
      ownerEmail: admin.email,
      entityType: rec.entityType,
      entityId: rec.entityId,
      releaseId: rec.releaseId,
      trackNumber: rec.trackNumber,
      fileKind: rec.fileKind,
      sourceFileId: rec.sourceFileId,
      originalName: rec.originalName,
      mimeType: rec.mimeType,
      bytes: source.bytes,
      existingArchiveId: rec.id
    },
    c.get('fetcher')
  );

  if (!res.archived) {
    return c.json({ success: false, error: res.error || 'Retry failed.' }, 502);
  }
  return c.json({ success: true, file: res.record });
});

archiveRoutes.get('/api/super-admin/archive/files/:id/download', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const rec = await dbGetDriveArchiveFileById(sql, c.req.param('id'));
  if (!rec || !rec.driveFileId) return c.json({ error: 'Archived file not found.' }, 404);

  await logArchiveEvent(sql, {
    archiveFileId: rec.id,
    actorUserId: admin.id,
    actorEmail: admin.email,
    actorRole: 'SUPER_ADMIN',
    action: 'SUPER_ADMIN_ARCHIVE_DOWNLOAD',
    status: 'ok',
    details: `Super Admin downloaded archived file "${rec.originalName}".`
  });

  try {
    return await streamDriveArchiveFile(
      c.env,
      sql,
      c.req.url,
      {
        driveFileId: rec.driveFileId,
        fileName: rec.originalName,
        mimeType: rec.mimeType,
        rangeHeader: c.req.header('Range'),
        asAttachment: true
      },
      c.get('fetcher')
    );
  } catch (err: any) {
    return c.json({ error: err?.message || 'Unable to stream archived file.' }, 502);
  }
});

archiveRoutes.get('/api/super-admin/archive/logs', requireSuperAdmin, async (c) => {
  const limit = Number(c.req.query('limit') || 150);
  const logs = await dbListDriveArchiveLogs(c.get('sql'), Number.isFinite(limit) ? limit : 150);
  return c.json({ success: true, logs });
});

archiveRoutes.post('/api/super-admin/archive/test', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Authentication required.' }, 401);

  const sql = c.get('sql');
  const fetcher = c.get('fetcher');

  if (!(await isDriveArchiveReady(c.env, sql, c.req.url))) {
    return c.json({ success: false, error: 'Archive storage is not connected or missing secrets.' }, 400);
  }

  const probeText = `Naadferry Archive Verification Probe ${new Date().toISOString()} (${randomHex(8)})`;
  const probeBytes = new TextEncoder().encode(probeText);
  const probeSha = await sha256Hex(probeBytes);
  let probeFileId: string | null = null;

  try {
    const folder = await ensureArchiveFolderPath(
      c.env,
      sql,
      c.req.url,
      { entityType: 'artist', entityId: '_healthcheck', releaseId: 'probe', fileKind: 'metadata' },
      fetcher
    );
    const sessionUrl = await initiateDriveResumableSession(
      c.env,
      sql,
      c.req.url,
      {
        fileName: `probe-${Date.now()}.txt`,
        mimeType: 'text/plain',
        sizeBytes: probeBytes.byteLength,
        parentFolderId: folder.folderId
      },
      fetcher
    );

    const upRes = await fetcher(sessionUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'text/plain',
        'Content-Range': `bytes 0-${probeBytes.byteLength - 1}/${probeBytes.byteLength}`
      },
      body: probeBytes as any
    });
    if (!upRes.ok) throw new Error(`Probe upload returned HTTP ${upRes.status}.`);
    const meta = (await upRes.json()) as any;
    probeFileId = String(meta.id || '');
    if (!probeFileId) throw new Error('Probe upload returned no file ID.');

    const verify = await verifyDriveUploadedFile(
      c.env,
      sql,
      c.req.url,
      { driveFileId: probeFileId, expectedSizeBytes: probeBytes.byteLength, expectedSha256: probeSha },
      fetcher
    );
    if (!verify.ok) throw new Error(verify.reason || 'Probe verification failed.');

    const dlRes = await driveApiFetch({
      env: c.env,
      sql,
      requestUrl: c.req.url,
      url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(probeFileId)}?alt=media`,
      fetcher
    });
    if (!dlRes.ok) throw new Error(`Probe download returned HTTP ${dlRes.status}.`);
    const dlText = await dlRes.text();
    if (dlText !== probeText) throw new Error('Downloaded probe content did not match uploaded bytes.');

    await logArchiveEvent(sql, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'DRIVE_ARCHIVE_SELF_TEST_PASSED',
      status: 'ok',
      details: `Real upload, checksum verify, and download probe passed (${probeBytes.byteLength} bytes).`
    });

    return c.json({
      success: true,
      uploadOk: true,
      verifyOk: true,
      downloadOk: true,
      bytesVerified: probeBytes.byteLength,
      checksumSha256: probeSha
    });
  } catch (err: any) {
    await logArchiveEvent(sql, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: 'SUPER_ADMIN',
      action: 'DRIVE_ARCHIVE_SELF_TEST_FAILED',
      status: 'error',
      details: String(err?.message || 'Archive self-test failed.')
    });
    return c.json({ success: false, error: err?.message || 'Archive self-test failed.' }, 502);
  } finally {
    // Only delete the temporary healthcheck probe file — never touch artist files
    if (probeFileId) {
      await driveApiFetch({
        env: c.env,
        sql,
        requestUrl: c.req.url,
        url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(probeFileId)}`,
        init: { method: 'DELETE' },
        fetcher
      }).catch(() => null);
    }
  }
});

// =========================================================================
// 2. ARTIST — COMPLETELY INVISIBLE SECURE OLD-MASTER DOWNLOAD
// =========================================================================

archiveRoutes.get('/api/dashboard/releases/:releaseId/tracks/:trackNumber/download', async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Authentication required.' }, 401);

  const releaseId = (c.req.param('releaseId') || '').trim();
  const trackNum = Number(c.req.param('trackNumber'));
  if (!releaseId || !Number.isFinite(trackNum) || trackNum < 1) {
    return c.json({ error: 'Invalid release or track reference.' }, 400);
  }

  const sql = c.get('sql');
  const dashboard = await dbGetDashboard(sql, user);
  const rel = (dashboard.releases || []).find((r) => r.id === releaseId && (!r.userId || r.userId === user.id));
  if (!rel) {
    return c.json({ error: 'Release not found.' }, 404);
  }

  const track = (rel.tracks || []).find((t) => Number(t.trackNumber) === trackNum);
  if (!track) {
    return c.json({ error: 'Track not found.' }, 404);
  }

  const sourceFileId = extractMediaFileId(track.audioFileUrl);
  let archiveRec: DriveArchiveFileRecord | null = null;
  if (sourceFileId) {
    archiveRec = await dbGetDriveArchiveFileBySourceId(sql, sourceFileId);
  }
  if (!archiveRec) {
    const all = await dbListDriveArchiveFiles(sql);
    archiveRec =
      all.find(
        (f) =>
          f.ownerUserId === user.id &&
          f.releaseId === releaseId &&
          Number(f.trackNumber) === trackNum &&
          f.fileKind === 'master' &&
          f.verified &&
          f.driveFileId
      ) || null;
  }

  // Strict ownership check on any matched archive entry
  if (archiveRec && archiveRec.ownerUserId !== user.id) {
    return c.json({ error: 'Release not found.' }, 404);
  }

  const safeName = track.audioFileName || archiveRec?.originalName || `${track.title || 'master'}.wav`;

  if (archiveRec && archiveRec.driveFileId && archiveRec.verified) {
    try {
      const response = await streamDriveArchiveFile(
        c.env,
        sql,
        c.req.url,
        {
          driveFileId: archiveRec.driveFileId,
          fileName: safeName,
          mimeType: archiveRec.mimeType || 'audio/wav',
          rangeHeader: c.req.header('Range'),
          asAttachment: true
        },
        c.get('fetcher')
      );
      await logArchiveEvent(sql, {
        archiveFileId: archiveRec.id,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'ARTIST_MASTER_DOWNLOAD',
        status: 'ok',
        details: `Authorized master download for release ${releaseId}, track #${trackNum}.`
      });
      return response;
    } catch {
      // Fall through silently to local source copy if available (never expose storage details)
    }
  }

  if (sourceFileId) {
    const local = await getStoredMedia(c.env, sql, sourceFileId, c.get('fetcher'));
    if (local && local.userId === user.id) {
      await logArchiveEvent(sql, {
        archiveFileId: archiveRec?.id || null,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'ARTIST_MASTER_DOWNLOAD_FALLBACK',
        status: 'ok',
        details: `Served primary stored master for release ${releaseId}, track #${trackNum}.`
      });
      return new Response(local.bytes as any, {
        status: 200,
        headers: {
          'Content-Type': local.mimeType || 'audio/wav',
          'Content-Disposition': `attachment; filename="${encodeURIComponent(safeName)}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-store'
        }
      });
    }
  }

  return c.json({ error: 'Master audio file is currently unavailable for download.' }, 404);
});

// =========================================================================
// 3. RESUMABLE STREAMING AUDIO UPLOAD (OPAQUE TO ARTISTS — ZERO DRIVE INFO)
// =========================================================================

archiveRoutes.post('/api/dashboard/upload/audio/init', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const body = await parseJsonBody<{
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    releaseId?: string;
    labelId?: string;
    checksumSha256?: string;
  }>(c);

  const fileName = String(body.fileName || '').trim();
  const mimeType = String(body.mimeType || 'audio/wav').trim();
  const sizeBytes = Number(body.sizeBytes || 0);
  if (!fileName || !Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return c.json({ error: 'Valid fileName and sizeBytes are required.' }, 400);
  }
  if (sizeBytes > 150 * 1024 * 1024) {
    return c.json({ error: 'Audio file exceeds 150MB upload limit.' }, 400);
  }

  const lower = fileName.toLowerCase();
  if (!lower.endsWith('.wav') && !lower.endsWith('.flac') && !lower.endsWith('.mp3')) {
    return c.json({ error: 'Only WAV, FLAC, and MP3 files are permitted.' }, 400);
  }

  if (!(await isDriveArchiveReady(c.env, sql, c.req.url))) {
    return c.json({ success: false, useStandardUpload: true, chunkSize: DRIVE_RESUMABLE_CHUNK_SIZE });
  }

  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);
  const entityType: DriveArchiveEntityType = body.labelId ? 'label' : 'artist';
  const entityId = body.labelId ? String(body.labelId) : user.id;

  try {
    const folder = await ensureArchiveFolderPath(
      c.env,
      sql,
      c.req.url,
      { entityType, entityId, releaseId: body.releaseId || null, fileKind: 'master' },
      c.get('fetcher')
    );
    const sessionUrl = await initiateDriveResumableSession(
      c.env,
      sql,
      c.req.url,
      { fileName, mimeType, sizeBytes, parentFolderId: folder.folderId },
      c.get('fetcher')
    );

    const sessionId = `arc_up_${Date.now()}_${randomHex(6)}`;
    const fileId = `audio-${Date.now()}-${randomHex(6)}`;
    const nowIso = new Date().toISOString();
    const sessionUrlEnc = await encryptSecret(sessionUrl, cfg.encryptionKey);

    await dbInsertDriveArchiveFile(sql, {
      id: sessionId,
      ownerUserId: user.id,
      entityType,
      entityId,
      releaseId: body.releaseId || null,
      fileKind: 'master',
      sourceFileId: fileId,
      originalName: fileName,
      mimeType,
      sizeBytes,
      checksumSha256: body.checksumSha256 || null,
      driveFolderId: folder.folderId,
      driveFolderPath: folder.folderPath,
      uploadSessionUrlEnc: sessionUrlEnc,
      status: 'uploading',
      verified: false,
      attempts: 1,
      createdAt: nowIso,
      updatedAt: nowIso
    });

    return c.json({
      success: true,
      useStandardUpload: false,
      uploadSessionId: sessionId,
      fileId,
      chunkSize: DRIVE_RESUMABLE_CHUNK_SIZE
    });
  } catch {
    // Gracefully direct client back to standard upload route without revealing storage backend
    return c.json({ success: false, useStandardUpload: true, chunkSize: DRIVE_RESUMABLE_CHUNK_SIZE });
  }
});

archiveRoutes.put('/api/dashboard/upload/audio/chunk/:sessionId', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const rec = await dbGetDriveArchiveFileById(sql, c.req.param('sessionId'));
  if (!rec || rec.ownerUserId !== user.id || !rec.uploadSessionUrlEnc) {
    return c.json({ error: 'Upload session not found.' }, 404);
  }

  const contentRange = c.req.header('Content-Range') || '';
  if (!/^bytes \d+-\d+\/\d+$/.test(contentRange)) {
    return c.json({ error: 'Valid Content-Range header is required.' }, 400);
  }

  const cfg = resolveDriveOAuthConfig(c.env, c.req.url);
  if (!cfg.encryptionConfigured) {
    return c.json({ error: 'Upload service temporarily unavailable.' }, 503);
  }

  const sessionUrl = await decryptSecret(rec.uploadSessionUrlEnc, cfg.encryptionKey);
  // Pipe request body stream directly to upstream resumable session without buffering full audio file in Worker memory
  const upstream = await c.get('fetcher')(sessionUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': rec.mimeType || 'audio/wav',
      'Content-Range': contentRange
    },
    body: c.req.raw.body as any
  });

  if (upstream.status === 308) {
    return c.json({ success: true, complete: false, range: upstream.headers.get('Range') || null });
  }
  if (upstream.status === 200 || upstream.status === 201) {
    const meta = (await upstream.json()) as any;
    const driveFileId = String(meta?.id || '');
    if (!driveFileId) {
      return c.json({ error: 'Upload completion failed.' }, 502);
    }
    await dbUpdateDriveArchiveFile(sql, rec.id, {
      driveFileId,
      uploadSessionUrlEnc: null,
      status: 'verifying'
    });
    return c.json({ success: true, complete: true });
  }

  await dbUpdateDriveArchiveFile(sql, rec.id, {
    status: 'failed',
    lastError: `Chunk transfer returned HTTP ${upstream.status}.`
  });
  return c.json({ error: 'Upload chunk transfer failed. Please retry.' }, 502);
});

archiveRoutes.post('/api/dashboard/upload/audio/complete/:sessionId', requireApprovedArtist, async (c) => {
  const user = await getAuthenticatedUser(c);
  if (!user) return c.json({ error: 'Unauthorized.' }, 401);

  const sql = c.get('sql');
  const rec = await dbGetDriveArchiveFileById(sql, c.req.param('sessionId'));
  if (!rec || rec.ownerUserId !== user.id) {
    return c.json({ error: 'Upload session not found.' }, 404);
  }
  if (!rec.driveFileId) {
    return c.json({ error: 'Upload has not finished transferring.' }, 400);
  }

  const verify = await verifyDriveUploadedFile(
    c.env,
    sql,
    c.req.url,
    { driveFileId: rec.driveFileId, expectedSizeBytes: rec.sizeBytes, expectedSha256: rec.checksumSha256 },
    c.get('fetcher')
  );

  if (!verify.ok) {
    await dbUpdateDriveArchiveFile(sql, rec.id, {
      status: 'failed',
      verified: false,
      lastError: verify.reason || 'Verification failed.'
    });
    return c.json({ error: 'Uploaded audio failed integrity verification. Please re-upload.' }, 422);
  }

  const fileId = rec.sourceFileId || `audio-${Date.now()}-${randomHex(6)}`;
  const existingSource = await dbGetUploadedFile(sql, fileId);
  if (!existingSource) {
    await dbInsertUploadedFile(sql, {
      id: fileId,
      userId: user.id,
      category: 'audio',
      originalName: rec.originalName,
      mimeType: rec.mimeType,
      sizeBytes: verify.sizeBytes || rec.sizeBytes,
      storageProvider: 'gdrive',
      storageKey: `archive/${rec.id}`,
      fileBytes: null
    });
  }

  await dbUpdateDriveArchiveFile(sql, rec.id, {
    status: 'archived',
    verified: true,
    verifiedAt: new Date().toISOString(),
    sizeBytes: verify.sizeBytes || rec.sizeBytes,
    checksumMd5: verify.md5Checksum,
    checksumSha256: verify.sha256Checksum || rec.checksumSha256,
    lastError: null
  });

  await logArchiveEvent(sql, {
    archiveFileId: rec.id,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: 'ARCHIVE_STREAM_VERIFIED',
    status: 'ok',
    details: `Streamed and verified master "${rec.originalName}" (${verify.sizeBytes || rec.sizeBytes} bytes).`
  });

  // Neutral Naadferry response — zero Drive details
  return c.json({
    success: true,
    fileId,
    fileName: rec.originalName,
    fileUrl: `/api/media/${fileId}`,
    size: verify.sizeBytes || rec.sizeBytes,
    mimeType: rec.mimeType,
    storageProvider: 'naadferry-vault'
  });
});
