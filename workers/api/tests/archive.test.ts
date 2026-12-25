import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { hashPassword, sha256Hex } from '../src/lib/crypto';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';

function makeMockDb() {
  const users = new Map<string, any>();
  const sessions = new Map<string, any>();
  const oauthStates = new Map<string, any>();
  const dashboards = new Map<string, any>();
  const uploadedFiles = new Map<string, any>();
  const driveConnections = new Map<string, any>();
  const driveFolders = new Map<string, any>();
  const driveFiles = new Map<string, any>();
  const driveLogs: any[] = [];
  const auditLogs: any[] = [];
  const settings = new Map<string, any>();

  const ok = <T>(rows: T[], rowCount = rows.length): SqlQueryResult<T> => ({ rows, rowCount });

  const sql: SqlDriver = {
    async query<T = Record<string, any>>(raw: string, params: unknown[] = []): Promise<SqlQueryResult<T>> {
      const s = raw.replace(/\s+/g, ' ').trim().toLowerCase();

      if (s === 'select 1') return ok([{ '?column?': 1 } as T]);

      // Users
      if (s.startsWith('insert into users')) {
        const u = {
          id: params[0],
          email: String(params[1]).toLowerCase(),
          full_name: params[2],
          country: params[3],
          password_hash: params[4],
          role: params[5],
          is_active: params[6],
          is_test_user: params[7],
          account_status: params[8],
          status_reason: params[9],
          selected_plan_id: params[10],
          kyc: typeof params[11] === 'string' ? JSON.parse(params[11]) : params[11],
          artist_profile: typeof params[12] === 'string' ? JSON.parse(params[12]) : params[12],
          artist_profile_status: params[13]
        };
        users.set(String(u.id), u);
        return ok([], 1);
      }
      if (s.startsWith('select * from users where id = $1')) {
        const u = users.get(String(params[0]));
        return ok(u ? [u as T] : []);
      }
      if (s.startsWith('select * from users where lower(email) = lower($1)')) {
        const found = [...users.values()].find((u) => u.email === String(params[0]).toLowerCase());
        return ok(found ? [found as T] : []);
      }

      // Sessions
      if (s.startsWith('insert into sessions')) {
        sessions.set(String(params[0]), {
          token: params[0],
          user_id: params[1],
          expires_at: params[2],
          created_at_ms: params[3] || Date.now(),
          last_seen_at_ms: params[4] || Date.now()
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from sessions where token = $1')) {
        const sess = sessions.get(String(params[0]));
        return ok(sess ? [sess as T] : []);
      }
      if (s.startsWith('update sessions set last_seen_at_ms')) return ok([], 1);

      // OAuth states
      if (s.startsWith('delete from oauth_states where expires_at')) return ok([], 0);
      if (s.startsWith('insert into oauth_states')) {
        oauthStates.set(String(params[0]), {
          state: params[0],
          user_id: params[1],
          provider: params[2],
          redirect_uri: params[3],
          app_origin: params[4],
          expires_at: params[5]
        });
        return ok([], 1);
      }
      if (s.startsWith('delete from oauth_states where state = $1 and provider = $2')) {
        const key = String(params[0]);
        const row = oauthStates.get(key);
        if (row && row.provider === String(params[1])) {
          oauthStates.delete(key);
          return ok([row as T], 1);
        }
        return ok([], 0);
      }

      // Settings & Dashboards
      if (s.startsWith('select value from platform_settings')) {
        const v = settings.get(String(params[0]));
        return ok(v ? [{ value: v } as T] : []);
      }
      if (s.includes('from user_dashboards where user_id = $1')) {
        const d = dashboards.get(String(params[0]));
        return ok(d ? [{ data: d } as T] : []);
      }
      if (s.startsWith('insert into user_dashboards')) {
        dashboards.set(String(params[0]), typeof params[1] === 'string' ? JSON.parse(params[1]) : params[1]);
        return ok([], 1);
      }

      // Uploaded files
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
      if (s.includes('from uploaded_files where id = $1')) {
        const f = uploadedFiles.get(String(params[0]));
        return ok(f ? [f as T] : []);
      }

      // Drive Archive Connection
      if (s.startsWith("select * from drive_archive_connection where id = 'primary'")) {
        const c = driveConnections.get('primary');
        return ok(c ? [c as T] : []);
      }
      if (s.startsWith('insert into drive_archive_connection')) {
        driveConnections.set('primary', {
          id: 'primary',
          status: params[0],
          access_token_enc: params[1],
          refresh_token_enc: params[2],
          token_type: params[3],
          scope: params[4],
          expiry_date: params[5],
          google_account_email: params[6],
          google_account_name: params[7],
          root_folder_id: params[8],
          root_folder_name: params[9],
          quota_limit_bytes: params[10],
          quota_usage_bytes: params[11],
          quota_usage_drive_bytes: params[12],
          quota_usage_trash_bytes: params[13],
          quota_checked_at: params[14],
          last_error: params[15],
          connected_by: params[16],
          connected_at: params[17],
          updated_at: params[18]
        });
        return ok([], 1);
      }

      // Drive Archive Folders
      if (s.startsWith('select drive_folder_id, parent_folder_id from drive_archive_folders where folder_path = $1')) {
        const f = driveFolders.get(String(params[0]));
        return ok(f ? [f as T] : []);
      }
      if (s.startsWith('insert into drive_archive_folders')) {
        driveFolders.set(String(params[1]), {
          id: params[0],
          folder_path: params[1],
          drive_folder_id: params[2],
          parent_folder_id: params[3],
          folder_name: params[4]
        });
        return ok([], 1);
      }

      // Drive Archive Files
      if (s.startsWith('insert into drive_archive_files')) {
        driveFiles.set(String(params[0]), {
          id: params[0],
          owner_user_id: params[1],
          entity_type: params[2],
          entity_id: params[3],
          release_id: params[4],
          track_number: params[5],
          file_kind: params[6],
          source_file_id: params[7],
          original_name: params[8],
          mime_type: params[9],
          size_bytes: Number(params[10]),
          checksum_sha256: params[11],
          checksum_md5: params[12],
          drive_file_id: params[13],
          drive_folder_id: params[14],
          drive_folder_path: params[15],
          upload_session_url_enc: params[16],
          status: params[17],
          verified: Boolean(params[18]),
          verified_at: params[19],
          attempts: Number(params[20]),
          last_error: params[21],
          duplicate_of_id: params[22],
          created_at: params[23],
          updated_at: params[24]
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from drive_archive_files where id = $1')) {
        const r = driveFiles.get(String(params[0]));
        return ok(r ? [r as T] : []);
      }
      if (s.startsWith('select * from drive_archive_files where source_file_id = $1')) {
        const found = [...driveFiles.values()]
          .filter((r) => r.source_file_id === String(params[0]))
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select * from drive_archive_files where owner_user_id = $1 and checksum_sha256 = $2')) {
        const found = [...driveFiles.values()].find(
          (r) =>
            r.owner_user_id === String(params[0]) &&
            r.checksum_sha256 === String(params[1]) &&
            r.file_kind === String(params[2]) &&
            r.verified === true &&
            r.status === 'archived'
        );
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select * from drive_archive_files order by')) {
        return ok([...driveFiles.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) as T[]);
      }
      if (s.startsWith('update drive_archive_files set')) {
        const r = driveFiles.get(String(params[0]));
        if (r) {
          r.entity_type = params[1];
          r.entity_id = params[2];
          r.release_id = params[3];
          r.track_number = params[4];
          r.size_bytes = Number(params[5]);
          r.checksum_sha256 = params[6];
          r.checksum_md5 = params[7];
          r.drive_file_id = params[8];
          r.drive_folder_id = params[9];
          r.drive_folder_path = params[10];
          r.upload_session_url_enc = params[11];
          r.status = params[12];
          r.verified = Boolean(params[13]);
          r.verified_at = params[14];
          r.attempts = Number(params[15]);
          r.last_error = params[16];
          r.duplicate_of_id = params[17];
          r.updated_at = params[18];
          return ok([], 1);
        }
        return ok([], 0);
      }

      // Logs
      if (s.startsWith('insert into drive_archive_logs')) {
        driveLogs.unshift({
          id: params[0],
          archive_file_id: params[1],
          actor_user_id: params[2],
          actor_email: params[3],
          actor_role: params[4],
          action: params[5],
          status: params[6],
          details: params[7],
          metadata: typeof params[8] === 'string' ? JSON.parse(params[8]) : params[8],
          created_at: params[9]
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from drive_archive_logs')) {
        return ok(driveLogs.slice(0, Number(params[0] || 150)) as T[]);
      }
      if (s.startsWith('insert into audit_logs')) {
        auditLogs.push({ id: params[0], action: params[3], details: params[6] });
        return ok([], 1);
      }

      return ok([]);
    }
  };

  return { sql, users, sessions, driveConnections, driveFolders, driveFiles, driveLogs, auditLogs };
}

function makeFakeGoogleDriveFetch() {
  const files = new Map<string, { id: string; name: string; parents: string[]; mimeType: string; bytes: Uint8Array; sha256: string }>();
  const folders = new Map<string, { id: string; name: string; parents: string[] }>();
  const uploadSessions = new Map<string, { fileName: string; mimeType: string; parentFolderId: string; chunks: Uint8Array[] }>();
  let idCounter = 1;
  let force429Once = false;
  let forceTamperSize = false;
  let force401Once = false;
  let refreshedCount = 0;

  const fetchImpl: typeof fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method || 'GET').toUpperCase();

    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      const bodyStr = String(init?.body || '');
      if (bodyStr.includes('grant_type=refresh_token')) {
        refreshedCount += 1;
        return new Response(JSON.stringify({ access_token: `fresh_access_${refreshedCount}`, expires_in: 3600 }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          access_token: 'SECRET_ACCESS_TOKEN_12345',
          refresh_token: 'SECRET_REFRESH_TOKEN_67890',
          expires_in: 3600,
          scope: 'https://www.googleapis.com/auth/drive.file',
          token_type: 'Bearer'
        }),
        { status: 200 }
      );
    }

    if (url.startsWith('https://oauth2.googleapis.com/revoke')) {
      return new Response('', { status: 200 });
    }

    if (force401Once && url.includes('googleapis.com/drive/v3/')) {
      force401Once = false;
      return new Response('Unauthorized', { status: 401 });
    }

    if (force429Once && url.includes('googleapis.com/drive/v3/')) {
      force429Once = false;
      return new Response('Rate limited', { status: 429, headers: { 'Retry-After': '0' } });
    }

    if (url.startsWith('https://www.googleapis.com/drive/v3/about')) {
      return new Response(
        JSON.stringify({
          user: { emailAddress: 'archive@naadferry.online', displayName: 'Naadferry Vault' },
          storageQuota: {
            limit: String(5 * 1024 ** 4), // 5 TB
            usage: String(10 * 1024 ** 3), // 10 GB
            usageInDrive: String(8 * 1024 ** 3),
            usageInDriveTrash: '0'
          }
        }),
        { status: 200 }
      );
    }

    if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable')) {
      const meta = JSON.parse(String(init?.body || '{}'));
      const sessionId = `sess_${idCounter++}`;
      uploadSessions.set(sessionId, {
        fileName: meta.name,
        mimeType: meta.mimeType,
        parentFolderId: meta.parents?.[0] || 'root',
        chunks: []
      });
      return new Response('', {
        status: 200,
        headers: { Location: `https://www.googleapis.com/upload/session/${sessionId}` }
      });
    }

    if (url.startsWith('https://www.googleapis.com/upload/session/')) {
      const sessionId = url.split('/').pop()!;
      const sess = uploadSessions.get(sessionId);
      if (!sess) return new Response('Session not found', { status: 404 });
      const headers = new Headers(init?.headers || {});
      const range = headers.get('Content-Range') || '';
      const rawBody = init?.body as Uint8Array | ArrayBuffer | undefined;
      let bytes: Uint8Array = new Uint8Array(0);
      if (rawBody instanceof Uint8Array) bytes = new Uint8Array(rawBody);
      else if (rawBody instanceof ArrayBuffer) bytes = new Uint8Array(rawBody);
      else if (rawBody && typeof (rawBody as any).getReader === 'function') {
        const reader = (rawBody as ReadableStream<Uint8Array>).getReader();
        const parts: Uint8Array[] = [];
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) parts.push(value);
        }
        const totalLen = parts.reduce((a, b) => a + b.byteLength, 0);
        bytes = new Uint8Array(totalLen);
        let pos = 0;
        for (const p of parts) {
          bytes.set(p, pos);
          pos += p.byteLength;
        }
      }
      sess.chunks.push(bytes);

      const m = range.match(/bytes (\d+)-(\d+)\/(\d+)/);
      const isFinal = !m || Number(m[2]) + 1 >= Number(m[3]);
      if (!isFinal) {
        return new Response('', { status: 308, headers: { Range: `bytes=0-${m![2]}` } });
      }

      const fullLen = sess.chunks.reduce((a, b) => a + b.byteLength, 0);
      const merged = new Uint8Array(fullLen);
      let pos = 0;
      for (const c of sess.chunks) {
        merged.set(c, pos);
        pos += c.byteLength;
      }
      const fid = `drv_file_${idCounter++}`;
      const sha = await sha256Hex(merged);
      files.set(fid, {
        id: fid,
        name: sess.fileName,
        parents: [sess.parentFolderId],
        mimeType: sess.mimeType,
        bytes: merged,
        sha256: sha
      });
      uploadSessions.delete(sessionId);
      return new Response(
        JSON.stringify({
          id: fid,
          name: sess.fileName,
          size: String(merged.byteLength),
          sha256Checksum: sha,
          md5Checksum: 'mockmd5checksum'
        }),
        { status: 200 }
      );
    }

    if (url.startsWith('https://www.googleapis.com/drive/v3/files?q=')) {
      return new Response(JSON.stringify({ files: [] }), { status: 200 });
    }

    if (url.startsWith('https://www.googleapis.com/drive/v3/files?fields=') && method === 'POST') {
      const meta = JSON.parse(String(init?.body || '{}'));
      const fid = `drv_folder_${idCounter++}`;
      folders.set(fid, { id: fid, name: meta.name, parents: meta.parents || [] });
      return new Response(JSON.stringify({ id: fid, name: meta.name }), { status: 200 });
    }

    const fileMatch = url.match(/^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/([^?]+)/);
    if (fileMatch) {
      const fid = decodeURIComponent(fileMatch[1]);
      const f = files.get(fid);
      if (method === 'DELETE') {
        files.delete(fid);
        return new Response('', { status: 204 });
      }
      if (method === 'PATCH' && f) {
        const u = new URL(url);
        const addP = u.searchParams.get('addParents');
        const remP = u.searchParams.get('removeParents');
        if (remP) f.parents = f.parents.filter((p) => p !== remP);
        if (addP && !f.parents.includes(addP)) f.parents.push(addP);
        return new Response(JSON.stringify({ id: f.id, parents: f.parents }), { status: 200 });
      }
      if (url.includes('alt=media')) {
        if (!f) return new Response('Not found', { status: 404 });
        return new Response(f.bytes as any, {
          status: 200,
          headers: { 'Content-Type': f.mimeType, 'Content-Length': String(f.bytes.byteLength) }
        });
      }
      if (!f) return new Response('Not found', { status: 404 });
      return new Response(
        JSON.stringify({
          id: f.id,
          name: f.name,
          size: String(forceTamperSize ? f.bytes.byteLength + 99 : f.bytes.byteLength),
          sha256Checksum: f.sha256,
          md5Checksum: 'mockmd5checksum',
          trashed: false
        }),
        { status: 200 }
      );
    }

    return new Response('Unhandled mock Google URL', { status: 404 });
  };

  return {
    fetchImpl,
    files,
    folders,
    setForce429Once: (v: boolean) => (force429Once = v),
    setForceTamperSize: (v: boolean) => (forceTamperSize = v),
    setForce401Once: (v: boolean) => (force401Once = v),
    getRefreshedCount: () => refreshedCount
  };
}

