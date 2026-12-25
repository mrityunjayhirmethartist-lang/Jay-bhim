import {
  DriveArchiveConnectionRecord,
  DriveArchiveEntityType,
  DriveArchiveFileKind,
  DriveArchiveFileRecord,
  SqlDriver,
  StoredRelease,
  WorkerEnv
} from '../types';
import {
  dbFindDuplicateVerifiedArchive,
  dbGetDriveArchiveConnection,
  dbGetDriveArchiveFileById,
  dbGetDriveArchiveFileBySourceId,
  dbGetDriveFolderByPath,
  dbInsertDriveArchiveFile,
  dbInsertDriveArchiveLog,
  dbUpdateDriveArchiveFile,
  dbUpsertDriveArchiveConnection,
  dbUpsertDriveFolder
} from '../db/neon';
import { decryptSecret, encryptSecret, randomHex, sha256Hex } from './crypto';

/**
 * Least-privilege Google Drive OAuth 2.0 scope:
 * Only grants access to files and folders created or opened by this app —
 * never reads or modifies other files in the Workspace Google Drive.
 */
export const DRIVE_ARCHIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

export const DRIVE_DEFAULT_ROOT_FOLDER = 'Naadferry Artist Archive';
export const DRIVE_RESUMABLE_CHUNK_SIZE = 8 * 1024 * 1024; // 8 MiB (multiple of 256 KiB required by Drive API)

export interface DriveOAuthConfig {
  configured: boolean;
  encryptionConfigured: boolean;
  clientId: string;
  clientSecret: string;
  encryptionKey: string;
  redirectUri: string;
  rootFolderName: string;
  missingVars: string[];
}

