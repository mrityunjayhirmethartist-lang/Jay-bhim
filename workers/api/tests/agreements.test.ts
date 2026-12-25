import { describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';

function createAgreementMockPgDriver(): SqlDriver {
  const users = new Map<string, Record<string, any>>();
  const sessions = new Map<string, Record<string, any>>();
  const uploadedFiles = new Map<string, Record<string, any>>();
  const submissions = new Map<string, Record<string, any>>();
  const templates = new Map<string, Record<string, any>>();
  const signed = new Map<string, Record<string, any>>();
  const promos = new Map<string, Record<string, any>>();
  const notifications = new Map<string, Record<string, any>>();
  const dashboards = new Map<string, any>();
  const auditLogs: Array<Record<string, any>> = [];

  const ok = <T = Record<string, any>>(rows: T[] = [], rowCount?: number): SqlQueryResult<T> => ({
    rows,
    rowCount: rowCount ?? rows.length
  });

  const parseJson = (val: unknown) => {
    if (val === null || val === undefined) return null;
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return val;
      }
    }
    return val;
  };

  return {
    async query<T = Record<string, any>>(rawSql: string, params: unknown[] = []): Promise<SqlQueryResult<T>> {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      const s = sql.toLowerCase();

      if (sql === 'SELECT 1') return ok([{ '?column?': 1 }] as any);

      // USERS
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
          account_status: params[8] || 'active',
          status_reason: params[9] || null,
          selected_plan_id: params[10] || null,
          kyc: parseJson(params[11]) || {},
          artist_profile: parseJson(params[12]) || {},
          artist_profile_status: params[13] || 'DRAFT',
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from users where id = $1')) {
        const u = users.get(String(params[0]));
        return ok(u ? [u as T] : []);
      }
      if (s.startsWith('select * from users where lower(email) = lower($1)')) {
        const t = String(params[0] || '').toLowerCase();
        const found = [...users.values()].find((u) => String(u.email).toLowerCase() === t);
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select * from users order by')) {
        return ok([...users.values()] as T[]);
      }

      // SESSIONS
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

      // UPLOADED FILES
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
        uploadedFiles.delete(String(params[0]));
        return ok([], 1);
      }

      // ARTIST PROFILE SUBMISSIONS
      if (s.startsWith('insert into artist_profile_submissions')) {
        submissions.set(String(params[1]), {
          id: params[0],
          user_id: params[1],
          user_email: params[2],
          status: params[3],
          completion_percent: Number(params[4]),
          profile_data: parseJson(params[5]) || {},
          review_notes: params[6] || null,
          rejection_reason: params[7] || null,
          reviewed_by: params[8] || null,
          submitted_at: params[9] || null,
          reviewed_at: params[10] || null,
          updated_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from artist_profile_submissions where user_id = $1')) {
        const row = submissions.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (s.startsWith('select * from artist_profile_submissions order by')) {
        return ok([...submissions.values()] as T[]);
      }

      // AGREEMENT TEMPLATES
      if (s.startsWith('select coalesce(max(version), 0)::int as max_ver from agreement_templates')) {
        const type = String(params[0]).toLowerCase();
        const maxVer = [...templates.values()]
          .filter((t) => t.agreement_type === type)
          .reduce((m, t) => Math.max(m, Number(t.version || 0)), 0);
        return ok([{ max_ver: maxVer } as T]);
      }
      if (s.startsWith('insert into agreement_templates')) {
        templates.set(String(params[0]), {
          id: params[0],
          agreement_type: params[1],
          title: params[2],
          description: params[3],
          version: Number(params[4]),
          file_id: params[5],
          original_name: params[6],
          mime_type: params[7],
          size_bytes: Number(params[8]),
          storage_provider: params[9],
          is_active: Boolean(params[10]),
          uploaded_by_id: params[11],
          uploaded_by_email: params[12],
          created_at: params[13],
          updated_at: params[14]
        });
        return ok([], 1);
      }
      if (s.startsWith('update agreement_templates set is_active = false')) {
        const type = String(params[0]).toLowerCase();
        const excludeId = params[1] ? String(params[1]) : null;
        for (const t of templates.values()) {
          if (t.agreement_type === type && (!excludeId || t.id !== excludeId)) {
            t.is_active = false;
          }
        }
        return ok([], 1);
      }
      if (s.startsWith('update agreement_templates set title = $2')) {
        const t = templates.get(String(params[0]));
        if (t) {
          t.title = params[1];
          t.description = params[2];
          t.is_active = Boolean(params[3]);
          t.updated_at = params[4];
          return ok([], 1);
        }
        return ok([], 0);
      }
      if (s.startsWith('select * from agreement_templates where agreement_type = $1 and is_active = true')) {
        const type = String(params[0]).toLowerCase();
        const found = [...templates.values()]
          .filter((t) => t.agreement_type === type && t.is_active)
          .sort((a, b) => Number(b.version) - Number(a.version))[0];
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select * from agreement_templates where agreement_type = $1')) {
        const type = String(params[0]).toLowerCase();
        return ok([...templates.values()].filter((t) => t.agreement_type === type) as T[]);
      }
      if (s.startsWith('select * from agreement_templates order by')) {
        return ok([...templates.values()] as T[]);
      }
      if (s.startsWith('select * from agreement_templates where id = $1 or file_id = $1')) {
        const needle = String(params[0]);
        const found = [...templates.values()].find((t) => t.id === needle || t.file_id === needle);
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('delete from agreement_templates where id = $1')) {
        templates.delete(String(params[0]));
        return ok([], 1);
      }

      // SIGNED AGREEMENTS
      if (s.startsWith('insert into signed_agreements')) {
        signed.set(String(params[0]), {
          id: params[0],
          user_id: params[1],
          user_email: params[2],
          artist_name: params[3],
          account_type: params[4],
          template_id: params[5],
          template_version: Number(params[6] || 1),
          template_title: params[7],
          file_id: params[8],
          original_name: params[9],
          mime_type: params[10],
          size_bytes: Number(params[11]),
          storage_provider: params[12],
          status: params[13],
          rejection_reason: params[14],
          review_notes: params[15],
          reviewed_by: params[16],
          submitted_at: params[17],
          reviewed_at: params[18],
          updated_at: params[19]
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from signed_agreements where user_id = $1')) {
        const rows = [...signed.values()]
          .filter((r) => r.user_id === String(params[0]))
          .sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at)));
        return ok(rows as T[]);
      }
      if (s.startsWith('select * from signed_agreements where id = $1 or file_id = $1')) {
        const needle = String(params[0]);
        const found = [...signed.values()].find((r) => r.id === needle || r.file_id === needle);
        return ok(found ? [found as T] : []);
      }
      if (s.startsWith('select * from signed_agreements order by')) {
        return ok([...signed.values()] as T[]);
      }
      if (s.startsWith('update signed_agreements set status = $2')) {
        const row = signed.get(String(params[0]));
        if (row) {
          row.status = params[1];
          row.rejection_reason = params[2];
          row.review_notes = params[3];
          row.reviewed_by = params[4];
          row.reviewed_at = params[5];
          row.updated_at = params[5];
          return ok([], 1);
        }
        return ok([], 0);
      }

      // PROMOTIONS, NOTIFICATIONS, DASHBOARDS, AUDIT LOGS
      if (s.startsWith('select * from promotional_allocations order by')) {
        return ok([...promos.values()] as T[]);
      }
      if (s.startsWith('select * from promotional_allocations where user_id = $1')) {
        const p = promos.get(String(params[0]));
        return ok(p ? [p as T] : []);
      }
      if (s.startsWith("select slot_number from promotional_allocations where status != 'revoked'")) {
        return ok([...promos.values()].filter((p) => p.status !== 'REVOKED').map((p) => ({ slot_number: p.slot_number })) as T[]);
      }
      if (s.startsWith('insert into promotional_allocations')) {
        const row = {
          id: params[0],
          slot_number: Number(params[1]),
          user_id: params[2],
          user_email: params[3],
          artist_name: params[4],
          plan_id: 'promo-first-10-monthly',
          status: 'ACTIVE',
          approved_by: params[5],
          granted_at: new Date().toISOString(),
          expires_at: params[6],
          notes: params[7]
        };
        promos.set(String(params[2]), row);
        return ok([row as T], 1);
      }
      if (s.startsWith('insert into notifications')) {
        notifications.set(String(params[0]), {
          id: params[0],
          recipient_user_id: params[1],
          title: params[4],
          message: params[5]
        });
        return ok([], 1);
      }
      if (s.startsWith('select * from user_dashboards where user_id = $1')) {
        const d = dashboards.get(String(params[0]));
        return ok(d ? [{ data: d } as T] : []);
      }
      if (s.startsWith('insert into user_dashboards')) {
        dashboards.set(String(params[0]), parseJson(params[1]));
        return ok([], 1);
      }
      if (s.startsWith('insert into audit_logs')) {
        auditLogs.push({ id: params[0], action: params[3], entity_id: params[5], details: params[6] });
        return ok([], 1);
      }
      if (s.startsWith('select * from audit_logs')) {
        return ok([...auditLogs] as T[]);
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

const VALID_ARTIST_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Title (Artist Agreement) >>\nendobj\n');
const VALID_LABEL_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Title (Label Agreement) >>\nendobj\n');
const SIGNED_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Signed (Yes) >>\nendobj\n');

const FULL_ARTIST_PROFILE = {
  legalName: 'Aarav Verma',
  displayName: 'Aarav V',
  artistType: 'Individual Artist',
  country: 'India',
  stateRegion: 'Maharashtra',
  city: 'Mumbai',
  contactEmail: 'artist@example.com',
  phoneNumber: '+919876543210',
  musicGenre: 'Indie Pop',
  biography: 'Independent singer-songwriter releasing original Hindi pop music.',
  profileImageUrl: '/api/media/aarav_avatar.png'
};

const FULL_LABEL_PROFILE = {
  ...FULL_ARTIST_PROFILE,
  legalName: 'SoundWave Records Pvt Ltd',
  displayName: 'SoundWave Records',
  artistType: 'Label',
  contactEmail: 'label@example.com'
};

describe('Two-Step Artist / Label Approval with Digital Agreement Upload', () => {
  async function seedUser(
    db: SqlDriver,
    opts: { id: string; email: string; role: string; token: string; fullName: string }
  ) {
    await db.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14)`,
      [opts.id, opts.email, opts.fullName, 'India', 'hash', opts.role, true, false, 'active', null, null, '{}', '{}', 'DRAFT']
    );
    const now = Date.now();
    await db.query(
      `INSERT INTO sessions (token, user_id, expires_at, created_at_ms, last_seen_at_ms) VALUES ($1,$2,$3,$4,$5)`,
      [opts.token, opts.id, now + 3_600_000, now, now]
    );
  }

  it('enforces template separation, PDF validation, Stage 1 lock, private storage, artist isolation, rejection/re-upload, and Stage 2 final activation', async () => {
    const db = createAgreementMockPgDriver();
    const env = makeEnv();
    const app = createApp({ sqlDriverFactory: () => db });

    await seedUser(db, {
      id: 'usr_sa',
      email: 'owner@naadferry.online',
      role: 'SUPER_ADMIN',
      token: 'tok_sa',
      fullName: 'Naadferry Owner'
    });
    await seedUser(db, {
      id: 'usr_artist',
      email: 'artist@example.com',
      role: 'artist',
      token: 'tok_artist',
      fullName: 'Aarav Verma'
    });
    await seedUser(db, {
      id: 'usr_label',
      email: 'label@example.com',
      role: 'artist',
      token: 'tok_label',
      fullName: 'SoundWave Records'
    });

    // 1. Artist cannot call Super Admin agreement endpoints (403)
    const artistTplAttempt = await app.request(
      '/api/super-admin/agreements/templates',
      { method: 'GET', headers: { Authorization: 'Bearer tok_artist' } },
      env
    );
    expect(artistTplAttempt.status).toBe(403);

    // 2. Super Admin rejects disguised non-PDF template upload (400)
    const badForm = new FormData();
    badForm.append('agreementType', 'artist');
    badForm.append('file', new File([new TextEncoder().encode('fake pdf')], 'evil.pdf', { type: 'application/pdf' }));
    const badTplRes = await app.request(
      '/api/super-admin/agreements/templates',
      { method: 'POST', headers: { Authorization: 'Bearer tok_sa' }, body: badForm },
      env
    );
    expect(badTplRes.status).toBe(400);

    // 3. Super Admin uploads separate Artist v1 and Label v1 PDF templates
    const artTplForm = new FormData();
    artTplForm.append('agreementType', 'artist');
    artTplForm.append('title', 'Naadferry Artist Distribution Agreement');
    artTplForm.append('file', new File([VALID_ARTIST_PDF], 'artist-agreement-v1.pdf', { type: 'application/pdf' }));
    const artTplRes = await app.request(
      '/api/super-admin/agreements/templates',
      { method: 'POST', headers: { Authorization: 'Bearer tok_sa' }, body: artTplForm },
      env
    );
    expect(artTplRes.status).toBe(201);
    const artTplJson = (await artTplRes.json()) as any;
    expect(artTplJson.template.version).toBe(1);

    const lblTplForm = new FormData();
    lblTplForm.append('agreementType', 'label');
    lblTplForm.append('title', 'Naadferry Label Distribution Agreement');
    lblTplForm.append('file', new File([VALID_LABEL_PDF], 'label-agreement-v1.pdf', { type: 'application/pdf' }));
    const lblTplRes = await app.request(
      '/api/super-admin/agreements/templates',
      { method: 'POST', headers: { Authorization: 'Bearer tok_sa' }, body: lblTplForm },
      env
    );
    expect(lblTplRes.status).toBe(201);

    // 4. Artist & Label submit profiles -> Profile Under Review
    expect(
      (
        await app.request(
          '/api/artist-profile/submit',
          {
            method: 'POST',
            headers: { Authorization: 'Bearer tok_artist', 'Content-Type': 'application/json' },
            body: JSON.stringify(FULL_ARTIST_PROFILE)
          },
          env
        )
      ).status
    ).toBe(200);
    expect(
      (
        await app.request(
          '/api/artist-profile/submit',
          {
            method: 'POST',
            headers: { Authorization: 'Bearer tok_label', 'Content-Type': 'application/json' },
            body: JSON.stringify(FULL_LABEL_PROFILE)
          },
          env
        )
      ).status
    ).toBe(200);

    // 5. Artist CANNOT download template or upload agreement before Stage 1 approval (403)
    const preDl = await app.request(
      '/api/artist/agreement/template/download',
      { headers: { Authorization: 'Bearer tok_artist' } },
      env
    );
    expect(preDl.status).toBe(403);

    const preUpForm = new FormData();
    preUpForm.append('file', new File([SIGNED_PDF], 'early.pdf', { type: 'application/pdf' }));
    const preUp = await app.request(
      '/api/artist/agreement/upload',
      { method: 'POST', headers: { Authorization: 'Bearer tok_artist' }, body: preUpForm },
      env
    );
    expect(preUp.status).toBe(403);

    // 6. Super Admin Stage 1 approves BOTH -> PROFILE_APPROVED (AGREEMENT_PENDING)
    const st1Artist = await app.request(
      '/api/super-admin/artist-profiles/usr_artist/review',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_sa', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approve' })
      },
      env
    );
    expect(st1Artist.status).toBe(200);
    const st1ArtistJson = (await st1Artist.json()) as any;
    expect(st1ArtistJson.status).toBe('PROFILE_APPROVED');
    expect(st1ArtistJson.promoAllocation).toBeNull(); // Promo NOT claimed yet!

    await app.request(
      '/api/super-admin/artist-profiles/usr_label/review',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_sa', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approve' })
      },
      env
    );

    // 7. Restricted backend routes MUST remain blocked (403) during AGREEMENT_PENDING
    for (const [method, path] of [
      ['POST', '/api/dashboard/releases'],
      ['POST', '/api/dashboard/upload/audio'],
      ['POST', '/api/razorpay/create-order'],
      ['GET', '/api/dashboard/documents']
    ] as const) {
      const blocked = await app.request(
        path,
        { method, headers: { Authorization: 'Bearer tok_artist', 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined },
        env
      );
      expect(blocked.status).toBe(403);
      const j = (await blocked.json()) as any;
      expect(j.code).toBe('AGREEMENT_PENDING');
    }

    // 8. Artist gets Artist template PDF; Label gets Label template PDF
    const artDl = await app.request(
      '/api/artist/agreement/template/download',
      { headers: { Authorization: 'Bearer tok_artist' } },
      env
    );
    expect(artDl.status).toBe(200);
    expect(await artDl.text()).toContain('Artist Agreement');

    const lblDl = await app.request(
      '/api/artist/agreement/template/download',
      { headers: { Authorization: 'Bearer tok_label' } },
      env
    );
    expect(lblDl.status).toBe(200);
    expect(await lblDl.text()).toContain('Label Agreement');

    // 9. Artist uploads signed PDF -> AGREEMENT_UNDER_REVIEW (never auto-approved)
    const upForm1 = new FormData();
    upForm1.append('file', new File([SIGNED_PDF], 'aarav-signed.pdf', { type: 'application/pdf' }));
    const up1Res = await app.request(
      '/api/artist/agreement/upload',
      { method: 'POST', headers: { Authorization: 'Bearer tok_artist' }, body: upForm1 },
      env
    );
    expect(up1Res.status).toBe(201);
    const up1Json = (await up1Res.json()) as any;
    expect(up1Json.status).toBe('AGREEMENT_UNDER_REVIEW');
    const signedId1 = up1Json.signedAgreement.id as string;

    // Public /api/media/ MUST block agreement-template- and signed-agreement- prefixes (403)
    expect((await app.request(`/api/media/agreement-template-123`, {}, env)).status).toBe(403);
    expect((await app.request(`/api/media/signed-agreement-123`, {}, env)).status).toBe(403);

    // Artist B (Label) CANNOT download Artist A's private signed agreement (404)
    const crossDownload = await app.request(
      `/api/artist/agreement/signed/${signedId1}/download`,
      { headers: { Authorization: 'Bearer tok_label' } },
      env
    );
    expect(crossDownload.status).toBe(404);

    // Restricted APIs stay blocked during AGREEMENT_UNDER_REVIEW
    const blockedUnderRev = await app.request(
      '/api/razorpay/create-order',
      { method: 'POST', headers: { Authorization: 'Bearer tok_artist', 'Content-Type': 'application/json' }, body: '{}' },
      env
    );
    expect(blockedUnderRev.status).toBe(403);
    expect(((await blockedUnderRev.json()) as any).code).toBe('AGREEMENT_UNDER_REVIEW');

    // 10. Super Admin rejection requires mandatory reason (400 if blank)
    const blankRej = await app.request(
      `/api/super-admin/agreements/signed/${signedId1}/review`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_sa', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'reject', reason: '   ' })
      },
      env
    );
    expect(blankRej.status).toBe(400);

    const rejRes = await app.request(
      `/api/super-admin/agreements/signed/${signedId1}/review`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_sa', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'reject', reason: 'Missing signature on page 3.' })
      },
      env
    );
    expect(rejRes.status).toBe(200);
    const rejJson = (await rejRes.json()) as any;
    expect(rejJson.profileStatus).toBe('AGREEMENT_REJECTED');
    expect(rejJson.artistAccess.agreementRejectionReason).toBe('Missing signature on page 3.');

    // Filter queue check: agreement_rejected returns Artist, agreement_pending returns Label
    const qRej = (await (
      await app.request(
        '/api/super-admin/artist-profiles?status=agreement_rejected&includeTest=true',
        { headers: { Authorization: 'Bearer tok_sa' } },
        env
      )
    ).json()) as any;
    expect(qRej.items.map((x: any) => x.userId)).toEqual(['usr_artist']);

    const qPend = (await (
      await app.request(
        '/api/super-admin/artist-profiles?status=agreement_pending&includeTest=true',
        { headers: { Authorization: 'Bearer tok_sa' } },
        env
      )
    ).json()) as any;
    expect(qPend.items.map((x: any) => x.userId)).toEqual(['usr_label']);

    // 11. Artist re-uploads corrected signed PDF & Super Admin approves -> FULLY_APPROVED + promo slot #1
    const upForm2 = new FormData();
    upForm2.append('file', new File([SIGNED_PDF], 'aarav-signed-fixed.pdf', { type: 'application/pdf' }));
    const up2Res = await app.request(
      '/api/artist/agreement/upload',
      { method: 'POST', headers: { Authorization: 'Bearer tok_artist' }, body: upForm2 },
      env
    );
    expect(up2Res.status).toBe(201);
    const signedId2 = ((await up2Res.json()) as any).signedAgreement.id as string;

    const finalRes = await app.request(
      `/api/super-admin/agreements/signed/${signedId2}/review`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer tok_sa', 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approve' })
      },
      env
    );
    expect(finalRes.status).toBe(200);
    const finalJson = (await finalRes.json()) as any;
    expect(finalJson.profileStatus).toBe('APPROVED');
    expect(finalJson.artistAccess.isApproved).toBe(true);
    expect(finalJson.promoAllocation.slotNumber).toBe(1);

    // Artist dashboard documents endpoint now unlocks (200)
    const docsUnlocked = await app.request(
      '/api/dashboard/documents',
      { headers: { Authorization: 'Bearer tok_artist' } },
      env
    );
    expect(docsUnlocked.status).toBe(200);

    // Fully Approved filter contains only usr_artist
    const qFull = (await (
      await app.request(
        '/api/super-admin/artist-profiles?status=fully_approved&includeTest=true',
        { headers: { Authorization: 'Bearer tok_sa' } },
        env
      )
    ).json()) as any;
    expect(qFull.items.map((x: any) => x.userId)).toEqual(['usr_artist']);
  });
});