describe('Invisible Google Drive Archive (Super Admin Managed)', () => {
  it('enforces RBAC, encrypted OAuth tokens, invisibility, resumable upload, checksum verification, dedupe, folder move, streaming download isolation, retry/429/401 recovery, and safe disconnect', async () => {
    const db = makeMockDb();
    const gdrive = makeFakeGoogleDriveFetch();
    const app = createApp({
      sqlDriverFactory: () => db.sql,
      fetchImpl: gdrive.fetchImpl
    });

    const env: WorkerEnv = {
      NODE_ENV: 'test',
      APP_URL: 'https://naadferry.online',
      FRONTEND_URL: 'https://naadferry.online',
      API_BASE_URL: 'https://api.naadferry.online',
      SUPER_ADMIN_EMAIL: 'owner@naadferry.online',
      DATABASE_URL: 'postgresql://mock:mock@localhost/mock',
      DRIVE_CLIENT_ID: 'mock-drive-client-id',
      DRIVE_CLIENT_SECRET: 'mock-drive-client-secret',
      DRIVE_TOKEN_ENCRYPTION_KEY: 'super-secret-32-byte-aes-key-for-testing-123456',
      DRIVE_ROOT_FOLDER_NAME: 'Naadferry Artist Archive'
    };

    const pwHash = await hashPassword('StrongPass123');
    db.users.set('usr_sa', {
      id: 'usr_sa',
      email: 'owner@naadferry.online',
      full_name: 'Owner',
      country: 'India',
      password_hash: pwHash,
      role: 'SUPER_ADMIN',
      is_active: true,
      artist_profile_status: 'APPROVED'
    });
    db.users.set('usr_a', {
      id: 'usr_a',
      email: 'artist.a@example.com',
      full_name: 'Artist A',
      country: 'India',
      password_hash: pwHash,
      role: 'artist',
      is_active: true,
      artist_profile_status: 'APPROVED'
    });
    db.users.set('usr_b', {
      id: 'usr_b',
      email: 'artist.b@example.com',
      full_name: 'Artist B',
      country: 'India',
      password_hash: pwHash,
      role: 'artist',
      is_active: true,
      artist_profile_status: 'APPROVED'
    });
    db.sessions.set('tok_sa', { token: 'tok_sa', user_id: 'usr_sa', expires_at: Date.now() + 3600_000 });
    db.sessions.set('tok_a', { token: 'tok_a', user_id: 'usr_a', expires_at: Date.now() + 3600_000 });
    db.sessions.set('tok_b', { token: 'tok_b', user_id: 'usr_b', expires_at: Date.now() + 3600_000 });

    const call = (path: string, init?: RequestInit) =>
      app.fetch(new Request(`https://api.naadferry.online${path}`, init), env);

    // 1. RBAC: unauthenticated & artists blocked from Super Admin archive routes
    expect((await call('/api/super-admin/archive/status')).status).toBe(401);
    expect((await call('/api/super-admin/archive/status', { headers: { Authorization: 'Bearer tok_a' } })).status).toBe(403);
    expect((await call('/api/super-admin/archive/oauth/start', { headers: { Authorization: 'Bearer tok_a' } })).status).toBe(403);

    // 2. OAuth start & callback + CSRF single-use + AES-256-GCM encryption at rest
    const startRes = await call('/api/super-admin/archive/oauth/start', {
      headers: { Authorization: 'Bearer tok_sa', Origin: 'https://admin.naadferry.online' }
    });
    expect(startRes.status).toBe(200);
    const startJson = (await startRes.json()) as any;
    expect(startJson.authUrl).toContain('scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.file');
    const state = new URL(startJson.authUrl).searchParams.get('state')!;

    // Bad CSRF state rejected
    expect((await call('/api/super-admin/archive/oauth/callback?code=abc&state=badstate')).status).toBe(400);

    // Valid callback connects and encrypts tokens
    const cbRes = await call(`/api/super-admin/archive/oauth/callback?code=good_code&state=${encodeURIComponent(state)}`);
    expect(cbRes.status).toBe(200);
    const rawConn = db.driveConnections.get('primary');
    expect(rawConn.status).toBe('connected');
    expect(rawConn.access_token_enc).toMatch(/^v1:/);
    expect(rawConn.refresh_token_enc).toMatch(/^v1:/);
    expect(rawConn.access_token_enc).not.toContain('SECRET_ACCESS_TOKEN_12345');
    expect(rawConn.refresh_token_enc).not.toContain('SECRET_REFRESH_TOKEN_67890');
    expect(rawConn.quota_limit_bytes).toBe(5 * 1024 ** 4);

    // Replayed CSRF state rejected
    expect((await call(`/api/super-admin/archive/oauth/callback?code=good_code&state=${encodeURIComponent(state)}`)).status).toBe(400);

    // 3. Real Self-Test (upload -> checksum verify -> download -> cleanup)
    const testRes = await call('/api/super-admin/archive/test', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_sa' }
    });
    expect(testRes.status).toBe(200);
    const testJson = (await testRes.json()) as any;
    expect(testJson.uploadOk).toBe(true);
    expect(testJson.verifyOk).toBe(true);
    expect(testJson.downloadOk).toBe(true);

    // 4. Rate-limit (429) & expired token (401 -> refresh) recovery
    gdrive.setForce401Once(true);
    gdrive.setForce429Once(true);
    const quotaRes = await call('/api/super-admin/archive/refresh-quota', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_sa' }
    });
    expect(quotaRes.status).toBe(200);
    expect(gdrive.getRefreshedCount()).toBe(1);

    // 5. Artist A uploads audio using exact Release Page field name `audioFile` — response MUST be 100% Drive-invisible
    const masterBytes = new TextEncoder().encode('RIFF....WAVEfmt dummy-master-audio-bytes-for-artist-a-track-1');
    const fd = new FormData();
    fd.append('audioFile', new File([masterBytes], 'sunset-master.wav', { type: 'audio/wav' }));
    const upRes = await call('/api/dashboard/upload/audio', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a' },
      body: fd
    });
    expect(upRes.status).toBe(200);
    const upText = await upRes.text();
    expect(upText.toLowerCase()).not.toContain('drive');
    expect(upText.toLowerCase()).not.toContain('google');
    const upJson = JSON.parse(upText);
    expect(upJson.storageProvider).toBe('naadferry-vault');
    expect(upJson.fileUrl).toMatch(/^\/api\/media\/audio-/);

    // Verify archive record is marked verified=true & archived
    const archivedRows = [...db.driveFiles.values()].filter((f) => f.file_kind === 'master');
    expect(archivedRows.length).toBe(1);
    expect(archivedRows[0].status).toBe('archived');
    expect(archivedRows[0].verified).toBe(true);

    // 6. Duplicate upload protection (same audio bytes for same artist)
    const fdDup = new FormData();
    fdDup.append('audioFile', new File([masterBytes], 'sunset-master-copy.wav', { type: 'audio/wav' }));
    const dupRes = await call('/api/dashboard/upload/audio', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a' },
      body: fdDup
    });
    expect(dupRes.status).toBe(200);
    const dupRec = [...db.driveFiles.values()].find((f) => f.original_name === 'sunset-master-copy.wav');
    expect(dupRec.duplicate_of_id).toBe(archivedRows[0].id);

    // 7. Submit release -> moves staged master into Naadferry Artist Archive/Artists/usr_a/{releaseId}/masters/ + writes metadata JSON
    const relRes = await call('/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saveAsDraft: true,
        title: 'Sunset Horizon',
        artist: 'Artist A',
        primaryGenre: 'Pop',
        tracks: [
          {
            trackNumber: 1,
            title: 'Sunset Horizon',
            primaryArtist: 'Artist A',
            composer: 'Artist A',
            lyricist: 'Artist A',
            audioFileName: 'sunset-master.wav',
            audioFileUrl: upJson.fileUrl,
            explicit: false
          }
        ]
      })
    });
    expect(relRes.status).toBe(200);
    const relJson = (await relRes.json()) as any;
    const relId = relJson.release.id;
    expect(archivedRows[0].release_id).toBe(relId);
    expect(archivedRows[0].drive_folder_path).toBe(`Naadferry Artist Archive/Artists/usr_a/${relId}/masters`);
    const metaArchived = [...db.driveFiles.values()].find((f) => f.file_kind === 'metadata' && f.release_id === relId);
    expect(metaArchived).toBeTruthy();
    expect(metaArchived.drive_folder_path).toBe(`Naadferry Artist Archive/Artists/usr_a/${relId}/metadata`);

    // 8. Secure streaming old-master download: owner succeeds with zero Drive leakage, Artist B gets 404
    const dlA = await call(`/api/dashboard/releases/${relId}/tracks/1/download`, {
      headers: { Authorization: 'Bearer tok_a' }
    });
    expect(dlA.status).toBe(200);
    expect(dlA.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(dlA.headers.get('Cache-Control')).toContain('no-store');
    expect(dlA.headers.get('Cache-Control')).toContain('private');
    expect(await dlA.text()).toBe('RIFF....WAVEfmt dummy-master-audio-bytes-for-artist-a-track-1');

    const dlB = await call(`/api/dashboard/releases/${relId}/tracks/1/download`, {
      headers: { Authorization: 'Bearer tok_b' }
    });
    expect(dlB.status).toBe(404);

    // 9. Verification gate blocks marking corrupted upload as archived
    gdrive.setForceTamperSize(true);
    const badBytes = new TextEncoder().encode('RIFF....corrupted-size-mismatch-audio');
    const fdBad = new FormData();
    fdBad.append('audioFile', new File([badBytes], 'corrupt-track.wav', { type: 'audio/wav' }));
    const badUp = await call('/api/dashboard/upload/audio', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a' },
      body: fdBad
    });
    expect(badUp.status).toBe(200);
    const badRec = [...db.driveFiles.values()].find((f) => f.original_name === 'corrupt-track.wav');
    expect(badRec.status).toBe('failed');
    expect(badRec.verified).toBe(false);
    gdrive.setForceTamperSize(false);

    // 10. Chunked resumable streaming upload & cross-artist session isolation
    const initRes = await call('/api/dashboard/upload/audio/init', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: 'streamed-master.flac', mimeType: 'audio/flac', sizeBytes: 12 })
    });
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as any;
    expect(initJson.uploadSessionId).toBeTruthy();

    // Artist B CANNOT hijack Artist A's chunk upload session
    const hijackRes = await call(`/api/dashboard/upload/audio/chunk/${initJson.uploadSessionId}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer tok_b', 'Content-Range': 'bytes 0-11/12' },
      body: new TextEncoder().encode('123456789012')
    });
    expect(hijackRes.status).toBe(404);

    const chunkRes = await call(`/api/dashboard/upload/audio/chunk/${initJson.uploadSessionId}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer tok_a', 'Content-Range': 'bytes 0-11/12' },
      body: new TextEncoder().encode('FLAC12345678')
    });
    expect(chunkRes.status).toBe(200);
    const compRes = await call(`/api/dashboard/upload/audio/complete/${initJson.uploadSessionId}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_a' }
    });
    expect(compRes.status).toBe(200);
    const compText = await compRes.text();
    expect(compText.toLowerCase()).not.toContain('drive');

    // 11. Disconnect clears encrypted tokens without deleting archived records
    const discRes = await call('/api/super-admin/archive/disconnect', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok_sa' }
    });
    expect(discRes.status).toBe(200);
    expect(db.driveConnections.get('primary').status).toBe('disconnected');
    expect(db.driveConnections.get('primary').access_token_enc).toBeNull();
    expect(db.driveConnections.get('primary').refresh_token_enc).toBeNull();
    expect(db.driveFiles.size).toBeGreaterThanOrEqual(4); // All archived entries preserved
  });
});