export function resolveDriveOAuthConfig(env: WorkerEnv, requestUrl: string): DriveOAuthConfig {
  const clientId = (env.DRIVE_CLIENT_ID || '').trim();
  const clientSecret = (env.DRIVE_CLIENT_SECRET || '').trim();
  const encryptionKey = (env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim();
  const explicitRedirect = (env.DRIVE_REDIRECT_URI || '').trim();
  const baseUrl = (env.API_BASE_URL || env.BACKEND_URL || new URL(requestUrl).origin).trim().replace(/\/+$/, '');
  const redirectUri = explicitRedirect || `${baseUrl}/api/super-admin/archive/oauth/callback`;
  const rootFolderName = (env.DRIVE_ROOT_FOLDER_NAME || DRIVE_DEFAULT_ROOT_FOLDER).trim() || DRIVE_DEFAULT_ROOT_FOLDER;

  const missingVars: string[] = [];
  if (!clientId) missingVars.push('DRIVE_CLIENT_ID');
  if (!clientSecret) missingVars.push('DRIVE_CLIENT_SECRET');
  if (!encryptionKey) missingVars.push('DRIVE_TOKEN_ENCRYPTION_KEY');

  return {
    configured: Boolean(clientId && clientSecret && encryptionKey),
    encryptionConfigured: Boolean(encryptionKey),
    clientId,
    clientSecret,
    encryptionKey,
    redirectUri,
    rootFolderName,
    missingVars
  };
}

export function sanitizeDriveSegment(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  return cleaned || 'unknown';
}

function escapeDriveQueryValue(val: string): string {
  return String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function isRetryableDriveStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function logArchiveEvent(
  sql: SqlDriver,
  params: {
    archiveFileId?: string | null;
    actorUserId?: string | null;
    actorEmail?: string | null;
    actorRole: string;
    action: string;
    status?: string;
    details: string;
    metadata?: Record<string, any>;
  }
): Promise<void> {
  await dbInsertDriveArchiveLog(sql, {
    id: `alog_${Date.now()}_${randomHex(4)}`,
    archiveFileId: params.archiveFileId || null,
    actorUserId: params.actorUserId || null,
    actorEmail: params.actorEmail || null,
    actorRole: params.actorRole,
    action: params.action,
    status: params.status || 'ok',
    details: params.details,
    metadata: params.metadata || {},
    createdAt: new Date().toISOString()
  }).catch(() => {});
}

export async function saveEncryptedDriveTokens(params: {
  sql: SqlDriver;
  env: WorkerEnv;
  requestUrl: string;
  accessToken: string;
  refreshToken?: string | null;
  expiresInSeconds?: number;
  scope?: string;
  tokenType?: string;
  googleAccountEmail?: string | null;
  googleAccountName?: string | null;
  connectedBy?: string | null;
  existing?: DriveArchiveConnectionRecord | null;
}): Promise<DriveArchiveConnectionRecord> {
  const cfg = resolveDriveOAuthConfig(params.env, params.requestUrl);
  if (!cfg.encryptionConfigured) {
    throw new Error('DRIVE_TOKEN_ENCRYPTION_KEY secret is required before storing Drive credentials.');
  }
  const nowIso = new Date().toISOString();
  const accessTokenEnc = await encryptSecret(params.accessToken, cfg.encryptionKey);
  const refreshTokenEnc = params.refreshToken
    ? await encryptSecret(params.refreshToken, cfg.encryptionKey)
    : params.existing?.refreshTokenEnc || null;
  const expiryDate = params.expiresInSeconds ? Date.now() + Number(params.expiresInSeconds) * 1000 : params.existing?.expiryDate || null;

  const updated: DriveArchiveConnectionRecord = {
    id: 'primary',
    status: 'connected',
    accessTokenEnc,
    refreshTokenEnc,
    tokenType: params.tokenType || 'Bearer',
    scope: params.scope || DRIVE_ARCHIVE_SCOPES.join(' '),
    expiryDate,
    googleAccountEmail: params.googleAccountEmail ?? params.existing?.googleAccountEmail ?? null,
    googleAccountName: params.googleAccountName ?? params.existing?.googleAccountName ?? null,
    rootFolderId: params.existing?.rootFolderId || null,
    rootFolderName: cfg.rootFolderName,
    quotaLimitBytes: params.existing?.quotaLimitBytes ?? null,
    quotaUsageBytes: params.existing?.quotaUsageBytes ?? null,
    quotaUsageDriveBytes: params.existing?.quotaUsageDriveBytes ?? null,
    quotaUsageTrashBytes: params.existing?.quotaUsageTrashBytes ?? null,
    quotaCheckedAt: params.existing?.quotaCheckedAt ?? null,
    lastError: null,
    connectedBy: params.connectedBy ?? params.existing?.connectedBy ?? null,
    connectedAt: params.existing?.connectedAt || nowIso,
    updatedAt: nowIso
  };
  await dbUpsertDriveArchiveConnection(params.sql, updated);
  return updated;
}

/**
 * Returns a valid decrypted access token, transparently refreshing if expired or within 60s of expiry.
 * Never logs or exposes token plaintext.
 */
export async function getValidDriveAccessToken(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  fetcher: typeof fetch = fetch,
  forceRefresh = false
): Promise<{ accessToken: string; connection: DriveArchiveConnectionRecord }> {
  const cfg = resolveDriveOAuthConfig(env, requestUrl);
  if (!cfg.configured) {
    throw new Error(`Archive storage OAuth is not configured (missing: ${cfg.missingVars.join(', ')}).`);
  }
  const conn = await dbGetDriveArchiveConnection(sql);
  if (!conn || conn.status === 'disconnected' || (!conn.accessTokenEnc && !conn.refreshTokenEnc)) {
    throw new Error('Archive storage is not connected.');
  }

  const isExpired = !conn.expiryDate || Date.now() >= conn.expiryDate - 60_000;
  if (!forceRefresh && !isExpired && conn.accessTokenEnc && conn.status === 'connected') {
    const token = await decryptSecret(conn.accessTokenEnc, cfg.encryptionKey);
    return { accessToken: token, connection: conn };
  }

  if (!conn.refreshTokenEnc) {
    conn.status = 'needs_reconnect';
    conn.lastError = 'Access token expired and no refresh token is available. Reconnect required.';
    await dbUpsertDriveArchiveConnection(sql, conn);
    throw new Error(conn.lastError);
  }

  const refreshToken = await decryptSecret(conn.refreshTokenEnc, cfg.encryptionKey);
  const res = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token'
    }).toString()
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    const revoked = bodyText.includes('invalid_grant') || res.status === 400 || res.status === 401;
    conn.status = revoked ? 'needs_reconnect' : 'error';
    conn.lastError = revoked
      ? 'Google authorization expired or was revoked. Super Admin must reconnect.'
      : `Token refresh failed (HTTP ${res.status}).`;
    await dbUpsertDriveArchiveConnection(sql, conn);
    await logArchiveEvent(sql, {
      actorRole: 'system',
      action: 'DRIVE_TOKEN_REFRESH_FAILED',
      status: 'error',
      details: conn.lastError
    });
    throw new Error(conn.lastError);
  }

  const data = (await res.json()) as any;
  const newAccessToken = String(data.access_token || '');
  if (!newAccessToken) {
    throw new Error('Token refresh succeeded without returning an access token.');
  }

  const updated = await saveEncryptedDriveTokens({
    sql,
    env,
    requestUrl,
    accessToken: newAccessToken,
    refreshToken: data.refresh_token || null,
    expiresInSeconds: Number(data.expires_in) || 3600,
    scope: data.scope || conn.scope || DRIVE_ARCHIVE_SCOPES.join(' '),
    tokenType: data.token_type || 'Bearer',
    existing: conn
  });

  return { accessToken: newAccessToken, connection: updated };
}

