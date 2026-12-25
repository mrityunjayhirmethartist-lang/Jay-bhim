import { SqlDriver, WorkerEnv } from '../types';
import { hmacSha256Raw, randomHex, sha256Hex, toHex } from './crypto';
import { dbDeleteUploadedFile, dbGetUploadedFile, dbInsertUploadedFile } from '../db/neon';

export type MediaCategory = 'audio' | 'artwork' | 'kyc' | 'lyrics' | 'evidence' | 'document' | 'agreement-template' | 'signed-agreement';

export interface StoredMediaResult {
  id: string;
  fileUrl: string;
  fileName: string;
  size: number;
  mimeType: string;
  storageProvider: 'r2' | 's3' | 'postgres';
}

export function getStorageProviderName(env: WorkerEnv): 'r2' | 's3' | 'postgres' {
  if (env.MEDIA_BUCKET) return 'r2';
  if (env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) return 's3';
  return 'postgres';
}

function getFileExtension(name: string, category: MediaCategory): string {
  const idx = name.lastIndexOf('.');
  if (idx >= 0) {
    const ext = name.slice(idx).toLowerCase();
    if (/^\.[a-z0-9]{1,8}$/.test(ext)) return ext;
  }
  return category === 'audio'
    ? '.wav'
    : category === 'lyrics'
      ? '.txt'
      : category === 'agreement-template' || category === 'signed-agreement'
        ? '.pdf'
        : '.jpg';
}

/**
 * Validates image magic bytes against declared extension/MIME (prevents disguised HTML/SVG/executables).
 */
