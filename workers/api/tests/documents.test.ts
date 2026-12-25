import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';
import { sha256Hex } from '../src/lib/crypto';
import { generateSpreadsheetPreview, validateDocumentFile } from '../src/lib/spreadsheet';

function createDocMockPgDriver(): SqlDriver {
  const users = new Map<string, Record<string, any>>();
  const sessions = new Map<string, Record<string, any>>();
  const uploadedFiles = new Map<string, Record<string, any>>();
  const platformDocuments = new Map<string, Record<string, any>>();
  const auditLogs: Array<Record<string, any>> = [];

  const ok = <T = Record<string, any>>(rows: T[] = [], rowCount?: number): SqlQueryResult<T> => ({
    rows,
    rowCount: rowCount ?? rows.length
  });

  return {
    async query<T = Record<string, any>>(rawSql: string, params: unknown[] = []): Promise<SqlQueryResult<T>> {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      const s = sql.toLowerCase();

      if (sql === 'SELECT 1') return ok([{ '?column?': 1 }] as any);

      if (s.startsWith('insert into users')) {
        users.set(String(params[0]), {
          id: params[0],
          email: params[1],
          full_name: params[2],
          country: params[3],
          password_hash: params[4],
          role: params[5],
          is_active: Boolean(params[6]),
          is_test_user: Boolean(params[7]),
          account_status: params[8],
          status_reason: params[9],
          selected_plan_id: params[10],
          kyc: {},
          artist_profile: {},
          artist_profile_status: params[13] || 'Approved',
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from users where id = $1')) {
        const u = users.get(String(params[0]));
        return ok(u ? [u as T] : []);
      }
      if (s.startsWith('select * from users where lower(email) = lower($1)')) {
        const target = String(params[0] || '').toLowerCase();
        const found = [...users.values()].find((u) => String(u.email).toLowerCase() === target);
        return ok(found ? [found as T] : []);
      }

      if (s.startsWith('insert into sessions')) {
        sessions.set(String(params[0]), {
          token: params[0],
          user_id: params[1],
          expires_at: Number(params[2]),
          created_at_ms: Number(params[3]),
          last_seen_at_ms: Number(params[4])
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from sessions where token = $1')) {
        const row = sessions.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }

      if (s.startsWith('insert into uploaded_files')) {
        uploadedFiles.set(String(params[0]), {
          id: params[0],
          user_id: params[1],
          category: params[2],
          original_name: params[3],
          mime_type: params[4],
          size_bytes: Number(params[5]),
          storage_provider: params[6],
          storage_key: params[7],
          file_bytes: params[8]
        });
        return ok([], 1);
      }
      if (s.startsWith('select') && s.includes('from uploaded_files where id = $1')) {
        const row = uploadedFiles.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (s.startsWith('delete from uploaded_files where id = $1')) {
        const deleted = uploadedFiles.delete(String(params[0]));
        return ok([], deleted ? 1 : 0);
      }

      if (s.startsWith('insert into platform_documents')) {
        platformDocuments.set(String(params[0]), {
          id: params[0],
          title: params[1],
          description: params[2],
          category: params[3],
          file_id: params[4],
          original_name: params[5],
          extension: params[6],
          mime_type: params[7],
          size_bytes: Number(params[8]),
          storage_provider: params[9],
          visibility: params[10],
          is_published: Boolean(params[11]),
          version: Number(params[12]),
          download_count: Number(params[13]),
          uploaded_by_id: params[14],
          uploaded_by_email: params[15],
          published_at: params[16],
          created_at: params[17],
          updated_at: params[18]
        });
        return ok([], 1);
      }
      if (s.startsWith('select') && s.includes('from platform_documents where visibility =')) {
        const rows = [...platformDocuments.values()].filter(
          (d) => d.visibility === 'published' && d.is_published
        );
        return ok(rows as T[]);
      }
      if (s.startsWith('select * from platform_documents order by')) {
        return ok([...platformDocuments.values()] as T[]);
      }
      if (s.startsWith('select') && s.includes('from platform_documents where id = $1 or file_id = $1')) {
        const needle = String(params[0]);
        const found = [...platformDocuments.values()].find(
          (d) => d.id === needle || d.file_id === needle
        );
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select') && s.includes('from platform_documents where id = $1')) {
        const found = platformDocuments.get(String(params[0]));
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('update platform_documents set download_count')) {
        const doc = platformDocuments.get(String(params[0]));
        if (doc) {
          doc.download_count = Number(doc.download_count || 0) + 1;
          return ok([{ download_count: doc.download_count } as T], 1);
        }
        return ok([], 0);
      }
      if (s.startsWith('update platform_documents set')) {
        const doc = platformDocuments.get(String(params[0]));
        if (doc) {
          doc.title = params[1];
          doc.description = params[2];
          doc.category = params[3];
          doc.file_id = params[4];
          doc.original_name = params[5];
          doc.extension = params[6];
          doc.mime_type = params[7];
          doc.size_bytes = Number(params[8]);
          doc.storage_provider = params[9];
          doc.visibility = params[10];
          doc.is_published = Boolean(params[11]);
          doc.version = Number(params[12]);
          doc.published_at = params[13];
          doc.updated_at = params[14];
          return ok([], 1);
        }
        return ok([], 0);
      }
      if (s.startsWith('delete from platform_documents where id = $1')) {
        const deleted = platformDocuments.delete(String(params[0]));
        return ok([], deleted ? 1 : 0);
      }

      if (s.startsWith('insert into audit_logs')) {
        auditLogs.push({ id: params[0], action: params[3], entity_id: params[5] });
        return ok([], 1);
      }

      return ok([]);
    }
  };
}

function makeEnv(): WorkerEnv {
  return {
    NODE_ENV: 'test',
    APP_URL: 'https://naadferry.online',
    FRONTEND_URL: 'https://naadferry.online',
    ALLOWED_ORIGINS: 'https://naadferry.online,https://admin.naadferry.online',
    SUPER_ADMIN_EMAIL: 'owner@naadferry.online',
    DATABASE_URL: 'postgresql://mock:mock@localhost/mock'
  };
}

describe('Direct document management & removed Google integrations', () => {
  it('returns 404 for removed Drive, Sheets, and Gmail routes', async () => {
    const db = createDocMockPgDriver();
    const env = makeEnv();
    const app = createApp({ sqlDriverFactory: () => db });

    for (const path of ['/api/drive/status', '/api/sheets/status', '/api/gmail/status']) {
      const res = await app.request(path, { method: 'GET' }, env);
      expect(res.status).toBe(404);
    }
  });

  it('validates file extensions and magic bytes safely', () => {
    const badExt = validateDocumentFile({
      fileName: 'payload.exe',
      mimeType: 'application/octet-stream',
      bytes: new Uint8Array([1, 2, 3, 4])
    });
    expect(badExt.ok).toBe(false);

    const fakePdf = validateDocumentFile({
      fileName: 'fake.pdf',
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('not actually a pdf')
    });
    expect(fakePdf.ok).toBe(false);

    const htmlAsCsv = validateDocumentFile({
      fileName: 'evil.csv',
      mimeType: 'text/csv',
      bytes: new TextEncoder().encode('<script>alert(1)</script>')
    });
    expect(htmlAsCsv.ok).toBe(false);

    const validCsv = validateDocumentFile({
      fileName: 'royalties.csv',
      mimeType: 'text/csv',
      bytes: new TextEncoder().encode('Track,Platform,Revenue\nSong A,Spotify,1250\n')
    });
    expect(validCsv.ok).toBe(true);

    const validPdf = validateDocumentFile({
      fileName: 'guide.pdf',
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')
    });
    expect(validPdf.ok).toBe(true);
  });

  it('parses CSV previews and returns safe fallback for legacy .xls files', async () => {
    const csvPreview = await generateSpreadsheetPreview(
      new TextEncoder().encode('Track,Streams,Amount\n"Dawn, Pt 1",1000,450.50\n'),
      '.csv'
    );
    expect(csvPreview.previewable).toBe(true);
    expect(csvPreview.headers).toEqual(['Track', 'Streams', 'Amount']);
    expect(csvPreview.rows).toEqual([['Dawn, Pt 1', '1000', '450.50']]);

    const xlsPreview = await generateSpreadsheetPreview(
      new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
      '.xls'
    );
    expect(xlsPreview.previewable).toBe(false);
    expect(xlsPreview.format).toBe('xls');
  });

  it('enforces RBAC, blocks public media exposure, hides drafts from artists, and tracks versions & downloads', async () => {
    const db = createDocMockPgDriver();
    const env = makeEnv();
    const app = createApp({ sqlDriverFactory: () => db });

    // Seed Super Admin and approved Artist
    await db.query(
      `INSERT INTO users VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      ['sa_1', 'owner@naadferry.online', 'Owner', 'IN', 'hash', 'SUPER_ADMIN', true, false, 'active', '', '', '{}', '{}', 'Approved']
    );
    await db.query(
      `INSERT INTO users VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      ['art_1', 'artist@example.com', 'Artist One', 'IN', 'hash', 'user', true, false, 'active', '', '', '{}', '{}', 'Approved']
    );

    const saRawToken = 'sa-raw-token-for-doc-test';
    const artRawToken = 'artist-raw-token-for-doc-test';
    const now = Date.now();
    await db.query(`INSERT INTO sessions VALUES ($1,$2,$3,$4,$5)`, [
      saRawToken,
      'sa_1',
      now + 3600_000,
      now,
      now
    ]);
    await db.query(`INSERT INTO sessions VALUES ($1,$2,$3,$4,$5)`, [
      artRawToken,
      'art_1',
      now + 3600_000,
      now,
      now
    ]);

    // 1. Artist cannot upload documents
    const artistForm = new FormData();
    artistForm.append('title', 'Unauthorized Doc');
    artistForm.append('file', new File(['a,b\n1,2\n'], 'unauth.csv', { type: 'text/csv' }));
    const artistUploadRes = await app.request(
      '/api/super-admin/documents',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${artRawToken}` },
        body: artistForm
      },
      env
    );
    expect(artistUploadRes.status).toBe(403);

    // 2. Super Admin uploads a DRAFT CSV document
    const saForm = new FormData();
    saForm.append('title', 'Q4 Royalty Sheet');
    saForm.append('description', 'Internal draft breakdown');
    saForm.append('category', 'Royalty Statements');
    saForm.append('visibility', 'draft');
    saForm.append('file', new File(['Track,Amount\nSong A,500\n'], 'q4_royalties.csv', { type: 'text/csv' }));
    const uploadRes = await app.request(
      '/api/super-admin/documents',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${saRawToken}` },
        body: saForm
      },
      env
    );
    expect(uploadRes.status).toBe(201);
    const uploadBody = (await uploadRes.json()) as any;
    const docId = uploadBody.document.id as string;
    const fileId = uploadBody.document.fileId as string;

    // 3. Public /api/media/:fileId strictly blocks private document file IDs
    const mediaRes = await app.request(`/api/media/${fileId}`, { method: 'GET' }, env);
    expect(mediaRes.status).toBe(403);

    // 4. Draft document is invisible to artist (list empty & 404 on download)
    const artistListDraft = await app.request(
      '/api/dashboard/documents',
      { headers: { Authorization: `Bearer ${artRawToken}` } },
      env
    );
    expect(artistListDraft.status).toBe(200);
    expect(((await artistListDraft.json()) as any).documents).toHaveLength(0);

    const artistDownloadDraft = await app.request(
      `/api/dashboard/documents/${docId}/download`,
      { headers: { Authorization: `Bearer ${artRawToken}` } },
      env
    );
    expect(artistDownloadDraft.status).toBe(404);

    // 5. Super Admin can preview spreadsheet inline
    const previewRes = await app.request(
      `/api/super-admin/documents/${docId}/preview`,
      { headers: { Authorization: `Bearer ${saRawToken}` } },
      env
    );
    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as any;
    expect(previewJson.preview.previewable).toBe(true);
    expect(previewJson.preview.headers).toEqual(['Track', 'Amount']);
    expect(previewJson.preview.rows).toEqual([['Song A', '500']]);

    // 6. Super Admin publishes document -> artist can list & download, downloadCount increments
    const pubRes = await app.request(
      `/api/super-admin/documents/${docId}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${saRawToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ visibility: 'published' })
      },
      env
    );
    expect(pubRes.status).toBe(200);

    const artistListPub = await app.request(
      '/api/dashboard/documents',
      { headers: { Authorization: `Bearer ${artRawToken}` } },
      env
    );
    expect(((await artistListPub.json()) as any).documents).toHaveLength(1);

    const artistDownloadPub = await app.request(
      `/api/dashboard/documents/${docId}/download`,
      { headers: { Authorization: `Bearer ${artRawToken}` } },
      env
    );
    expect(artistDownloadPub.status).toBe(200);
    expect(artistDownloadPub.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(artistDownloadPub.headers.get('Cache-Control')).toContain('no-store');
    expect(await artistDownloadPub.text()).toContain('Song A,500');

    // 7. Replace file increments version to v2
    const replaceForm = new FormData();
    replaceForm.append(
      'file',
      new File(['%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'], 'q4_royalties_v2.pdf', { type: 'application/pdf' })
    );
    const replaceRes = await app.request(
      `/api/super-admin/documents/${docId}/replace`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${saRawToken}` },
        body: replaceForm
      },
      env
    );
    expect(replaceRes.status).toBe(200);
    const replaceJson = (await replaceRes.json()) as any;
    expect(replaceJson.document.version).toBe(2);
    expect(replaceJson.document.downloadCount).toBe(1);

    // 8. Delete removes document
    const delRes = await app.request(
      `/api/super-admin/documents/${docId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${saRawToken}` }
      },
      env
    );
    expect(delRes.status).toBe(200);
    const afterList = (await (
      await app.request(
        '/api/dashboard/documents',
        { headers: { Authorization: `Bearer ${artRawToken}` } },
        env
      )
    ).json()) as any;
    expect(afterList.documents).toHaveLength(0);
  });
});