/**
 * Resilient Google Drive fetch with automatic 1-time token refresh on 401
 * and exponential backoff retry on 429/5xx rate limits or transient faults.
 */
export async function driveApiFetch(params: {
  env: WorkerEnv;
  sql: SqlDriver;
  requestUrl: string;
  url: string;
  init?: RequestInit;
  fetcher?: typeof fetch;
  maxRetries?: number;
  skipAuth?: boolean;
}): Promise<Response> {
  const fetcher = params.fetcher || fetch;
  const maxRetries = params.maxRetries ?? 3;
  let refreshedOnce = false;
  let forceRefreshNext = false;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const headers = new Headers(params.init?.headers || {});
    if (!params.skipAuth) {
      const { accessToken } = await getValidDriveAccessToken(params.env, params.sql, params.requestUrl, fetcher, forceRefreshNext);
      forceRefreshNext = false;
      headers.set('Authorization', `Bearer ${accessToken}`);
    }

    const res = await fetcher(params.url, {
      ...params.init,
      headers
    });

    if (res.status === 401 && !params.skipAuth && !refreshedOnce) {
      refreshedOnce = true;
      forceRefreshNext = true;
      continue;
    }

    if (isRetryableDriveStatus(res.status) && attempt < maxRetries) {
      const retryAfterSec = Number(res.headers.get('Retry-After'));
      const delayMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 4000)
          : Math.min(200 * Math.pow(2, attempt), 2500);
      await sleep(delayMs);
      continue;
    }

    return res;
  }

  throw new Error('Google Drive API request exhausted retry attempts.');
}

