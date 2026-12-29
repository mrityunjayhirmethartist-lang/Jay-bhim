import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/index';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';
import { sanitizeCsvCell, resolveEffectivePermissions } from '../src/lib/labelPermissions';

function createLabelMockDb(): SqlDriver {
  const users = new Map<string, Record<string, any>>();
  const sessions = new Map<string, Record<string, any>>();
  const invitations = new Map<string, Record<string, any>>();
  const artistLinks = new Map<string, Record<string, any>>();
  const labelReleases = new Map<string, Record<string, any>>();
  const agreements = new Map<string, Record<string, any>>();
  const rights = new Map<string, Record<string, any>>();
  const splits = new Map<string, Record<string, any>>();
  const payouts = new Map<string, Record<string, any>>();
  const team = new Map<string, Record<string, any>>();
  const rolePerms = new Map<string, Record<string, any>>();
  const transfers = new Map<string, Record<string, any>>();
  const activities: Array<Record<string, any>> = [];
  const changes: Array<Record<string, any>> = [];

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

      // Safe no-ops for unrelated auxiliary queries
      if (
        l.includes('user_dashboards') ||
        l.includes('notifications') ||
        l.includes('audit_logs') ||
        l.includes('artist_profile_submissions')
      ) {
        return ok([]);
      }

      // Label Artist Invitations
      if (l.startsWith('insert into label_artist_invitations')) {
        invitations.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          label_name: params[2],
          artist_email: params[3],
          artist_name: params[4],
          artist_user_id: params[5],
          proposed_label_share_pct: params[6],
          proposed_artist_share_pct: params[7],
          message: params[8],
          status: params[9],
          response_note: params[10],
          invited_by_id: params[11],
          invited_by_email: params[12],
          invited_at: params[13],
          responded_at: params[14],
          updated_at: params[15]
        });
        return ok();
      }
      if (l.startsWith('select * from label_artist_invitations where label_owner_id = $1')) {
        return ok([...invitations.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }
      if (l.startsWith('select * from label_artist_invitations where lower(artist_email) = lower($1)')) {
        const email = String(params[0] || '').toLowerCase();
        return ok([...invitations.values()].filter((r) => String(r.artist_email).toLowerCase() === email) as T[]);
      }
      if (l.startsWith('select * from label_artist_invitations where id = $1')) {
        const row = invitations.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (l.startsWith('update label_artist_invitations')) {
        const row = invitations.get(String(params[0]));
        if (row) {
          row.status = params[1];
          row.response_note = params[2];
          if (params[3]) row.artist_user_id = params[3];
          row.responded_at = params[4];
          row.updated_at = params[5];
        }
        return ok();
      }

      // Label Artist Links
      if (l.startsWith('insert into label_artist_links')) {
        artistLinks.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          artist_user_id: params[2],
          artist_email: params[3],
          artist_name: params[4],
          stage_name: params[5],
          primary_genre: params[6],
          country: params[7],
          phone: params[8],
          spotify_url: params[9],
          apple_music_url: params[10],
          invitation_id: params[11],
          status: params[12],
          rights_granted: params[13],
          agreement_status: params[14],
          notes: params[15],
          linked_at: params[16],
          updated_at: params[17]
        });
        return ok();
      }
      if (l.startsWith('select * from label_artist_links where id = $1 and label_owner_id = $2')) {
        const row = artistLinks.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_artist_links where label_owner_id = $1 and lower(artist_email) = lower($2)')) {
        const email = String(params[1] || '').toLowerCase();
        const found = [...artistLinks.values()].find(
          (r) => r.label_owner_id === params[0] && String(r.artist_email).toLowerCase() === email
        );
        return ok(found ? [found as T] : []);
      }
      if (l.startsWith('select * from label_artist_links where label_owner_id = $1')) {
        return ok([...artistLinks.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Label Releases
      if (l.startsWith('insert into label_releases')) {
        labelReleases.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          source_release_id: params[2],
          source_user_id: params[3],
          artist_link_id: params[4],
          artist_name: params[5],
          title: params[6],
          release_type: params[7],
          upc: params[8],
          isrc: params[9],
          catalog_number: params[10],
          label_name: params[11],
          primary_genre: params[12],
          secondary_genre: params[13],
          language: params[14],
          release_date: params[15],
          p_line: params[16],
          c_line: params[17],
          copyright_owner: params[18],
          territories: params[19],
          tracks_count: params[20],
          status: params[21],
          batch_id: params[22],
          streams: params[23],
          gross_royalty_inr: params[24],
          metadata: parseJson(params[25]) || {},
          created_by_email: params[26],
          created_at: params[27],
          updated_at: params[28]
        });
        return ok();
      }
      if (l.startsWith('select * from label_releases where id = $1 and label_owner_id = $2')) {
        const row = labelReleases.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_releases where label_owner_id = $1')) {
        return ok([...labelReleases.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }
      if (l.startsWith('update label_releases')) {
        const row = labelReleases.get(String(params[0]));
        if (row && row.label_owner_id === params[1]) {
          row.title = params[2];
          row.artist_name = params[3];
          row.release_type = params[4];
          row.upc = params[5];
          row.isrc = params[6];
          row.catalog_number = params[7];
          row.label_name = params[8];
          row.primary_genre = params[9];
          row.secondary_genre = params[10];
          row.language = params[11];
          row.release_date = params[12];
          row.p_line = params[13];
          row.c_line = params[14];
          row.copyright_owner = params[15];
          row.territories = params[16];
          row.status = params[17];
          row.metadata = parseJson(params[18]) || {};
          row.updated_at = params[19];
        }
        return ok();
      }

      // Agreements
      if (l.startsWith('insert into label_artist_agreements')) {
        agreements.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          artist_link_id: params[2],
          artist_name: params[3],
          artist_email: params[4],
          title: params[5],
          agreement_type: params[6],
          label_share_pct: params[7],
          artist_share_pct: params[8],
          territories: params[9],
          effective_date: params[10],
          expiry_date: params[11],
          status: params[12],
          document_ref: params[13],
          notes: params[14],
          created_by_email: params[15],
          signed_at: params[16],
          created_at: params[17],
          updated_at: params[18]
        });
        return ok();
      }
      if (l.startsWith('select * from label_artist_agreements where id = $1 and label_owner_id = $2')) {
        const row = agreements.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_artist_agreements where label_owner_id = $1')) {
        return ok([...agreements.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Rights
      if (l.startsWith('insert into label_rights_records')) {
        rights.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          artist_link_id: params[2],
          artist_name: params[3],
          release_id: params[4],
          release_title: params[5],
          scope_type: params[6],
          rights_type: params[7],
          territories: params[8],
          platforms: params[9],
          exclusive: params[10],
          agreement_id: params[11],
          authorization_ref: params[12],
          status: params[13],
          effective_from: params[14],
          effective_to: params[15],
          approved_by_email: params[16],
          notes: params[17],
          created_at: params[18],
          updated_at: params[19]
        });
        return ok();
      }
      if (l.startsWith('select * from label_rights_records where id = $1 and label_owner_id = $2')) {
        const row = rights.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_rights_records where label_owner_id = $1')) {
        return ok([...rights.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Splits
      if (l.startsWith('insert into label_revenue_splits')) {
        splits.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          artist_link_id: params[2],
          artist_name: params[3],
          release_id: params[4],
          release_title: params[5],
          label_share_pct: params[6],
          artist_share_pct: params[7],
          agreement_id: params[8],
          rights_record_id: params[9],
          effective_from: params[10],
          effective_to: params[11],
          status: params[12],
          notes: params[13],
          created_by_email: params[14],
          created_at: params[15],
          updated_at: params[16]
        });
        return ok();
      }
      if (l.startsWith('select * from label_revenue_splits where id = $1 and label_owner_id = $2')) {
        const row = splits.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_revenue_splits where label_owner_id = $1')) {
        return ok([...splits.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Payouts
      if (l.startsWith('insert into label_payout_records')) {
        payouts.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          artist_link_id: params[2],
          artist_name: params[3],
          artist_email: params[4],
          period_label: params[5],
          gross_amount_inr: params[6],
          label_commission_inr: params[7],
          artist_net_amount_inr: params[8],
          currency: params[9],
          payment_method: params[10],
          reference: params[11],
          status: params[12],
          notes: params[13],
          recorded_by_email: params[14],
          paid_at: params[15],
          created_at: params[16],
          updated_at: params[17]
        });
        return ok();
      }
      if (l.startsWith('select * from label_payout_records where id = $1 and label_owner_id = $2')) {
        const row = payouts.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_payout_records where label_owner_id = $1')) {
        return ok([...payouts.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Team Members
      if (l.startsWith('insert into label_team_members')) {
        team.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          member_user_id: params[2],
          full_name: params[3],
          email: params[4],
          role: params[5],
          status: params[6],
          permissions_override: parseJson(params[7]),
          invited_by_email: params[8],
          invited_at: params[9],
          joined_at: params[10],
          updated_at: params[11]
        });
        return ok();
      }
      if (l.startsWith('select * from label_team_members where id = $1 and label_owner_id = $2')) {
        const row = team.get(String(params[0]));
        return ok(row && row.label_owner_id === params[1] ? [row as T] : []);
      }
      if (l.startsWith('select * from label_team_members where (member_user_id = $1 or lower(email) = lower($2))')) {
        const uid = String(params[0]);
        const email = String(params[1] || '').toLowerCase();
        const found = [...team.values()].find(
          (m) => m.status === 'ACTIVE' && (m.member_user_id === uid || String(m.email).toLowerCase() === email)
        );
        return ok(found ? [found as T] : []);
      }
      if (l.startsWith('select * from label_team_members where label_owner_id = $1')) {
        return ok([...team.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      // Role Permissions
      if (l.startsWith('select * from label_role_permissions where label_owner_id = $1')) {
        return ok([...rolePerms.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }
      if (l.startsWith('insert into label_role_permissions')) {
        rolePerms.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          role: params[2],
          permissions: parseJson(params[3]) || {},
          updated_by_email: params[4],
          updated_at: params[5]
        });
        return ok();
      }

      // Transfer Requests
      if (l.startsWith('insert into label_transfer_requests')) {
        transfers.set(String(params[0]), {
          id: params[0],
          label_owner_id: params[1],
          label_name: params[2],
          transfer_type: params[3],
          artist_link_id: params[4],
          artist_name: params[5],
          artist_email: params[6],
          release_ids: parseJson(params[7]) || [],
          release_titles: parseJson(params[8]) || [],
          target_label_name: params[9],
          reason: params[10],
          authorization_confirmed: params[11],
          status: params[12],
          admin_notes: params[13],
          reviewed_by_email: params[14],
          submitted_by_email: params[15],
          submitted_at: params[16],
          reviewed_at: params[17],
          updated_at: params[18]
        });
        return ok();
      }
      if (l.startsWith('select * from label_transfer_requests where label_owner_id = $1')) {
        return ok([...transfers.values()].filter((r) => r.label_owner_id === params[0]) as T[]);
      }
      if (l.startsWith('select * from label_transfer_requests where id = $1')) {
        const row = transfers.get(String(params[0]));
        return ok(row ? [row as T] : []);
      }
      if (l.startsWith('select * from label_transfer_requests order by')) {
        return ok([...transfers.values()] as T[]);
      }

      // Activity & Changes
      if (l.startsWith('insert into label_activity_logs')) {
        activities.unshift({
          id: params[0],
          label_owner_id: params[1],
          actor_user_id: params[2],
          actor_email: params[3],
          actor_role: params[4],
          action: params[5],
          module: params[6],
          entity_type: params[7],
          entity_id: params[8],
          summary: params[9],
          metadata: parseJson(params[10]) || {},
          created_at: params[11]
        });
        return ok();
      }
      if (l.startsWith('select * from label_activity_logs where label_owner_id = $1')) {
        return ok(activities.filter((r) => r.label_owner_id === params[0]) as T[]);
      }
      if (l.startsWith('insert into label_change_history')) {
        changes.unshift({
          id: params[0],
          label_owner_id: params[1],
          actor_user_id: params[2],
          actor_email: params[3],
          actor_role: params[4],
          module: params[5],
          entity_type: params[6],
          entity_id: params[7],
          entity_label: params[8],
          change_type: params[9],
          old_value: parseJson(params[10]),
          new_value: parseJson(params[11]),
          created_at: params[12]
        });
        return ok();
      }
      if (l.startsWith('select * from label_change_history where label_owner_id = $1')) {
        return ok(changes.filter((r) => r.label_owner_id === params[0]) as T[]);
      }

      return ok([]);
    }
  };
}

describe('Naadferry Label Dashboard API — Security, Tenant Isolation & RBAC', () => {
  let sql: SqlDriver;
  let app: ReturnType<typeof createApp>;
  const env: WorkerEnv = {
    NODE_ENV: 'test',
    SUPER_ADMIN_EMAIL: 'superadmin@naadferry.online'
  } as WorkerEnv;

  const seedUserAndSession = async (opts: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    token: string;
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
        'APPROVED',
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

  const req = (path: string, init: RequestInit = {}, token?: string) => {
    const headers: Record<string, string> = {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...((init.headers as Record<string, string>) || {})
    };
    return app.request(`http://localhost${path}`, { ...init, headers }, env);
  };

  beforeEach(async () => {
    sql = createLabelMockDb();
    app = createApp({ sqlDriverFactory: () => sql });

    await seedUserAndSession({ id: 'label_a', email: 'labela@test.com', fullName: 'Label Alpha', role: 'LABEL_MANAGER', token: 'tok_label_a', artistType: 'Label' });
    await seedUserAndSession({ id: 'label_b', email: 'labelb@test.com', fullName: 'Label Beta', role: 'LABEL_MANAGER', token: 'tok_label_b', artistType: 'Label' });
    await seedUserAndSession({ id: 'artist_1', email: 'artist1@test.com', fullName: 'Aarav One', role: 'artist', token: 'tok_artist_1' });
    await seedUserAndSession({ id: 'artist_2', email: 'artist2@test.com', fullName: 'Meera Two', role: 'artist', token: 'tok_artist_2' });
    await seedUserAndSession({ id: 'cat_mgr', email: 'catmgr@test.com', fullName: 'Cat Manager', role: 'artist', token: 'tok_cat_mgr' });
    await seedUserAndSession({ id: 'fin_mgr', email: 'finmgr@test.com', fullName: 'Fin Manager', role: 'artist', token: 'tok_fin_mgr' });
    await seedUserAndSession({ id: 'viewer_1', email: 'viewer@test.com', fullName: 'Read Viewer', role: 'artist', token: 'tok_viewer' });
    await seedUserAndSession({ id: 'sa_1', email: 'superadmin@naadferry.online', fullName: 'Super Admin', role: 'SUPER_ADMIN', token: 'tok_sa' });
  });

  it('rejects unauthenticated and non-label artist access', async () => {
    expect((await req('/api/label/context')).status).toBe(401);
    expect((await req('/api/label/overview')).status).toBe(401);

    const artistRes = await req('/api/label/context', {}, 'tok_artist_1');
    expect(artistRes.status).toBe(403);
    const body = (await artistRes.json()) as any;
    expect(body.code).toBe('LABEL_ACCESS_REQUIRED');
  });

  it('enforces invitation acceptance, blocks wrong artist, and never auto-grants rights', async () => {
    const invRes = await req(
      '/api/label/invitations',
      {
        method: 'POST',
        body: JSON.stringify({ artistName: 'Aarav One', artistEmail: 'artist1@test.com', proposedLabelSharePct: 25 })
      },
      'tok_label_a'
    );
    expect(invRes.status).toBe(201);
    const { invitation } = (await invRes.json()) as any;

    // Roster stays empty before acceptance
    const preRoster = (await (await req('/api/label/artists', {}, 'tok_label_a')).json()) as any;
    expect(preRoster.artists).toHaveLength(0);

    // Wrong artist cannot accept
    const wrongRes = await req(
      `/api/artist/label-invitations/${invitation.id}/respond`,
      { method: 'POST', body: JSON.stringify({ decision: 'accept' }) },
      'tok_artist_2'
    );
    expect(wrongRes.status).toBe(403);

    // Correct artist accepts — rights remain FALSE
    const okRes = await req(
      `/api/artist/label-invitations/${invitation.id}/respond`,
      { method: 'POST', body: JSON.stringify({ decision: 'accept' }) },
      'tok_artist_1'
    );
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as any;
    expect(okBody.rightsAutoGranted).toBe(false);
    expect(okBody.artistLink.rightsGranted).toBe(false);
    expect(okBody.artistLink.agreementStatus).toBe('NONE');

    // Now visible on Label A roster only, NOT Label B
    const rosterA = (await (await req('/api/label/artists', {}, 'tok_label_a')).json()) as any;
    const rosterB = (await (await req('/api/label/artists', {}, 'tok_label_b')).json()) as any;
    expect(rosterA.artists).toHaveLength(1);
    expect(rosterB.artists).toHaveLength(0);

    // Label B cannot fetch Label A's artist details directly
    const crossRes = await req(`/api/label/artists/${rosterA.artists[0].id}`, {}, 'tok_label_b');
    expect(crossRes.status).toBe(404);
  });

  it('blocks ACTIVE revenue split until an active agreement or rights record exists', async () => {
    const inv = (await (await req('/api/label/invitations', { method: 'POST', body: JSON.stringify({ artistName: 'Aarav One', artistEmail: 'artist1@test.com' }) }, 'tok_label_a')).json()) as any;
    const accepted = (await (await req(`/api/artist/label-invitations/${inv.invitation.id}/respond`, { method: 'POST', body: JSON.stringify({ decision: 'accept' }) }, 'tok_artist_1')).json()) as any;
    const artistLinkId = accepted.artistLink.id;

    // Attempt ACTIVE split without rights or agreement -> 400
    const blocked = await req(
      '/api/label/royalties/splits',
      { method: 'POST', body: JSON.stringify({ artistLinkId, labelSharePct: 30, status: 'ACTIVE' }) },
      'tok_label_a'
    );
    expect(blocked.status).toBe(400);
    expect(((await blocked.json()) as any).code).toBe('AUTHORIZATION_REQUIRED_FOR_SPLIT');

    // Activate a rights authorization record
    const rightsRes = await req(
      '/api/label/rights',
      { method: 'POST', body: JSON.stringify({ artistLinkId, rightsType: 'Digital Distribution', status: 'ACTIVE' }) },
      'tok_label_a'
    );
    expect(rightsRes.status).toBe(201);

    // Now ACTIVE split succeeds
    const allowed = await req(
      '/api/label/royalties/splits',
      { method: 'POST', body: JSON.stringify({ artistLinkId, labelSharePct: 30, status: 'ACTIVE' }) },
      'tok_label_a'
    );
    expect(allowed.status).toBe(201);
  });

  it('enforces backend Team RBAC and locks roles:manage to OWNER', async () => {
    await req('/api/label/team/invite', { method: 'POST', body: JSON.stringify({ fullName: 'Cat Manager', email: 'catmgr@test.com', role: 'CATALOGUE_MANAGER' }) }, 'tok_label_a');
    await req('/api/label/team/invite', { method: 'POST', body: JSON.stringify({ fullName: 'Fin Manager', email: 'finmgr@test.com', role: 'FINANCE_MANAGER' }) }, 'tok_label_a');
    await req('/api/label/team/invite', { method: 'POST', body: JSON.stringify({ fullName: 'Read Viewer', email: 'viewer@test.com', role: 'VIEWER' }) }, 'tok_label_a');

    // CATALOGUE_MANAGER cannot manage payouts or edit roles
    expect((await req('/api/label/payouts', { method: 'POST', body: JSON.stringify({ artistLinkId: 'x', periodLabel: 'Q4', grossAmountInr: 100 }) }, 'tok_cat_mgr')).status).toBe(403);
    expect((await req('/api/label/roles/VIEWER', { method: 'PUT', body: JSON.stringify({ permissions: { 'roles:manage': true } }) }, 'tok_cat_mgr')).status).toBe(403);

    // FINANCE_MANAGER cannot bulk upload catalogue
    expect((await req('/api/label/catalogue/bulk', { method: 'POST', body: JSON.stringify({ items: [{ title: 'T', artistName: 'A' }] }) }, 'tok_fin_mgr')).status).toBe(403);

    // VIEWER can read but cannot invite artists
    expect((await req('/api/label/artists', {}, 'tok_viewer')).status).toBe(200);
    expect((await req('/api/label/invitations', { method: 'POST', body: JSON.stringify({ artistName: 'X', artistEmail: 'x@test.com' }) }, 'tok_viewer')).status).toBe(403);

    // Even when OWNER updates role permissions, roles:manage is forced false
    const rolePut = await req('/api/label/roles/MANAGER', { method: 'PUT', body: JSON.stringify({ permissions: { 'roles:manage': true, 'analytics:read': true } }) }, 'tok_label_a');
    expect(rolePut.status).toBe(200);
    expect(((await rolePut.json()) as any).permissions['roles:manage']).toBe(false);
    expect(resolveEffectivePermissions('MANAGER', { 'roles:manage': true })['roles:manage']).toBe(false);
  });

  it('records change history on bulk metadata update and neutralizes CSV formulas', async () => {
    const bulkRes = await req(
      '/api/label/catalogue/bulk',
      { method: 'POST', body: JSON.stringify({ items: [{ title: '=SUM(1,2)', artistName: '@Malicious', primaryGenre: 'Pop' }] }) },
      'tok_label_a'
    );
    expect(bulkRes.status).toBe(201);
    const { created } = (await bulkRes.json()) as any;
    const relId = created[0].id;

    const patchRes = await req(
      '/api/label/catalogue/bulk-metadata',
      { method: 'PATCH', body: JSON.stringify({ releaseIds: [relId], updates: { primaryGenre: 'Classical Fusion' } }) },
      'tok_label_a'
    );
    expect(patchRes.status).toBe(200);

    const changesRes = (await (await req('/api/label/audit/changes', {}, 'tok_label_a')).json()) as any;
    expect(changesRes.changes).toHaveLength(1);
    expect(changesRes.changes[0].oldValue.primaryGenre).toBe('Pop');
    expect(changesRes.changes[0].newValue.primaryGenre).toBe('Classical Fusion');

    const csvRes = await req('/api/label/royalties/reports?scope=label&format=csv', {}, 'tok_label_a');
    expect(csvRes.status).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain("'=SUM(1,2)");
    expect(csvText).toContain("'@Malicious");
    expect(sanitizeCsvCell('=cmd|calc')).toBe("'=cmd|calc");
  });

  it('restricts transfer review strictly to Super Admin', async () => {
    const createRes = await req(
      '/api/label/transfers',
      {
        method: 'POST',
        body: JSON.stringify({
          transferType: 'INCOMING',
          artistName: 'Aarav One',
          reason: 'Signed NOC attached.',
          authorizationConfirmed: true
        })
      },
      'tok_label_a'
    );
    expect(createRes.status).toBe(201);
    const { transfer } = (await createRes.json()) as any;

    expect((await req('/api/super-admin/label-transfers', {}, 'tok_label_a')).status).toBe(403);
    expect((await req(`/api/super-admin/label-transfers/${transfer.id}/review`, { method: 'POST', body: JSON.stringify({ decision: 'approve' }) }, 'tok_label_a')).status).toBe(403);

    const reviewRes = await req(
      `/api/super-admin/label-transfers/${transfer.id}/review`,
      { method: 'POST', body: JSON.stringify({ decision: 'approve', notes: 'NOC verified.' }) },
      'tok_sa'
    );
    expect(reviewRes.status).toBe(200);
    expect(((await reviewRes.json()) as any).transfer.status).toBe('APPROVED');
  });
});
