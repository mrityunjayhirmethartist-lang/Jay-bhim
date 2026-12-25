import crypto from 'crypto';
import type express from 'express';
import multer from 'multer';
import { getDbPool, isDatabaseEnabled } from './db';
import {
  DOCUMENT_CATEGORIES,
  MAX_DOCUMENT_SIZE_BYTES,
  generateSpreadsheetPreview,
  isSpreadsheetExtension,
  sanitizeDownloadFilename,
  validateDocumentFile
} from '../workers/api/src/lib/spreadsheet';

export type DocumentVisibility = 'published' | 'draft' | 'private';

export interface PlatformDocumentRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  fileId: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  visibility: DocumentVisibility;
  isPublished: boolean;
  version: number;
  downloadCount: number;
  uploadedById: string;
  uploadedByEmail: string;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface DocumentDeps {
  getAuthenticatedUser: (req: express.Request) => any;
  requireApprovedArtist: express.RequestHandler;
  requireSuperAdmin: express.RequestHandler;
  recordAuditLog: (
    actorEmail: string,
    actorRole: string,
    action: string,
    entityType: string,
    entityId: string,
    details: string
  ) => Promise<void>;
}

const memDocs = new Map<string, PlatformDocumentRecord>();
const memFiles = new Map<string, { bytes: Buffer; mimeType: string; originalName: string }>();

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES }
});

function normalizeVisibility(raw: unknown): DocumentVisibility {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'published') return 'published';
  if (v === 'private') return 'private';
  return 'draft';
}

function normalizeCategory(raw: unknown): string {
  const v = String(raw || '').trim();
  if (!v) return 'General';
  return (DOCUMENT_CATEGORIES.includes(v as any) ? v : v.slice(0, 60));
}

function mapRow(r: any): PlatformDocumentRecord {
  const vis = normalizeVisibility(r.visibility);
  return {
    id: String(r.id),
    title: String(r.title || ''),
    description: String(r.description || ''),
    category: String(r.category || 'General'),
    fileId: String(r.file_id),
    originalName: String(r.original_name),
    extension: String(r.extension).toLowerCase(),
    mimeType: String(r.mime_type || 'application/octet-stream'),
    sizeBytes: Number(r.size_bytes || 0),
    storageProvider: String(r.storage_provider || 'postgres'),
    visibility: vis,
    isPublished: Boolean(r.is_published) && vis === 'published',
    version: Number(r.version || 1),
    downloadCount: Number(r.download_count || 0),
    uploadedById: String(r.uploaded_by_id || ''),
    uploadedByEmail: String(r.uploaded_by_email || ''),
    publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
  };
}

function serializeForAdmin(doc: PlatformDocumentRecord) {
  return {
    ...doc,
    isSpreadsheet: isSpreadsheetExtension(doc.extension),
    canPreviewInline: doc.extension === '.csv' || doc.extension === '.xlsx'
  };
}

