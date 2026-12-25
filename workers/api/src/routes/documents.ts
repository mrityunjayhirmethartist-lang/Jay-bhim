import { Hono } from 'hono';
import { AppHonoEnv, DocumentVisibility, PlatformDocumentRecord } from '../types';
import {
  dbDeletePlatformDocument,
  dbGetPlatformDocumentById,
  dbIncrementDocumentDownloadCount,
  dbInsertPlatformDocument,
  dbListPlatformDocuments,
  dbSaveAuditLog,
  dbUpdatePlatformDocument
} from '../db/neon';
import { randomHex } from '../lib/crypto';
import { parseJsonBody } from '../lib/requestBody';
import { deleteStoredMedia, getStoredMedia, saveUploadedMedia } from '../lib/storage';
import {
  DOCUMENT_CATEGORIES,
  generateSpreadsheetPreview,
  isSpreadsheetExtension,
  sanitizeDownloadFilename,
  validateDocumentFile
} from '../lib/spreadsheet';
import { getAuthenticatedUser, requireApprovedArtist, requireSuperAdmin } from '../middleware/auth';

export const documentRoutes = new Hono<AppHonoEnv>();

function normalizeVisibility(raw: unknown): DocumentVisibility {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'published') return 'published';
  if (v === 'private') return 'private';
  return 'draft';
}

function normalizeCategory(raw: unknown): string {
  const v = String(raw || '').trim();
  if (!v) return 'General';
  if (DOCUMENT_CATEGORIES.includes(v as any)) return v;
  return v.slice(0, 60);
}

function serializeDocumentForArtist(doc: PlatformDocumentRecord) {
  return {
    id: doc.id,
    title: doc.title,
    description: doc.description,
    category: doc.category,
    originalName: doc.originalName,
    extension: doc.extension,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    version: doc.version,
    isSpreadsheet: isSpreadsheetExtension(doc.extension),
    publishedAt: doc.publishedAt || doc.updatedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

function serializeDocumentForAdmin(doc: PlatformDocumentRecord) {
  return {
    ...doc,
    isSpreadsheet: isSpreadsheetExtension(doc.extension),
    canPreviewInline: doc.extension === '.csv' || doc.extension === '.xlsx'
  };
}

// ==================== SUPER ADMIN DOCUMENT MANAGEMENT ====================

documentRoutes.get('/api/super-admin/documents', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const visibilityFilter = String(c.req.query('visibility') || 'all').trim().toLowerCase();
  const categoryFilter = String(c.req.query('category') || 'all').trim().toLowerCase();
  const typeFilter = String(c.req.query('type') || 'all').trim().toLowerCase();

  const all = await dbListPlatformDocuments(sql);
  const filtered = all.filter((doc) => {
    if (visibilityFilter !== 'all' && doc.visibility !== visibilityFilter) return false;
    if (categoryFilter !== 'all' && doc.category.toLowerCase() !== categoryFilter) return false;
    if (typeFilter === 'spreadsheet' && !isSpreadsheetExtension(doc.extension)) return false;
    if (typeFilter === 'document' && isSpreadsheetExtension(doc.extension)) return false;
    if (
      q &&
      !doc.title.toLowerCase().includes(q) &&
      !doc.description.toLowerCase().includes(q) &&
      !doc.originalName.toLowerCase().includes(q) &&
      !doc.category.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const stats = {
    total: all.length,
    published: all.filter((d) => d.visibility === 'published' && d.isPublished).length,
    drafts: all.filter((d) => d.visibility !== 'published' || !d.isPublished).length,
    spreadsheets: all.filter((d) => isSpreadsheetExtension(d.extension)).length,
    totalDownloads: all.reduce((sum, d) => sum + (d.downloadCount || 0), 0),
    totalSizeBytes: all.reduce((sum, d) => sum + (d.sizeBytes || 0), 0)
  };

  return c.json({
    success: true,
    documents: filtered.map(serializeDocumentForAdmin),
    stats,
    categories: DOCUMENT_CATEGORIES
  });
});

documentRoutes.post('/api/super-admin/documents', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('document')) as unknown;
  const file =
    rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function'
      ? (rawFile as File)
      : null;

  if (!file) {
    return c.json({ error: 'Please select a file to upload (PDF, XLSX, XLS, CSV, DOCX, or DOC).' }, 400);
  }

  const title = String(formData?.get('title') || '').trim();
  const description = String(formData?.get('description') || '').trim().slice(0, 1200);
  const category = normalizeCategory(formData?.get('category'));
  const visibility = normalizeVisibility(formData?.get('visibility'));

  if (!title || title.length < 2) {
    return c.json({ error: 'Document title is required (minimum 2 characters).' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateDocumentFile({
    fileName: file.name || 'document',
    mimeType: file.type || '',
    bytes
  });
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }

  const sql = c.get('sql');
  const stored = await saveUploadedMedia(
    c.env,
    sql,
    {
      userId: admin.id,
      category: 'document',
      originalName: validation.safeName,
      mimeType: validation.canonicalMime,
      bytes
    },
    c.get('fetcher')
  );

  const nowIso = new Date().toISOString();
  const doc: PlatformDocumentRecord = {
    id: `doc_${Date.now()}_${randomHex(4)}`,
    title: title.slice(0, 180),
    description,
    category,
    fileId: stored.id,
    originalName: validation.safeName,
    extension: validation.extension,
    mimeType: validation.canonicalMime,
    sizeBytes: bytes.byteLength,
    storageProvider: stored.storageProvider,
    visibility,
    isPublished: visibility === 'published',
    version: 1,
    downloadCount: 0,
    uploadedById: admin.id,
    uploadedByEmail: admin.email,
    publishedAt: visibility === 'published' ? nowIso : null,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  await dbInsertPlatformDocument(sql, doc);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: admin.role,
    action: 'DOCUMENT_UPLOADED',
    entityType: 'PlatformDocument',
    entityId: doc.id,
    details: `Uploaded "${doc.title}" (${doc.originalName}, ${doc.sizeBytes} bytes, visibility: ${doc.visibility}).`,
    timestamp: nowIso
  });

  return c.json({ success: true, document: serializeDocumentForAdmin(doc) }, 201);
});

documentRoutes.patch('/api/super-admin/documents/:id', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetPlatformDocumentById(sql, c.req.param('id'));
  if (!existing) return c.json({ error: 'Document not found.' }, 404);

  const body = await parseJsonBody<{
    title?: string;
    description?: string;
    category?: string;
    visibility?: string;
    isPublished?: boolean;
  }>(c);

  const nowIso = new Date().toISOString();
  let nextVisibility = existing.visibility;
  if (typeof body.visibility === 'string') {
    nextVisibility = normalizeVisibility(body.visibility);
  } else if (typeof body.isPublished === 'boolean') {
    nextVisibility = body.isPublished ? 'published' : 'draft';
  }
  const nextIsPublished = nextVisibility === 'published';

  const updated: PlatformDocumentRecord = {
    ...existing,
    title: typeof body.title === 'string' && body.title.trim().length >= 2 ? body.title.trim().slice(0, 180) : existing.title,
    description: typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : existing.description,
    category: typeof body.category === 'string' ? normalizeCategory(body.category) : existing.category,
    visibility: nextVisibility,
    isPublished: nextIsPublished,
    publishedAt: nextIsPublished ? existing.publishedAt || nowIso : null,
    updatedAt: nowIso
  };

  await dbUpdatePlatformDocument(sql, updated);
  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: admin.role,
    action: nextIsPublished !== existing.isPublished ? (nextIsPublished ? 'DOCUMENT_PUBLISHED' : 'DOCUMENT_UNPUBLISHED') : 'DOCUMENT_UPDATED',
    entityType: 'PlatformDocument',
    entityId: updated.id,
    details: `Updated "${updated.title}" (visibility: ${updated.visibility}).`,
    timestamp: nowIso
  });

  return c.json({ success: true, document: serializeDocumentForAdmin(updated) });
});