export async function fetchDriveAboutQuota(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  fetcher: typeof fetch = fetch
): Promise<{
  email: string | null;
  name: string | null;
  limitBytes: number | null;
  usageBytes: number | null;
  usageInDriveBytes: number | null;
  usageInTrashBytes: number | null;
}> {
  const res = await driveApiFetch({
    env,
    sql,
    requestUrl,
    url: 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)',
    fetcher
  });
  if (!res.ok) {
    throw new Error(`Unable to read Drive account quota (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as any;
  const q = data?.storageQuota || {};
  const toNum = (v: any) => (v !== undefined && v !== null && Number.isFinite(Number(v)) ? Number(v) : null);

  const result = {
    email: data?.user?.emailAddress || null,
    name: data?.user?.displayName || null,
    limitBytes: toNum(q.limit),
    usageBytes: toNum(q.usage),
    usageInDriveBytes: toNum(q.usageInDrive),
    usageInTrashBytes: toNum(q.usageInDriveTrash)
  };

  const conn = await dbGetDriveArchiveConnection(sql);
  if (conn) {
    await dbUpsertDriveArchiveConnection(sql, {
      ...conn,
      googleAccountEmail: result.email || conn.googleAccountEmail,
      googleAccountName: result.name || conn.googleAccountName,
      quotaLimitBytes: result.limitBytes,
      quotaUsageBytes: result.usageBytes,
      quotaUsageDriveBytes: result.usageInDriveBytes,
      quotaUsageTrashBytes: result.usageInTrashBytes,
      quotaCheckedAt: new Date().toISOString()
    });
  }
  return result;
}

async function ensureSingleDriveFolder(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  folderPath: string,
  folderName: string,
  parentFolderId: string | null,
  fetcher: typeof fetch = fetch
): Promise<string> {
  const cached = await dbGetDriveFolderByPath(sql, folderPath);
  if (cached?.driveFolderId) {
    return cached.driveFolderId;
  }

  // Search for existing folder created by this app before creating
  const qParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeDriveQueryValue(folderName)}'`,
    `trashed = false`
  ];
  if (parentFolderId) {
    qParts.push(`'${escapeDriveQueryValue(parentFolderId)}' in parents`);
  }
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)&pageSize=5`;
  const searchRes = await driveApiFetch({ env, sql, requestUrl, url: searchUrl, fetcher });
  if (searchRes.ok) {
    const searchData = (await searchRes.json()) as any;
    const match = searchData?.files?.[0];
    if (match?.id) {
      await dbUpsertDriveFolder(sql, {
        id: `fld_${Date.now()}_${randomHex(4)}`,
        folderPath,
        driveFolderId: String(match.id),
        parentFolderId,
        folderName
      });
      return String(match.id);
    }
  }

  const meta: Record<string, any> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder'
  };
  if (parentFolderId) {
    meta.parents = [parentFolderId];
  }
  const createRes = await driveApiFetch({
    env,
    sql,
    requestUrl,
    url: 'https://www.googleapis.com/drive/v3/files?fields=id,name',
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(meta)
    },
    fetcher
  });
  if (!createRes.ok) {
    throw new Error(`Failed to create archive folder "${folderName}" (HTTP ${createRes.status}).`);
  }
  const created = (await createRes.json()) as any;
  const folderId = String(created.id || '');
  if (!folderId) throw new Error(`Drive did not return folder ID for "${folderName}".`);

  await dbUpsertDriveFolder(sql, {
    id: `fld_${Date.now()}_${randomHex(4)}`,
    folderPath,
    driveFolderId: folderId,
    parentFolderId,
    folderName
  });
  return folderId;
}

/**
 * Ensures exact private archive folder hierarchy:
 *   Naadferry Artist Archive/Artists/{ARTIST_ID}/{RELEASE_ID}/{subfolder}/
 *   Naadferry Artist Archive/Labels/{LABEL_ID}/{RELEASE_ID}/{subfolder}/
 */
export async function ensureArchiveFolderPath(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    entityType: DriveArchiveEntityType;
    entityId: string;
    releaseId?: string | null;
    fileKind: DriveArchiveFileKind;
  },
  fetcher: typeof fetch = fetch
): Promise<{ folderId: string; folderPath: string; rootFolderId: string }> {
  const cfg = resolveDriveOAuthConfig(env, requestUrl);
  const rootName = cfg.rootFolderName;
  const rootFolderId = await ensureSingleDriveFolder(env, sql, requestUrl, rootName, rootName, null, fetcher);

  const conn = await dbGetDriveArchiveConnection(sql);
  if (conn && conn.rootFolderId !== rootFolderId) {
    await dbUpsertDriveArchiveConnection(sql, { ...conn, rootFolderId, rootFolderName: rootName });
  }

  const branchName = params.entityType === 'label' ? 'Labels' : 'Artists';
  const branchPath = `${rootName}/${branchName}`;
  const branchId = await ensureSingleDriveFolder(env, sql, requestUrl, branchPath, branchName, rootFolderId, fetcher);

  const safeEntity = sanitizeDriveSegment(params.entityId);
  const entityPath = `${branchPath}/${safeEntity}`;
  const entityFolderId = await ensureSingleDriveFolder(env, sql, requestUrl, entityPath, safeEntity, branchId, fetcher);

  const relSegment = params.releaseId ? sanitizeDriveSegment(params.releaseId) : '_staging';
  const relPath = `${entityPath}/${relSegment}`;
  const relFolderId = await ensureSingleDriveFolder(env, sql, requestUrl, relPath, relSegment, entityFolderId, fetcher);

  const subName =
    params.fileKind === 'master'
      ? 'masters'
      : params.fileKind === 'artwork'
        ? 'artwork'
        : params.fileKind === 'artist_image'
          ? 'artist-images'
          : 'metadata';
  const fullPath = `${relPath}/${subName}`;
  const subFolderId = await ensureSingleDriveFolder(env, sql, requestUrl, fullPath, subName, relFolderId, fetcher);

  return { folderId: subFolderId, folderPath: fullPath, rootFolderId };
}

/**
 * Initiates a Google Drive resumable upload session.
 */
export async function initiateDriveResumableSession(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    parentFolderId: string;
    description?: string;
  },
  fetcher: typeof fetch = fetch
): Promise<string> {
  const initRes = await driveApiFetch({
    env,
    sql,
    requestUrl,
    url: 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,md5Checksum,sha256Checksum,mimeType,parents',
    init: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': params.mimeType || 'application/octet-stream',
        ...(params.sizeBytes > 0 ? { 'X-Upload-Content-Length': String(params.sizeBytes) } : {})
      },
      body: JSON.stringify({
        name: params.fileName,
        parents: [params.parentFolderId],
        mimeType: params.mimeType || 'application/octet-stream',
        description: params.description || 'Naadferry private archive object'
      })
    },
    fetcher
  });

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`Failed to initiate resumable archive upload (HTTP ${initRes.status}): ${errText.slice(0, 140)}`);
  }

  const sessionUrl = initRes.headers.get('Location') || initRes.headers.get('location') || '';
  if (!sessionUrl) {
    throw new Error('Google Drive did not return a resumable upload Location header.');
  }
  return sessionUrl;
}

/**
 * Verifies an uploaded Drive file's completion, exact byte size, and checksum (SHA-256 or MD5 when available).
 */
export async function verifyDriveUploadedFile(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    driveFileId: string;
    expectedSizeBytes: number;
    expectedSha256?: string | null;
  },
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean; sizeBytes: number; md5Checksum: string | null; sha256Checksum: string | null; reason?: string }> {
  const metaRes = await driveApiFetch({
    env,
    sql,
    requestUrl,
    url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.driveFileId)}?fields=id,name,size,md5Checksum,sha256Checksum,trashed`,
    fetcher
  });

  if (!metaRes.ok) {
    return { ok: false, sizeBytes: 0, md5Checksum: null, sha256Checksum: null, reason: `Verification fetch returned HTTP ${metaRes.status}.` };
  }
  const meta = (await metaRes.json()) as any;
  if (meta.trashed) {
    return { ok: false, sizeBytes: 0, md5Checksum: null, sha256Checksum: null, reason: 'Archived file is in trash.' };
  }
  const actualSize = Number(meta.size || 0);
  if (params.expectedSizeBytes > 0 && actualSize !== params.expectedSizeBytes) {
    return {
      ok: false,
      sizeBytes: actualSize,
      md5Checksum: meta.md5Checksum || null,
      sha256Checksum: meta.sha256Checksum || null,
      reason: `Size mismatch: expected ${params.expectedSizeBytes} bytes, Drive reported ${actualSize} bytes.`
    };
  }
  if (params.expectedSha256 && meta.sha256Checksum) {
    if (String(meta.sha256Checksum).toLowerCase() !== params.expectedSha256.toLowerCase()) {
      return {
        ok: false,
        sizeBytes: actualSize,
        md5Checksum: meta.md5Checksum || null,
        sha256Checksum: meta.sha256Checksum || null,
        reason: 'SHA-256 checksum mismatch after upload.'
      };
    }
  }
  return {
    ok: true,
    sizeBytes: actualSize,
    md5Checksum: meta.md5Checksum || null,
    sha256Checksum: meta.sha256Checksum || null
  };
}