function serializeForArtist(doc: PlatformDocumentRecord) {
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

async function listDocs(publishedOnly = false): Promise<PlatformDocumentRecord[]> {
  if (isDatabaseEnabled()) {
    const pool = getDbPool();
    const res = publishedOnly
      ? await pool.query(
          `SELECT * FROM platform_documents
           WHERE visibility = 'published' AND is_published = true
           ORDER BY COALESCE(published_at, updated_at, created_at) DESC`
        )
      : await pool.query(`SELECT * FROM platform_documents ORDER BY updated_at DESC, created_at DESC`);
    return res.rows.map(mapRow);
  }
  const all = Array.from(memDocs.values());
  const filtered = publishedOnly ? all.filter((d) => d.visibility === 'published' && d.isPublished) : all;
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function getDocById(id: string): Promise<PlatformDocumentRecord | null> {
  if (isDatabaseEnabled()) {
    const res = await getDbPool().query(`SELECT * FROM platform_documents WHERE id = $1 LIMIT 1`, [id]);
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }
  return memDocs.get(id) || null;
}

async function saveFile(params: {
  userId: string;
  originalName: string;
  mimeType: string;
  bytes: Buffer;
  extension: string;
}): Promise<{ fileId: string; storageProvider: string }> {
  const fileId = `document-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  if (isDatabaseEnabled()) {
    const storageKey = `document/${fileId}${params.extension}`;
    await getDbPool().query(
      `INSERT INTO uploaded_files (id, user_id, category, original_name, mime_type, size_bytes, storage_provider, storage_key, file_bytes)
       VALUES ($1,$2,'document',$3,$4,$5,'postgres',$6,$7)`,
      [fileId, params.userId, params.originalName, params.mimeType, params.bytes.length, storageKey, params.bytes]
    );
    return { fileId, storageProvider: 'postgres' };
  }
  memFiles.set(fileId, { bytes: params.bytes, mimeType: params.mimeType, originalName: params.originalName });
  return { fileId, storageProvider: 'memory' };
}

async function readFile(fileId: string): Promise<Buffer | null> {
  if (isDatabaseEnabled()) {
    const res = await getDbPool().query(`SELECT file_bytes FROM uploaded_files WHERE id = $1 LIMIT 1`, [fileId]);
    const raw = res.rows[0]?.file_bytes;
    if (!raw) return null;
    return Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  }
  return memFiles.get(fileId)?.bytes || null;
}

async function deleteFile(fileId: string): Promise<void> {
  if (isDatabaseEnabled()) {
    await getDbPool().query(`DELETE FROM uploaded_files WHERE id = $1`, [fileId]);
  }
  memFiles.delete(fileId);
}

export function registerDocumentRoutes(app: express.Express, deps: DocumentDeps) {
  const { getAuthenticatedUser, requireApprovedArtist, requireSuperAdmin, recordAuditLog } = deps;

  app.get('/api/super-admin/documents', requireSuperAdmin, async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const visibilityFilter = String(req.query.visibility || 'all').trim().toLowerCase();
      const categoryFilter = String(req.query.category || 'all').trim().toLowerCase();
      const typeFilter = String(req.query.type || 'all').trim().toLowerCase();

      const all = await listDocs(false);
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

      return res.json({
        success: true,
        documents: filtered.map(serializeForAdmin),
        stats,
        categories: DOCUMENT_CATEGORIES
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load documents.' });
    }
  });

  app.post('/api/super-admin/documents', requireSuperAdmin, docUpload.single('file'), async (req, res) => {
    try {
      const admin = getAuthenticatedUser(req);
      if (!admin) return res.status(401).json({ error: 'Super Admin authentication required.' });
      if (!req.file) {
        return res.status(400).json({ error: 'Please select a file to upload (PDF, XLSX, XLS, CSV, DOCX, or DOC).' });
      }
      const title = String(req.body?.title || '').trim();
      const description = String(req.body?.description || '').trim().slice(0, 1200);
      const category = normalizeCategory(req.body?.category);
      const visibility = normalizeVisibility(req.body?.visibility);
      if (!title || title.length < 2) {
        return res.status(400).json({ error: 'Document title is required (minimum 2 characters).' });
      }

      const validation = validateDocumentFile({
        fileName: req.file.originalname || 'document',
        mimeType: req.file.mimetype || '',
        bytes: new Uint8Array(req.file.buffer)
      });
      if (!validation.ok) return res.status(400).json({ error: validation.error });

      const stored = await saveFile({
        userId: admin.id,
        originalName: validation.safeName,
        mimeType: validation.canonicalMime,
        bytes: req.file.buffer,
        extension: validation.extension
      });

      const nowIso = new Date().toISOString();
      const doc: PlatformDocumentRecord = {
        id: `doc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
        title: title.slice(0, 180),
        description,
        category,
        fileId: stored.fileId,
        originalName: validation.safeName,
        extension: validation.extension,
        mimeType: validation.canonicalMime,
        sizeBytes: req.file.buffer.length,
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

      if (isDatabaseEnabled()) {
        await getDbPool().query(
          `INSERT INTO platform_documents (
             id, title, description, category, file_id, original_name, extension, mime_type,
             size_bytes, storage_provider, visibility, is_published, version, download_count,
             uploaded_by_id, uploaded_by_email, published_at, created_at, updated_at
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
          [
            doc.id,
            doc.title,
            doc.description,
            doc.category,
            doc.fileId,
            doc.originalName,
            doc.extension,
            doc.mimeType,
            doc.sizeBytes,
            doc.storageProvider,
            doc.visibility,
            doc.isPublished,
            doc.version,
            doc.downloadCount,
            doc.uploadedById,
            doc.uploadedByEmail,
            doc.publishedAt || null,
            doc.createdAt,
            doc.updatedAt
          ]
        );
      } else {
        memDocs.set(doc.id, doc);
      }

      await recordAuditLog(
        admin.email,
        admin.role,
        'DOCUMENT_UPLOADED',
        'PlatformDocument',
        doc.id,
        `Uploaded "${doc.title}" (${doc.originalName}, visibility: ${doc.visibility}).`
      );
      return res.status(201).json({ success: true, document: serializeForAdmin(doc) });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Document upload failed.' });
    }
  });

  app.patch('/api/super-admin/documents/:id', requireSuperAdmin, async (req, res) => {
    try {
      const admin = getAuthenticatedUser(req);
      if (!admin) return res.status(401).json({ error: 'Super Admin authentication required.' });
      const existing = await getDocById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });

      const nowIso = new Date().toISOString();
      let nextVisibility = existing.visibility;
      if (typeof req.body?.visibility === 'string') {
        nextVisibility = normalizeVisibility(req.body.visibility);
      } else if (typeof req.body?.isPublished === 'boolean') {
        nextVisibility = req.body.isPublished ? 'published' : 'draft';
      }
      const nextIsPublished = nextVisibility === 'published';

      const updated: PlatformDocumentRecord = {
        ...existing,
        title: typeof req.body?.title === 'string' && req.body.title.trim().length >= 2 ? req.body.title.trim().slice(0, 180) : existing.title,
        description: typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1200) : existing.description,
        category: typeof req.body?.category === 'string' ? normalizeCategory(req.body.category) : existing.category,
        visibility: nextVisibility,
        isPublished: nextIsPublished,
        publishedAt: nextIsPublished ? existing.publishedAt || nowIso : null,
        updatedAt: nowIso
      };

      if (isDatabaseEnabled()) {
        await getDbPool().query(
          `UPDATE platform_documents
           SET title=$2, description=$3, category=$4, visibility=$5, is_published=$6, published_at=$7, updated_at=$8
           WHERE id=$1`,
          [updated.id, updated.title, updated.description, updated.category, updated.visibility, updated.isPublished, updated.publishedAt || null, updated.updatedAt]
        );
      } else {
        memDocs.set(updated.id, updated);
      }

      await recordAuditLog(
        admin.email,
        admin.role,
        nextIsPublished !== existing.isPublished ? (nextIsPublished ? 'DOCUMENT_PUBLISHED' : 'DOCUMENT_UNPUBLISHED') : 'DOCUMENT_UPDATED',
        'PlatformDocument',
        updated.id,
        `Updated "${updated.title}" (visibility: ${updated.visibility}).`
      );
      return res.json({ success: true, document: serializeForAdmin(updated) });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update document.' });
    }
  });

  app.put('/api/super-admin/documents/:id/replace', requireSuperAdmin, docUpload.single('file'), async (req, res) => {
    try {
      const admin = getAuthenticatedUser(req);
      if (!admin) return res.status(401).json({ error: 'Super Admin authentication required.' });
      const existing = await getDocById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });
      if (!req.file) return res.status(400).json({ error: 'Please select a replacement file.' });

      const validation = validateDocumentFile({
        fileName: req.file.originalname || existing.originalName,
        mimeType: req.file.mimetype || '',
        bytes: new Uint8Array(req.file.buffer)
      });
      if (!validation.ok) return res.status(400).json({ error: validation.error });

      const oldFileId = existing.fileId;
      const stored = await saveFile({
        userId: admin.id,
        originalName: validation.safeName,
        mimeType: validation.canonicalMime,
        bytes: req.file.buffer,
        extension: validation.extension
      });

      const nowIso = new Date().toISOString();
      const updated: PlatformDocumentRecord = {
        ...existing,
        fileId: stored.fileId,
        originalName: validation.safeName,
        extension: validation.extension,
        mimeType: validation.canonicalMime,
        sizeBytes: req.file.buffer.length,
        storageProvider: stored.storageProvider,
        version: (existing.version || 1) + 1,
        updatedAt: nowIso
      };

      if (isDatabaseEnabled()) {
        await getDbPool().query(
          `UPDATE platform_documents
           SET file_id=$2, original_name=$3, extension=$4, mime_type=$5, size_bytes=$6, storage_provider=$7, version=$8, updated_at=$9
           WHERE id=$1`,
          [updated.id, updated.fileId, updated.originalName, updated.extension, updated.mimeType, updated.sizeBytes, updated.storageProvider, updated.version, updated.updatedAt]
        );
      } else {
        memDocs.set(updated.id, updated);
      }
      await deleteFile(oldFileId);

      await recordAuditLog(
        admin.email,
        admin.role,
        'DOCUMENT_REPLACED',
        'PlatformDocument',
        updated.id,
        `Replaced "${updated.title}" with ${updated.originalName} (v${updated.version}).`
      );
      return res.json({ success: true, document: serializeForAdmin(updated) });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to replace document.' });
    }
  });

  app.delete('/api/super-admin/documents/:id', requireSuperAdmin, async (req, res) => {
    try {
      const admin = getAuthenticatedUser(req);
      if (!admin) return res.status(401).json({ error: 'Super Admin authentication required.' });
      const existing = await getDocById(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Document not found.' });

      if (isDatabaseEnabled()) {
        await getDbPool().query(`DELETE FROM platform_documents WHERE id = $1`, [existing.id]);
      } else {
        memDocs.delete(existing.id);
      }
      await deleteFile(existing.fileId);

      await recordAuditLog(
        admin.email,
        admin.role,
        'DOCUMENT_DELETED',
        'PlatformDocument',
        existing.id,
        `Deleted "${existing.title}" (${existing.originalName}).`
      );
      return res.json({ success: true, message: 'Document permanently removed.' });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to delete document.' });
    }
  });

  app.get('/api/super-admin/documents/:id/download', requireSuperAdmin, async (req, res) => {
    try {
      const doc = await getDocById(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Document not found.' });
      const bytes = await readFile(doc.fileId);
      if (!bytes) return res.status(404).json({ error: 'Stored document file is unavailable.' });

      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDownloadFilename(doc.originalName)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, private');
      return res.send(bytes);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Download failed.' });
    }
  });

  app.get('/api/super-admin/documents/:id/preview', requireSuperAdmin, async (req, res) => {
    try {
      const doc = await getDocById(req.params.id);
      if (!doc) return res.status(404).json({ error: 'Document not found.' });
      const bytes = await readFile(doc.fileId);
      if (!bytes) return res.status(404).json({ error: 'Stored document file is unavailable.' });
      const sheet = typeof req.query.sheet === 'string' ? req.query.sheet : undefined;
      const preview = await generateSpreadsheetPreview(new Uint8Array(bytes), doc.extension, sheet);
      return res.json({ success: true, document: serializeForAdmin(doc), preview });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Preview failed.' });
    }
  });

  app.get('/api/dashboard/documents', requireApprovedArtist, async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const categoryFilter = String(req.query.category || 'all').trim().toLowerCase();
      const typeFilter = String(req.query.type || 'all').trim().toLowerCase();

      const published = await listDocs(true);
      const filtered = published.filter((doc) => {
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

      return res.json({
        success: true,
        documents: filtered.map(serializeForArtist),
        categories: DOCUMENT_CATEGORIES
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to load documents.' });
    }
  });

  app.get('/api/dashboard/documents/:id/download', requireApprovedArtist, async (req, res) => {
    try {
      const doc = await getDocById(req.params.id);
      if (!doc || doc.visibility !== 'published' || !doc.isPublished) {
        return res.status(404).json({ error: 'Document not found or not available for download.' });
      }
      const bytes = await readFile(doc.fileId);
      if (!bytes) return res.status(404).json({ error: 'Stored document file is temporarily unavailable.' });

      if (isDatabaseEnabled()) {
        await getDbPool().query(
          `UPDATE platform_documents SET download_count = COALESCE(download_count, 0) + 1 WHERE id = $1`,
          [doc.id]
        ).catch(() => null);
      } else {
        doc.downloadCount = (doc.downloadCount || 0) + 1;
        memDocs.set(doc.id, doc);
      }

      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeDownloadFilename(doc.originalName)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store, private');
      return res.send(bytes);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Download failed.' });
    }
  });
}