documentRoutes.put('/api/super-admin/documents/:id/replace', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetPlatformDocumentById(sql, c.req.param('id'));
  if (!existing) return c.json({ error: 'Document not found.' }, 404);

  const formData = await c.req.raw.formData().catch(() => null);
  const rawFile = (formData?.get('file') || formData?.get('document')) as unknown;
  const file =
    rawFile && typeof rawFile !== 'string' && typeof (rawFile as File).arrayBuffer === 'function'
      ? (rawFile as File)
      : null;

  if (!file) {
    return c.json({ error: 'Please select a replacement file to upload.' }, 400);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const validation = validateDocumentFile({
    fileName: file.name || existing.originalName,
    mimeType: file.type || '',
    bytes
  });
  if (!validation.ok) {
    return c.json({ error: validation.error }, 400);
  }

  const oldFileId = existing.fileId;
  const stored = await saveUploadedMedia(
    c.env,
    sql,
    {
      userId: admin.id,
      category: 'document',
      originalName: validation.safeName,
      mimeType: validation.canonicalMime,
      bytes
    },
    c.get('fetcher')
  );

  const nowIso = new Date().toISOString();
  const updated: PlatformDocumentRecord = {
    ...existing,
    fileId: stored.id,
    originalName: validation.safeName,
    extension: validation.extension,
    mimeType: validation.canonicalMime,
    sizeBytes: bytes.byteLength,
    storageProvider: stored.storageProvider,
    version: (existing.version || 1) + 1,
    updatedAt: nowIso
  };

  await dbUpdatePlatformDocument(sql, updated);
  await deleteStoredMedia(c.env, sql, oldFileId, c.get('fetcher'));

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: admin.role,
    action: 'DOCUMENT_REPLACED',
    entityType: 'PlatformDocument',
    entityId: updated.id,
    details: `Replaced file for "${updated.title}" with ${updated.originalName} (v${updated.version}).`,
    timestamp: nowIso
  });

  return c.json({ success: true, document: serializeDocumentForAdmin(updated) });
});