/**
 * Checks if Google Drive Archive is currently connected & ready.
 */
export async function isDriveArchiveReady(env: WorkerEnv, sql: SqlDriver, requestUrl: string): Promise<boolean> {
  const cfg = resolveDriveOAuthConfig(env, requestUrl);
  if (!cfg.configured) return false;
  const conn = await dbGetDriveArchiveConnection(sql);
  if (!conn) return false;
  return conn.status === 'connected' && Boolean(conn.accessTokenEnc || conn.refreshTokenEnc);
}

/**
 * Archives bytes to Google Drive using a resumable upload session with duplicate protection
 * and mandatory post-upload size/checksum verification.
 * NEVER marks a file as `archived` until verification succeeds.
 */
export async function archiveBytesToGoogleDrive(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    ownerUserId: string;
    ownerEmail?: string | null;
    entityType?: DriveArchiveEntityType;
    entityId?: string;
    releaseId?: string | null;
    trackNumber?: number | null;
    fileKind: DriveArchiveFileKind;
    sourceFileId?: string | null;
    originalName: string;
    mimeType: string;
    bytes: Uint8Array;
    existingArchiveId?: string | null;
  },
  fetcher: typeof fetch = fetch
): Promise<{ archived: boolean; record: DriveArchiveFileRecord | null; duplicate?: boolean; error?: string }> {
  const ready = await isDriveArchiveReady(env, sql, requestUrl);
  if (!ready) {
    return { archived: false, record: null, error: 'Archive storage is not connected.' };
  }

  const entityType: DriveArchiveEntityType = params.entityType || 'artist';
  const entityId = params.entityId || params.ownerUserId;
  const checksumSha256 = await sha256Hex(params.bytes);
  const nowIso = new Date().toISOString();

  // Duplicate upload protection: reuse existing record for same sourceFileId
  if (params.sourceFileId && !params.existingArchiveId) {
    const bySource = await dbGetDriveArchiveFileBySourceId(sql, params.sourceFileId);
    if (bySource && bySource.verified && bySource.status === 'archived') {
      return { archived: true, record: bySource, duplicate: true };
    }
  }

  // Check duplicate content within same owner & kind
  const duplicateContent = await dbFindDuplicateVerifiedArchive(sql, params.ownerUserId, checksumSha256, params.fileKind);
  if (duplicateContent && !params.existingArchiveId) {
    const dupId = `arc_${Date.now()}_${randomHex(4)}`;
    const dupRec: DriveArchiveFileRecord = {
      id: dupId,
      ownerUserId: params.ownerUserId,
      entityType,
      entityId,
      releaseId: params.releaseId || null,
      trackNumber: params.trackNumber ?? null,
      fileKind: params.fileKind,
      sourceFileId: params.sourceFileId || null,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.bytes.byteLength,
      checksumSha256,
      checksumMd5: duplicateContent.checksumMd5 || null,
      driveFileId: duplicateContent.driveFileId,
      driveFolderId: duplicateContent.driveFolderId,
      driveFolderPath: duplicateContent.driveFolderPath,
      status: 'archived',
      verified: true,
      verifiedAt: nowIso,
      attempts: 1,
      duplicateOfId: duplicateContent.id,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    await dbInsertDriveArchiveFile(sql, dupRec);
    await logArchiveEvent(sql, {
      archiveFileId: dupRec.id,
      actorUserId: params.ownerUserId,
      actorEmail: params.ownerEmail || null,
      actorRole: 'system',
      action: 'ARCHIVE_DEDUPLICATED',
      status: 'ok',
      details: `Linked duplicate ${params.fileKind} "${params.originalName}" to existing verified archive entry.`
    });
    return { archived: true, record: dupRec, duplicate: true };
  }

  let archiveId = params.existingArchiveId || `arc_${Date.now()}_${randomHex(4)}`;
  let existingRec = params.existingArchiveId ? await dbGetDriveArchiveFileById(sql, params.existingArchiveId) : null;
  const attempts = (existingRec?.attempts || 0) + 1;

  if (!existingRec) {
    existingRec = {
      id: archiveId,
      ownerUserId: params.ownerUserId,
      entityType,
      entityId,
      releaseId: params.releaseId || null,
      trackNumber: params.trackNumber ?? null,
      fileKind: params.fileKind,
      sourceFileId: params.sourceFileId || null,
      originalName: params.originalName,
      mimeType: params.mimeType,
      sizeBytes: params.bytes.byteLength,
      checksumSha256,
      status: 'uploading',
      verified: false,
      attempts,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    await dbInsertDriveArchiveFile(sql, existingRec);
  } else {
    await dbUpdateDriveArchiveFile(sql, archiveId, { status: 'uploading', attempts, lastError: null, checksumSha256 });
  }

  try {
    const folder = await ensureArchiveFolderPath(
      env,
      sql,
      requestUrl,
      { entityType, entityId, releaseId: params.releaseId || null, fileKind: params.fileKind },
      fetcher
    );

    const cfg = resolveDriveOAuthConfig(env, requestUrl);
    const sessionUrl = await initiateDriveResumableSession(
      env,
      sql,
      requestUrl,
      {
        fileName: params.originalName,
        mimeType: params.mimeType,
        sizeBytes: params.bytes.byteLength,
        parentFolderId: folder.folderId,
        description: `Naadferry ${entityType}/${entityId} ${params.releaseId || 'staging'} ${params.fileKind}`
      },
      fetcher
    );

    const sessionUrlEnc = await encryptSecret(sessionUrl, cfg.encryptionKey);
    await dbUpdateDriveArchiveFile(sql, archiveId, {
      driveFolderId: folder.folderId,
      driveFolderPath: folder.folderPath,
      uploadSessionUrlEnc: sessionUrlEnc,
      status: 'uploading'
    });

    // Upload in chunked resumable ranges to respect Drive protocol and transient retry semantics
    const total = params.bytes.byteLength;
    let uploadedFileMeta: any = null;

    if (total === 0) {
      const putRes = await fetcher(sessionUrl, {
        method: 'PUT',
        headers: {
          'Content-Length': '0',
          'Content-Range': 'bytes */0'
        }
      });
      if (!putRes.ok) throw new Error(`Resumable upload failed (HTTP ${putRes.status}).`);
      uploadedFileMeta = await putRes.json();
    } else {
      let offset = 0;
      while (offset < total) {
        const end = Math.min(offset + DRIVE_RESUMABLE_CHUNK_SIZE, total);
        const chunk = params.bytes.subarray(offset, end);
        let chunkRes: Response | null = null;
        for (let r = 0; r < 3; r++) {
          chunkRes = await fetcher(sessionUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': params.mimeType || 'application/octet-stream',
              'Content-Range': `bytes ${offset}-${end - 1}/${total}`
            },
            body: chunk as any
          });
          if (chunkRes.ok || chunkRes.status === 308) break;
          if (!isRetryableDriveStatus(chunkRes.status)) break;
          await sleep(250 * Math.pow(2, r));
        }
        if (!chunkRes || (!chunkRes.ok && chunkRes.status !== 308)) {
          throw new Error(`Resumable chunk upload failed (HTTP ${chunkRes?.status || 'network'}).`);
        }
        if (chunkRes.status === 200 || chunkRes.status === 201) {
          uploadedFileMeta = await chunkRes.json();
        }
        offset = end;
      }
    }

    const driveFileId = String(uploadedFileMeta?.id || '');
    if (!driveFileId) {
      throw new Error('Archive upload completed without returning a remote file identifier.');
    }

    await dbUpdateDriveArchiveFile(sql, archiveId, {
      driveFileId,
      uploadSessionUrlEnc: null,
      status: 'verifying'
    });

    // Mandatory post-upload completion, size & checksum verification before marking archived
    const verify = await verifyDriveUploadedFile(
      env,
      sql,
      requestUrl,
      {
        driveFileId,
        expectedSizeBytes: total,
        expectedSha256: checksumSha256
      },
      fetcher
    );

    if (!verify.ok) {
      await dbUpdateDriveArchiveFile(sql, archiveId, {
        status: 'failed',
        verified: false,
        lastError: verify.reason || 'Checksum or size verification failed.'
      });
      await logArchiveEvent(sql, {
        archiveFileId: archiveId,
        actorUserId: params.ownerUserId,
        actorEmail: params.ownerEmail || null,
        actorRole: 'system',
        action: 'ARCHIVE_VERIFY_FAILED',
        status: 'error',
        details: verify.reason || 'Post-upload verification failed.'
      });
      return { archived: false, record: await dbGetDriveArchiveFileById(sql, archiveId), error: verify.reason };
    }

    const verifiedAt = new Date().toISOString();
    await dbUpdateDriveArchiveFile(sql, archiveId, {
      status: 'archived',
      verified: true,
      verifiedAt,
      sizeBytes: verify.sizeBytes || total,
      checksumMd5: verify.md5Checksum,
      checksumSha256: verify.sha256Checksum || checksumSha256,
      lastError: null
    });

    await logArchiveEvent(sql, {
      archiveFileId: archiveId,
      actorUserId: params.ownerUserId,
      actorEmail: params.ownerEmail || null,
      actorRole: 'system',
      action: 'ARCHIVE_VERIFIED',
      status: 'ok',
      details: `Verified ${params.fileKind} "${params.originalName}" (${total} bytes).`
    });

    return { archived: true, record: await dbGetDriveArchiveFileById(sql, archiveId) };
  } catch (err: any) {
    const msg = String(err?.message || 'Archive upload failed.');
    await dbUpdateDriveArchiveFile(sql, archiveId, {
      status: 'failed',
      verified: false,
      lastError: msg
    });
    await logArchiveEvent(sql, {
      archiveFileId: archiveId,
      actorUserId: params.ownerUserId,
      actorEmail: params.ownerEmail || null,
      actorRole: 'system',
      action: 'ARCHIVE_UPLOAD_FAILED',
      status: 'error',
      details: msg
    });
    return { archived: false, record: await dbGetDriveArchiveFileById(sql, archiveId), error: msg };
  }
}