export function validateImageMagicBytes(bytes: Uint8Array, ext: string): boolean {
  if (bytes.length < 12) return false;
  if (ext === '.jpg' || ext === '.jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (ext === '.png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (ext === '.webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

/**
 * Lightweight WebCrypto AWS Signature Version 4 request for S3 / Cloudflare R2 S3-API / Backblaze B2
 * (zero @aws-sdk/client-s3 bundle overhead).
 */
async function signAwsS3Request(params: {
  method: 'PUT' | 'GET' | 'DELETE';
  endpointUrl: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  payloadBytes?: Uint8Array;
  contentType?: string;
}): Promise<{ url: string; headers: Record<string, string> }> {
  const urlObj = new URL(params.endpointUrl);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = await sha256Hex(params.payloadBytes || new Uint8Array(0));

  const headersToSign: Record<string, string> = {
    host: urlObj.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate
  };
  if (params.contentType) {
    headersToSign['content-type'] = params.contentType;
  }

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headersToSign[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalUri = urlObj.pathname
    .split('/')
    .map((seg) => encodeURIComponent(decodeURIComponent(seg)))
    .join('/');

  const canonicalRequest = [
    params.method,
    canonicalUri || '/',
    urlObj.search ? urlObj.search.slice(1) : '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, await sha256Hex(canonicalRequest)].join('\n');

  const kDate = await hmacSha256Raw(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256Raw(kDate, params.region);
  const kService = await hmacSha256Raw(kRegion, 's3');
  const kSigning = await hmacSha256Raw(kService, 'aws4_request');
  const signature = toHex(await hmacSha256Raw(kSigning, stringToSign));

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const outHeaders: Record<string, string> = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: authorization
  };
  if (params.contentType) outHeaders['Content-Type'] = params.contentType;

  return { url: urlObj.toString(), headers: outHeaders };
}

function buildS3ObjectUrl(env: WorkerEnv, storageKey: string): string {
  const bucket = env.S3_BUCKET!.trim();
  const region = (env.S3_REGION || 'auto').trim();
  const endpoint = env.S3_ENDPOINT?.trim()?.replace(/\/+$/, '');
  const cleanKey = storageKey.replace(/^\/+/, '');
  if (endpoint) {
    return `${endpoint}/${bucket}/${cleanKey}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${cleanKey}`;
}

export async function saveUploadedMedia(
  env: WorkerEnv,
  sql: SqlDriver,
  params: {
    userId: string;
    category: MediaCategory;
    originalName: string;
    mimeType: string;
    bytes: Uint8Array;
  },
  fetcher: typeof fetch = fetch
): Promise<StoredMediaResult> {
  const { userId, category, originalName, mimeType, bytes } = params;
  const ext = getFileExtension(originalName, category);
  const fileId = `${category}-${Date.now()}-${randomHex(6)}`;
  const storageKey = `${category}/${fileId}${ext}`;

  const buildPublicOrProtectedUrl = (provider: 'r2' | 's3' | 'postgres') => {
    if (category === 'kyc') return `/api/super-admin/kyc/document/${fileId}`;
    if (category === 'evidence') return `/api/ai/evidence/${fileId}`;
    if (category === 'document') return `/api/super-admin/documents/${fileId}/download`;
    if (category === 'agreement-template') return `/api/super-admin/agreements/templates/${fileId}/download`;
    if (category === 'signed-agreement') return `/api/super-admin/agreements/signed/${fileId}/file`;
    if (provider === 's3' && env.S3_PUBLIC_URL?.trim()) {
      return `${env.S3_PUBLIC_URL.trim().replace(/\/+$/, '')}/${storageKey}`;
    }
    return `/api/media/${fileId}`;
  };

  // 1. Cloudflare R2 Binding (zero-egress object storage when configured)
  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(storageKey, bytes, {
      httpMetadata: { contentType: mimeType }
    });
    await dbInsertUploadedFile(sql, {
      id: fileId,
      userId,
      category,
      originalName,
      mimeType,
      sizeBytes: bytes.byteLength,
      storageProvider: 'r2',
      storageKey,
      fileBytes: null
    });
    return {
      id: fileId,
      fileUrl: buildPublicOrProtectedUrl('r2'),
      fileName: originalName,
      size: bytes.byteLength,
      mimeType,
      storageProvider: 'r2'
    };
  }

  // 2. External S3-compatible object storage (SigV4 fetch)
  if (env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) {
    const signed = await signAwsS3Request({
      method: 'PUT',
      endpointUrl: buildS3ObjectUrl(env, storageKey),
      region: (env.S3_REGION || 'auto').trim(),
      accessKeyId: env.S3_ACCESS_KEY_ID.trim(),
      secretAccessKey: env.S3_SECRET_ACCESS_KEY.trim(),
      payloadBytes: bytes,
      contentType: mimeType
    });
    const putRes = await fetcher(signed.url, {
      method: 'PUT',
      headers: signed.headers,
      body: bytes as any
    });
    if (!putRes.ok) {
      const errText = await putRes.text().catch(() => '');
      throw new Error(`Object storage upload failed (${putRes.status}): ${errText.slice(0, 120)}`);
    }
    await dbInsertUploadedFile(sql, {
      id: fileId,
      userId,
      category,
      originalName,
      mimeType,
      sizeBytes: bytes.byteLength,
      storageProvider: 's3',
      storageKey,
      fileBytes: null
    });
    return {
      id: fileId,
      fileUrl: buildPublicOrProtectedUrl('s3'),
      fileName: originalName,
      size: bytes.byteLength,
      mimeType,
      storageProvider: 's3'
    };
  }

  // 3. Neon PostgreSQL Persistent BYTEA fallback (capped safely for Workers memory/HTTP payload limits)
  if (bytes.byteLength > 25 * 1024 * 1024) {
    throw new Error(
      'File exceeds 25MB PostgreSQL inline storage threshold. Please configure R2 (MEDIA_BUCKET) or external S3 storage.'
    );
  }

  await dbInsertUploadedFile(sql, {
    id: fileId,
    userId,
    category,
    originalName,
    mimeType,
    sizeBytes: bytes.byteLength,
    storageProvider: 'postgres',
    storageKey,
    fileBytes: bytes
  });

  return {
    id: fileId,
    fileUrl: buildPublicOrProtectedUrl('postgres'),
    fileName: originalName,
    size: bytes.byteLength,
    mimeType,
    storageProvider: 'postgres'
  };
}

export async function getStoredMedia(
  env: WorkerEnv,
  sql: SqlDriver,
  fileId: string,
  fetcher: typeof fetch = fetch
): Promise<{ userId: string; bytes: Uint8Array; mimeType: string; originalName: string; category: string } | null> {
  const row = await dbGetUploadedFile(sql, fileId);
  if (!row) return null;

  if (row.storageProvider === 'r2' && env.MEDIA_BUCKET) {
    const obj = await env.MEDIA_BUCKET.get(row.storageKey);
    if (!obj) return null;
    return {
      userId: row.userId,
      bytes: new Uint8Array(await obj.arrayBuffer()),
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }

  if (row.storageProvider === 's3' && env.S3_BUCKET?.trim() && env.S3_ACCESS_KEY_ID?.trim() && env.S3_SECRET_ACCESS_KEY?.trim()) {
    const signed = await signAwsS3Request({
      method: 'GET',
      endpointUrl: buildS3ObjectUrl(env, row.storageKey),
      region: (env.S3_REGION || 'auto').trim(),
      accessKeyId: env.S3_ACCESS_KEY_ID.trim(),
      secretAccessKey: env.S3_SECRET_ACCESS_KEY.trim()
    });
    const getRes = await fetcher(signed.url, { method: 'GET', headers: signed.headers });
    if (!getRes.ok) return null;
    return {
      userId: row.userId,
      bytes: new Uint8Array(await getRes.arrayBuffer()),
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }

  if (row.fileBytes && row.fileBytes.byteLength > 0) {
    return {
      userId: row.userId,
      bytes: row.fileBytes,
      mimeType: row.mimeType,
      originalName: row.originalName,
      category: row.category
    };
  }

  return null;
}

export async function deleteStoredMedia(
  env: WorkerEnv,
  sql: SqlDriver,
  fileId: string,
  fetcher: typeof fetch = fetch
): Promise<void> {
  const row = await dbGetUploadedFile(sql, fileId);
  if (!row) return;

  try {
    if (row.storageProvider === 'r2' && env.MEDIA_BUCKET && typeof env.MEDIA_BUCKET.delete === 'function') {
      await env.MEDIA_BUCKET.delete(row.storageKey);
    } else if (
      row.storageProvider === 's3' &&
      env.S3_BUCKET?.trim() &&
      env.S3_ACCESS_KEY_ID?.trim() &&
      env.S3_SECRET_ACCESS_KEY?.trim()
    ) {
      const signed = await signAwsS3Request({
        method: 'DELETE',
        endpointUrl: buildS3ObjectUrl(env, row.storageKey),
        region: (env.S3_REGION || 'auto').trim(),
        accessKeyId: env.S3_ACCESS_KEY_ID.trim(),
        secretAccessKey: env.S3_SECRET_ACCESS_KEY.trim()
      });
      await fetcher(signed.url, { method: 'DELETE', headers: signed.headers }).catch(() => null);
    }
  } catch {
    // Best-effort remote blob cleanup; DB row deletion proceeds safely
  }

  await dbDeleteUploadedFile(sql, fileId);
}