documentRoutes.delete('/api/super-admin/documents/:id', requireSuperAdmin, async (c) => {
  const admin = await getAuthenticatedUser(c);
  if (!admin) return c.json({ error: 'Super Admin authentication required.' }, 401);

  const sql = c.get('sql');
  const existing = await dbGetPlatformDocumentById(sql, c.req.param('id'));
  if (!existing) return c.json({ error: 'Document not found.' }, 404);

  await dbDeletePlatformDocument(sql, existing.id);
  await deleteStoredMedia(c.env, sql, existing.fileId, c.get('fetcher'));

  await dbSaveAuditLog(sql, {
    id: 'aud_' + Date.now() + '_' + randomHex(2),
    actorEmail: admin.email,
    actorRole: admin.role,
    action: 'DOCUMENT_DELETED',
    entityType: 'PlatformDocument',
    entityId: existing.id,
    details: `Deleted "${existing.title}" (${existing.originalName}).`,
    timestamp: new Date().toISOString()
  });

  return c.json({ success: true, message: 'Document permanently removed.' });
});

documentRoutes.get('/api/super-admin/documents/:id/download', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const idOrFileId = c.req.param('id');
  const doc = await dbGetPlatformDocumentById(sql, idOrFileId);
  if (!doc) return c.json({ error: 'Document not found.' }, 404);

  const stored = await getStoredMedia(c.env, sql, doc.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Stored document file is unavailable.' }, 404);

  const safeFileName = sanitizeDownloadFilename(doc.originalName);
  return new Response(stored.bytes as any, {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safeFileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store, private'
    }
  });
});

documentRoutes.get('/api/super-admin/documents/:id/preview', requireSuperAdmin, async (c) => {
  const sql = c.get('sql');
  const doc = await dbGetPlatformDocumentById(sql, c.req.param('id'));
  if (!doc) return c.json({ error: 'Document not found.' }, 404);

  const stored = await getStoredMedia(c.env, sql, doc.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Stored document file is unavailable.' }, 404);

  const sheet = c.req.query('sheet') || undefined;
  const preview = await generateSpreadsheetPreview(stored.bytes, doc.extension, sheet);
  return c.json({
    success: true,
    document: serializeDocumentForAdmin(doc),
    preview
  });
});

// ==================== ARTIST DOCUMENTS & RESOURCES (READ-ONLY, PUBLISHED ONLY) ====================

documentRoutes.get('/api/dashboard/documents', requireApprovedArtist, async (c) => {
  const sql = c.get('sql');
  const q = String(c.req.query('q') || '').trim().toLowerCase();
  const categoryFilter = String(c.req.query('category') || 'all').trim().toLowerCase();
  const typeFilter = String(c.req.query('type') || 'all').trim().toLowerCase();

  const publishedDocs = await dbListPlatformDocuments(sql, { publishedOnly: true });
  const filtered = publishedDocs.filter((doc) => {
    if (categoryFilter !== 'all' && doc.category.toLowerCase() !== categoryFilter) return false;
    if (typeFilter === 'spreadsheet' && !isSpreadsheetExtension(doc.extension)) return false;
    if (typeFilter === 'document' && isSpreadsheetExtension(doc.extension)) return false;
    if (
      q &&
      !doc.title.toLowerCase().includes(q) &&
      !doc.description.toLowerCase().includes(q) &&
      !doc.originalName.toLowerCase().includes(q) &&
      !doc.category.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return c.json({
    success: true,
    documents: filtered.map(serializeDocumentForArtist),
    categories: DOCUMENT_CATEGORIES
  });
});

documentRoutes.get('/api/dashboard/documents/:id/download', requireApprovedArtist, async (c) => {
  const sql = c.get('sql');
  const doc = await dbGetPlatformDocumentById(sql, c.req.param('id'));
  // Return 404 for unpublished/private documents so their existence is never disclosed to artists
  if (!doc || doc.visibility !== 'published' || !doc.isPublished) {
    return c.json({ error: 'Document not found or not available for download.' }, 404);
  }

  const stored = await getStoredMedia(c.env, sql, doc.fileId, c.get('fetcher'));
  if (!stored) return c.json({ error: 'Stored document file is temporarily unavailable.' }, 404);

  await dbIncrementDocumentDownloadCount(sql, doc.id).catch(() => null);

  const safeFileName = sanitizeDownloadFilename(doc.originalName);
  return new Response(stored.bytes as any, {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safeFileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store, private'
    }
  });
});