/**
 * Extracts `/api/media/:fileId` IDs from release audio/artwork URLs.
 */
function extractMediaFileId(url?: string | null): string | null {
  if (!url) return null;
  const match = String(url).match(/\/api\/media\/([a-zA-Z0-9._-]+)/);
  return match ? match[1] : null;
}

/**
 * Moves staged archive files into the final release folder structure:
 *   Naadferry Artist Archive/Artists/{ARTIST_ID}/{RELEASE_ID}/{masters|artwork}/
 *   Naadferry Artist Archive/Labels/{LABEL_ID}/{RELEASE_ID}/{masters|artwork}/
 * and saves `release-metadata.json` under `metadata/`.
 * Zero large-file re-uploads required.
 */
export async function attachReleaseToArchive(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    ownerUserId: string;
    ownerEmail: string;
    release: StoredRelease;
    labelId?: string | null;
  },
  fetcher: typeof fetch = fetch
): Promise<void> {
  if (!(await isDriveArchiveReady(env, sql, requestUrl))) return;

  const isLabel = Boolean(params.labelId);
  const entityType: DriveArchiveEntityType = isLabel ? 'label' : 'artist';
  const entityId = isLabel ? String(params.labelId) : params.ownerUserId;

  const moveEntry = async (sourceFileId: string | null, fileKind: DriveArchiveFileKind, trackNumber: number | null) => {
    if (!sourceFileId) return;
    const rec = await dbGetDriveArchiveFileBySourceId(sql, sourceFileId);
    if (!rec || rec.ownerUserId !== params.ownerUserId) return;

    const targetFolder = await ensureArchiveFolderPath(
      env,
      sql,
      requestUrl,
      { entityType, entityId, releaseId: params.release.id, fileKind },
      fetcher
    );

    if (rec.driveFileId && rec.driveFolderId && rec.driveFolderId !== targetFolder.folderId) {
      const moveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(rec.driveFileId)}?addParents=${encodeURIComponent(targetFolder.folderId)}&removeParents=${encodeURIComponent(rec.driveFolderId)}&fields=id,parents`;
      await driveApiFetch({ env, sql, requestUrl, url: moveUrl, init: { method: 'PATCH' }, fetcher }).catch(() => null);
    }

    await dbUpdateDriveArchiveFile(sql, rec.id, {
      entityType,
      entityId,
      releaseId: params.release.id,
      trackNumber,
      driveFolderId: targetFolder.folderId,
      driveFolderPath: targetFolder.folderPath
    });
  };

  await moveEntry(extractMediaFileId(params.release.artworkUrl), 'artwork', null);
  for (const track of params.release.tracks || []) {
    await moveEntry(extractMediaFileId(track.audioFileUrl), 'master', track.trackNumber || null);
  }

  // Archive release metadata snapshot JSON
  const metadataPayload = {
    releaseId: params.release.id,
    ownerUserId: params.ownerUserId,
    entityType,
    entityId,
    title: params.release.title,
    artist: params.release.artist,
    label: params.release.label,
    upc: params.release.upc,
    catalogNumber: params.release.catalogNumber,
    type: params.release.type,
    language: params.release.language,
    primaryGenre: params.release.primaryGenre,
    secondaryGenre: params.release.secondaryGenre,
    releaseDate: params.release.releaseDate,
    copyrightOwner: params.release.copyrightOwner,
    copyrightYear: params.release.copyrightYear,
    recordingOwner: params.release.recordingOwner,
    territories: params.release.territories,
    tracks: (params.release.tracks || []).map((t) => ({
      trackNumber: t.trackNumber,
      title: t.title,
      isrc: t.isrc,
      primaryArtist: t.primaryArtist,
      composer: t.composer,
      lyricist: t.lyricist,
      duration: t.duration,
      explicit: t.explicit,
      audioFileName: t.audioFileName,
      audioFileSize: t.audioFileSize
    })),
    archivedAt: new Date().toISOString()
  };

  const metaBytes = new TextEncoder().encode(JSON.stringify(metadataPayload, null, 2));
  await archiveBytesToGoogleDrive(
    env,
    sql,
    requestUrl,
    {
      ownerUserId: params.ownerUserId,
      ownerEmail: params.ownerEmail,
      entityType,
      entityId,
      releaseId: params.release.id,
      fileKind: 'metadata',
      sourceFileId: `meta-${params.release.id}-${Date.now()}`,
      originalName: `release-metadata-${params.release.id}.json`,
      mimeType: 'application/json',
      bytes: metaBytes
    },
    fetcher
  ).catch(() => null);
}

/**
 * Streams a private Google Drive archived file directly to the caller without buffering in Worker memory.
 * Forwards Range header for large audio seeking/resume.
 */
export async function streamDriveArchiveFile(
  env: WorkerEnv,
  sql: SqlDriver,
  requestUrl: string,
  params: {
    driveFileId: string;
    fileName: string;
    mimeType: string;
    rangeHeader?: string | null;
    asAttachment?: boolean;
  },
  fetcher: typeof fetch = fetch
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (params.rangeHeader) {
    headers['Range'] = params.rangeHeader;
  }

  const upstream = await driveApiFetch({
    env,
    sql,
    requestUrl,
    url: `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(params.driveFileId)}?alt=media`,
    init: { method: 'GET', headers },
    fetcher
  });

  if (!upstream.ok && upstream.status !== 206) {
    throw new Error(`Archive stream failed (HTTP ${upstream.status}).`);
  }

  const outHeaders = new Headers();
  outHeaders.set('Content-Type', params.mimeType || upstream.headers.get('Content-Type') || 'application/octet-stream');
  const contentLength = upstream.headers.get('Content-Length');
  if (contentLength) outHeaders.set('Content-Length', contentLength);
  const contentRange = upstream.headers.get('Content-Range');
  if (contentRange) outHeaders.set('Content-Range', contentRange);
  outHeaders.set('Accept-Ranges', 'bytes');
  const dispositionType = params.asAttachment ? 'attachment' : 'inline';
  outHeaders.set('Content-Disposition', `${dispositionType}; filename="${encodeURIComponent(params.fileName)}"`);
  outHeaders.set('X-Content-Type-Options', 'nosniff');
  outHeaders.set('Cache-Control', 'private, no-store');

  return new Response(upstream.body, {
    status: upstream.status === 206 ? 206 : 200,
    headers: outHeaders
  });
}

export function formatBytes(bytes?: number | null): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return 'Unavailable';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(2)} ${units[i]}`;
}
