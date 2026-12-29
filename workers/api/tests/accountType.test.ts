import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';
import { evaluateArtistAccessState, resolveAgreementAccountType, resolveCanonicalAccountType, sanitizeUserForClient } from '../src/lib/catalog';

function createAccountTypeMockDb(): SqlDriver {
  const users = new Map<string, Record<string, any>>();
  const sessions = new Map<string, Record<string, any>>();
  const otps = new Map<string, Record<string, any>>();
  const submissions = new Map<string, Record<string, any>>();
  const auditLogs: Array<Record<string, any>> = [];

  const ok = <T = Record<string, any>>(rows: T[] = []): SqlQueryResult<T> => ({
    rows,
    rowCount: rows.length
  });

  const parseJson = (v: unknown) => {
    if (v === null || v === undefined) return null;
    return typeof v === 'string' ? JSON.parse(v) : v;
  };

  return {
    async query<T = Record<string, any>>(rawSql: string, params: unknown[] = []): Promise<SqlQueryResult<T>> {
      const s = rawSql.replace(/\s+/g, ' ').trim();
      const l = s.toLowerCase();

      if (l.startsWith('select * from platform_settings')) {
        return ok([]);
      }
      if (l.startsWith('select * from auth_rate_limits')) {
        return ok([]);
      }
      if (l.includes('auth_rate_limits')) {
        return ok([]);
      }

      // Sessions
      if (l.startsWith('select * from sessions where token = $1')) {
        const row = sessions.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (l.startsWith('insert into sessions')) {
        sessions.set(String(params[0]), {
          token: params[0],
          user_id: params[1],
          expires_at: params[2],
          created_at_ms: params[3],
          last_seen_at_ms: params[4]
        });
        return ok();
      }
      if (l.startsWith('delete from sessions')) {
        sessions.delete(String(params[0]));
        return ok();
      }

      // OTPs
      if (l.startsWith('select * from otp_codes where key = $1')) {
        const row = otps.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (l.startsWith('insert into otp_codes')) {
        otps.set(String(params[0]), {
          key: params[0],
          email: params[1],
          purpose: params[2],
          code_hash: params[3],
          expires_at: params[4],
          attempts: params[5],
          last_sent_at: params[6]
        });
        return ok();
      }
      if (l.startsWith('delete from otp_codes')) {
        otps.delete(String(params[0]));
        return ok();
      }

      // Users
      if (l.startsWith('select * from users where id = $1')) {
        const u = users.get(String(params[0]));
        return ok(u ? [u as T] : []);
      }
      if (l.startsWith('select * from users where lower(email) = lower($1)')) {
        const email = String(params[0] || '').toLowerCase();
        const found = [...users.values()].find((u) => String(u.email).toLowerCase() === email);
        return ok(found ? [found as T] : []);
      }
      if (l.startsWith('insert into users')) {
        users.set(String(params[0]), {
          id: params[0],
          email: params[1],
          full_name: params[2],
          country: params[3],
          password_hash: params[4],
          role: params[5],
          is_active: params[6],
          is_test_user: params[7],
          account_status: params[8],
          status_reason: params[9],
          selected_plan_id: params[10],
          kyc: parseJson(params[11]),
          artist_profile: parseJson(params[12]),
          artist_profile_status: params[13],
          promo_opt_out: params[14],
          promo_opt_out_at: params[15],
          promo_opt_out_token: params[16],
          created_at: params[17]
        });
        return ok();
      }

      // Artist profile submissions
      if (l.startsWith('select * from artist_profile_submissions where user_id = $1')) {
        const row = submissions.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (l.startsWith('insert into artist_profile_submissions')) {
        submissions.set(String(params[1]), {
          id: params[0],
          user_id: params[1],
          user_email: params[2],
          status: params[3],
          completion_percent: params[4],
          profile_data: parseJson(params[5]),
          rejection_reason: params[6],
          review_notes: params[7],
          submitted_at: params[8],
          reviewed_at: params[9]
        });
        return ok();
      }

      // Audit logs
      if (l.startsWith('insert into audit_logs')) {
        auditLogs.push({ id: params[0], actor_email: params[1], action: params[3], entity_id: params[5] });
        return ok();
      }

      return ok([]);
    }
  };
}

describe('Account Type Selection, Immutable Role Lock & Dashboard Routing', () => {
  let sql: SqlDriver;
  let app: ReturnType<typeof createApp>;
  const env: WorkerEnv = {
    NODE_ENV: 'test',
    SUPER_ADMIN_EMAIL: 'superadmin@naadferry.online',
    GOOGLE_APPS_SCRIPT_URL: 'https://script.google.com/macros/s/test/exec',
    GOOGLE_APPS_SCRIPT_SECRET: 'test-secret'
  } as WorkerEnv;

  const mockFetcher: typeof fetch = async () =>
    new Response(JSON.stringify({ ok: true, success: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  const seedUser = async (opts: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    token: string;
    profileStatus?: string;
    artistType?: string;
  }) => {
    await sql.query(
      `INSERT INTO users (id,email,full_name,country,password_hash,role,is_active,is_test_user,account_status,status_reason,selected_plan_id,kyc,artist_profile,artist_profile_status,promo_opt_out,promo_opt_out_at,promo_opt_out_token,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW())`,
      [
        opts.id,
        opts.email,
        opts.fullName,
        'India',
        'hash',
        opts.role,
        true,
        false,
        'active',
        null,
        null,
        null,
        JSON.stringify({ displayName: opts.fullName, artistType: opts.artistType || 'Individual Artist' }),
        opts.profileStatus || 'APPROVED',
        false,
        null,
        null,
        new Date().toISOString()
      ]
    );
    const now = Date.now();
    await sql.query(
      `INSERT INTO sessions (token,user_id,expires_at,created_at_ms,last_seen_at_ms) VALUES ($1,$2,$3,$4,$5)`,
      [opts.token, opts.id, now + 3_600_000, now, now]
    );
  };

  const req = (path: string, init: RequestInit = {}, token?: string) =>
    app.request(
      `http://localhost${path}`,
      {
        ...init,
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...((init.headers as Record<string, string>) || {})
        }
      },
      env
    );

  beforeEach(() => {
    sql = createAccountTypeMockDb();
    app = createApp({ sqlDriverFactory: () => sql, fetcher: mockFetcher });
  });

  it('rejects invalid or privileged accountType values on signup', async () => {
    for (const badType of ['SUPER_ADMIN', 'ADMIN', 'OWNER', 'label_manager', 'invalid']) {
      const res = await req('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: 'Bad Actor',
          email: `bad_${badType.toLowerCase()}@test.com`,
          country: 'India',
          password: 'Password123',
          accountType: badType
        })
      });
      expect(res.status).toBe(400);
      const data = (await res.json()) as any;
      expect(data.code).toBe('INVALID_ACCOUNT_TYPE');
    }
  });

  it('saves ARTIST and LABEL roles securely on signup and defaults missing type to ARTIST', async () => {
    const artistRes = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Solo Artist',
        email: 'solo@test.com',
        country: 'India',
        password: 'Password123',
        accountType: 'ARTIST'
      })
    });
    expect(artistRes.status).toBe(200);
    expect(((await artistRes.json()) as any).accountType).toBe('ARTIST');

    const labelRes = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Rudra Records',
        email: 'records@test.com',
        country: 'India',
        password: 'Password123',
        accountType: 'LABEL'
      })
    });
    expect(labelRes.status).toBe(200);
    expect(((await labelRes.json()) as any).accountType).toBe('LABEL');

    const legacyRes = await req('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Legacy Artist',
        email: 'legacy@test.com',
        country: 'India',
        password: 'Password123'
      })
    });
    expect(legacyRes.status).toBe(200);
    expect(((await legacyRes.json()) as any).accountType).toBe('ARTIST');
  });

  it('keeps legacy artist accounts safely mapped to ARTIST and routes approved LABEL accounts to /label', () => {
    const legacyArtist = {
      id: 'u1',
      fullName: 'Legacy',
      email: 'legacy@test.com',
      country: 'India',
      passwordHash: 'h',
      role: 'artist' as const,
      isActive: true,
      artistProfile: { artistType: 'Label' as const },
      artistProfileStatus: 'APPROVED' as const,
      createdAt: new Date().toISOString()
    };
    expect(resolveCanonicalAccountType(legacyArtist)).toBe('ARTIST');
    expect(resolveAgreementAccountType(legacyArtist, legacyArtist.artistProfile)).toBe('artist');
    expect(sanitizeUserForClient(legacyArtist).accountType).toBe('ARTIST');
    expect(evaluateArtistAccessState(legacyArtist, { status: 'APPROVED' }).redirectTo).toBe('/dashboard');

    const newLabel = {
      ...legacyArtist,
      id: 'u2',
      role: 'LABEL' as const,
      artistProfileStatus: 'DRAFT' as const
    };
    expect(resolveCanonicalAccountType(newLabel)).toBe('LABEL');
    expect(evaluateArtistAccessState(newLabel, { status: 'DRAFT' }).redirectTo).toBe('/label/profile');
    expect(evaluateArtistAccessState(newLabel, { status: 'PENDING_REVIEW' }).redirectTo).toBe('/label/approval-pending');
    expect(evaluateArtistAccessState(newLabel, { status: 'PROFILE_APPROVED' }).redirectTo).toBe('/label/approval-pending');
    expect(evaluateArtistAccessState(newLabel, { status: 'APPROVED' }).redirectTo).toBe('/label');
  });

  it('blocks Artist from Label Dashboard API even if artistProfile.artistType says Label', async () => {
    await seedUser({
      id: 'art_sneaky',
      email: 'sneaky@test.com',
      fullName: 'Sneaky Artist',
      role: 'ARTIST',
      token: 'tok_sneaky',
      artistType: 'Label'
    });

    const res = await req('/api/label/context', {}, 'tok_sneaky');
    expect(res.status).toBe(403);
    expect(((await res.json()) as any).code).toBe('LABEL_ACCESS_REQUIRED');
  });

  it('blocks unapproved LABEL owners from /api/label/overview until Super Admin approval', async () => {
    await seedUser({
      id: 'lbl_pending',
      email: 'pending@label.com',
      fullName: 'Pending Label',
      role: 'LABEL',
      token: 'tok_lbl_pending',
      profileStatus: 'PENDING_REVIEW',
      artistType: 'Label'
    });

    const ctxRes = await req('/api/label/context', {}, 'tok_lbl_pending');
    expect(ctxRes.status).toBe(200);
    expect(((await ctxRes.json()) as any).isApproved).toBe(false);

    const ovRes = await req('/api/label/overview', {}, 'tok_lbl_pending');
    expect(ovRes.status).toBe(403);
    expect(((await ovRes.json()) as any).code).toBe('PENDING_APPROVAL');
  });

  it('prevents users from self-changing account type on profile draft or submit', async () => {
    await seedUser({
      id: 'art_draft',
      email: 'draft@artist.com',
      fullName: 'Draft Artist',
      role: 'ARTIST',
      token: 'tok_art_draft',
      profileStatus: 'DRAFT',
      artistType: 'Individual Artist'
    });

    const draftRes = await req(
      '/api/artist-profile/draft',
      { method: 'PUT', body: JSON.stringify({ artistType: 'Label' }) },
      'tok_art_draft'
    );
    expect(draftRes.status).toBe(403);
    expect(((await draftRes.json()) as any).code).toBe('ACCOUNT_TYPE_LOCKED');

    const submitRes = await req(
      '/api/artist-profile/submit',
      { method: 'POST', body: JSON.stringify({ artistType: 'Label' }) },
      'tok_art_draft'
    );
    expect(submitRes.status).toBe(403);
    expect(((await submitRes.json()) as any).code).toBe('ACCOUNT_TYPE_LOCKED');
  });

  it('allows only SUPER_ADMIN to change user account type via admin endpoint', async () => {
    await seedUser({
      id: 'sa_1',
      email: 'superadmin@naadferry.online',
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
      token: 'tok_sa'
    });
    await seedUser({
      id: 'usr_target',
      email: 'target@test.com',
      fullName: 'Target User',
      role: 'ARTIST',
      token: 'tok_target'
    });

    const artistAttempt = await req(
      '/api/super-admin/users/usr_target/account-type',
      { method: 'PATCH', body: JSON.stringify({ accountType: 'LABEL' }) },
      'tok_target'
    );
    expect(artistAttempt.status).toBe(403);

    const saRes = await req(
      '/api/super-admin/users/usr_target/account-type',
      { method: 'PATCH', body: JSON.stringify({ accountType: 'LABEL', reason: 'Verified label incorporation' }) },
      'tok_sa'
    );
    expect(saRes.status).toBe(200);
    const body = (await saRes.json()) as any;
    expect(body.accountType).toBe('LABEL');
    expect(body.user.role).toBe('LABEL');
  });
});
