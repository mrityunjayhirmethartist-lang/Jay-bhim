import { describe, expect, it, beforeEach, vi, afterEach } from 'vitest';
import { createApp } from '../src/index';
import { SqlDriver, SqlQueryResult, WorkerEnv } from '../src/types';
import { hashPassword, hmacSha256Hex, sha256Hex } from '../src/lib/crypto';
import { ensureUserUnsubscribeToken } from '../src/lib/automationHelpers';
import { parseCsvPreview, parseXlsxPreview } from '../src/lib/spreadsheet';
import { MIME_CSV, MIME_XLSX } from '../src/lib/xlsxGenerator';

/**
 * In-memory PostgreSQL-compatible stateful SqlDriver shared across separate
 * Worker instances (`workerA`, `workerB`) to verify stateless Cloudflare Worker
 * horizontal scaling without relying on isolate memory.
 */
function createMockPgDriver(): SqlDriver {
  const users = new Map<string, Record<string, any>>();
  const otpCodes = new Map<string, Record<string, any>>();
  const authRateLimits = new Map<string, Record<string, any>>();
  const sessions = new Map<string, Record<string, any>>();
  const dashboards = new Map<string, Record<string, any>>();
  const orders = new Map<string, Record<string, any>>();
  const webhookEvents = new Map<string, Record<string, any>>();
  const notifications = new Map<string, Record<string, any>>();
  const auditLogs: Array<Record<string, any>> = [];
  const pricingAuditLogs: Array<Record<string, any>> = [];
  const platformSettings = new Map<string, any>();
  const uploadedFiles = new Map<string, Record<string, any>>();
  const artistProfileSubmissions = new Map<string, Record<string, any>>();
  const agreementTemplates = new Map<string, Record<string, any>>();
  const signedAgreements = new Map<string, Record<string, any>>();
  const promotionalAllocations = new Map<string, Record<string, any>>();
  const approvalRequests = new Map<string, Record<string, any>>();
  const aiUsageLogs: Array<Record<string, any>> = [];
  const aiServiceSettings = new Map<string, any>();
  const aiReviewJobs = new Map<string, Record<string, any>>();
  const aiReviewResults = new Map<string, Record<string, any>>();
  const complianceReports = new Map<string, Record<string, any>>();
  const reviewHistory: Array<Record<string, any>> = [];
  const aiAuditLogs: Array<Record<string, any>> = [];
  const appeals = new Map<string, Record<string, any>>();
  const audioFingerprints = new Map<string, Record<string, any>>();
  const acoustidMatches = new Map<string, Record<string, any>>();
  const emailQueue = new Map<string, Record<string, any>>();
  const ledgerEntries = new Map<string, Record<string, any>>();
  const royaltyStatements = new Map<string, Record<string, any>>();
  const payoutRequests = new Map<string, Record<string, any>>();

  const ok = <T = Record<string, any>>(rows: T[] = [], rowCount?: number): SqlQueryResult<T> => ({
    rows,
    rowCount: rowCount ?? rows.length
  });

  const parseJsonParam = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);

  return {
    async query<T = Record<string, any>>(rawSql: string, params: unknown[] = []): Promise<SqlQueryResult<T>> {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      const sqlLower = sql.toLowerCase();

      if (sql === 'SELECT 1') {
        return ok([{ '?column?': 1 }] as any);
      }

      if (
        sqlLower.includes('current_database()') &&
        sqlLower.includes('current_schema()') &&
        sqlLower.includes('current_user')
      ) {
        return ok([
          {
            database_name: 'neondb',
            schema_name: 'public',
            database_user: 'neondb_owner'
          } as T
        ]);
      }

      if (sqlLower.includes("to_regclass('public.users')")) {
        return ok([
          {
            users_tbl: 'users',
            otp_codes_tbl: 'otp_codes',
            sessions_tbl: 'sessions',
            auth_rate_limits_tbl: 'auth_rate_limits',
            user_dashboards_tbl: 'user_dashboards',
            platform_settings_tbl: 'platform_settings',
            audit_logs_tbl: 'audit_logs',
            notifications_tbl: 'notifications',
            razorpay_orders_tbl: 'razorpay_orders',
            razorpay_webhook_events_tbl: 'razorpay_webhook_events',
            financial_ledger_entries_tbl: 'financial_ledger_entries',
            verified_royalty_statements_tbl: 'verified_royalty_statements',
            payout_requests_tbl: 'payout_requests',
            uploaded_files_tbl: 'uploaded_files',
            email_queue_tbl: 'email_queue'
          } as T
        ]);
      }

      // USERS
      if (sqlLower.includes("where upper(role) = 'super_admin'")) {
        const hasSa = [...users.values()].some(
          (u) =>
            String(u.role || '').trim().toUpperCase() === 'SUPER_ADMIN' &&
            Boolean(u.is_active) &&
            u.account_status !== 'suspended' &&
            u.account_status !== 'terminated'
        );
        return ok([{ has_sa: hasSa } as T]);
      }
      if (sqlLower.startsWith('select * from users where lower(email) = lower($1)')) {
        const target = String(params[0] || '').toLowerCase();
        const found = [...users.values()].find((u) => String(u.email).toLowerCase() === target);
        return ok(found ? [found as T] : []);
      }
      if (sqlLower.startsWith('select * from users where id = $1')) {
        const u = users.get(String(params[0]));
        return ok(u ? [u as T] : []);
      }
      if (sqlLower.startsWith('select * from users where promo_opt_out_token = $1')) {
        const found = [...users.values()].find((u) => u.promo_opt_out_token === params[0]);
        return ok(found ? [found as T] : []);
      }
      if (sqlLower === 'select * from users order by created_at desc') {
        const list = [...users.values()].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        return ok(list as T[]);
      }
      if (sqlLower.startsWith('insert into users')) {
        const row = {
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
          kyc: parseJsonParam(params[11]),
          artist_profile: parseJsonParam(params[12]),
          artist_profile_status: params[13],
          promo_opt_out: Boolean(params[14]),
          promo_opt_out_at: params[15],
          promo_opt_out_token: params[16],
          created_at: params[17] || new Date().toISOString()
        };
        users.set(String(row.id), row);
        return ok([], 1);
      }
      if (sqlLower.startsWith('delete from users where lower(email) = lower($1)')) {
        const target = String(params[0] || '').toLowerCase();
        let count = 0;
        for (const [id, u] of users.entries()) {
          if (String(u.email).toLowerCase() === target) {
            users.delete(id);
            count++;
          }
        }
        return ok([], count);
      }

      // OTP CODES
      if (sqlLower.startsWith('insert into otp_codes')) {
        otpCodes.set(String(params[0]), {
          key: params[0],
          email: params[1],
          purpose: params[2],
          code_hash: params[3],
          expires_at: Number(params[4]),
          attempts: Number(params[5]),
          last_sent_at: Number(params[6])
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from otp_codes where key = $1')) {
        const r = otpCodes.get(String(params[0]));
        return ok(r ? [r as T] : []);
      }
      if (sqlLower.startsWith('delete from otp_codes where key = $1 and expires_at > $2 returning email')) {
        const key = String(params[0]);
        const now = Number(params[1]);
        const r = otpCodes.get(key);
        otpCodes.delete(key);
        if (r && Number(r.expires_at) > now) {
          return ok([{ email: r.email } as T], 1);
        }
        return ok([], 0);
      }
      if (sqlLower.startsWith('delete from otp_codes where key = $1')) {
        const existed = otpCodes.delete(String(params[0]));
        return ok([], existed ? 1 : 0);
      }

      // AUTH RATE LIMITS
      if (sqlLower.startsWith('select count, window_reset_at from auth_rate_limits where key = $1')) {
        const r = authRateLimits.get(String(params[0]));
        return ok(r ? [r as T] : []);
      }
      if (sqlLower.startsWith('select count, locked_until, last_attempt from auth_rate_limits where key = $1')) {
        const r = authRateLimits.get(String(params[0]));
        return ok(r ? [r as T] : []);
      }
      if (sqlLower.includes("from auth_rate_limits where key like 'login_fail:%'")) {
        const rows = [...authRateLimits.values()]
          .filter((r) => String(r.key).startsWith('login_fail:'))
          .sort((a, b) => Number(b.last_attempt) - Number(a.last_attempt));
        return ok(rows as T[]);
      }
      if (sqlLower.startsWith('insert into auth_rate_limits')) {
        if (params.length === 5) {
          authRateLimits.set(String(params[0]), {
            key: params[0],
            count: Number(params[1]),
            locked_until: Number(params[2]),
            last_attempt: Number(params[3]),
            window_reset_at: Number(params[4])
          });
        } else {
          authRateLimits.set(String(params[0]), {
            key: params[0],
            count: 1,
            locked_until: 0,
            last_attempt: Number(params[1]),
            window_reset_at: Number(params[2])
          });
        }
        return ok([], 1);
      }
      if (sqlLower.startsWith('update auth_rate_limits set count = count + 1')) {
        const r = authRateLimits.get(String(params[0]));
        if (r) {
          r.count = Number(r.count) + 1;
          r.last_attempt = Number(params[1]);
        }
        return ok([], r ? 1 : 0);
      }
      if (sqlLower.startsWith('delete from auth_rate_limits where key = $1')) {
        const existed = authRateLimits.delete(String(params[0]));
        return ok([], existed ? 1 : 0);
      }

      // SESSIONS
      if (sqlLower.startsWith('insert into sessions')) {
        const prev = sessions.get(String(params[0]));
        sessions.set(String(params[0]), {
          token: params[0],
          user_id: params[1],
          expires_at: Number(params[2]),
          created_at_ms: prev?.created_at_ms ?? Number(params[3]),
          last_seen_at_ms: Number(params[4])
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from sessions where token = $1')) {
        const s = sessions.get(String(params[0]));
        return ok(s ? [s as T] : []);
      }
      if (sqlLower.startsWith('delete from sessions where token = $1')) {
        const existed = sessions.delete(String(params[0]));
        return ok([], existed ? 1 : 0);
      }
      if (sqlLower.startsWith('delete from sessions where user_id = $1')) {
        let count = 0;
        for (const [t, s] of sessions.entries()) {
          if (s.user_id === params[0]) {
            sessions.delete(t);
            count++;
          }
        }
        return ok([], count);
      }
      if (sqlLower.startsWith('select token, user_id, expires_at, created_at_ms, last_seen_at_ms from sessions')) {
        const now = Number(params[0]);
        const active = [...sessions.values()].filter((s) => Number(s.expires_at) > now);
        return ok(active as T[]);
      }

      // DASHBOARDS
      if (sqlLower.startsWith('select data from user_dashboards where user_id = $1')) {
        const d = dashboards.get(String(params[0]));
        return ok(d ? [{ data: d.data } as T] : []);
      }
      if (sqlLower === 'select user_id, data from user_dashboards') {
        return ok([...dashboards.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into user_dashboards')) {
        dashboards.set(String(params[0]), {
          user_id: params[0],
          data: parseJsonParam(params[1])
        });
        return ok([], 1);
      }

      // ORDERS & WEBHOOKS
      if (sqlLower.startsWith('insert into razorpay_orders')) {
        orders.set(String(params[0]), {
          order_id: params[0],
          user_id: params[1],
          user_email: params[2],
          user_name: params[3],
          plan_id: params[4],
          plan_name: params[5],
          plan_type: params[6],
          amount: Number(params[7]),
          amount_paise: Number(params[8]),
          currency: params[9],
          status: params[10],
          recurring_consent: Boolean(params[11]),
          auto_renew: Boolean(params[12]),
          payment_id: params[13],
          signature: params[14],
          failure_reason: params[15],
          created_at: params[16],
          paid_at: params[17],
          is_test_mode: Boolean(params[18]),
          refunded_at: params[19],
          refund_reason: params[20],
          gateway: params[21] || (String(params[9] || 'INR').toUpperCase() === 'USD' ? 'PAYPAL' : 'RAZORPAY'),
          artist_country: params[22] || null,
          expected_amount: params[23] !== undefined && params[23] !== null ? Number(params[23]) : Number(params[7]),
          verified_amount: params[24] !== undefined && params[24] !== null ? Number(params[24]) : null,
          verified_currency: params[25] || null,
          verified_at: params[26] || null,
          gateway_order_id: params[27] || params[0],
          dispute_status: params[28] || null,
          dispute_reason: params[29] || null,
          disputed_at: params[30] || null,
          refunded_amount: params[31] !== undefined && params[31] !== null ? Number(params[31]) : 0
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from razorpay_orders where order_id = $1 or gateway_order_id = $1')) {
        const key = String(params[0]);
        const o = orders.get(key) || [...orders.values()].find((row) => row.gateway_order_id === key);
        return ok(o ? [o as T] : []);
      }
      if (sqlLower.startsWith('select * from razorpay_orders where order_id = $1')) {
        const o = orders.get(String(params[0]));
        return ok(o ? [o as T] : []);
      }
      if (sqlLower.startsWith('select * from razorpay_orders where payment_id = $1 and gateway = $2')) {
        const o = [...orders.values()].find((row) => row.payment_id === params[0] && row.gateway === params[1]);
        return ok(o ? [o as T] : []);
      }
      if (sqlLower.startsWith('select * from razorpay_orders where payment_id = $1')) {
        const o = [...orders.values()].find((row) => row.payment_id === params[0]);
        return ok(o ? [o as T] : []);
      }
      if (sqlLower.startsWith('select * from razorpay_orders where user_id = $1')) {
        const rows = [...orders.values()]
          .filter((o) => o.user_id === params[0])
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        return ok(rows as T[]);
      }
      if (sqlLower.startsWith('select * from razorpay_orders order by created_at desc')) {
        const rows = [...orders.values()].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        return ok(rows as T[]);
      }
      if (sqlLower.startsWith('insert into razorpay_webhook_events') && sqlLower.includes("'processing'")) {
        const eventId = String(params[0]);
        const existing = webhookEvents.get(eventId);
        if (!existing) {
          webhookEvents.set(eventId, {
            event_id: eventId,
            event_type: params[1],
            gateway: 'PAYPAL',
            status: 'processing',
            attempt_count: 1,
            last_error: null,
            updated_at: new Date().toISOString()
          });
          return ok([{ event_id: eventId } as T], 1);
        }
        const stale =
          existing.status === 'processing' &&
          Date.now() - new Date(existing.updated_at || 0).getTime() > 2 * 60 * 1000;
        if (existing.status === 'failed' || stale) {
          existing.status = 'processing';
          existing.attempt_count = Number(existing.attempt_count || 0) + 1;
          existing.last_error = null;
          existing.updated_at = new Date().toISOString();
          webhookEvents.set(eventId, existing);
          return ok([{ event_id: eventId } as T], 1);
        }
        return ok([], 0);
      }
      if (sqlLower.startsWith('select status from razorpay_webhook_events where event_id = $1')) {
        const existing = webhookEvents.get(String(params[0]));
        return ok(existing ? [{ status: existing.status || 'completed' } as T] : []);
      }
      if (sqlLower.startsWith("update razorpay_webhook_events") && sqlLower.includes("status = 'completed'")) {
        const existing = webhookEvents.get(String(params[0]));
        if (existing) {
          existing.status = 'completed';
          existing.last_error = null;
          existing.completed_at = new Date().toISOString();
          existing.updated_at = new Date().toISOString();
        }
        return ok([], existing ? 1 : 0);
      }
      if (sqlLower.startsWith("update razorpay_webhook_events") && sqlLower.includes("status = 'failed'")) {
        const existing = webhookEvents.get(String(params[0]));
        if (existing) {
          existing.status = 'failed';
          existing.last_error = String(params[1] || '');
          existing.updated_at = new Date().toISOString();
        }
        return ok([], existing ? 1 : 0);
      }
      if (sqlLower.startsWith('insert into razorpay_webhook_events')) {
        const eventId = String(params[0]);
        if (webhookEvents.has(eventId)) return ok([], 0);
        webhookEvents.set(eventId, { event_id: eventId, event_type: params[1], gateway: params[2] || 'RAZORPAY', status: 'completed' });
        return ok([{ event_id: eventId } as T], 1);
      }
      if (sqlLower.startsWith('insert into pricing_audit_logs')) {
        pricingAuditLogs.unshift({
          id: params[0],
          admin_id: params[1],
          admin_email: params[2],
          region: params[3],
          plan_id: params[4],
          currency: params[5],
          previous_price: params[6],
          new_price: params[7],
          previous_enabled: params[8],
          new_enabled: params[9],
          reason: params[10],
          created_at: params[11] || new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from pricing_audit_logs order by created_at desc')) {
        return ok(pricingAuditLogs.slice(0, Number(params[0] || 100)) as T[]);
      }

      // NOTIFICATIONS
      if (sqlLower.startsWith('insert into notifications')) {
        notifications.set(String(params[0]), {
          id: params[0],
          recipient_user_id: params[1],
          release_id: params[2],
          notification_type: params[3],
          title: params[4],
          message: params[5],
          admin_reason: params[6],
          release_title: params[7],
          artist_name: params[8],
          artwork_url: params[9],
          created_at: params[10],
          expires_at: Number(params[11]),
          read_at: params[12],
          dismissed_at: params[13]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from notifications where id = $1')) {
        const n = notifications.get(String(params[0]));
        return ok(n ? [n as T] : []);
      }
      if (sqlLower.startsWith('select * from notifications where recipient_user_id = $1')) {
        const rows = [...notifications.values()].filter((n) => n.recipient_user_id === params[0]);
        return ok(rows as T[]);
      }

      // AUDIT LOGS
      if (sqlLower.startsWith('insert into audit_logs')) {
        if (!auditLogs.some((a) => a.id === params[0])) {
          auditLogs.unshift({
            id: params[0],
            actor_email: params[1],
            actor_role: params[2],
            action: params[3],
            entity_type: params[4],
            entity_id: params[5],
            details: params[6],
            timestamp: params[7]
          });
        }
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from audit_logs order by timestamp desc limit $1')) {
        return ok(auditLogs.slice(0, Number(params[0] || 500)) as T[]);
      }

      // PLATFORM SETTINGS
      if (sqlLower.startsWith('insert into platform_settings')) {
        platformSettings.set(String(params[0]), parseJsonParam(params[1]));
        return ok([], 1);
      }
      if (sqlLower.startsWith('select value from platform_settings where key = $1')) {
        return ok(platformSettings.has(String(params[0])) ? [{ value: platformSettings.get(String(params[0])) } as T] : []);
      }

      // UPLOADED FILES
      if (sqlLower.startsWith('insert into uploaded_files')) {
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
      if (sqlLower.includes('from uploaded_files where id = $1')) {
        const f = uploadedFiles.get(String(params[0]));
        return ok(f ? [f as T] : []);
      }

      // ARTIST PROFILE SUBMISSIONS
      if (sqlLower.startsWith('insert into artist_profile_submissions')) {
        artistProfileSubmissions.set(String(params[1]), {
          id: params[0],
          user_id: params[1],
          user_email: params[2],
          status: params[3],
          completion_percent: Number(params[4]),
          profile_data: parseJsonParam(params[5]),
          review_notes: params[6],
          rejection_reason: params[7],
          reviewed_by: params[8],
          submitted_at: params[9],
          reviewed_at: params[10],
          updated_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from artist_profile_submissions where user_id = $1')) {
        const s = artistProfileSubmissions.get(String(params[0]));
        return ok(s ? [s as T] : []);
      }
      if (sqlLower.startsWith('select * from artist_profile_submissions where status = $1')) {
        return ok([...artistProfileSubmissions.values()].filter((s) => s.status === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from artist_profile_submissions order by updated_at desc')) {
        return ok([...artistProfileSubmissions.values()] as T[]);
      }

      // AGREEMENT TEMPLATES & SIGNED AGREEMENTS
      if (sqlLower.startsWith('select coalesce(max(version), 0)::int as max_ver from agreement_templates')) {
        const type = String(params[0] || 'artist').toLowerCase();
        const maxVer = [...agreementTemplates.values()]
          .filter((t) => String(t.agreement_type).toLowerCase() === type)
          .reduce((m, t) => Math.max(m, Number(t.version || 0)), 0);
        return ok([{ max_ver: maxVer } as T]);
      }
      if (sqlLower.startsWith('insert into agreement_templates')) {
        agreementTemplates.set(String(params[0]), {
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
      if (sqlLower.startsWith('update agreement_templates set is_active = false')) {
        const type = String(params[0] || '').toLowerCase();
        const excludeId = params[1] ? String(params[1]) : null;
        for (const t of agreementTemplates.values()) {
          if (String(t.agreement_type).toLowerCase() === type && (!excludeId || t.id !== excludeId)) {
            t.is_active = false;
          }
        }
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from agreement_templates where agreement_type = $1 and is_active = true')) {
        const type = String(params[0] || '').toLowerCase();
        const found = [...agreementTemplates.values()]
          .filter((t) => String(t.agreement_type).toLowerCase() === type && t.is_active)
          .sort((a, b) => Number(b.version) - Number(a.version))[0];
        return ok(found ? [found as T] : []);
      }
      if (sqlLower.startsWith('select * from agreement_templates where agreement_type = $1')) {
        const type = String(params[0] || '').toLowerCase();
        return ok([...agreementTemplates.values()].filter((t) => String(t.agreement_type).toLowerCase() === type) as T[]);
      }
      if (sqlLower.startsWith('select * from agreement_templates order by')) {
        return ok([...agreementTemplates.values()] as T[]);
      }
      if (sqlLower.startsWith('select * from agreement_templates where id = $1 or file_id = $1')) {
        const needle = String(params[0]);
        const found = [...agreementTemplates.values()].find((t) => t.id === needle || t.file_id === needle);
        return ok(found ? [found as T] : []);
      }
      if (sqlLower.startsWith('insert into signed_agreements')) {
        signedAgreements.set(String(params[0]), {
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
      if (sqlLower.startsWith('select * from signed_agreements where user_id = $1')) {
        const rows = [...signedAgreements.values()]
          .filter((r) => r.user_id === String(params[0]))
          .sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at)));
        return ok(rows as T[]);
      }
      if (sqlLower.startsWith('select * from signed_agreements where id = $1 or file_id = $1')) {
        const needle = String(params[0]);
        const found = [...signedAgreements.values()].find((r) => r.id === needle || r.file_id === needle);
        return ok(found ? [found as T] : []);
      }
      if (sqlLower.startsWith('select * from signed_agreements order by')) {
        const rows = [...signedAgreements.values()].sort((a, b) =>
          String(b.submitted_at).localeCompare(String(a.submitted_at))
        );
        return ok(rows as T[]);
      }
      if (sqlLower.startsWith('update signed_agreements set status = $2')) {
        const row = signedAgreements.get(String(params[0]));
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

      // PROMOTIONAL ALLOCATIONS
      if (sqlLower.startsWith("update promotional_allocations set status = 'expired'")) {
        const now = Date.now();
        for (const p of promotionalAllocations.values()) {
          if (p.status === 'ACTIVE' && new Date(p.expires_at).getTime() <= now) {
            p.status = 'EXPIRED';
          }
        }
        return ok([], 0);
      }
      if (sqlLower.startsWith('select * from promotional_allocations order by slot_number asc')) {
        return ok([...promotionalAllocations.values()].sort((a, b) => a.slot_number - b.slot_number) as T[]);
      }
      if (sqlLower.startsWith('select * from promotional_allocations where user_id = $1')) {
        const p = promotionalAllocations.get(String(params[0]));
        return ok(p ? [p as T] : []);
      }
      if (sqlLower.startsWith("select slot_number from promotional_allocations where status != 'revoked'")) {
        return ok(
          [...promotionalAllocations.values()]
            .filter((p) => p.status !== 'REVOKED')
            .map((p) => ({ slot_number: p.slot_number })) as T[]
        );
      }
      if (sqlLower.startsWith('insert into promotional_allocations')) {
        const maxSlots = Number(params[8] || 10);
        const used = [...promotionalAllocations.values()].filter((p) => p.status !== 'REVOKED').length;
        if (used >= maxSlots || promotionalAllocations.has(String(params[2]))) {
          return ok([], 0);
        }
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
        promotionalAllocations.set(String(row.user_id), row);
        return ok([row as T], 1);
      }
      if (sqlLower.startsWith("update promotional_allocations set status = 'revoked'")) {
        const p = promotionalAllocations.get(String(params[0]));
        if (!p) return ok([], 0);
        p.status = 'REVOKED';
        p.revoked_at = new Date().toISOString();
        p.revoked_by = params[1];
        if (params[2]) p.notes = params[2];
        return ok([p as T], 1);
      }

      // ADMIN APPROVAL REQUESTS
      if (sqlLower.startsWith('insert into admin_approval_requests')) {
        approvalRequests.set(String(params[0]), {
          id: params[0],
          type: params[1],
          entity_type: params[2],
          entity_id: params[3],
          target_user_id: params[4],
          target_user_email: params[5],
          title: params[6],
          description: params[7],
          payload: parseJsonParam(params[8]),
          ai_summary: params[9],
          risk_level: params[10],
          requested_by: params[11],
          status: params[12],
          decided_by: params[13],
          decision_reason: params[14],
          created_at: params[15] || new Date().toISOString(),
          decided_at: params[16]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from admin_approval_requests where status = $1')) {
        return ok([...approvalRequests.values()].filter((r) => r.status === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from admin_approval_requests order by created_at desc')) {
        return ok([...approvalRequests.values()] as T[]);
      }
      if (sqlLower.startsWith('select * from admin_approval_requests where id = $1')) {
        const r = approvalRequests.get(String(params[0]));
        return ok(r ? [r as T] : []);
      }

      // EMAIL QUEUE
      if (sqlLower.startsWith('insert into email_queue')) {
        emailQueue.set(String(params[0]), {
          id: params[0],
          recipient_email: params[1],
          subject: params[2],
          purpose: params[3],
          payload: parseJsonParam(params[4]),
          status: params[5],
          attempts: Number(params[6]),
          last_error: params[7],
          created_at: new Date().toISOString(),
          sent_at: params[8]
        });
        return ok([], 1);
      }
      if (sqlLower.includes('from email_queue group by status')) {
        const counts = new Map<string, number>();
        for (const e of emailQueue.values()) {
          counts.set(e.status, (counts.get(e.status) || 0) + 1);
        }
        return ok([...counts.entries()].map(([status, cnt]) => ({ status, cnt })) as T[]);
      }
      if (sqlLower.includes('from email_queue order by created_at desc')) {
        return ok([...emailQueue.values()].slice(0, 50) as T[]);
      }

      // FINANCIAL LEDGER / STATEMENTS / PAYOUTS
      if (sqlLower.startsWith('insert into financial_ledger_entries')) {
        ledgerEntries.set(String(params[0]), {
          id: params[0],
          user_id: params[1],
          entry_type: params[2],
          amount_inr: Number(params[3]),
          status: params[4],
          reference_id: params[5],
          statement_month: params[6],
          description: params[7],
          source: params[8],
          created_by: params[9],
          created_at: params[10] || new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from financial_ledger_entries where user_id = $1')) {
        return ok([...ledgerEntries.values()].filter((e) => e.user_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from financial_ledger_entries order by created_at desc')) {
        return ok([...ledgerEntries.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into verified_royalty_statements')) {
        royaltyStatements.set(String(params[0]), {
          id: params[0],
          user_id: params[1],
          month: params[2],
          month_label: params[3],
          status: params[4],
          gross_royalty: Number(params[5]),
          net_royalty: Number(params[6]),
          streams: Number(params[7]),
          dsp_breakdown: parseJsonParam(params[8]),
          statement_ref: params[9],
          payout_date: params[10],
          verified_by: params[11],
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from verified_royalty_statements where user_id = $1')) {
        return ok([...royaltyStatements.values()].filter((s) => s.user_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from verified_royalty_statements order by month desc')) {
        return ok([...royaltyStatements.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into payout_requests')) {
        payoutRequests.set(String(params[0]), {
          id: params[0],
          user_id: params[1],
          amount_inr: Number(params[2]),
          method: params[3],
          details: params[4],
          reference: params[5],
          status: params[6],
          processed_by: params[7],
          notes: params[8],
          created_at: params[9] || new Date().toISOString(),
          processed_at: params[10]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from payout_requests where user_id = $1')) {
        return ok([...payoutRequests.values()].filter((p) => p.user_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from payout_requests order by created_at desc')) {
        return ok([...payoutRequests.values()] as T[]);
      }

      // AI TABLES
      if (sqlLower.startsWith('insert into ai_usage_logs')) {
        aiUsageLogs.unshift({
          id: params[0],
          feature: params[1],
          model: params[2],
          prompt_tokens: Number(params[3]),
          completion_tokens: Number(params[4]),
          total_tokens: Number(params[5]),
          estimated_cost_usd: Number(params[6]),
          actor_email: params[7],
          entity_id: params[8],
          success: Boolean(params[9]),
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from ai_usage_logs order by created_at desc')) {
        return ok(aiUsageLogs.slice(0, 500) as T[]);
      }
      if (sqlLower.startsWith("select value from ai_service_settings where key = 'default'")) {
        return ok(aiServiceSettings.has('default') ? [{ value: aiServiceSettings.get('default') } as T] : []);
      }
      if (sqlLower.startsWith('insert into ai_service_settings')) {
        aiServiceSettings.set(String(params[0]), parseJsonParam(params[1]));
        return ok([], 1);
      }
      if (sqlLower.startsWith('insert into ai_review_jobs')) {
        aiReviewJobs.set(String(params[0]), {
          id: params[0],
          release_id: params[1],
          user_id: params[2],
          status: params[3],
          trigger_type: params[4],
          attempts: Number(params[5]),
          max_attempts: Number(params[6]),
          last_error: params[7],
          created_at: params[8] || new Date().toISOString(),
          started_at: params[9],
          completed_at: params[10]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from ai_review_jobs where id = $1')) {
        const j = aiReviewJobs.get(String(params[0]));
        return ok(j ? [j as T] : []);
      }
      if (sqlLower.startsWith('select * from ai_review_jobs order by created_at desc')) {
        return ok([...aiReviewJobs.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into ai_review_results')) {
        aiReviewResults.set(String(params[0]), {
          id: params[0],
          job_id: params[1],
          release_id: params[2],
          user_id: params[3],
          decision: params[4],
          risk_score: Number(params[5]),
          summary: params[6],
          findings: parseJsonParam(params[7]),
          copyright_status: params[8],
          metadata_score: Number(params[9]),
          audio_compliance_score: Number(params[10]),
          artwork_compliance_score: Number(params[11]),
          recommended_action: params[12],
          model_used: params[13],
          raw_ai_output: parseJsonParam(params[14]),
          created_at: params[15] || new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from ai_review_results where release_id = $1')) {
        const rows = [...aiReviewResults.values()].filter((r) => r.release_id === params[0]);
        return ok(rows.slice(0, 1) as T[]);
      }
      if (sqlLower.startsWith('select * from ai_review_results order by created_at desc')) {
        return ok([...aiReviewResults.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into release_compliance_reports')) {
        complianceReports.set(String(params[0]), {
          id: params[0],
          release_id: params[1],
          user_id: params[2],
          report_version: Number(params[3]),
          overall_status: params[4],
          metadata_audit: parseJsonParam(params[5]),
          audio_audit: parseJsonParam(params[6]),
          artwork_audit: parseJsonParam(params[7]),
          duplicate_audit: parseJsonParam(params[8]),
          copyright_audit: parseJsonParam(params[9]),
          generated_at: params[10] || new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from release_compliance_reports where release_id = $1')) {
        const rows = [...complianceReports.values()].filter((r) => r.release_id === params[0]);
        return ok(rows.slice(0, 1) as T[]);
      }
      if (sqlLower.startsWith('insert into release_review_history')) {
        reviewHistory.unshift({
          id: params[0],
          release_id: params[1],
          user_id: params[2],
          actor_type: params[3],
          actor_email: params[4],
          previous_status: params[5],
          new_status: params[6],
          action: params[7],
          reason: params[8],
          details: parseJsonParam(params[9]),
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from release_review_history where release_id = $1')) {
        return ok(reviewHistory.filter((r) => r.release_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('insert into ai_audit_logs')) {
        aiAuditLogs.unshift({
          id: params[0],
          release_id: params[1],
          job_id: params[2],
          actor: params[3],
          event_type: params[4],
          message: params[5],
          metadata: parseJsonParam(params[6]),
          created_at: new Date().toISOString()
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from ai_audit_logs order by created_at desc')) {
        return ok(aiAuditLogs.slice(0, Number(params[0] || 150)) as T[]);
      }
      if (sqlLower.startsWith('insert into release_appeals')) {
        appeals.set(String(params[0]), {
          id: params[0],
          release_id: params[1],
          user_id: params[2],
          reason: params[3],
          explanation: params[4],
          evidence_urls: parseJsonParam(params[5]),
          status: params[6],
          admin_response: params[7],
          reviewed_by: params[8],
          created_at: params[9] || new Date().toISOString(),
          reviewed_at: params[10]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from release_appeals where id = $1')) {
        const a = appeals.get(String(params[0]));
        return ok(a ? [a as T] : []);
      }
      if (sqlLower.startsWith('select * from release_appeals where user_id = $1')) {
        return ok([...appeals.values()].filter((a) => a.user_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from release_appeals where release_id = $1')) {
        return ok([...appeals.values()].filter((a) => a.release_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from release_appeals where status = $1')) {
        return ok([...appeals.values()].filter((a) => a.status === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from release_appeals order by created_at desc')) {
        return ok([...appeals.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into audio_fingerprints')) {
        audioFingerprints.set(String(params[0]), {
          id: params[0],
          release_id: params[1],
          track_number: Number(params[2]),
          track_title: params[3],
          user_id: params[4],
          duration_seconds: Number(params[5]),
          fingerprint: params[6],
          fingerprint_hash: params[7],
          acoustid_lookup_id: params[8],
          file_size_bytes: params[9]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from audio_fingerprints where release_id = $1')) {
        return ok([...audioFingerprints.values()].filter((f) => f.release_id === params[0]) as T[]);
      }
      if (sqlLower.startsWith('select * from audio_fingerprints order by created_at desc')) {
        return ok([...audioFingerprints.values()] as T[]);
      }
      if (sqlLower.startsWith('insert into acoustid_matches')) {
        acoustidMatches.set(String(params[0]), {
          id: params[0],
          release_id: params[1],
          track_number: Number(params[2]),
          fingerprint_id: params[3],
          acoustid_score: Number(params[4]),
          acoustid_id: params[5],
          matched_title: params[6],
          matched_artist: params[7],
          matched_recording_mbid: params[8],
          matched_release_group: params[9],
          is_duplicate_internal: Boolean(params[10]),
          matched_internal_release_id: params[11],
          status: params[12]
        });
        return ok([], 1);
      }
      if (sqlLower.startsWith('select * from acoustid_matches where release_id = $1')) {
        return ok([...acoustidMatches.values()].filter((m) => m.release_id === params[0]) as T[]);
      }

      // OAUTH / DRIVE / GMAIL / YOUTUBE
      if (sqlLower.startsWith('delete from oauth_states')) return ok([], 0);
      if (sqlLower.startsWith('select * from youtube_connections where user_id = $1')) return ok([]);
      if (sqlLower.startsWith('select * from drive_connections where user_id = $1')) return ok([]);
      if (sqlLower.startsWith('select * from gmail_connections where user_id = $1')) return ok([]);

      throw new Error(`Unhandled SQL in mock driver: ${sql}`);
    }
  };
}

interface CapturedEmail {
  email?: string;
  otp?: string;
  purpose?: string;
  subject?: string;
}

describe('Naadferry Music Distribution Cloudflare Workers API', () => {
  let mockSql: SqlDriver;
  let capturedEmails: CapturedEmail[];
  let env: WorkerEnv;
  let workerA: ReturnType<typeof createApp>;
  let workerB: ReturnType<typeof createApp>;

  const stubFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);

    if (url.includes('script.google.com/macros/stub')) {
      const parsed = init?.body ? JSON.parse(String(init.body)) : {};
      capturedEmails.push(parsed);
      return new Response(JSON.stringify({ success: true, status: 'sent' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    if (url === 'https://api.razorpay.com/v1/orders') {
      const reqBody = init?.body ? JSON.parse(String(init.body)) : {};
      return new Response(
        JSON.stringify({
          id: 'order_rzp_live_001',
          amount: reqBody.amount,
          currency: reqBody.currency || 'INR',
          status: 'created'
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('api-m.sandbox.paypal.com/v1/oauth2/token') || url.includes('api-m.paypal.com/v1/oauth2/token')) {
      return new Response(
        JSON.stringify({ access_token: 'pp_mock_access_token_123', token_type: 'Bearer', expires_in: 3600 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/v2/checkout/orders') && init?.method === 'POST') {
      const reqBody = init?.body ? JSON.parse(String(init.body)) : {};
      (globalThis as any).__lastPayPalCreateOrderBody = reqBody;
      const pu = reqBody.purchase_units?.[0] || {};
      const orderId = 'PP_ORDER_' + Math.random().toString(36).slice(2, 10).toUpperCase();
      return new Response(
        JSON.stringify({
          id: orderId,
          status: 'PAYER_ACTION_REQUIRED',
          purchase_units: [pu],
          links: [{ rel: 'payer-action', href: `https://www.sandbox.paypal.com/checkoutnow?token=${orderId}` }]
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.match(/\/v2\/checkout\/orders\/[^/]+\/capture$/)) {
      const orderId = url.split('/v2/checkout/orders/')[1].split('/capture')[0];
      const forcePending = orderId.includes('PENDING');
      const forceWrongAmount = orderId.includes('TAMPER');
      const amountVal = forceWrongAmount ? '0.01' : url.includes('399') ? '3.99' : '15.99';
      return new Response(
        JSON.stringify({
          id: orderId,
          status: forcePending ? 'PENDING' : 'COMPLETED',
          purchase_units: [
            {
              payments: {
                captures: [
                  {
                    id: 'CAP_' + orderId,
                    status: forcePending ? 'PENDING' : 'COMPLETED',
                    amount: { currency_code: 'USD', value: amountVal }
                  }
                ]
              }
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/v1/notifications/verify-webhook-signature')) {
      const reqBody = init?.body ? JSON.parse(String(init.body)) : {};
      const valid = reqBody.transmission_sig === 'valid-paypal-sig';
      return new Response(
        JSON.stringify({ verification_status: valid ? 'SUCCESS' : 'FAILURE' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: `Unexpected external fetch to ${url}` }), { status: 500 });
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  async function seedSuperAdminUser(
    email = 'owner@rudraatma.com',
    password = 'OwnerStrongPassword99!',
    role: string = 'SUPER_ADMIN',
    driver: SqlDriver = mockSql
  ) {
    const pwHash = await hashPassword(password);
    const id = 'usr_sa_' + Math.random().toString(36).slice(2, 10);
    await driver.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status, promo_opt_out, promo_opt_out_at, promo_opt_out_token, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,NOW())`,
      [
        id,
        email.trim().toLowerCase(),
        'Naadferry Music Distribution Super Admin',
        'India',
        pwHash,
        role,
        true,
        false,
        'active',
        null,
        null,
        null,
        null,
        'DRAFT',
        false,
        null,
        null,
        new Date().toISOString()
      ]
    );
    return id;
  }

  beforeEach(async () => {
    mockSql = createMockPgDriver();
    capturedEmails = [];
    env = {
      NODE_ENV: 'production',
      APP_URL: 'https://naadferry.online',
      FRONTEND_URL: 'https://naadferry.online',
      ADMIN_LOGIN_URL: 'https://admin.naadferry.online',
      ALLOWED_ORIGINS: 'https://custom-admin-portal.example',
      API_BASE_URL: 'https://api.naadferry.online',
      DATABASE_URL: 'postgres://user:pass@ep-test.neon.tech/neondb?sslmode=require',
      GOOGLE_SCRIPT_URL: 'https://script.google.com/macros/stub/exec',
      GOOGLE_SCRIPT_SECRET: 'test-script-secret',
      RAZORPAY_KEY_ID: 'rzp_test_123456',
      RAZORPAY_KEY_SECRET: 'rzp_secret_test_key_123',
      RAZORPAY_WEBHOOK_SECRET: 'rzp_webhook_secret_456',
      SUPER_ADMIN_EMAIL: 'owner@rudraatma.com',
      SUPER_ADMIN_PASSWORD: 'OwnerStrongPassword99!',
      UNSUBSCRIBE_SECRET: 'unsub-hmac-test-secret'
    };

    await seedSuperAdminUser(env.SUPER_ADMIN_EMAIL!, env.SUPER_ADMIN_PASSWORD!, 'SUPER_ADMIN', mockSql);

    workerA = createApp({ sqlDriverFactory: () => mockSql, fetchImpl: stubFetch });
    workerB = createApp({ sqlDriverFactory: () => mockSql, fetchImpl: stubFetch });
  });

  async function req(
    app: ReturnType<typeof createApp>,
    path: string,
    init: RequestInit = {},
    customEnv: WorkerEnv = env
  ) {
    const headers = new Headers(init.headers || {});
    if (!headers.has('Origin')) headers.set('Origin', 'https://naadferry.online');
    if (!headers.has('x-forwarded-for')) headers.set('x-forwarded-for', '203.0.113.10');
    return app.fetch(new Request(`https://api.naadferry.online${path}`, { ...init, headers }), customEnv);
  }

  async function registerAndVerifyArtist(email = 'artist1@example.com', password = 'Password123') {
    const reg = await req(workerA, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.11' },
      body: JSON.stringify({
        fullName: 'Aarav Sharma',
        email,
        country: 'India',
        password
      })
    });
    expect(reg.status).toBe(200);
    const otp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Verify OTP on a DIFFERENT Worker instance (workerB) to prove Neon statelessness
    const ver = await req(workerB, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.12' },
      body: JSON.stringify({ email, otp })
    });
    expect(ver.status).toBe(200);
    const body = (await ver.json()) as any;
    expect(body.token).toBeTruthy();
    return { token: body.token as string, user: body.user };
  }

  async function ensureActiveAgreementTemplate(saToken: string, agreementType: 'artist' | 'label' = 'artist') {
    const fd = new FormData();
    fd.append('agreementType', agreementType);
    fd.append('title', `Official ${agreementType === 'label' ? 'Label' : 'Artist'} Distribution Agreement`);
    fd.append(
      'file',
      new File([new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')], `${agreementType}-template.pdf`, {
        type: 'application/pdf'
      })
    );
    const res = await req(workerA, '/api/super-admin/agreements/templates', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` },
      body: fd
    });
    expect(res.status).toBe(201);
  }

  async function completeStage2Agreement(saToken: string, artistToken: string, accountType: 'artist' | 'label' = 'artist') {
    await ensureActiveAgreementTemplate(saToken, accountType);
    const fd = new FormData();
    fd.append(
      'file',
      new File([new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<< /Signed true >>\nendobj\n')], 'signed-agreement.pdf', {
        type: 'application/pdf'
      })
    );
    const upRes = await req(workerA, '/api/artist/agreement/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}` },
      body: fd
    });
    expect(upRes.status).toBe(201);
    const upJson = (await upRes.json()) as any;
    const revRes = await req(workerB, `/api/super-admin/agreements/signed/${upJson.signedAgreement.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Signed agreement verified' })
    });
    expect(revRes.status).toBe(200);
    return (await revRes.json()) as any;
  }

  async function loginSuperAdmin(customEnv: WorkerEnv = env, password = customEnv.SUPER_ADMIN_PASSWORD || '') {
    const step1 = await req(
      workerA,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.99' },
        body: JSON.stringify({
          email: customEnv.SUPER_ADMIN_EMAIL,
          password
        })
      },
      customEnv
    );
    expect(step1.status).toBe(200);
    const step1Data = (await step1.json()) as any;
    expect(step1Data.requiresOtp).toBe(true);
    expect(step1Data.token).toBeUndefined();
    const otp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Verify Super Admin login OTP on Worker B to confirm stateless Neon persistence
    const res = await req(
      workerB,
      '/api/super-admin/verify-login-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.99' },
        body: JSON.stringify({
          email: customEnv.SUPER_ADMIN_EMAIL,
          code: otp
        })
      },
      customEnv
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as any;
    expect(data.requiresOtp).toBe(false);
    expect(data.redirectTo).toBe('/super-admin');
    expect(data.token).toMatch(/^sa_/);
    const setCookie = res.headers.get('set-cookie') || '';
    expect(setCookie).toContain('rad_session=');
    expect(setCookie).toContain('HttpOnly');
    return data.token as string;
  }

  it('returns exact JSON on /health, /api/health, /ready & /api/ready and 503 JSON when DB or schema is unready', async () => {
    const rootHealthRes = await req(workerA, '/health');
    expect(rootHealthRes.status).toBe(200);
    expect(rootHealthRes.headers.get('content-type')).toContain('application/json');
    const rootHealthJson = (await rootHealthRes.json()) as any;
    expect(rootHealthJson).toEqual({
      status: 'ok',
      service: 'rudraatma-api-v2',
      database: 'connected'
    });

    const okRes = await req(workerA, '/api/health');
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as any;
    expect(okJson.status).toBe('ok');
    expect(okJson.service).toBe('rudraatma-api-v2');
    expect(okJson.runtime).toBe('cloudflare-workers');
    expect(okJson.database).toBe('connected');

    const readyRes = await req(workerA, '/ready');
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as any;
    expect(readyJson.status).toBe('ready');
    expect(readyJson.service).toBe('rudraatma-api-v2');
    expect(readyJson.database).toBe('connected');
    expect(readyJson.schema.ok).toBe(true);
    expect(readyJson.checks.superAdminConfigured).toBe(true);
    expect(readyJson.checks.emailOtpConfigured).toBe(true);

    const apiReadyRes = await req(workerA, '/api/ready');
    expect(apiReadyRes.status).toBe(200);

    // Missing schema tables must cause /ready to return 503 not_ready
    const missingSchemaWorker = createApp({
      fetchImpl: stubFetch,
      sqlDriverFactory: () => ({
        async query<T = Record<string, any>>(sql: string) {
          if (sql.trim() === 'SELECT 1') return { rows: [{ '?column?': 1 } as T], rowCount: 1 };
          return {
            rows: [
              {
                users_tbl: 'users',
                otp_codes_tbl: null,
                sessions_tbl: 'sessions',
                auth_rate_limits_tbl: 'auth_rate_limits',
                user_dashboards_tbl: 'user_dashboards',
                platform_settings_tbl: 'platform_settings',
                audit_logs_tbl: 'audit_logs',
                notifications_tbl: 'notifications',
                razorpay_orders_tbl: 'razorpay_orders',
                razorpay_webhook_events_tbl: 'razorpay_webhook_events',
                financial_ledger_entries_tbl: 'financial_ledger_entries',
                verified_royalty_statements_tbl: 'verified_royalty_statements',
                payout_requests_tbl: 'payout_requests',
                uploaded_files_tbl: 'uploaded_files',
                email_queue_tbl: 'email_queue'
              } as T
            ],
            rowCount: 1
          };
        }
      })
    });
    const unreadyRes = await req(missingSchemaWorker, '/ready');
    expect(unreadyRes.status).toBe(503);
    const unreadyJson = (await unreadyRes.json()) as any;
    expect(unreadyJson.status).toBe('not_ready');
    expect(unreadyJson.schema.missingTables).toContain('otp_codes');
    expect(unreadyJson.missingConfiguration).toContain('table:otp_codes');

    // Missing Super Admin account in DB or Email OTP secrets must cause /ready to return 503 not_ready without exposing values
    const emptyDbWorker = createApp({ sqlDriverFactory: () => createMockPgDriver(), fetchImpl: stubFetch });
    const missingEnvRes = await req(emptyDbWorker, '/ready', {}, {
      DATABASE_URL: env.DATABASE_URL,
      SUPER_ADMIN_EMAIL: '',
      BREVO_API_KEY: ''
    });
    expect(missingEnvRes.status).toBe(503);
    const missingEnvJson = (await missingEnvRes.json()) as any;
    expect(missingEnvJson.status).toBe('not_ready');
    expect(missingEnvJson.checks.superAdminConfigured).toBe(false);
    expect(missingEnvJson.checks.emailOtpConfigured).toBe(false);
    expect(missingEnvJson.missingConfiguration).toContain('SUPER_ADMIN_ACCOUNT');
    expect(missingEnvJson.missingConfiguration).toContain('BREVO_API_KEY');

    const missingScriptSecretRes = await req(workerA, '/ready', {}, {
      ...env,
      GOOGLE_SCRIPT_SECRET: ''
    });
    expect(missingScriptSecretRes.status).toBe(503);
    const missingScriptSecretJson = (await missingScriptSecretRes.json()) as any;
    expect(missingScriptSecretJson.missingConfiguration).toContain('GOOGLE_SCRIPT_SECRET');

    const unconfiguredWorker = createApp({ fetchImpl: stubFetch });
    const failRootRes = await req(unconfiguredWorker, '/health', {}, { NODE_ENV: 'production' });
    expect(failRootRes.status).toBe(503);
    expect((await failRootRes.json()) as any).toEqual({
      status: 'error',
      service: 'rudraatma-api-v2',
      database: 'disconnected'
    });

    const failReadyRes = await req(unconfiguredWorker, '/ready', {}, { NODE_ENV: 'production' });
    expect(failReadyRes.status).toBe(503);
    expect(((await failReadyRes.json()) as any).status).toBe('not_ready');

    const failRes = await req(unconfiguredWorker, '/api/health', {}, { NODE_ENV: 'production' });
    expect(failRes.status).toBe(503);
    const failJson = (await failRes.json()) as any;
    expect(failJson.database).toBe('disconnected');

    const blockedDataRoute = await req(unconfiguredWorker, '/api/plans', {}, { NODE_ENV: 'production' });
    expect(blockedDataRoute.status).toBe(503);
  });

  it('serves /api/plans and /api/public/platform-status accurately', async () => {
    const plansRes = await req(workerA, '/api/plans');
    expect(plansRes.status).toBe(200);
    const plansBody = (await plansRes.json()) as any;
    expect(plansBody.plans.length).toBeGreaterThanOrEqual(6);
    expect(plansBody.plans.some((p: any) => p.id === 'promo-first-10-monthly')).toBe(false);

    const statusRes = await req(workerB, '/api/public/platform-status');
    expect(statusRes.status).toBe(200);
    const statusBody = (await statusRes.json()) as any;
    expect(statusBody.first10Promo.maxSlots).toBe(10);
    expect(statusBody.first10Promo.remainingSlots).toBe(10);
  });

  it('completes stateless Auth flow across Worker A & B (register -> OTP -> login -> session -> logout -> lockout & legacy SHA-256 auto-upgrade)', async () => {
    const { token } = await registerAndVerifyArtist('stateless@example.com', 'ArtistPass123');

    // Session valid on workerA
    const sess1 = await req(workerA, '/api/auth/session', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(sess1.status).toBe(200);
    const sessData = (await sess1.json()) as any;
    expect(sessData.user.email).toBe('stateless@example.com');
    expect(sessData.user.passwordHash).toBeUndefined();

    // Logout on workerB invalidates session on workerA
    const logoutRes = await req(workerB, '/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(logoutRes.status).toBe(200);

    const sessAfter = await req(workerA, '/api/auth/session', {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(sessAfter.status).toBe(401);

    // Mandatory OTP for Artist login: /api/auth/login MUST NOT issue a session token or auth cookie
    const loginRes = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify({ email: 'stateless@example.com', password: 'ArtistPass123' })
    });
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as any;
    expect(loginBody.success).toBe(true);
    expect(loginBody.requiresOtp).toBe(true);
    expect(loginBody.token).toBeUndefined();
    expect(loginRes.headers.get('set-cookie')).toBeNull();

    // Artist cannot bypass OTP using a wrong code
    const wrongOtpRes = await req(workerB, '/api/auth/verify-login-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify({ email: 'stateless@example.com', code: '000000' })
    });
    expect(wrongOtpRes.status).toBe(400);

    // Artist cannot access protected dashboard endpoints before verifying OTP
    const preOtpDash = await req(workerB, '/api/dashboard');
    expect(preOtpDash.status).toBe(404);

    // Artist completes mandatory OTP verification across Worker B -> receives session + HttpOnly cookie + /dashboard redirect
    const artistLoginOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(artistLoginOtp).toMatch(/^\d{6}$/);
    const verifyArtistLogin = await req(workerB, '/api/auth/verify-login-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify({ email: 'stateless@example.com', code: artistLoginOtp })
    });
    expect(verifyArtistLogin.status).toBe(200);
    const verifyBody = (await verifyArtistLogin.json()) as any;
    expect(verifyBody.success).toBe(true);
    expect(verifyBody.redirectTo).toBe('/dashboard/profile');
    expect(verifyBody.token).toBeTruthy();
    expect(verifyBody.user.passwordHash).toBeUndefined();
    const loginCookie = verifyArtistLogin.headers.get('set-cookie') || '';
    expect(loginCookie).toContain('rad_session=');
    expect(loginCookie).toContain('HttpOnly');

    // Replaying the same used login OTP MUST fail
    const replayOtp = await req(workerA, '/api/auth/verify-login-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify({ email: 'stateless@example.com', code: artistLoginOtp })
    });
    expect(replayOtp.status).toBe(400);

    // Normal user MUST be blocked from Super Admin endpoints
    const forbiddenSa = await req(workerB, '/api/super-admin/session', {
      headers: { Authorization: `Bearer ${verifyBody.token}` }
    });
    expect(forbiddenSa.status).toBe(403);

    // Wrong password rejected (1st of 5 attempts toward lockout)
    const wrongArtistPw = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.22' },
      body: JSON.stringify({ email: 'stateless@example.com', password: 'DefinitelyWrongPassword' })
    });
    expect(wrongArtistPw.status).toBe(401);

    // Legacy SHA-256 hash login auto-upgrades to pbkdf2_sha256$ and still enforces mandatory OTP
    const legacyHash = await sha256Hex('LegacyPass99');
    await mockSql.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status, promo_opt_out, promo_opt_out_at, promo_opt_out_token, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,NOW())`,
      ['usr_legacy_1', 'legacy@example.com', 'Legacy Artist', 'India', legacyHash, 'artist', true, false, 'active', null, null, null, null, 'DRAFT', false, null, null, new Date().toISOString()]
    );
    const legacyLogin = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.24' },
      body: JSON.stringify({ email: 'legacy@example.com', password: 'LegacyPass99' })
    });
    expect(legacyLogin.status).toBe(200);
    const legacyLoginBody = (await legacyLogin.json()) as any;
    expect(legacyLoginBody.requiresOtp).toBe(true);
    expect(legacyLoginBody.token).toBeUndefined();
    const updatedUser = await mockSql.query(`SELECT * FROM users WHERE id = $1`, ['usr_legacy_1']);
    expect(String(updatedUser.rows[0].password_hash)).toMatch(/^pbkdf2_sha256\$/);

    // Account lockout after 5 total wrong password attempts (1 already sent above)
    for (let i = 0; i < 4; i++) {
      const fail = await req(workerA, '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `203.0.113.${30 + i}` },
        body: JSON.stringify({ email: 'stateless@example.com', password: 'WrongPassword1' })
      });
      expect(fail.status).toBe(401);
    }
    const lockedRes = await req(workerB, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.36' },
      body: JSON.stringify({ email: 'stateless@example.com', password: 'ArtistPass123' })
    });
    expect(lockedRes.status).toBe(429);
  });

  it('supports exact frontend auth payload contracts (code/type fields, needsVerification, reset-password, and SUPER_ADMIN login parity)', async () => {
    // 1. Signup + unverified login returns needsVerification: true (403)
    const reg = await req(workerA, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.50' },
      body: JSON.stringify({
        fullName: 'Priya Verma',
        email: 'priya@example.com',
        country: 'India',
        password: 'PriyaPass123'
      })
    });
    expect(reg.status).toBe(200);
    const signupOtp = capturedEmails[capturedEmails.length - 1]?.otp;

    const unverifiedLogin = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.51' },
      body: JSON.stringify({ email: 'priya@example.com', password: 'PriyaPass123' })
    });
    expect(unverifiedLogin.status).toBe(403);
    const unverifiedBody = (await unverifiedLogin.json()) as any;
    expect(unverifiedBody.needsVerification).toBe(true);
    expect(unverifiedBody.requiresVerification).toBe(true);

    const latestSignupOtp = capturedEmails[capturedEmails.length - 1]?.otp || signupOtp;
    const verifyCodeRes = await req(workerB, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.52' },
      body: JSON.stringify({ email: 'priya@example.com', code: latestSignupOtp })
    });
    expect(verifyCodeRes.status).toBe(200);
    expect(((await verifyCodeRes.json()) as any).token).toBeTruthy();

    // 2. Resend login OTP is blocked WITHOUT an active password-verified login OTP challenge
    const resendWithoutLogin = await req(workerA, '/api/auth/resend-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.53' },
      body: JSON.stringify({ email: 'priya@example.com', type: 'login' })
    });
    expect(resendWithoutLogin.status).toBe(400);

    // Active signup account cannot reuse /api/auth/verify-otp to bypass login OTP
    const reuseSignupEndpoint = await req(workerA, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.53' },
      body: JSON.stringify({ email: 'priya@example.com', code: latestSignupOtp })
    });
    expect(reuseSignupEndpoint.status).toBe(400);

    // Normal Artist logs in -> mandatory login OTP sent (no token issued) -> verify OTP -> /dashboard
    const priyaLogin = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.53' },
      body: JSON.stringify({ email: 'priya@example.com', password: 'PriyaPass123' })
    });
    expect(priyaLogin.status).toBe(200);
    const priyaLoginBody = (await priyaLogin.json()) as any;
    expect(priyaLoginBody.requiresOtp).toBe(true);
    expect(priyaLoginBody.token).toBeUndefined();
    const priyaLoginCode = capturedEmails[capturedEmails.length - 1]?.otp;

    // Immediate resend hits 60s cooldown (429)
    const immediateResend = await req(workerA, '/api/auth/resend-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.53' },
      body: JSON.stringify({ email: 'priya@example.com', type: 'login' })
    });
    expect(immediateResend.status).toBe(429);

    const verifyPriyaLogin = await req(workerB, '/api/auth/verify-login-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.54' },
      body: JSON.stringify({ email: 'priya@example.com', code: priyaLoginCode })
    });
    expect(verifyPriyaLogin.status).toBe(200);
    expect(((await verifyPriyaLogin.json()) as any).redirectTo).toBe('/dashboard/profile');

    // 3. Forgot password + reset-password using `code` field
    const forgotRes = await req(workerA, '/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.55' },
      body: JSON.stringify({ email: 'priya@example.com' })
    });
    expect(forgotRes.status).toBe(200);
    const resetCode = capturedEmails[capturedEmails.length - 1]?.otp;
    const resetRes = await req(workerB, '/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.56' },
      body: JSON.stringify({ email: 'priya@example.com', code: resetCode, newPassword: 'NewPriyaPass456' })
    });
    expect(resetRes.status).toBe(200);

    // 4. Configured SUPER_ADMIN is rejected on Artist /api/auth/login and completes mandatory 6-digit OTP via /api/super-admin/login + /api/super-admin/verify-login-otp
    const emailsBeforeAdminLogin = capturedEmails.length;
    const blockedArtistAuthLogin = await req(workerA, '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.57' },
      body: JSON.stringify({ email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD })
    });
    expect(blockedArtistAuthLogin.status).toBe(403);

    const saLogin = await req(workerA, '/api/super-admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.58' },
      body: JSON.stringify({ email: env.SUPER_ADMIN_EMAIL, password: env.SUPER_ADMIN_PASSWORD })
    });
    expect(saLogin.status).toBe(200);
    const saStep1 = (await saLogin.json()) as any;
    expect(saStep1.requiresOtp).toBe(true);
    expect(saStep1.token).toBeUndefined();
    expect(capturedEmails.length).toBe(emailsBeforeAdminLogin + 1);
    const saOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(saOtp).toMatch(/^\d{6}$/);

    const saVerify = await req(workerB, '/api/super-admin/verify-login-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.58' },
      body: JSON.stringify({ email: env.SUPER_ADMIN_EMAIL, code: saOtp })
    });
    expect(saVerify.status).toBe(200);
    const saBody = (await saVerify.json()) as any;
    expect(saBody.requiresOtp).toBe(false);
    expect(saBody.redirectTo).toBe('/super-admin');
    expect(saBody.token).toMatch(/^sa_/);
    expect(saBody.user.role).toBe('SUPER_ADMIN');
    expect(saBody.user.passwordHash).toBeUndefined();
  });

  it('enforces upload eligibility, Razorpay HMAC verification, webhook idempotency, and full release CRUD + AI compliance', async () => {
    const { token, user: releaseUser } = await registerAndVerifyArtist('release-artist@example.com');
    const saToken = await loginSuperAdmin();

    // Unapproved artist cannot create draft, submit release, or initiate checkout
    const unapprovedDraft = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveAsDraft: true, title: 'Blocked Draft' })
    });
    expect(unapprovedDraft.status).toBe(403);

    // Complete & Super Admin approve Artist Profile before testing plan eligibility & Razorpay flow
    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageName: 'Aarav Live',
        legalName: 'Aarav Sharma',
        bio: 'Independent Indian classical and ambient fusion artist.',
        primaryGenre: 'Indian Classical',
        country: 'India',
        city: 'Mumbai',
        language: 'Hindi',
        profileImageUrl: '/api/media/aarav.png'
      })
    });
    await req(workerB, `/api/super-admin/artist-profiles/${releaseUser.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Approved for release flow test' })
    });
    await completeStage2Agreement(saToken, token, 'artist');

    // Draft save succeeds after approval even before paid plan
    const draftRes = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveAsDraft: true, title: 'Draft Melody' })
    });
    expect(draftRes.status).toBe(200);
    const draftId = ((await draftRes.json()) as any).release.id;

    // Create Razorpay order -> reject tampered signature -> accept valid HMAC signature
    const orderRes = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'growth-monthly', autoRenewConsent: true })
    });
    expect(orderRes.status).toBe(200);
    const orderData = (await orderRes.json()) as any;
    expect(orderData.orderId).toBe('order_rzp_live_001');

    const tampered = await req(workerB, '/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: orderData.orderId,
        paymentId: 'pay_test_999',
        signature: 'deadbeef0000'
      })
    });
    expect(tampered.status).toBe(400);

    const validSig = await hmacSha256Hex(env.RAZORPAY_KEY_SECRET!, `${orderData.orderId}|pay_test_999`);
    const verified = await req(workerB, '/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: orderData.orderId,
        paymentId: 'pay_test_999',
        signature: validSig,
        planId: 'growth-monthly'
      })
    });
    expect(verified.status).toBe(200);
    const verifiedJson = (await verified.json()) as any;
    expect(verifiedJson.subscription.status).toBe('active');

    // Webhook idempotency: first event processed, replay returns already_processed
    const whPayload = JSON.stringify({
      event_id: 'evt_unique_001',
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_test_999', order_id: orderData.orderId } } }
    });
    const whSig = await hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET!, whPayload);
    const wh1 = await req(workerA, '/api/razorpay/webhook', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whSig, 'Content-Type': 'application/json' },
      body: whPayload
    });
    expect(wh1.status).toBe(200);
    expect(((await wh1.json()) as any).status).toBe('ok');

    const wh2 = await req(workerB, '/api/razorpay/webhook', {
      method: 'POST',
      headers: { 'x-razorpay-signature': whSig, 'Content-Type': 'application/json' },
      body: whPayload
    });
    expect(wh2.status).toBe(200);
    expect(((await wh2.json()) as any).status).toBe('already_processed');

    // Now submit final release
    const submitRes = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Midnight Raga',
        artist: 'Aarav Sharma',
        primaryGenre: 'Indian Classical',
        rightsConfirmed: true,
        tracks: [
          {
            trackNumber: 1,
            title: 'Midnight Raga',
            primaryArtist: 'Aarav Sharma',
            composer: 'Aarav Sharma',
            lyricist: 'Aarav Sharma',
            explicit: false
          }
        ]
      })
    });
    expect(submitRes.status).toBe(200);
    const submitJson = (await submitRes.json()) as any;
    const releaseId = submitJson.release.id;
    expect(submitJson.release.status).toBe('Under Review');

    // Check AI status created by pipeline
    const aiStatus = await req(workerB, `/api/ai/releases/${releaseId}/status`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(aiStatus.status).toBe(200);
    const aiJson = (await aiStatus.json()) as any;
    expect(aiJson.releaseId).toBe(releaseId);

    // Delete earlier draft
    const delRes = await req(workerA, `/api/dashboard/releases/${draftId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    expect(delRes.status).toBe(200);
  });

  it('handles multipart artwork & private KYC uploads with strict privacy gate', async () => {
    const artist1 = await registerAndVerifyArtist('media1@example.com');
    const artist2 = await registerAndVerifyArtist('media2@example.com');
    const saToken = await loginSuperAdmin();

    // Valid PNG magic bytes upload for public artwork (blocked until artist approved)
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]);
    const blockedArtForm = new FormData();
    blockedArtForm.append('artwork', new File([pngBytes], 'cover.png', { type: 'image/png' }));
    const blockedArtRes = await req(workerA, '/api/dashboard/upload/artwork', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist1.token}` },
      body: blockedArtForm
    });
    expect(blockedArtRes.status).toBe(403);

    // Complete & approve artist1 profile -> artwork upload succeeds
    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist1.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageName: 'Media Artist',
        legalName: 'Media Test User',
        bio: 'Independent musician testing verified media upload flow.',
        primaryGenre: 'Pop',
        country: 'India',
        city: 'Pune',
        language: 'Hindi',
        profileImageUrl: '/api/media/media1_avatar.png'
      })
    });
    await req(workerB, `/api/super-admin/artist-profiles/${artist1.user.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Verified for media upload test' })
    });
    await completeStage2Agreement(saToken, artist1.token, 'artist');

    const artForm = new FormData();
    artForm.append('artwork', new File([pngBytes], 'cover.png', { type: 'image/png' }));

    const artRes = await req(workerA, '/api/dashboard/upload/artwork', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist1.token}` },
      body: artForm
    });
    expect(artRes.status).toBe(200);
    const artJson = (await artRes.json()) as any;
    expect(artJson.storageProvider).toBe('postgres');

    // Public artwork accessible via /api/media/:fileId
    const mediaFetch = await req(workerB, `/api/media/${artJson.fileId}`);
    expect(mediaFetch.status).toBe(200);
    expect(new Uint8Array(await mediaFetch.arrayBuffer()).length).toBe(pngBytes.length);

    // Private KYC upload
    const kycForm = new FormData();
    kycForm.append('document', new File([pngBytes], 'pan.png', { type: 'image/png' }));
    const kycRes = await req(workerA, '/api/profile/kyc/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist1.token}` },
      body: kycForm
    });
    expect(kycRes.status).toBe(200);
    const kycFileId = ((await kycRes.json()) as any).fileId as string;

    // Public /api/media/:fileId MUST forbid KYC document
    const publicKycAttempt = await req(workerA, `/api/media/${kycFileId}`);
    expect(publicKycAttempt.status).toBe(403);

    // Another artist MUST get 403 on Super Admin KYC document route
    const otherUserKycAttempt = await req(workerA, `/api/super-admin/kyc/document/${kycFileId}`, {
      headers: { Authorization: `Bearer ${artist2.token}` }
    });
    expect(otherUserKycAttempt.status).toBe(403);

    // Owner and Super Admin can fetch private KYC document
    const ownerKycFetch = await req(workerB, `/api/super-admin/kyc/document/${kycFileId}`, {
      headers: { Authorization: `Bearer ${artist1.token}` }
    });
    expect(ownerKycFetch.status).toBe(200);

    const saKycFetch = await req(workerB, `/api/super-admin/kyc/document/${kycFileId}`, {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(saKycFetch.status).toBe(200);
  });

  it('enforces RBAC, Super Admin First-10 promo allocation/revocation, Owner Approval gating, AI Automation pause, and unsubscribe HMAC', async () => {
    const artist = await registerAndVerifyArtist('promo-artist@rudraatma-test.in');
    const saToken = await loginSuperAdmin();

    // Non-admin blocked from /api/super-admin/* and /api/admin/*
    const nonAdminBlocked = await req(workerA, '/api/super-admin/overview', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(nonAdminBlocked.status).toBe(403);

    const unauthBlocked = await req(workerA, '/api/admin/overview');
    expect(unauthBlocked.status).toBe(401);

    // Artist submits complete artist profile (>=70%)
    const profileRes = await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageName: 'Rudra Vani',
        legalName: 'Aarav Sharma',
        bio: 'Independent devotional and ambient composer based in Mumbai, India.',
        primaryGenre: 'Devotional',
        country: 'India',
        city: 'Mumbai',
        language: 'Hindi',
        profileImageUrl: '/api/media/art_sample.png'
      })
    });
    expect(profileRes.status).toBe(200);

    // Super Admin approves Stage 1 profile -> moves to PROFILE_APPROVED (Agreement Pending), no promo slot claimed yet
    const approveProf = await req(workerB, `/api/super-admin/artist-profiles/${artist.user.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Verified indie catalog' })
    });
    expect(approveProf.status).toBe(200);
    const approveStage1Json = (await approveProf.json()) as any;
    expect(approveStage1Json.status).toBe('PROFILE_APPROVED');
    expect(approveStage1Json.promoAllocation).toBeNull();

    // Completing Stage 2 signed agreement approval claims First-10 promo slot #1
    const approveJson = await completeStage2Agreement(saToken, artist.token, 'artist');
    expect(approveJson.promoAllocation.slotNumber).toBe(1);

    // Public status reflects 1 slot claimed / 9 remaining
    const pubStatus = await req(workerA, '/api/public/platform-status');
    const pubJson = (await pubStatus.json()) as any;
    expect(pubJson.first10Promo.claimedSlots).toBe(1);
    expect(pubJson.first10Promo.remainingSlots).toBe(9);

    // Owner Approval Workflow: propose -> reject execute without ownerConfirmed: true -> execute with confirmation
    const proposeRes = await req(workerA, '/api/super-admin/approvals/propose', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actionType: 'PROMO_REVOKE',
        targetType: 'promotional_allocation',
        targetId: artist.user.id,
        title: 'Revoke slot for audit',
        explanation: 'Testing owner approval workflow execution.',
        payload: { reason: 'Owner confirmed revocation' }
      })
    });
    expect(proposeRes.status).toBe(200);
    const proposalId = ((await proposeRes.json()) as any).approval.id;

    const noConfirmExec = await req(workerB, `/api/super-admin/approvals/${proposalId}/execute`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerConfirmed: false })
    });
    expect(noConfirmExec.status).toBe(400);

    const confirmExec = await req(workerB, `/api/super-admin/approvals/${proposalId}/execute`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerConfirmed: true })
    });
    expect(confirmExec.status).toBe(200);
    expect(((await confirmExec.json()) as any).success).toBe(true);

    // AI Automation Pause blocks campaign sends until resumed
    const pauseRes = await req(workerA, '/api/super-admin/ai-automation/pause', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Maintenance pause' })
    });
    expect(pauseRes.status).toBe(200);

    const createCamp = await req(workerA, '/api/super-admin/ai-automation/campaigns', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Winter Promo',
        subject: 'New Year Distribution Offer',
        headline: 'Distribute Globally',
        bodyText: 'Keep 100% royalties.'
      })
    });
    expect(createCamp.status).toBe(200);
    const campId = ((await createCamp.json()) as any).campaign.id;

    const blockedSend = await req(workerB, `/api/super-admin/ai-automation/campaigns/${campId}/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmSend: true })
    });
    expect(blockedSend.status).toBe(403);

    const resumeRes = await req(workerB, '/api/super-admin/ai-automation/resume', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(resumeRes.status).toBe(200);

    // Unsubscribe HMAC verification
    const token = await ensureUserUnsubscribeToken(env, artist.user);
    const unsubRes = await req(workerA, '/api/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    expect(unsubRes.status).toBe(200);
    expect(((await unsubRes.json()) as any).promoOptOut).toBe(true);
  });

  it('handles production CORS origin allow/deny, 400 malformed JSON, and 404 JSON unknown endpoints cleanly', async () => {
    const blockedCors = await req(workerA, '/api/plans', {
      headers: { Origin: 'https://malicious-site.example.com' }
    });
    expect(blockedCors.status).toBe(403);

    const legacyBlockedCors = await req(workerA, '/api/plans', {
      headers: { Origin: 'https://rudraatmamusic.netlify.app' }
    });
    expect(legacyBlockedCors.status).toBe(403);

    const preflightRoot = await req(workerA, '/api/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: 'https://naadferry.online' }
    });
    expect(preflightRoot.status).toBe(204);
    expect(preflightRoot.headers.get('Access-Control-Allow-Origin')).toBe('https://naadferry.online');
    expect(preflightRoot.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    expect(preflightRoot.headers.get('Vary')).toBe('Origin');

    const preflightWww = await req(workerA, '/api/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: 'https://www.naadferry.online' }
    });
    expect(preflightWww.status).toBe(204);
    expect(preflightWww.headers.get('Access-Control-Allow-Origin')).toBe('https://www.naadferry.online');
    expect(preflightWww.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    expect(preflightWww.headers.get('Vary')).toBe('Origin');

    const badJson = await req(workerA, '/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name": "Broken JSON'
    });
    expect(badJson.status).toBe(400);

    const notFoundApi = await req(workerA, '/api/non-existent-route');
    expect(notFoundApi.status).toBe(404);
    expect(notFoundApi.headers.get('content-type')).toContain('application/json');

    const notFoundRoot = await req(workerA, '/non-existent-route');
    expect(notFoundRoot.status).toBe(404);
    expect(notFoundRoot.headers.get('content-type')).toContain('application/json');
  });

  it('disables all Super Admin bootstrap endpoints, isolates Admin login from Artist /api/auth/login, verifies DB role (never email alone), and supports cross-origin handoff + HttpOnly sessions', async () => {
    const plainPass = 'ExecutivePass2026!';
    const pbkdf2Hash = await hashPassword(plainPass);
    const adminEnv: WorkerEnv = {
      ...env,
      SUPER_ADMIN_EMAIL: '',
      SUPER_ADMIN_PASSWORD: ''
    };

    // Replace seeded Super Admin password hash with plainPass for this test suite
    await mockSql.query(`DELETE FROM users WHERE LOWER(email) = LOWER($1)`, [env.SUPER_ADMIN_EMAIL!]);
    await seedSuperAdminUser('owner@rudraatma.com', plainPass, 'super_admin', mockSql);

    // 1. Bootstrap routes & setup pages must all be removed/disabled (404)
    for (const removedRoute of [
      { method: 'GET', path: '/setup/super-admin' },
      { method: 'GET', path: '/setup/super-admin.js' },
      { method: 'GET', path: '/api/super-admin/bootstrap-status' },
      { method: 'POST', path: '/api/super-admin/bootstrap' }
    ]) {
      const removedRes = await req(workerA, removedRoute.path, { method: removedRoute.method }, adminEnv);
      expect(removedRes.status).toBe(404);
    }

    // 2. Normal registered artist CANNOT log into /api/super-admin/login (even with valid password or matching SUPER_ADMIN_EMAIL)
    await registerAndVerifyArtist('artist.not.admin@example.com', 'ArtistPass123');
    const artistAsAdmin = await req(
      workerA,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.120' },
        body: JSON.stringify({ email: 'artist.not.admin@example.com', password: 'ArtistPass123' })
      },
      { ...adminEnv, SUPER_ADMIN_EMAIL: 'artist.not.admin@example.com' }
    );
    expect(artistAsAdmin.status).toBe(401);

    // Even when SUPER_ADMIN_EMAIL pin IS set, a separate DB user with role=SUPER_ADMIN must still be rejected if email mismatches pin
    await mockSql.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, status_reason, selected_plan_id, kyc, artist_profile, artist_profile_status, promo_opt_out, promo_opt_out_at, promo_opt_out_token, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,$17,$18,NOW())`,
      ['usr_rogue_sa', 'rogue@example.com', 'Rogue Admin', 'India', pbkdf2Hash, 'SUPER_ADMIN', true, false, 'active', null, null, null, null, 'DRAFT', false, null, null, new Date().toISOString()]
    );
    const rogueLogin = await req(
      workerA,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.120' },
        body: JSON.stringify({ email: 'rogue@example.com', password: plainPass })
      },
      { ...env, SUPER_ADMIN_EMAIL: 'owner@rudraatma.com' }
    );
    expect(rogueLogin.status).toBe(401);

    // 3. Super Admin CANNOT log in through the Artist /api/auth/login or /api/auth/resend-otp endpoints
    const blockedArtistRoute = await req(
      workerA,
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.121' },
        body: JSON.stringify({ email: 'owner@rudraatma.com', password: plainPass })
      },
      adminEnv
    );
    expect(blockedArtistRoute.status).toBe(403);

    const blockedOtpResend = await req(
      workerA,
      '/api/auth/resend-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.121' },
        body: JSON.stringify({ email: 'owner@rudraatma.com', type: 'login' })
      },
      adminEnv
    );
    expect(blockedOtpResend.status).toBe(403);

    // 4. Separate Admin Login portal (external origin e.g. https://admin.naadferry.online) completes Step 1 + mandatory 6-digit email OTP Step 2
    const directSaStep1 = await req(
      workerB,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://admin.naadferry.online',
          'x-forwarded-for': '203.0.113.122'
        },
        body: JSON.stringify({ email: 'owner@rudraatma.com', password: plainPass })
      },
      adminEnv
    );
    expect(directSaStep1.status).toBe(200);
    expect(directSaStep1.headers.get('access-control-allow-origin')).toBe('https://admin.naadferry.online');
    const step1Payload = (await directSaStep1.json()) as any;
    expect(step1Payload.requiresOtp).toBe(true);
    expect(step1Payload.token).toBeUndefined();
    const adminLoginOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(adminLoginOtp).toMatch(/^\d{6}$/);

    const directSaRes = await req(
      workerA,
      '/api/super-admin/verify-login-otp',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://admin.naadferry.online',
          'x-forwarded-for': '203.0.113.122'
        },
        body: JSON.stringify({ email: 'owner@rudraatma.com', code: adminLoginOtp })
      },
      adminEnv
    );
    expect(directSaRes.status).toBe(200);
    expect(directSaRes.headers.get('access-control-allow-origin')).toBe('https://admin.naadferry.online');
    const verifyData = (await directSaRes.json()) as any;
    expect(verifyData.requiresOtp).toBe(false);
    expect(verifyData.redirectTo).toBe('/super-admin');
    expect(verifyData.token).toMatch(/^sa_/);
    expect(verifyData.user.role).toBe('SUPER_ADMIN');
    expect(verifyData.user.passwordHash).toBeUndefined();
    expect(verifyData.handoffCode).toMatch(/^[a-f0-9]{64}$/);
    const setCookieHeader = directSaRes.headers.get('set-cookie') || '';
    expect(setCookieHeader).toContain(`rad_session=${verifyData.token}`);
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=None');
    expect(setCookieHeader).toContain('Secure');

    // Disallowed origin must still be blocked by CORS (403)
    const blockedCors = await req(
      workerA,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil-phishing.example' },
        body: JSON.stringify({ email: 'owner@rudraatma.com', password: plainPass })
      },
      adminEnv
    );
    expect(blockedCors.status).toBe(403);

    // 5. Single-use cross-origin handoff exchange sets main app HttpOnly cookie and rejects replay
    const handoffExchange = await req(
      workerA,
      '/api/super-admin/handoff/exchange',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.123' },
        body: JSON.stringify({ code: verifyData.handoffCode })
      },
      adminEnv
    );
    expect(handoffExchange.status).toBe(200);
    const exchangedJson = (await handoffExchange.json()) as any;
    expect(exchangedJson.redirectTo).toBe('/super-admin');
    expect(exchangedJson.token).toMatch(/^sa_/);
    expect(exchangedJson.user.role).toBe('SUPER_ADMIN');
    expect(handoffExchange.headers.get('set-cookie') || '').toContain(`rad_session=${exchangedJson.token}`);

    // Replay of same handoff code must fail cleanly (401)
    const replayHandoff = await req(
      workerB,
      '/api/super-admin/handoff/exchange',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.123' },
        body: JSON.stringify({ code: verifyData.handoffCode })
      },
      adminEnv
    );
    expect(replayHandoff.status).toBe(401);

    // 6. Authenticate Super Admin session using ONLY HttpOnly Cookie header (no Bearer token)
    const cookieHeader = `rad_session=${exchangedJson.token}`;
    const sessCookieRes = await req(
      workerA,
      '/api/super-admin/session',
      {
        headers: { Cookie: cookieHeader }
      },
      adminEnv
    );
    expect(sessCookieRes.status).toBe(200);
    const sessJson = (await sessCookieRes.json()) as any;
    expect(sessJson.session.email).toBe('owner@rudraatma.com');
    expect(sessJson.session.role).toBe('SUPER_ADMIN');

    // 7. Logout via Cookie revokes session in DB and clears cookie
    const logoutRes = await req(
      workerB,
      '/api/super-admin/logout',
      {
        method: 'POST',
        headers: { Cookie: cookieHeader }
      },
      adminEnv
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('set-cookie') || '').toContain('Max-Age=0');

    const sessAfterLogout = await req(
      workerA,
      '/api/super-admin/session',
      {
        headers: { Cookie: cookieHeader }
      },
      adminEnv
    );
    expect(sessAfterLogout.status).toBe(401);

    // Use hashEnv with SUPER_ADMIN_EMAIL pinned for reset/lockout assertions below
    const hashEnv: WorkerEnv = {
      ...env,
      SUPER_ADMIN_EMAIL: 'owner@rudraatma.com',
      SUPER_ADMIN_PASSWORD: ''
    };

    // 7. Super Admin Forgot Password + Reset Password invalidates active sessions & switches password
    const activeTokenBeforeReset = await loginSuperAdmin(hashEnv, plainPass);
    const forgotRes = await req(
      workerA,
      '/api/super-admin/forgot-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.126' },
        body: JSON.stringify({ email: hashEnv.SUPER_ADMIN_EMAIL })
      },
      hashEnv
    );
    expect(forgotRes.status).toBe(200);
    const resetOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(resetOtp).toMatch(/^\d{6}$/);

    const updatedPass = 'NewExecutivePass2027!';
    const resetRes = await req(
      workerB,
      '/api/super-admin/reset-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.127' },
        body: JSON.stringify({
          email: hashEnv.SUPER_ADMIN_EMAIL,
          code: resetOtp,
          newPassword: updatedPass
        })
      },
      hashEnv
    );
    expect(resetRes.status).toBe(200);
    expect(resetRes.headers.get('set-cookie') || '').toContain('Max-Age=0');

    // Prior token revoked
    const revokedSessCheck = await req(
      workerA,
      '/api/super-admin/session',
      { headers: { Authorization: `Bearer ${activeTokenBeforeReset}` } },
      hashEnv
    );
    expect(revokedSessCheck.status).toBe(401);

    // Old password fails; 5 wrong attempts lock account (423)
    for (let i = 0; i < 5; i++) {
      const badPw = await req(
        workerA,
        '/api/super-admin/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `203.0.113.${140 + i}` },
          body: JSON.stringify({ email: hashEnv.SUPER_ADMIN_EMAIL, password: plainPass })
        },
        hashEnv
      );
      expect(badPw.status).toBe(401);
    }
    const lockedLogin = await req(
      workerB,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.150' },
        body: JSON.stringify({ email: hashEnv.SUPER_ADMIN_EMAIL, password: updatedPass })
      },
      hashEnv
    );
    expect(lockedLogin.status).toBe(423);

    // 8. IP rate limiting triggers 429 after 25 requests from the same IP in 15 minutes
    const floodIp = '198.51.100.77';
    for (let i = 0; i < 25; i++) {
      const r = await req(
        workerA,
        '/api/super-admin/forgot-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': floodIp },
          body: JSON.stringify({ email: 'not-admin@example.com' })
        },
        hashEnv
      );
      expect(r.status).toBe(200);
    }
    const throttled = await req(
      workerA,
      '/api/super-admin/forgot-password',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': floodIp },
        body: JSON.stringify({ email: 'not-admin@example.com' })
      },
      hashEnv
    );
    expect(throttled.status).toBe(429);
  });

  it('rejects non-JSON HTTP 200 Apps Script responses on /api/super-admin/test-smtp and redacts sensitive error text', async () => {
    const htmlStubFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('script.google.com')) {
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        if (body.type === 'healthcheck') {
          return new Response('<html>Google Sign-in required</html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' }
          });
        }
        return stubFetch(input, init);
      }
      return stubFetch(input, init);
    };

    const htmlTestWorker = createApp({
      sqlDriverFactory: () => mockSql,
      fetchImpl: htmlStubFetch
    });

    const saToken = await loginSuperAdmin();
    const smtpRes = await req(htmlTestWorker, '/api/super-admin/test-smtp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(smtpRes.status).toBe(502);
    const smtpJson = (await smtpRes.json()) as any;
    expect(smtpJson.connected).toBe(false);
    expect(smtpJson.error).toContain('non-JSON');

    const failFetchWorker = createApp({
      sqlDriverFactory: () => mockSql,
      fetchImpl: async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('script.google.com')) {
          throw new Error(`Network failed calling ${url} with token ${env.GOOGLE_SCRIPT_SECRET}`);
        }
        return stubFetch(input, init);
      }
    });
    const redactionRes = await req(failFetchWorker, '/api/super-admin/test-smtp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(redactionRes.status).toBe(502);
    const redactionJson = (await redactionRes.json()) as any;
    expect(redactionJson.connected).toBe(false);
    expect(redactionJson.error).not.toContain('script.google.com');
    expect(redactionJson.error).not.toContain(env.GOOGLE_SCRIPT_SECRET!);

    // Apps Script returning non-auth JSON error on POST ping + online JSON on GET health check
    const getOnlyWorker = createApp({
      sqlDriverFactory: () => mockSql,
      fetchImpl: async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('script.google.com')) {
          if ((init?.method || 'GET').toUpperCase() === 'GET') {
            return new Response(
              JSON.stringify({ success: true, service: 'Naadferry Music Distribution OTP Service', status: 'online' }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            );
          }
          return new Response(JSON.stringify({ success: false, error: 'Invalid recipient email address.' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return stubFetch(input, init);
      }
    });
    const getOnlyRes = await req(getOnlyWorker, '/api/super-admin/test-smtp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(getOnlyRes.status).toBe(200);
    const getOnlyJson = (await getOnlyRes.json()) as any;
    expect(getOnlyJson.connected).toBe(true);
    expect(getOnlyJson.healthCheckMethod).toBe('GET');
    expect(getOnlyJson.authVerified).toBe(false);

    // Unauthorized secret errors MUST NEVER fall back to GET
    const unauthWorker = createApp({
      sqlDriverFactory: () => mockSql,
      fetchImpl: async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('script.google.com')) {
          if ((init?.method || 'GET').toUpperCase() === 'GET') {
            return new Response(JSON.stringify({ success: true, status: 'online' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' }
            });
          }
          return new Response(JSON.stringify({ success: false, error: 'Unauthorized relay request.' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return stubFetch(input, init);
      }
    });
    const unauthRes = await req(unauthWorker, '/api/super-admin/test-smtp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(unauthRes.status).toBe(502);
    const unauthJson = (await unauthRes.json()) as any;
    expect(unauthJson.connected).toBe(false);
    expect(unauthJson.error).toContain('Unauthorized');
  });

  it('delivers branded Naadferry Music Distribution OTP emails via Brevo with top-centered HTTPS logo and enforces mandatory 6-digit OTP for both Super Admin and Artist login', async () => {
    const brevoPayloads: any[] = [];
    const brevoFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url === 'https://api.brevo.com/v3/smtp/email') {
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        brevoPayloads.push(body);
        return new Response(JSON.stringify({ messageId: '<brevo-test-msg-001@naadferry.online>' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      return stubFetch(input, init);
    };

    const brevoWorker = createApp({ sqlDriverFactory: () => mockSql, fetchImpl: brevoFetch });
    const brevoEnv: WorkerEnv = {
      ...env,
      BREVO_API_KEY: 'xkeysib-test-brevo-key',
      GOOGLE_SCRIPT_URL: '',
      GOOGLE_SCRIPT_SECRET: '',
      SUPER_ADMIN_EMAIL: 'rudraatmaa@gmail.com'
    };

    await seedSuperAdminUser('rudraatmaa@gmail.com', 'StrongAdminPass2026!', 'super_admin', mockSql);

    // 1. /ready and /api/auth/email-status report Brevo configured without demanding GOOGLE_SCRIPT_URL
    const readyRes = await req(brevoWorker, '/ready', {}, brevoEnv);
    expect(readyRes.status).toBe(200);
    const readyJson = (await readyRes.json()) as any;
    expect(readyJson.checks.emailOtpConfigured).toBe(true);
    expect(readyJson.checks.superAdminConfigured).toBe(true);

    const emailStatusRes = await req(brevoWorker, '/api/auth/email-status', {}, brevoEnv);
    expect(emailStatusRes.status).toBe(200);
    const emailStatusJson = (await emailStatusRes.json()) as any;
    expect(emailStatusJson.configured).toBe(true);
    expect(emailStatusJson.provider).toBe('brevo');
    expect(emailStatusJson.senderEmail).toBe('no-reply@naadferry.online');
    expect(emailStatusJson.replyTo).toBe('rudraatmaa@gmail.com');

    // 2. Super Admin (rudraatmaa@gmail.com) is rejected on Artist /api/auth/login and logs in via dedicated /api/super-admin/login without OTP
    const saOnArtistLogin = await req(
      brevoWorker,
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.210' },
        body: JSON.stringify({ email: 'rudraatmaa@gmail.com', password: 'StrongAdminPass2026!' })
      },
      brevoEnv
    );
    expect(saOnArtistLogin.status).toBe(403);

    const saLogin = await req(
      brevoWorker,
      '/api/super-admin/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.210' },
        body: JSON.stringify({ email: 'rudraatmaa@gmail.com', password: 'StrongAdminPass2026!' })
      },
      brevoEnv
    );
    expect(saLogin.status).toBe(200);
    const saStep1Data = (await saLogin.json()) as any;
    expect(saStep1Data.requiresOtp).toBe(true);
    expect(saStep1Data.token).toBeUndefined();
    expect(brevoPayloads.length).toBe(1);
    const saBrevoMail = brevoPayloads[0];
    expect(saBrevoMail.sender.name).toBe('Naadferry Music Distribution');
    expect(saBrevoMail.sender.email).toBe('no-reply@naadferry.online');
    expect(saBrevoMail.replyTo.email).toBe('rudraatmaa@gmail.com');
    const saOtpMatch = saBrevoMail.textContent.match(/\b(\d{6})\b/);
    expect(saOtpMatch).not.toBeNull();

    const saVerify = await req(
      brevoWorker,
      '/api/super-admin/verify-login-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.210' },
        body: JSON.stringify({ email: 'rudraatmaa@gmail.com', code: saOtpMatch![1] })
      },
      brevoEnv
    );
    expect(saVerify.status).toBe(200);
    const saData = (await saVerify.json()) as any;
    expect(saData.requiresOtp).toBe(false);
    expect(saData.redirectTo).toBe('/super-admin');
    expect(saData.user.email).toBe('rudraatmaa@gmail.com');
    expect(saData.user.role).toBe('SUPER_ADMIN');

    // 3. Artist registration & login send OTP via Brevo with centered logo + exact Naadferry Music Distribution branding
    const artistEmail = 'brevo.artist@example.com';
    const regRes = await req(
      brevoWorker,
      '/api/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.211' },
        body: JSON.stringify({ fullName: 'Brevo Artist', email: artistEmail, country: 'India', password: 'Password123' })
      },
      brevoEnv
    );
    expect(regRes.status).toBe(200);
    expect(brevoPayloads.length).toBe(2);
    const mail = brevoPayloads[1];
    expect(mail.sender.name).toBe('Naadferry Music Distribution');
    expect(mail.sender.email).toBe('no-reply@naadferry.online');
    expect(mail.replyTo.email).toBe('rudraatmaa@gmail.com');
    expect(mail.subject).toBe('Your Naadferry Music Distribution Verification Code');
    expect(mail.htmlContent).toContain('https://naadferry.online/logo.png');
    expect(mail.htmlContent).toContain('alt="Naadferry Music Distribution Logo"');
    expect(mail.htmlContent).toContain('align="center"');
    expect(mail.htmlContent).toContain('Welcome to Naadferry Music Distribution!');
    expect(mail.htmlContent).toContain('valid for 10 minutes only');
    expect(mail.htmlContent).toContain('rudraatmaa@gmail.com');

    const otpMatch = mail.textContent.match(/\b(\d{6})\b/);
    expect(otpMatch).not.toBeNull();

    // Complete signup & test mandatory Artist login OTP via Brevo
    const verifyReg = await req(
      brevoWorker,
      '/api/auth/verify-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.212' },
        body: JSON.stringify({ email: artistEmail, code: otpMatch![1] })
      },
      brevoEnv
    );
    expect(verifyReg.status).toBe(200);

    const artistLogin = await req(
      brevoWorker,
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.213' },
        body: JSON.stringify({ email: artistEmail, password: 'Password123' })
      },
      brevoEnv
    );
    expect(artistLogin.status).toBe(200);
    const artistLoginJson = (await artistLogin.json()) as any;
    expect(artistLoginJson.requiresOtp).toBe(true);
    expect(artistLoginJson.token).toBeUndefined();
    expect(brevoPayloads.length).toBe(3);

    const loginOtp = brevoPayloads[2].textContent.match(/\b(\d{6})\b/)![1];
    const verifyArtistLogin = await req(
      brevoWorker,
      '/api/auth/verify-login-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.214' },
        body: JSON.stringify({ email: artistEmail, otp: loginOtp })
      },
      brevoEnv
    );
    expect(verifyArtistLogin.status).toBe(200);
    const verifiedArtistJson = (await verifyArtistLogin.json()) as any;
    expect(verifiedArtistJson.redirectTo).toBe('/dashboard/profile');
    expect(verifiedArtistJson.token).toBeTruthy();

    // Verify OTP email preview endpoint supports dummyOtp & returns Brevo sender info
    const previewRes = await req(
      brevoWorker,
      '/api/super-admin/otp-email-preview',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${saData.token}` },
        body: JSON.stringify({ purpose: 'login', dummyOtp: '739104', recipientEmail: artistEmail })
      },
      brevoEnv
    );
    expect(previewRes.status).toBe(200);
    const previewJson = (await previewRes.json()) as any;
    expect(previewJson.senderEmail).toBe('no-reply@naadferry.online');
    expect(previewJson.replyTo).toBe('rudraatmaa@gmail.com');
    expect(previewJson.htmlBody).toContain('739104');
    expect(previewJson.htmlBody).toContain('https://naadferry.online/logo.png');
  });

  it('enforces 4-part anti-escalation gates on gated Super Admin signup and prevents Artist role escalation', async () => {
    const emptySaDb = createMockPgDriver();
    const gatedEnv: WorkerEnv = {
      ...env,
      SUPER_ADMIN_EMAIL: 'rudraatmaa@gmail.com',
      SUPER_ADMIN_INVITE_KEY: 'RUDRA-INVITE-998877'
    };
    const regWorker = createApp({
      sqlDriverFactory: () => emptySaDb,
      fetchImpl: stubFetch
    });

    // 1. Artist signup attempting to supply role: 'SUPER_ADMIN' always gets forced to 'artist'
    const spoofRes = await req(
      regWorker,
      '/api/auth/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.220' },
        body: JSON.stringify({
          fullName: 'Malicious Artist',
          email: 'spoof.artist@example.com',
          country: 'India',
          password: 'ArtistPass123!',
          role: 'SUPER_ADMIN'
        })
      },
      gatedEnv
    );
    expect(spoofRes.status).toBe(200);
    const spoofOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    const verifySpoof = await req(
      regWorker,
      '/api/auth/verify-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.220' },
        body: JSON.stringify({ email: 'spoof.artist@example.com', otp: spoofOtp })
      },
      gatedEnv
    );
    expect(verifySpoof.status).toBe(200);
    const verifiedSpoofBody = (await verifySpoof.json()) as any;
    expect(verifiedSpoofBody.user.role).toBe('artist');
    expect(verifiedSpoofBody.token).toBeTruthy();

    // Logging in as that Artist must require OTP and redirect to /dashboard (never /super-admin)
    const spoofLogin1 = await req(
      regWorker,
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.220' },
        body: JSON.stringify({ email: 'spoof.artist@example.com', password: 'ArtistPass123!' })
      },
      gatedEnv
    );
    expect(spoofLogin1.status).toBe(200);
    const spoofLoginOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    const spoofLogin2 = await req(
      regWorker,
      '/api/auth/verify-login-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.220' },
        body: JSON.stringify({ email: 'spoof.artist@example.com', code: spoofLoginOtp })
      },
      gatedEnv
    );
    expect(spoofLogin2.status).toBe(200);
    const spoofLoginBody = (await spoofLogin2.json()) as any;
    expect(spoofLoginBody.user.role).toBe('artist');
    expect(spoofLoginBody.redirectTo).toBe('/dashboard/profile');

    // 2. Super Admin signup rejects wrong email (403) and wrong inviteKey (403)
    const wrongEmailRes = await req(
      regWorker,
      '/api/super-admin/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.221' },
        body: JSON.stringify({
          fullName: 'Fake Admin',
          email: 'attacker@example.com',
          country: 'India',
          inviteKey: 'RUDRA-INVITE-998877',
          password: 'StrongAdminPass2026!'
        })
      },
      gatedEnv
    );
    expect(wrongEmailRes.status).toBe(403);

    const wrongKeyRes = await req(
      regWorker,
      '/api/super-admin/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.221' },
        body: JSON.stringify({
          fullName: 'Real Email Wrong Key',
          email: 'rudraatmaa@gmail.com',
          country: 'India',
          inviteKey: 'WRONG-INVITE-KEY',
          password: 'StrongAdminPass2026!'
        })
      },
      gatedEnv
    );
    expect(wrongKeyRes.status).toBe(403);

    // 3. Initial Super Admin registration succeeds with valid allowlisted email + inviteKey + OTP verification
    const validReg = await req(
      regWorker,
      '/api/super-admin/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.222' },
        body: JSON.stringify({
          fullName: 'Naadferry Owner',
          email: 'rudraatmaa@gmail.com',
          country: 'India',
          inviteKey: 'RUDRA-INVITE-998877',
          password: 'StrongAdminPass2026!'
        })
      },
      gatedEnv
    );
    expect(validReg.status).toBe(200);
    const validRegBody = (await validReg.json()) as any;
    expect(validRegBody.requiresOtp).toBe(true);
    const saRegOtp = capturedEmails[capturedEmails.length - 1]?.otp;
    expect(saRegOtp).toMatch(/^\d{6}$/);

    const verifySaReg = await req(
      regWorker,
      '/api/super-admin/verify-signup-otp',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.222' },
        body: JSON.stringify({ email: 'rudraatmaa@gmail.com', code: saRegOtp })
      },
      gatedEnv
    );
    expect(verifySaReg.status).toBe(200);
    const activatedSa = (await verifySaReg.json()) as any;
    expect(activatedSa.redirectTo).toBe('/super-admin');
    expect(activatedSa.user.role).toBe('SUPER_ADMIN');
    expect(activatedSa.token).toMatch(/^sa_/);
    expect(activatedSa.handoffCode).toMatch(/^[a-f0-9]{64}$/);

    // 4. Once active SUPER_ADMIN exists, any further Super Admin signup attempt is permanently locked (403)
    const secondRegAttempt = await req(
      regWorker,
      '/api/super-admin/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.223' },
        body: JSON.stringify({
          fullName: 'Duplicate Admin Attempt',
          email: 'rudraatmaa@gmail.com',
          country: 'India',
          inviteKey: 'RUDRA-INVITE-998877',
          password: 'StrongAdminPass2026!'
        })
      },
      gatedEnv
    );
    expect(secondRegAttempt.status).toBe(403);
  });

  it('enforces Mandatory Artist Profile Completion & Super Admin Approval Gate across all lifecycle states and direct API bypass attempts', async () => {
    const artist = await registerAndVerifyArtist('gate-lifecycle@rudraatma-test.in');
    const saToken = await loginSuperAdmin();
    const authHeaders = {
      Authorization: `Bearer ${artist.token}`,
      'Content-Type': 'application/json'
    };

    // 1. New Artist with incomplete profile -> session directs to /dashboard/profile
    const sessionIncomplete = await req(workerA, '/api/auth/session', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(sessionIncomplete.status).toBe(200);
    const sessIncJson = (await sessionIncomplete.json()) as any;
    expect(sessIncJson.accessState).toBe('PROFILE_INCOMPLETE');
    expect(sessIncJson.artistAccess.redirectTo).toBe('/dashboard/profile');
    expect(sessIncJson.user.isProfileApproved).toBe(false);

    // 6. Direct API bypass attempts while incomplete must return 403 PROFILE_INCOMPLETE
    const blockedCreateOrder = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ planId: 'starter-monthly', autoRenewConsent: true })
    });
    expect(blockedCreateOrder.status).toBe(403);
    expect(((await blockedCreateOrder.json()) as any).code).toBe('PROFILE_INCOMPLETE');

    const blockedReleaseDraft = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ title: 'Unauthorized Draft', saveAsDraft: true })
    });
    expect(blockedReleaseDraft.status).toBe(403);
    expect(((await blockedReleaseDraft.json()) as any).code).toBe('PROFILE_INCOMPLETE');

    const blockedAudioUpload = await req(workerA, '/api/dashboard/upload/audio', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(blockedAudioUpload.status).toBe(403);

    const blockedArtworkUpload = await req(workerA, '/api/dashboard/upload/artwork', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(blockedArtworkUpload.status).toBe(403);

    const blockedPayout = await req(workerA, '/api/dashboard/payout', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amount: 500, method: 'UPI', details: 'test@upi' })
    });
    expect(blockedPayout.status).toBe(403);

    const blockedSmartLink = await req(workerA, '/api/dashboard/smart-links', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ title: 'Bypass Link', slug: 'bypass-link' })
    });
    expect(blockedSmartLink.status).toBe(403);

    const blockedLabel = await req(workerA, '/api/dashboard/labels', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Bypass Label' })
    });
    expect(blockedLabel.status).toBe(403);

    const blockedFinancial = await req(workerA, '/api/dashboard/financial', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(blockedFinancial.status).toBe(403);

    const blockedExport = await req(workerA, '/api/dashboard/royalties/export?format=csv', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    expect(blockedExport.status).toBe(403);

    // Partial profile submission (<100%) must fail with 400
    const partialSubmit = await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        legalName: 'Kavya Nair',
        displayName: 'Kavya Music',
        artistType: 'Individual Artist',
        country: 'India',
        city: 'Kochi',
        musicGenre: 'Indie',
        biography: 'Original independent singer-songwriter from Kerala.'
      })
    });
    expect(partialSubmit.status).toBe(400);
    expect(((await partialSubmit.json()) as any).code).toBe('PROFILE_INCOMPLETE');

    // 2. Complete 11-field profile submission -> PENDING_APPROVAL, locked editing & locked APIs
    const completeProfile = {
      legalName: 'Kavya Nair',
      displayName: 'Kavya Music',
      artistType: 'Individual Artist',
      country: 'India',
      stateRegion: 'Kerala',
      city: 'Kochi',
      contactEmail: 'gate-lifecycle@rudraatma-test.in',
      phoneNumber: '+91 9876543210',
      musicGenre: 'Indie Folk',
      biography: 'Original independent singer-songwriter from Kerala creating acoustic folk music.',
      profileImageUrl: '/api/media/kavya_profile.png'
    };

    const submitOk = await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(completeProfile)
    });
    expect(submitOk.status).toBe(200);
    const submitJson = (await submitOk.json()) as any;
    expect(submitJson.accessState).toBe('PENDING_APPROVAL');
    expect(submitJson.artistAccess.redirectTo).toBe('/dashboard/approval-pending');

    // Cannot overwrite profile draft while PENDING_APPROVAL (409)
    const editWhilePending = await req(workerB, '/api/artist-profile/draft', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ city: 'Delhi' })
    });
    expect(editWhilePending.status).toBe(409);

    // Direct API bypass still returns 403 PENDING_APPROVAL
    const pendingOrderAttempt = await req(workerB, '/api/razorpay/create-order', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ planId: 'starter-monthly' })
    });
    expect(pendingOrderAttempt.status).toBe(403);
    expect(((await pendingOrderAttempt.json()) as any).code).toBe('PENDING_APPROVAL');

    // 3. Super Admin rejects profile with mandatory reason -> REJECTED state
    const rejectRes = await req(workerB, `/api/super-admin/artist-profiles/${artist.user.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'reject', reason: 'Please upload a clearer artist portrait.' })
    });
    expect(rejectRes.status).toBe(200);

    const sessRejected = await req(workerA, '/api/auth/session', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    const rejJson = (await sessRejected.json()) as any;
    expect(rejJson.accessState).toBe('REJECTED');
    expect(rejJson.artistAccess.rejectionReason).toContain('clearer artist portrait');
    expect(rejJson.artistAccess.redirectTo).toBe('/dashboard/profile');

    // Draft save while REJECTED preserves REJECTED status (never silently resets to DRAFT)
    const draftWhileRejected = await req(workerA, '/api/artist-profile/draft', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ profileImageUrl: '/api/media/kavya_hd.png' })
    });
    expect(draftWhileRejected.status).toBe(200);
    expect(((await draftWhileRejected.json()) as any).accessState).toBe('REJECTED');

    // Direct release/order bypass while REJECTED still blocked
    const rejectedOrderAttempt = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ planId: 'starter-monthly' })
    });
    expect(rejectedOrderAttempt.status).toBe(403);
    expect(((await rejectedOrderAttempt.json()) as any).code).toBe('REJECTED');

    // 4. Resubmission tracks resubmission count & returns to PENDING_APPROVAL
    const resubmitRes = await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ ...completeProfile, profileImageUrl: '/api/media/kavya_hd.png' })
    });
    expect(resubmitRes.status).toBe(200);
    const resubJson = (await resubmitRes.json()) as any;
    expect(resubJson.accessState).toBe('PENDING_APPROVAL');
    expect(resubJson.isResubmission).toBe(true);
    expect(resubJson.resubmissionCount).toBe(1);

    // Super Admin queue shows resubmission metadata & displayStatus
    const saQueueRes = await req(workerB, '/api/super-admin/artist-profiles?includeTest=true', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(saQueueRes.status).toBe(200);
    const saQueue = (await saQueueRes.json()) as any;
    const queueEntry = saQueue.items.find((x: any) => x.userId === artist.user.id);
    expect(queueEntry).toBeTruthy();
    expect(queueEntry.displayStatus).toBe('Profile Under Review');
    expect(queueEntry.isResubmission).toBe(true);
    expect(queueEntry.resubmissionCount).toBe(1);

    // 5. Super Admin approves Stage 1 -> PROFILE_APPROVED (AGREEMENT_PENDING); restricted routes STAY locked!
    const approveRes = await req(workerB, `/api/super-admin/artist-profiles/${artist.user.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Portrait verified' })
    });
    expect(approveRes.status).toBe(200);
    expect(((await approveRes.json()) as any).status).toBe('PROFILE_APPROVED');

    // Stage 2 agreement upload & approval unlocks full dashboard/payments/releases
    await completeStage2Agreement(saToken, artist.token, 'artist');

    // 8. Existing / newly approved artist keeps full access
    const sessApproved = await req(workerA, '/api/auth/session', {
      headers: { Authorization: `Bearer ${artist.token}` }
    });
    const appJson = (await sessApproved.json()) as any;
    expect(appJson.accessState).toBe('APPROVED');
    expect(appJson.user.isProfileApproved).toBe(true);
    expect(appJson.artistAccess.redirectTo).toBe('/dashboard');
    expect(appJson.artistAccess.reviewedAt).toBeTruthy();

    const allowedOrder = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ planId: 'starter-monthly', autoRenewConsent: false })
    });
    expect(allowedOrder.status).toBe(200);

    const allowedDraftRelease = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ title: 'Approved Debut Draft', saveAsDraft: true })
    });
    expect(allowedDraftRelease.status).toBe(200);
  });

  // =========================================================================
  // GLOBAL PRICING, ARTIST APPROVAL, RAZORPAY (INR) & PAYPAL (USD) — 25 SCENARIOS
  // =========================================================================
  it('enforces all 25 global pricing, approval gate, Razorpay INR, PayPal USD, webhook, refund, dispute, expiry, renewal, and audit log scenarios', async () => {
    const ppEnv: WorkerEnv = {
      ...env,
      PAYPAL_CLIENT_ID: 'pp_sandbox_client_id',
      PAYPAL_CLIENT_SECRET: 'pp_sandbox_client_secret',
      PAYPAL_WEBHOOK_ID: 'WH_PAYPAL_SANDBOX_1',
      PAYPAL_ENV: 'sandbox'
    };
    const saToken = await loginSuperAdmin(ppEnv);
    const saHeaders = { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' };

    const completeProfileBase = (email: string, country: string, stateRegion: string) => ({
      legalName: country === 'India' ? 'Rohan Verma' : 'Elena Brooks',
      displayName: country === 'India' ? 'Rohan Beats' : 'Elena Sound',
      artistType: 'Individual Artist',
      country,
      stateRegion,
      city: country === 'India' ? 'Mumbai' : 'Austin',
      contactEmail: email,
      phoneNumber: country === 'India' ? '+91 9988776655' : '+1 512 555 0199',
      musicGenre: 'Electronic',
      biography: 'Original independent recording artist publishing globally.',
      profileImageUrl: '/api/media/artist_portrait.png'
    });

    const registerArtistWithCountry = async (email: string, country: string) => {
      const reg = await req(workerA, '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.55' },
        body: JSON.stringify({ fullName: country === 'India' ? 'Rohan Verma' : 'Elena Brooks', email, country, password: 'Password123' })
      }, ppEnv);
      expect(reg.status).toBe(200);
      const otp = capturedEmails[capturedEmails.length - 1]?.otp;
      const ver = await req(workerB, '/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.56' },
        body: JSON.stringify({ email, otp })
      }, ppEnv);
      expect(ver.status).toBe(200);
      const body = (await ver.json()) as any;
      return { token: body.token as string, user: body.user };
    };

    const approveProfile = async (token: string, userId: string, email: string, country: string) => {
      const sub = await req(workerA, '/api/artist-profile/submit', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(completeProfileBase(email, country, country === 'India' ? 'Maharashtra' : 'Texas'))
      }, ppEnv);
      expect(sub.status).toBe(200);
      const rev = await req(workerB, `/api/super-admin/artist-profiles/${userId}/review`, {
        method: 'POST',
        headers: saHeaders,
        body: JSON.stringify({ decision: 'approve', notes: 'Verified' })
      }, ppEnv);
      expect(rev.status).toBe(200);
      await completeStage2Agreement(saToken, token, 'artist');
    };

    // Scenario 1–6: Exact Indian INR and International USD pricing + approval gates
    const publicPlansRes = await req(workerA, '/api/plans', {}, ppEnv);
    expect(publicPlansRes.status).toBe(200);
    const pubPlans = (await publicPlansRes.json()) as any;
    const inrMap = Object.fromEntries((pubPlans.indianPlans as any[]).map((p: any) => [p.id, p.priceINR]));
    expect(inrMap).toEqual({
      'single-track': 20,
      'ep-album': 50,
      'starter-monthly': 149,
      'growth-monthly': 200,
      'unlimited-monthly': 300,
      'starter-annual': 1688,
      'growth-annual': 2300,
      'unlimited-annual': 3500
    });
    const usdMap = Object.fromEntries((pubPlans.internationalPlans as any[]).map((p: any) => [p.id, p.priceUSD]));
    expect(usdMap).toEqual({
      'intl-one-time': 3.99,
      'intl-basic-monthly': 7,
      'intl-premium-monthly': 8.99,
      'intl-premium-yearly': 15.99
    });

    // India & International artists: incomplete -> blocked, pending -> blocked, approved -> unlocked
    const inArtist = await registerArtistWithCountry('india-gp@example.com', 'India');
    const usArtist = await registerArtistWithCountry('us-gp@example.com', 'United States');

    // Scenario 1: Incomplete Indian artist blocked from Razorpay
    const inIncOrder = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'single-track' })
    }, ppEnv);
    expect(inIncOrder.status).toBe(403);
    expect(((await inIncOrder.json()) as any).code).toBe('PROFILE_INCOMPLETE');

    // Scenario 4: Incomplete International artist blocked from PayPal
    const usIncOrder = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-one-time' })
    }, ppEnv);
    expect(usIncOrder.status).toBe(403);
    expect(((await usIncOrder.json()) as any).code).toBe('PROFILE_INCOMPLETE');

    // Submit both -> PENDING_APPROVAL blocked (Scenarios 2 & 5)
    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(completeProfileBase('india-gp@example.com', 'India', 'Maharashtra'))
    }, ppEnv);
    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(completeProfileBase('us-gp@example.com', 'United States', 'Texas'))
    }, ppEnv);

    expect((await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'single-track' })
    }, ppEnv)).status).toBe(403);
    expect((await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-one-time' })
    }, ppEnv)).status).toBe(403);

    // Approve both (Scenarios 3 & 6) — Stage 1 then Stage 2 signed agreement
    await req(workerB, `/api/super-admin/artist-profiles/${inArtist.user.id}/review`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ decision: 'approve', notes: 'OK IN' })
    }, ppEnv);
    await req(workerB, `/api/super-admin/artist-profiles/${usArtist.user.id}/review`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ decision: 'approve', notes: 'OK US' })
    }, ppEnv);
    await completeStage2Agreement(saToken, inArtist.token, 'artist');
    await completeStage2Agreement(saToken, usArtist.token, 'artist');

    // Verify authoritative pricing context per artist
    const inCtx = (await (await req(workerA, '/api/payments/context', { headers: { Authorization: `Bearer ${inArtist.token}` } }, ppEnv)).json()) as any;
    expect(inCtx.pricingContext.region).toBe('INDIA');
    expect(inCtx.pricingContext.currency).toBe('INR');
    expect(inCtx.pricingContext.gateway).toBe('RAZORPAY');
    expect(inCtx.accessState).toBe('APPROVED');

    const usCtx = (await (await req(workerA, '/api/payments/context', { headers: { Authorization: `Bearer ${usArtist.token}` } }, ppEnv)).json()) as any;
    expect(usCtx.pricingContext.region).toBe('INTERNATIONAL');
    expect(usCtx.pricingContext.currency).toBe('USD');
    expect(usCtx.pricingContext.gateway).toBe('PAYPAL');
    expect(usCtx.accessState).toBe('APPROVED');
    expect(usCtx.renewalDisclosure).toContain('manual renewal');

    // Cross-gateway & manipulation checks (Scenarios 7–11)
    const inTryingPayPal = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-one-time' })
    }, ppEnv);
    expect(inTryingPayPal.status).toBe(403);
    expect(((await inTryingPayPal.json()) as any).code).toBe('WRONG_GATEWAY_FOR_COUNTRY');

    const usTryingRazorpay = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'single-track' })
    }, ppEnv);
    expect(usTryingRazorpay.status).toBe(403);
    expect(((await usTryingRazorpay.json()) as any).code).toBe('WRONG_GATEWAY_FOR_COUNTRY');

    // Currency & amount tampering rejected
    const badCurrencyRzp = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'single-track', currency: 'USD', country: 'United States' })
    }, ppEnv);
    expect(badCurrencyRzp.status).toBe(400);

    const badAmountPp = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-premium-yearly', amount: 1.00 })
    }, ppEnv);
    expect(badAmountPp.status).toBe(400);

    // PayPal config-pending check when credentials missing in production
    const ppNoCreds = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-one-time' })
    }, { ...env, PAYPAL_CLIENT_ID: '', PAYPAL_CLIENT_SECRET: '', PAYPAL_ENV: 'live' });
    expect(ppNoCreds.status).toBe(503);
    expect(((await ppNoCreds.json()) as any).code).toBe('PAYPAL_CONFIG_PENDING');

    // Immediate rapid retry hits 3-second double-click protection (429)
    const rapidRetry = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-premium-yearly' })
    }, ppEnv);
    expect(rapidRetry.status).toBe(429);
    await mockSql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [`pp_click:${usArtist.user.id}`]);

    // PayPal order creation, capture, failure, webhook verification, idempotency, refund & dispute (Scenarios 15–20)
    const ppCreate = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.71' },
      body: JSON.stringify({ planId: 'intl-premium-yearly' })
    }, ppEnv);
    expect(ppCreate.status).toBe(200);
    const ppCreateBody = (await ppCreate.json()) as any;
    expect(ppCreateBody.amount).toBe(15.99);
    expect(ppCreateBody.currency).toBe('USD');
    expect(ppCreateBody.gateway).toBe('PAYPAL');
    expect(ppCreateBody.approveUrl).toContain('https://www.sandbox.paypal.com/checkoutnow?token=');
    const ppSentPayload = (globalThis as any).__lastPayPalCreateOrderBody;
    expect(ppSentPayload?.payment_source?.paypal?.experience_context?.brand_name).toBe('Naadferry');
    expect(ppSentPayload?.payment_source?.paypal?.experience_context?.shipping_preference).toBe('NO_SHIPPING');
    expect(ppSentPayload?.purchase_units?.[0]?.soft_descriptor).toBe('NAADFERRY');
    expect(ppSentPayload?.purchase_units?.[0]?.description).toContain('Naadferry - ');
    expect(ppSentPayload?.application_context).toBeUndefined();

    // Capture succeeds & activates manual-renewal subscription
    const ppCapture = await req(workerB, '/api/paypal/capture-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${usArtist.token}`, 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.72' },
      body: JSON.stringify({ orderId: ppCreateBody.orderId })
    }, ppEnv);
    expect(ppCapture.status).toBe(200);
    const ppCapBody = (await ppCapture.json()) as any;
    expect(ppCapBody.success).toBe(true);
    expect(ppCapBody.subscription.currency).toBe('USD');
    expect(ppCapBody.subscription.gateway).toBe('PAYPAL');
    expect(ppCapBody.subscription.manualRenewalRequired).toBe(true);
    expect(ppCapBody.subscription.autoRenew).toBe(false);

    // Invalid PayPal webhook signature rejected
    const badPpWh = await req(workerA, '/api/paypal/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'paypal-transmission-id': 'tx-bad-1',
        'paypal-transmission-time': new Date().toISOString(),
        'paypal-cert-url': 'https://api.sandbox.paypal.com/cert',
        'paypal-auth-algo': 'SHA256withRSA',
        'paypal-transmission-sig': 'invalid-sig'
      },
      body: JSON.stringify({ id: 'EVT_PP_BAD', event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { supplementary_data: { related_ids: { order_id: ppCreateBody.orderId } } } })
    }, ppEnv);
    expect(badPpWh.status).toBe(400);

    // Valid PayPal dispute webhook marks order disputed + idempotent duplicate ignored
    const disputePayload = JSON.stringify({
      id: 'EVT_PP_DISPUTE_1',
      event_type: 'CUSTOMER.DISPUTE.CREATED',
      resource: {
        reason: 'MERCHANDISE_OR_SERVICE_NOT_RECEIVED',
        disputed_transactions: [{ seller_transaction_id: ppCapBody.order.paymentId }]
      }
    });
    const ppWhHeaders = {
      'Content-Type': 'application/json',
      'paypal-transmission-id': 'tx-ok-1',
      'paypal-transmission-time': new Date().toISOString(),
      'paypal-cert-url': 'https://api.sandbox.paypal.com/cert',
      'paypal-auth-algo': 'SHA256withRSA',
      'paypal-transmission-sig': 'valid-paypal-sig'
    };
    const ppWh1 = await req(workerA, '/api/paypal/webhook', { method: 'POST', headers: ppWhHeaders, body: disputePayload }, ppEnv);
    expect(ppWh1.status).toBe(200);
    const ppWh2 = await req(workerB, '/api/paypal/webhook', { method: 'POST', headers: ppWhHeaders, body: disputePayload }, ppEnv);
    expect(ppWh2.status).toBe(200);
    expect(((await ppWh2.json()) as any).status).toBe('already_processed');

    // Artist payment history isolation: US artist sees only own USD order
    const usHistory = (await (await req(workerA, '/api/dashboard/payments', { headers: { Authorization: `Bearer ${usArtist.token}` } }, ppEnv)).json()) as any;
    expect(usHistory.payments.length).toBe(1);
    expect(usHistory.payments[0].orderId).toBe(ppCreateBody.orderId);
    expect(usHistory.payments[0].currency).toBe('USD');

    // Razorpay India flow + invalid/duplicate webhook + refund
    await mockSql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [`rzp_click:${inArtist.user.id}`]);
    const rzpOrderRes = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.73' },
      body: JSON.stringify({ planId: 'single-track', autoRenewConsent: false })
    }, ppEnv);
    expect(rzpOrderRes.status).toBe(200);
    const rzpOrder = (await rzpOrderRes.json()) as any;
    expect(rzpOrder.amount).toBe(20);
    expect(rzpOrder.currency).toBe('INR');
    expect(rzpOrder.gateway).toBe('RAZORPAY');

    const rzpSig = await hmacSha256Hex(ppEnv.RAZORPAY_KEY_SECRET!, `${rzpOrder.orderId}|pay_in_001`);
    const rzpVer = await req(workerB, '/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: rzpOrder.orderId,
        paymentId: 'pay_in_001',
        signature: rzpSig,
        planId: 'single-track'
      })
    }, ppEnv);
    expect(rzpVer.status).toBe(200);

    // Invalid Razorpay webhook rejected
    const badRzpWh = await req(workerA, '/api/razorpay/webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'wrong' },
      body: JSON.stringify({ event: 'payment.captured', payload: {} })
    }, ppEnv);
    expect(badRzpWh.status).toBe(400);

    // Super Admin payments ledger separates INR and USD revenues (disputed PayPal order excluded from settled USD revenue)
    const saPay = (await (await req(workerA, '/api/super-admin/payments?includeTest=true', { headers: saHeaders }, ppEnv)).json()) as any;
    expect(saPay.summary.totalRevenueINR).toBe(20);
    expect(saPay.summary.totalRevenueUSD).toBe(0);
    expect(saPay.summary.disputedOrders).toBe(1);

    // Super Admin refund on paid order updates revenue and logs audit
    const refundRes = await req(workerA, `/api/super-admin/payments/${rzpOrder.orderId}/refund`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ reason: 'Customer duplicate request' })
    }, ppEnv);
    expect(refundRes.status).toBe(200);

    // Super Admin pricing edit writes to pricing_audit_logs (Scenario 25)
    const pricingUpdate = await req(workerA, '/api/super-admin/settings', {
      method: 'PUT',
      headers: saHeaders,
      body: JSON.stringify({ planUpdates: [{ id: 'single-track', priceINR: 25, enabled: true }] })
    }, ppEnv);
    expect(pricingUpdate.status).toBe(200);
    const saPricing = (await (await req(workerA, '/api/super-admin/pricing', { headers: saHeaders }, ppEnv)).json()) as any;
    expect(saPricing.pricingAuditLogs.length).toBeGreaterThanOrEqual(1);
    expect(saPricing.pricingAuditLogs[0].planId).toBe('single-track');
    expect(saPricing.pricingAuditLogs[0].previousPrice).toBe(20);
    expect(saPricing.pricingAuditLogs[0].newPrice).toBe(25);
    expect(saPricing.internationalPlans.some((p: any) => p.id === 'intl-premium-yearly' && p.priceUSD === 15.99)).toBe(true);

    // Country change after approval resets artist to PENDING_APPROVAL and locks payments (Scenario 24 / security rule)
    const countryChangeRes = await req(workerA, '/api/artist-profile/draft', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ country: 'United Kingdom' })
    }, ppEnv);
    expect(countryChangeRes.status).toBe(200);
    expect(((await countryChangeRes.json()) as any).accessState).toBe('PENDING_APPROVAL');
    const lockedAfterCountryChange = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${inArtist.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'intl-one-time' })
    }, ppEnv);
    expect(lockedAfterCountryChange.status).toBe(403);
    expect(((await lockedAfterCountryChange.json()) as any).code).toBe('PENDING_APPROVAL');

    // Subscription expiry check & email notice (Scenarios 21–22)
    const reApprove = await req(workerB, `/api/super-admin/artist-profiles/${inArtist.user.id}/review`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ decision: 'approve', notes: 'Country change verified' })
    }, ppEnv);
    expect(reApprove.status).toBe(200);
    const pastIso = new Date(Date.now() - 86_400_000 * 2).toISOString();
    const dashRow = await mockSql.query(`SELECT data FROM user_dashboards WHERE user_id = $1`, [usArtist.user.id]);
    const expiredDash = {
      ...(dashRow.rows[0]?.data || {}),
      subscription: {
        ...(dashRow.rows[0]?.data?.subscription || {}),
        status: 'active',
        expiresAt: pastIso
      }
    };
    await mockSql.query(`INSERT INTO user_dashboards (user_id, data, updated_at) VALUES ($1, $2::jsonb, NOW())`, [usArtist.user.id, JSON.stringify(expiredDash)]);
    const dashAfterExpiry = (await (await req(workerA, '/api/dashboard/data', { headers: { Authorization: `Bearer ${usArtist.token}` } }, ppEnv)).json()) as any;
    expect(dashAfterExpiry.dashboard.subscription.status).toBe('expired');
    expect(capturedEmails.some((e) => e.purpose === 'subscription_expired')).toBe(true);
  });

  it('enforces 1 single-song limit on One-Time plans, blocks bypasses, deduplicates retries, and grants Unlimited Releases on Monthly/Annual plans', async () => {
    const saToken = await loginSuperAdmin();
    const { token: artistToken, user: artistUser } = await registerAndVerifyArtist('limit-artist@example.com');

    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageName: 'Limit Guard Artist',
        legalName: 'Limit Guard',
        bio: 'Testing single-song one-time limits and unlimited monthly upgrades.',
        primaryGenre: 'Pop',
        country: 'India',
        city: 'Delhi',
        language: 'Hindi',
        profileImageUrl: '/api/media/limit-artist.png'
      })
    });
    await req(workerB, `/api/super-admin/artist-profiles/${artistUser.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Approved for release limit test' })
    });
    await completeStage2Agreement(saToken, artistToken, 'artist');

    // Grant Single Track (₹20 One-Time) via Razorpay checkout
    const order1Res = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'single-track', autoRenewConsent: false })
    });
    expect(order1Res.status).toBe(200);
    const order1 = (await order1Res.json()) as any;
    const sig1 = await hmacSha256Hex(env.RAZORPAY_KEY_SECRET!, `${order1.orderId}|pay_lim_001`);
    const ver1 = await req(workerB, '/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order1.orderId, paymentId: 'pay_lim_001', signature: sig1, planId: 'single-track' })
    });
    expect(ver1.status).toBe(200);

    // 1. Check initial eligibility shows 1 Release Allowed & maxTracksPerRelease = 1
    const dashInitial = (await (await req(workerA, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    })).json()) as any;
    expect(dashInitial.eligibility.releaseLimitLabel).toBe('1 Release Allowed');
    expect(dashInitial.eligibility.releasesLimit).toBe(1);
    expect(dashInitial.eligibility.maxTracksPerRelease).toBe(1);
    expect(dashInitial.eligibility.oneTimeUsed).toBe(false);

    // 2. Submitting an EP or 2 tracks MUST fail (400) and NOT mark plan as used
    const badEpRes = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Bypass Attempt EP',
        artist: 'Limit Guard Artist',
        type: 'EP',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [
          { trackNumber: 1, title: 'Song 1', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' },
          { trackNumber: 2, title: 'Song 2', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }
        ]
      })
    });
    expect(badEpRes.status).toBe(400);
    expect(((await badEpRes.json()) as any).code).toBe('ONE_TIME_SINGLE_TRACK_ONLY');

    // Verify One-Time credit NOT consumed by failed validation
    const dashAfterFail = (await (await req(workerA, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    })).json()) as any;
    expect(dashAfterFail.eligibility.oneTimeUsed).toBe(false);
    expect(dashAfterFail.eligibility.releaseLimitLabel).toBe('1 Release Allowed');

    // 3. Draft save does NOT consume credit, and PUT cannot spoof Approved status or >1 tracks
    const draftSaveRes = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveAsDraft: true, title: 'First Draft Song', type: 'Single' })
    });
    expect(draftSaveRes.status).toBe(200);
    const savedDraftId = ((await draftSaveRes.json()) as any).release.id;

    const spoofPutRes = await req(workerB, `/api/dashboard/releases/${savedDraftId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Approved',
        title: 'Spoofed Approval',
        artist: 'Limit Guard Artist',
        type: 'Single',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Only Track', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }]
      })
    });
    expect(spoofPutRes.status).toBe(403);

    const multiTrackPutRes = await req(workerB, `/api/dashboard/releases/${savedDraftId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        title: 'Two Track Bypass',
        artist: 'Limit Guard Artist',
        type: 'Single',
        rightsConfirmed: true,
        tracks: [
          { trackNumber: 1, title: 'T1', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' },
          { trackNumber: 2, title: 'T2', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }
        ]
      })
    });
    expect(multiTrackPutRes.status).toBe(400);
    expect(((await multiTrackPutRes.json()) as any).code).toBe('ONE_TIME_SINGLE_TRACK_ONLY');

    // 4. Valid 1-track Single submission succeeds & marks One-Time plan as 1/1 Release Used
    const dedupeToken = 'tok_one_time_dedupe_001';
    const validSubmitRes = await req(workerA, `/api/dashboard/releases/${savedDraftId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: dedupeToken,
        title: 'Official Single Song',
        artist: 'Limit Guard Artist',
        type: 'Single',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Official Single Song', primaryArtist: 'Limit Guard Artist', composer: 'Limit Guard', lyricist: 'Limit Guard' }]
      })
    });
    expect(validSubmitRes.status).toBe(200);
    const validSubmitBody = (await validSubmitRes.json()) as any;
    expect(validSubmitBody.release.status).toBe('Under Review');
    expect(validSubmitBody.eligibility.oneTimeUsed).toBe(true);
    expect(validSubmitBody.eligibility.releaseLimitLabel).toBe('1/1 Release Used');

    // 5. Duplicate submission with same clientSubmissionToken returns 200 duplicatePrevented without duplicating or blocking
    const retryRes = await req(workerB, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: dedupeToken,
        title: 'Official Single Song',
        artist: 'Limit Guard Artist',
        type: 'Single',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Official Single Song', primaryArtist: 'Limit Guard Artist', composer: 'Limit Guard', lyricist: 'Limit Guard' }]
      })
    });
    expect(retryRes.status).toBe(200);
    expect(((await retryRes.json()) as any).duplicatePrevented).toBe(true);

    // 6. Second distinct release attempt MUST fail with 403 RELEASE_LIMIT_REACHED
    const secondReleaseAttempt = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: 'tok_second_attempt',
        title: 'Second Song Blocked',
        artist: 'Limit Guard Artist',
        type: 'Single',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Second Song', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }]
      })
    });
    expect(secondReleaseAttempt.status).toBe(403);
    expect(((await secondReleaseAttempt.json()) as any).code).toBe('RELEASE_LIMIT_REACHED');

    // 6b. Admin rejecting the sole release clears One-Time usage cleanly; re-submitting valid single marks 1/1 Used again
    const rejectRes = await req(workerB, `/api/admin/releases/${savedDraftId}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'Rejected', reason: 'Master clipping detected' })
    });
    expect(rejectRes.status).toBe(200);
    const dashAfterReject = (await (await req(workerA, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    })).json()) as any;
    expect(dashAfterReject.eligibility.oneTimeUsed).toBe(false);
    expect(dashAfterReject.eligibility.releaseLimitLabel).toBe('1 Release Allowed');

    const resubmitSingle = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: 'tok_after_reject_single',
        title: 'Clean Master Single',
        artist: 'Limit Guard Artist',
        type: 'Single',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Clean Master Single', primaryArtist: 'Limit Guard Artist', composer: 'Limit Guard', lyricist: 'Limit Guard' }]
      })
    });
    expect(resubmitSingle.status).toBe(200);
    expect(((await resubmitSingle.json()) as any).eligibility.oneTimeUsed).toBe(true);

    // 7. Upgrade to Starter Monthly (₹149) grants Unlimited Releases & allows multiple Albums/Singles
    await mockSql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [`rzp_click:${artistUser.id}`]);
    const order2Res = await req(workerA, '/api/razorpay/create-order', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'starter-monthly', autoRenewConsent: true })
    });
    expect(order2Res.status).toBe(200);
    const order2 = (await order2Res.json()) as any;
    const sig2 = await hmacSha256Hex(env.RAZORPAY_KEY_SECRET!, `${order2.orderId}|pay_lim_002`);
    const ver2 = await req(workerB, '/api/razorpay/verify-payment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: order2.orderId, paymentId: 'pay_lim_002', signature: sig2, planId: 'starter-monthly' })
    });
    expect(ver2.status).toBe(200);

    const dashUpgraded = (await (await req(workerA, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    })).json()) as any;
    expect(dashUpgraded.eligibility.eligible).toBe(true);
    expect(dashUpgraded.eligibility.isUnlimited).toBe(true);
    expect(dashUpgraded.eligibility.releasesLimit).toBeNull();
    expect(dashUpgraded.eligibility.releaseLimitLabel).toBe('Unlimited Releases');

    // Artist can now submit a multi-track Album AND a second release under Starter Monthly without hitting a limit
    const albumRes = await req(workerA, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: 'tok_unlimited_album_1',
        title: 'Unlimited Album Drop',
        artist: 'Limit Guard Artist',
        type: 'Album',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [
          { trackNumber: 1, title: 'Track 1', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' },
          { trackNumber: 2, title: 'Track 2', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }
        ]
      })
    });
    expect(albumRes.status).toBe(200);

    const extraSingleRes = await req(workerB, '/api/dashboard/releases', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Under Review',
        clientSubmissionToken: 'tok_unlimited_single_2',
        title: 'Second Unlimited Single',
        artist: 'Limit Guard Artist',
        type: 'Single',
        primaryGenre: 'Pop',
        rightsConfirmed: true,
        tracks: [{ trackNumber: 1, title: 'Single 2', primaryArtist: 'Limit Guard Artist', composer: 'A', lyricist: 'A' }]
      })
    });
    expect(extraSingleRes.status).toBe(200);
  });

  it('enforces real-world zero-demo accounting, CSV statement import & clearance, payout hold/reject/complete integrity, and >=3-month ML forecast guardrails', async () => {
    const saToken = await loginSuperAdmin();
    const { token: artistToken, user: artistUser } = await registerAndVerifyArtist('real-accounting@example.com');

    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stageName: 'Genuine Ledger Artist',
        legalName: 'Genuine Ledger',
        bio: 'Testing database-only accounting without demo placeholders.',
        primaryGenre: 'Classical',
        country: 'India',
        city: 'Pune',
        language: 'Hindi',
        profileImageUrl: '/api/media/genuine-artist.png'
      })
    });
    await req(workerB, `/api/super-admin/artist-profiles/${artistUser.id}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'approve', notes: 'Approved for accounting test' })
    });
    await completeStage2Agreement(saToken, artistToken, 'artist');

    // 1. Empty account returns strictly zeroed balances & empty arrays + unavailable forecast (409 on export)
    const emptyDashRes = await req(workerA, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(emptyDashRes.status).toBe(200);
    const emptyDash = (await emptyDashRes.json()) as any;
    expect(emptyDash.balance).toBe(0);
    expect(emptyDash.lastPayout).toBe(0);
    expect(emptyDash.pendingRoyalties).toBe(0);
    expect(emptyDash.projectedRoyalties).toBe(0);
    expect(emptyDash.totalNetRoyalties).toBe(0);
    expect(emptyDash.verifiedStreams).toBe(0);
    expect(emptyDash.averageRpm).toBe(0);
    expect(emptyDash.monthlyRoyalties).toEqual([]);
    expect(emptyDash.dspBreakdown).toEqual([]);
    expect(emptyDash.topTracks).toEqual([]);
    expect(emptyDash.transactions).toEqual([]);

    const emptyForecastRes = await req(workerA, '/api/dashboard/royalties/forecast', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(emptyForecastRes.status).toBe(200);
    const emptyForecastBody = (await emptyForecastRes.json()) as any;
    expect(emptyForecastBody.available).toBe(false);
    expect(emptyForecastBody.forecast.available).toBe(false);
    expect(emptyForecastBody.reason).toBe('Forecast Unavailable – Waiting for Verified Historical Data.');

    const emptyForecastExport = await req(workerB, '/api/dashboard/royalties/forecast/export', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(emptyForecastExport.status).toBe(409);

    // 2. Super Admin blocks Projected status and invalid oversized DSP splits
    const projectedReject = await req(workerA, '/api/super-admin/financial-governance/statements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: artistUser.id,
        month: '2026-01',
        status: 'Projected',
        netRoyalty: 500,
        streams: 1000
      })
    });
    expect(projectedReject.status).toBe(400);

    const oversizedDspReject = await req(workerA, '/api/super-admin/financial-governance/statements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: artistUser.id,
        month: '2026-01',
        status: 'Cleared',
        netRoyalty: 100,
        streams: 500,
        dspBreakdown: { spotify: 80, appleMusic: 50 }
      })
    });
    expect(oversizedDspReject.status).toBe(400);

    // 3. Bulk CSV import validation & strict 'In Clearance' staging (does NOT credit Cleared Balance)
    const badCsvImport = await req(workerB, '/api/super-admin/financial-governance/statements/import', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csvText: `artistEmail,month,netRoyalty,streams\n${artistUser.email},bad-month,-10,50`
      })
    });
    expect(badCsvImport.status).toBe(400);

    const validCsvImport = await req(workerA, '/api/super-admin/financial-governance/statements/import', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csvText: [
          'artistEmail,month,monthLabel,grossRoyalty,netRoyalty,streams,spotify,appleMusic,statementRef',
          `${artistUser.email},2026-01,Jan 2026,550,500,12000,300,200,STMT-REAL-2026-01`,
          `${artistUser.email},2026-02,Feb 2026,330,300,8000,,,STMT-REAL-2026-02`
        ].join('\n')
      })
    });
    expect(validCsvImport.status).toBe(200);
    const importBody = (await validCsvImport.json()) as any;
    expect(importBody.importedCount).toBe(2);
    expect(importBody.status).toBe('In Clearance');

    const dashPendingRes = await req(workerB, '/api/dashboard/data', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    const dashPending = (await dashPendingRes.json()) as any;
    expect(dashPending.balance).toBe(0);
    expect(dashPending.pendingRoyalties).toBe(800);
    expect(dashPending.projectedRoyalties).toBe(0);
    expect(dashPending.monthlyRoyalties.length).toBe(2);
    // Only Spotify & Apple Music provided in CSV; no other fake DSPs invented
    expect(dashPending.dspBreakdown.map((d: any) => d.name).sort()).toEqual(['Apple Music', 'Spotify']);

    // Cannot withdraw against un-cleared statements
    const blockedPayoutRes = await req(workerA, '/api/dashboard/payout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 200, method: 'UPI ID', details: 'artist@oksbi' })
    });
    expect(blockedPayoutRes.status).toBe(400);

    // 4. Explicit clearance of Jan 2026 credits Cleared Balance (500) & keeps Feb 2026 Pending (300)
    const clearJanRes = await req(workerB, '/api/super-admin/financial-governance/statements/STMT-REAL-2026-01/clear', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ payoutDate: '2026-02-15', notes: 'Bank settlement verified' })
    });
    expect(clearJanRes.status).toBe(200);
    const clearJanBody = (await clearJanRes.json()) as any;
    expect(clearJanBody.status).toBe('Cleared');
    expect(clearJanBody.financialSummary.clearedBalance).toBe(500);
    expect(clearJanBody.financialSummary.pendingRoyalties).toBe(300);
    expect(clearJanBody.financialSummary.totalNetRoyalties).toBe(500);

    // Duplicate clearance rejected cleanly
    const reClearRes = await req(workerA, '/api/super-admin/financial-governance/statements/STMT-REAL-2026-01/clear', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    expect(reClearRes.status).toBe(400);

    // 5. Payout integrity: request without details fails, valid hold reduces balance while lastPayout stays 0, reject restores balance, complete sets lastPayout without double deduction
    const noDetailsPayout = await req(workerA, '/api/dashboard/payout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 200, method: 'UPI ID', details: '  ' })
    });
    expect(noDetailsPayout.status).toBe(400);

    const reqPayout1 = await req(workerA, '/api/dashboard/payout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 200, method: 'UPI ID', details: 'genuine@oksbi' })
    });
    expect(reqPayout1.status).toBe(200);
    const payout1Body = (await reqPayout1.json()) as any;
    expect(payout1Body.newBalance).toBe(300);
    expect(payout1Body.lastPayout).toBe(0);

    // Reject payout1 -> restores balance back to 500
    const rejectPayout1 = await req(workerB, `/api/super-admin/financial-governance/payouts/${payout1Body.transaction.id}/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject', notes: 'IFSC verification failed' })
    });
    expect(rejectPayout1.status).toBe(200);
    const rejectBody = (await rejectPayout1.json()) as any;
    expect(rejectBody.financialSummary.clearedBalance).toBe(500);
    expect(rejectBody.financialSummary.lastPayout).toBe(0);

    // Request second payout (350) & complete it -> balance becomes 150, lastPayout becomes 350
    const reqPayout2 = await req(workerA, '/api/dashboard/payout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 350, method: 'Bank Transfer (IMPS)', details: 'A/C 50100123456 IFSC HDFC0000123' })
    });
    expect(reqPayout2.status).toBe(200);
    const payout2Body = (await reqPayout2.json()) as any;
    expect(payout2Body.newBalance).toBe(150);

    const completePayout2 = await req(workerB, `/api/super-admin/financial-governance/payouts/${payout2Body.transaction.id}/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete', notes: 'UTR 6001234567' })
    });
    expect(completePayout2.status).toBe(200);
    const completeBody = (await completePayout2.json()) as any;
    expect(completeBody.financialSummary.clearedBalance).toBe(150);
    expect(completeBody.financialSummary.lastPayout).toBe(350);

    // Cannot re-process already Completed payout
    const replayPayout2 = await req(workerA, `/api/super-admin/financial-governance/payouts/${payout2Body.transaction.id}/process`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject' })
    });
    expect(replayPayout2.status).toBe(400);

    // 6. Forecast stays unavailable with only 2 verified months, then activates once 3rd verified month exists
    const twoMonthForecast = await req(workerA, '/api/dashboard/royalties/forecast', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(((await twoMonthForecast.json()) as any).available).toBe(false);

    const thirdStmtRes = await req(workerB, '/api/super-admin/financial-governance/statements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: artistUser.id,
        month: '2026-03',
        monthLabel: 'Mar 2026',
        status: 'Cleared',
        grossRoyalty: 440,
        netRoyalty: 400,
        streams: 10000,
        statementRef: 'STMT-REAL-2026-03'
      })
    });
    expect(thirdStmtRes.status).toBe(200);

    const readyForecastRes = await req(workerA, '/api/dashboard/royalties/forecast', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(readyForecastRes.status).toBe(200);
    const readyForecast = (await readyForecastRes.json()) as any;
    expect(readyForecast.available).toBe(true);
    expect(readyForecast.forecast.available).toBe(true);
    expect(readyForecast.forecast.previousQuarterNetTotal).toBe(1200);
    expect(readyForecast.forecast.forecastMonths.length).toBe(3);

    const readyForecastXlsx = await req(workerB, '/api/dashboard/royalties/forecast/export', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(readyForecastXlsx.status).toBe(200);
    expect(readyForecastXlsx.headers.get('Content-Type')).toBe(MIME_XLSX);
    expect(readyForecastXlsx.headers.get('Content-Disposition')).toContain('.xlsx');
    const fxBytes = new Uint8Array(await readyForecastXlsx.arrayBuffer());
    expect(fxBytes[0]).toBe(0x50);
    expect(fxBytes[1]).toBe(0x4b);
    const fxParsed = await parseXlsxPreview(fxBytes);
    expect(fxParsed.previewable).toBe(true);
    expect(fxParsed.sheets).toContain('ML Forecast Series');
    expect(fxParsed.sheets).toContain('Next Quarter Projections');
    expect(fxParsed.sheets).toContain('Report Summary');

    const readyForecastCsv = await req(workerB, '/api/dashboard/royalties/forecast/export?format=csv', {
      headers: { Authorization: `Bearer ${artistToken}` }
    });
    expect(readyForecastCsv.status).toBe(200);
    expect(readyForecastCsv.headers.get('Content-Type')).toBe(MIME_CSV);
    const exportCsvBytes = new Uint8Array(await readyForecastCsv.arrayBuffer());
    expect(Array.from(exportCsvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const exportCsv = new TextDecoder('utf-8').decode(exportCsvBytes);
    expect(exportCsv).toContain('"Month","Cycle Label","Record Type"');
    expect(exportCsv).toContain('Forecast (ML Projections)');
    expect(exportCsv).toContain('"2026-01","Jan 2026","Historical Actuals"');
  });

  it('handles PayPal retry-safe webhooks, DB failure retries, capture race conditions, expectedAmount, partial/full refunds, reversals, and Capture ID disputes', async () => {
    const ppEnv: WorkerEnv = {
      ...env,
      PAYPAL_CLIENT_ID: 'pp_test_client_id',
      PAYPAL_CLIENT_SECRET: 'pp_test_client_secret',
      PAYPAL_WEBHOOK_ID: 'WH_PAYPAL_TEST_RELIABLE',
      PAYPAL_ENV: 'sandbox'
    };

    const saToken = await loginSuperAdmin(ppEnv);
    const saHeaders = { Authorization: `Bearer ${saToken}`, 'Content-Type': 'application/json' };

    // Register & approve an international artist (United States)
    const reg = await req(workerA, '/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.91' },
      body: JSON.stringify({ fullName: 'Maya Chen', email: 'maya-pp@example.com', country: 'United States', password: 'Password123' })
    }, ppEnv);
    expect(reg.status).toBe(200);
    const otp = capturedEmails[capturedEmails.length - 1]?.otp;
    const ver = await req(workerB, '/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.92' },
      body: JSON.stringify({ email: 'maya-pp@example.com', otp })
    }, ppEnv);
    expect(ver.status).toBe(200);
    const { token: artistToken, user: artistUser } = (await ver.json()) as any;
    const artistHeaders = { Authorization: `Bearer ${artistToken}`, 'Content-Type': 'application/json' };

    await req(workerA, '/api/artist-profile/submit', {
      method: 'POST',
      headers: artistHeaders,
      body: JSON.stringify({
        legalName: 'Maya Chen',
        displayName: 'Maya Sound',
        artistType: 'Individual Artist',
        country: 'United States',
        stateRegion: 'California',
        city: 'Los Angeles',
        contactEmail: 'maya-pp@example.com',
        phoneNumber: '+1 310 555 0144',
        musicGenre: 'Pop',
        biography: 'Independent international artist.',
        profileImageUrl: '/api/media/maya.png'
      })
    }, ppEnv);
    await req(workerB, `/api/super-admin/artist-profiles/${artistUser.id}/review`, {
      method: 'POST',
      headers: saHeaders,
      body: JSON.stringify({ decision: 'approve', notes: 'Approved' })
    }, ppEnv);
    await completeStage2Agreement(saToken, artistToken, 'artist');

    const validWhHeaders = {
      'Content-Type': 'application/json',
      'paypal-transmission-id': 'tx-rel-1',
      'paypal-transmission-time': new Date().toISOString(),
      'paypal-cert-url': 'https://api.sandbox.paypal.com/cert',
      'paypal-auth-algo': 'SHA256withRSA',
      'paypal-transmission-sig': 'valid-paypal-sig'
    };

    // 1. Missing required signature header rejected before OAuth/verify call
    const missingHdrRes = await req(workerA, '/api/paypal/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'paypal-transmission-id': 'tx-rel-miss',
        'paypal-transmission-sig': 'valid-paypal-sig'
      },
      body: JSON.stringify({ id: 'EVT_MISSING_HDR', event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: {} })
    }, ppEnv);
    expect(missingHdrRes.status).toBe(400);

    // 2. Missing event.id rejected cleanly
    const missingIdRes = await req(workerA, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: JSON.stringify({ event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: {} })
    }, ppEnv);
    expect(missingIdRes.status).toBe(400);

    // 3. Create PayPal order ($15.99 USD) and verify webhook retry after transient DB failure
    const orderRes = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: artistHeaders,
      body: JSON.stringify({ planId: 'intl-premium-yearly' })
    }, ppEnv);
    expect(orderRes.status).toBe(200);
    const { orderId: retryOrderId } = (await orderRes.json()) as any;

    let failOnce = true;
    const flakyDriver: SqlDriver = {
      async query(sqlText, params) {
        if (failOnce && sqlText.toLowerCase().includes('insert into user_dashboards')) {
          failOnce = false;
          throw new Error('Simulated transient Neon DB outage');
        }
        return mockSql.query(sqlText, params);
      }
    };
    const flakyWorker = createApp({ sqlDriverFactory: () => flakyDriver, fetchImpl: stubFetch });

    const getOrderRow = async (id: string) =>
      (await mockSql.query(`SELECT * FROM razorpay_orders WHERE order_id = $1 OR gateway_order_id = $1 LIMIT 1`, [id])).rows[0] as any;
    const getWebhookStatusRow = async (id: string) =>
      (await mockSql.query(`SELECT status FROM razorpay_webhook_events WHERE event_id = $1 LIMIT 1`, [id])).rows[0] as any;

    const rawCompletedPayload = JSON.stringify({
      id: 'EVT_PP_RETRY_1',
      event_type: 'PAYMENT.CAPTURE.COMPLETED',
      resource: {
        id: 'CAP_PP_RETRY_1',
        amount: { currency_code: 'USD', value: '15.99' },
        supplementary_data: { related_ids: { order_id: retryOrderId } }
      }
    });

    // First attempt fails with 500 and leaves event marked 'failed' (retryable!)
    const firstAttempt = await req(flakyWorker, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: rawCompletedPayload
    }, ppEnv);
    expect(firstAttempt.status).toBe(500);
    expect((await getWebhookStatusRow('EVT_PP_RETRY_1'))?.status).toBe('failed');
    expect((await getOrderRow(retryOrderId))?.status).toBe('created');

    // Second attempt (PayPal retry) reclaims event, succeeds, activates plan, marks 'completed'
    const secondAttempt = await req(flakyWorker, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: rawCompletedPayload
    }, ppEnv);
    expect(secondAttempt.status).toBe(200);
    expect((await getWebhookStatusRow('EVT_PP_RETRY_1'))?.status).toBe('completed');
    expect((await getOrderRow(retryOrderId))?.status).toBe('paid');
    expect((await getOrderRow(retryOrderId))?.payment_id).toBe('CAP_PP_RETRY_1');

    // Third attempt (duplicate after completion) returns already_processed safely
    const dupAttempt = await req(flakyWorker, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: rawCompletedPayload
    }, ppEnv);
    expect(dupAttempt.status).toBe(200);
    expect(((await dupAttempt.json()) as any).status).toBe('already_processed');

    // 4. Partial refund ($5.00 via links[rel="up"] capture ID lookup, no order_id!) keeps subscription active
    const partialRefRes = await req(workerA, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: JSON.stringify({
        id: 'EVT_PP_PARTIAL_REF_1',
        event_type: 'PAYMENT.CAPTURE.REFUNDED',
        resource: {
          id: 'REF_PART_1',
          amount: { currency_code: 'USD', value: '5.00' },
          links: [{ rel: 'up', href: 'https://api.sandbox.paypal.com/v2/payments/captures/CAP_PP_RETRY_1' }]
        }
      })
    }, ppEnv);
    expect(partialRefRes.status).toBe(200);
    expect((await getOrderRow(retryOrderId))?.status).toBe('paid');
    expect((await getOrderRow(retryOrderId))?.refunded_amount).toBe(5);
    const dashAfterPartial = (await (await req(workerA, '/api/dashboard/data', { headers: artistHeaders }, ppEnv)).json()) as any;
    expect(dashAfterPartial.dashboard.subscription.status).toBe('active');
    const storedPartialDash = (await mockSql.query(`SELECT data FROM user_dashboards WHERE user_id = $1`, [artistUser.id])).rows[0] as any;
    expect((storedPartialDash?.data?.transactions || []).some((t: any) => t.reference === 'refund:REF_PART_1' && t.amount === 5)).toBe(true);

    // 5. Customer dispute looked up via Capture ID (seller_transaction_id, NOT order_id!)
    const disputeRes = await req(workerA, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: JSON.stringify({
        id: 'EVT_PP_DISPUTE_CAP_1',
        event_type: 'CUSTOMER.DISPUTE.CREATED',
        resource: {
          reason: 'MERCHANDISE_OR_SERVICE_NOT_RECEIVED',
          disputed_transactions: [{ seller_transaction_id: 'CAP_PP_RETRY_1' }]
        }
      })
    }, ppEnv);
    expect(disputeRes.status).toBe(200);
    expect((await getOrderRow(retryOrderId))?.status).toBe('disputed');
    expect((await getOrderRow(retryOrderId))?.dispute_status).toBe('OPEN');

    // 6. Remaining refund ($10.99) on a disputed order reaches full total -> marks 'refunded' & revokes subscription
    const finalRefRes = await req(workerB, '/api/paypal/webhook', {
      method: 'POST',
      headers: validWhHeaders,
      body: JSON.stringify({
        id: 'EVT_PP_FINAL_REF_2',
        event_type: 'PAYMENT.CAPTURE.REFUNDED',
        resource: {
          id: 'REF_PART_2',
          amount: { currency_code: 'USD', value: '10.99' },
          links: [{ rel: 'up', href: 'https://api.sandbox.paypal.com/v2/payments/captures/CAP_PP_RETRY_1' }]
        }
      })
    }, ppEnv);
    expect(finalRefRes.status).toBe(200);
    expect((await getOrderRow(retryOrderId))?.status).toBe('refunded');
    expect((await getOrderRow(retryOrderId))?.refunded_amount).toBe(15.99);
    const dashAfterFull = (await (await req(workerA, '/api/dashboard/data', { headers: artistHeaders }, ppEnv)).json()) as any;
    expect(dashAfterFull.dashboard.subscription.status).toBe('revoked');

    // 7. Capture race condition (ORDER_ALREADY_CAPTURED) & expectedAmount check + PayPal-Request-Id header
    await mockSql.query(`DELETE FROM auth_rate_limits WHERE key = $1`, [`pp_click:${artistUser.id}`]);
    const raceOrderRes = await req(workerA, '/api/paypal/create-order', {
      method: 'POST',
      headers: artistHeaders,
      body: JSON.stringify({ planId: 'intl-premium-yearly' })
    }, ppEnv);
    expect(raceOrderRes.status).toBe(200);
    const { orderId: raceOrderId } = (await raceOrderRes.json()) as any;

    let capturedRequestIdHeader = '';
    const raceFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('/v2/checkout/orders/') && url.endsWith('/capture')) {
        const hdrs = new Headers(init?.headers);
        capturedRequestIdHeader = hdrs.get('PayPal-Request-Id') || '';
        return new Response(
          JSON.stringify({
            name: 'UNPROCESSABLE_ENTITY',
            details: [{ issue: 'ORDER_ALREADY_CAPTURED', description: 'Order already captured.' }]
          }),
          { status: 422, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith(`/v2/checkout/orders/${raceOrderId}`) && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            id: raceOrderId,
            status: 'COMPLETED',
            purchase_units: [
              {
                payments: {
                  captures: [
                    {
                      id: 'CAP_RACE_OK_1',
                      status: 'COMPLETED',
                      amount: { currency_code: 'USD', value: '15.99' }
                    }
                  ]
                }
              }
            ]
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return stubFetch(input, init);
    };

    const raceWorker = createApp({ sqlDriverFactory: () => mockSql, fetchImpl: raceFetch });
    const raceCapRes = await req(raceWorker, '/api/paypal/capture-order', {
      method: 'POST',
      headers: artistHeaders,
      body: JSON.stringify({ orderId: raceOrderId, planId: 'intl-premium-yearly' })
    }, ppEnv);
    expect(raceCapRes.status).toBe(200);
    expect(capturedRequestIdHeader).toBe(`pp_cap_${raceOrderId}`);
    expect((await getOrderRow(raceOrderId))?.status).toBe('paid');
    expect((await getOrderRow(raceOrderId))?.payment_id).toBe('CAP_RACE_OK_1');
  });

  it('reports truthful Cloudflare Workers database diagnostics, pool unavailability, and error states on Super Admin health and infrastructure routes', async () => {
    const saToken = await loginSuperAdmin();
    const bearerHeaders = { Authorization: `Bearer ${saToken}` };
    const cookieHeaders = { Cookie: `rad_session=${saToken}` };

    // 1. /api/super-admin/system-health returns latency, pool: null, and poolSupported: false
    const healthRes = await req(workerA, '/api/super-admin/system-health', { headers: bearerHeaders });
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as any;
    expect(healthJson.runtime.platform).toBe('cloudflare-workers');
    expect(healthJson.database.healthy).toBe(true);
    expect(typeof healthJson.database.latencyMs).toBe('number');
    expect(healthJson.database.pool).toBeNull();
    expect(healthJson.database.poolSupported).toBe(false);
    expect(healthJson.database.poolStatus).toBe('Not Available in Cloudflare Workers');

    // 2. /api/super-admin/infrastructure works with cookie-only auth (matching cookie-session frontend)
    const infraRes = await req(workerB, '/api/super-admin/infrastructure', { headers: cookieHeaders });
    expect(infraRes.status).toBe(200);
    const infraJson = (await infraRes.json()) as any;
    expect(infraJson.runtime).toBe('cloudflare-workers');
    expect(infraJson.database.connected).toBe(true);
    expect(infraJson.database.healthy).toBe(true);
    expect(infraJson.database.mode).toBe('PostgreSQL Connected (Neon Serverless)');
    expect(typeof infraJson.database.latencyMs).toBe('number');
    expect(infraJson.database.pool).toBeNull();
    expect(infraJson.database.poolSupported).toBe(false);
    expect(infraJson.database.poolStatus).toBe('Not Available in Cloudflare Workers');
    expect(infraJson.promotionalSlots).toMatchObject({ total: 10, used: 0, remaining: 10 });
    expect(infraJson.limits.maxAudioSizeMB).toBe(150);

    // 3. Rejects literal Bearer cookie-session sentinel if passed without a valid cookie
    const badSentinelRes = await req(workerA, '/api/super-admin/infrastructure', {
      headers: { Authorization: 'Bearer cookie-session' }
    });
    expect(badSentinelRes.status).toBe(401);

    // 4. Surfaces 503 error state cleanly on DB ping failure instead of hanging in loading state
    const failingSql: SqlDriver = {
      async query(rawSql, params) {
        if (rawSql.trim().toUpperCase() === 'SELECT 1') {
          throw new Error('Neon connection timed out');
        }
        return mockSql.query(rawSql, params);
      }
    };
    const failingWorker = createApp({ sqlDriverFactory: () => failingSql, fetchImpl: stubFetch });

    const failingInfraRes = await req(failingWorker, '/api/super-admin/infrastructure', { headers: bearerHeaders });
    expect(failingInfraRes.status).toBe(503);
    const failingInfraJson = (await failingInfraRes.json()) as any;
    expect(failingInfraJson.error).toContain('Neon connection timed out');
    expect(failingInfraJson.database.healthy).toBe(false);
    expect(failingInfraJson.database.poolStatus).toBe('Not Available in Cloudflare Workers');

    const failingHealthRes = await req(failingWorker, '/api/super-admin/system-health', { headers: bearerHeaders });
    expect(failingHealthRes.status).toBe(200);
    const failingHealthJson = (await failingHealthRes.json()) as any;
    expect(failingHealthJson.database.healthy).toBe(false);
    expect(failingHealthJson.database.error).toContain('Neon connection timed out');
    expect(failingHealthJson.database.poolStatus).toBe('Not Available in Cloudflare Workers');
  });

  it('enforces universal XLSX-default and CSV-only spreadsheet reporting across all Super Admin, Admin, Artist, and AI endpoints with strict RBAC and cross-artist isolation', async () => {
    const superToken = await loginSuperAdmin();
    const createApprovedArtist = async (email: string) => {
      const reg = await registerAndVerifyArtist(email);
      await req(workerA, '/api/artist-profile/submit', {
        method: 'POST',
        headers: { Authorization: `Bearer ${reg.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stageName: 'Stage ' + email.split('@')[0],
          legalName: 'Legal ' + email.split('@')[0],
          bio: 'Independent classical fusion artist.',
          primaryGenre: 'Indian Classical',
          country: 'India',
          city: 'Mumbai',
          language: 'Hindi',
          profileImageUrl: '/api/media/aarav.png'
        })
      });
      await req(workerB, `/api/super-admin/artist-profiles/${reg.user.id}/review`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${superToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'approve', notes: 'Approved for report test' })
      });
      await completeStage2Agreement(superToken, reg.token, 'artist');
      return reg;
    };
    const artistA = await createApprovedArtist('report-artist-a@example.com');
    const artistB = await createApprovedArtist('report-artist-b@example.com');

    // Create a secondary ADMIN user in mock DB so ADMIN RBAC can be verified directly
    const adminPasswordHash = await hashPassword('AdminStrongPass!99');
    await mockSql.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      ['usr_ops_admin', 'ops-admin@naadferry.in', 'Ops Admin', 'India', adminPasswordHash, 'admin', true, false, 'active', new Date().toISOString()]
    );
    const adminSessToken = 'ops-admin-session-token';
    await mockSql.query(
      `INSERT INTO sessions (token, user_id, expires_at, created_at_ms, last_seen_at_ms) VALUES ($1,$2,$3,$4,$5)`,
      [adminSessToken, 'usr_ops_admin', Date.now() + 3_600_000, Date.now(), Date.now()]
    );

    // Seed release with Unicode Hindi title + royalty statement for Artist A, and distinct release for Artist B
    const dashA = await mockSql.query('SELECT data FROM user_dashboards WHERE user_id = $1', [artistA.user.id]);
    const dataA = dashA.rows[0]?.data || { releases: [], labels: [], artists: [], tickets: [], smartLinks: [], requests: [], transactions: [], balance: 0, lastPayout: 0, planId: 'single_release', teamMembers: [], monthlyRoyalties: [], dspBreakdown: [], topTracks: [] };
    dataA.releases.push({
      id: 'rel_hindi_a',
      userId: artistA.user.id,
      title: 'नादफेरी संध्या गीत',
      artist: 'Artist A Stage',
      label: 'Naadferry Records',
      upc: '8905012345678',
      type: 'Single',
      status: 'Live',
      language: 'Hindi',
      primaryGenre: 'Classical',
      releaseDate: '2026-06-01',
      distributionPlatforms: ['Spotify', 'JioSaavn', 'Apple Music'],
      tracks: [
        {
          trackNumber: 1,
          title: 'भोर का राग',
          isrc: 'INNF26000001',
          primaryArtist: 'Artist A Stage',
          composer: 'Artist A',
          lyricist: 'Artist A',
          explicit: false
        }
      ],
      copyrightOwner: 'Artist A',
      copyrightYear: 2026,
      recordingOwner: 'Artist A',
      territories: 'Worldwide',
      rightsConfirmed: true,
      submittedAt: '2026-05-15T10:00:00.000Z'
    });
    await mockSql.query('INSERT INTO user_dashboards (user_id, data) VALUES ($1, $2)', [artistA.user.id, JSON.stringify(dataA)]);

    const dashB = await mockSql.query('SELECT data FROM user_dashboards WHERE user_id = $1', [artistB.user.id]);
    const dataB = dashB.rows[0]?.data || { releases: [], labels: [], artists: [], tickets: [], smartLinks: [], requests: [], transactions: [], balance: 0, lastPayout: 0, planId: 'single_release', teamMembers: [], monthlyRoyalties: [], dspBreakdown: [], topTracks: [] };
    dataB.releases.push({
      id: 'rel_private_b',
      userId: artistB.user.id,
      title: 'CONFIDENTIAL_ARTIST_B_TRACK',
      artist: 'Artist B Stage',
      label: 'Secret Label B',
      upc: '8905099999999',
      type: 'Single',
      status: 'Live',
      language: 'English',
      primaryGenre: 'Pop',
      releaseDate: '2026-06-02',
      tracks: [],
      copyrightOwner: 'Artist B',
      copyrightYear: 2026,
      recordingOwner: 'Artist B',
      territories: 'Worldwide',
      rightsConfirmed: true,
      submittedAt: '2026-05-16T10:00:00.000Z'
    });
    await mockSql.query('INSERT INTO user_dashboards (user_id, data) VALUES ($1, $2)', [artistB.user.id, JSON.stringify(dataB)]);

    // Seed verified royalty statement + AI compliance report for Artist A
    const postStmtRes = await req(workerA, '/api/super-admin/financial-governance/statements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${superToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: artistA.user.id,
        month: '2026-06',
        monthLabel: 'Jun 2026',
        status: 'Cleared',
        grossRoyalty: 1250,
        netRoyalty: 1000,
        streams: 25000,
        statementRef: 'STMT-UNI-2026-06'
      })
    });
    expect(postStmtRes.status).toBe(200);

    await mockSql.query(
      `INSERT INTO release_compliance_reports (
         id, release_id, user_id, report_version, overall_status,
         metadata_audit, audio_audit, artwork_audit, duplicate_audit, copyright_audit, generated_at
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9::jsonb,$10::jsonb,$11)`,
      [
        'cr_hindi_a',
        'rel_hindi_a',
        artistA.user.id,
        1,
        'auto_approved',
        JSON.stringify({ score: 98, title: 'नादफेरी संध्या गीत', artist: 'Artist A Stage' }),
        JSON.stringify({ score: 96, trackCount: 1, nativeFfmpegAvailable: false }),
        JSON.stringify({ score: 99, hasArtwork: true }),
        JSON.stringify({ duplicateMatches: [{ ownerEmail: 'internal-ref@example.com' }] }),
        JSON.stringify({ status: 'Verified', rightsConfirmed: true }),
        new Date().toISOString()
      ]
    );

    // 1. Test ALL 14 Super Admin report categories in XLSX (default) & CSV
    const superAdminTypes = [
      'daily',
      'weekly',
      'monthly',
      'users',
      'artists',
      'releases',
      'revenue',
      'royalties',
      'payments',
      'orders',
      'support',
      'security',
      'ai',
      'audit-trail'
    ];
    for (const reportType of superAdminTypes) {
      const xlsxRes = await req(workerA, `/api/super-admin/reports?type=${reportType}`, {
        headers: { Authorization: `Bearer ${superToken}` }
      });
      expect(xlsxRes.status).toBe(200);
      expect(xlsxRes.headers.get('Content-Type')).toBe(MIME_XLSX);
      expect(xlsxRes.headers.get('Content-Disposition')).toContain('.xlsx');
      const xBytes = new Uint8Array(await xlsxRes.arrayBuffer());
      expect(xBytes[0]).toBe(0x50);
      expect(xBytes[1]).toBe(0x4b);
      const parsedX = await parseXlsxPreview(xBytes);
      expect(parsedX.previewable).toBe(true);
      expect(parsedX.sheets).toContain('Report Summary');

      const csvRes = await req(workerB, `/api/super-admin/reports?type=${reportType}&format=csv`, {
        headers: { Authorization: `Bearer ${superToken}` }
      });
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers.get('Content-Type')).toBe(MIME_CSV);
      expect(csvRes.headers.get('Content-Disposition')).toContain('.csv');
      const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
      expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const csvText = new TextDecoder('utf-8').decode(csvBytes);
      expect(csvText).not.toContain(adminPasswordHash);
    }

    // Verify Hindi Devanagari round-trips cleanly in Super Admin releases XLSX (and @example.com test users require includeTest=true)
    const saRelDefaultRes = await req(workerA, '/api/super-admin/reports?type=releases', {
      headers: { Authorization: `Bearer ${superToken}` }
    });
    const saRelDefaultParsed = await parseXlsxPreview(new Uint8Array(await saRelDefaultRes.arrayBuffer()));
    expect(saRelDefaultParsed.rows.map((r) => r.join('|')).join('\n')).not.toContain('नादफेरी संध्या गीत');

    const saRelRes = await req(workerA, '/api/super-admin/reports?type=releases&includeTest=true', {
      headers: { Authorization: `Bearer ${superToken}` }
    });
    const saRelParsed = await parseXlsxPreview(new Uint8Array(await saRelRes.arrayBuffer()));
    expect(saRelParsed.rows.map((r) => r.join('|')).join('\n')).toContain('नादफेरी संध्या गीत');

    // 2. Test ADMIN role (/api/admin/reports) allowed for operations, blocked (403) on security & audit-trail
    const adminAllowedRes = await req(workerA, '/api/admin/reports?type=releases', {
      headers: { Authorization: `Bearer ${adminSessToken}` }
    });
    expect(adminAllowedRes.status).toBe(200);
    expect(adminAllowedRes.headers.get('Content-Type')).toBe(MIME_XLSX);

    const adminBlockedSecurity = await req(workerA, '/api/admin/reports?type=security', {
      headers: { Authorization: `Bearer ${adminSessToken}` }
    });
    expect(adminBlockedSecurity.status).toBe(403);

    const adminBlockedAudit = await req(workerA, '/api/admin/reports?type=audit-trail', {
      headers: { Authorization: `Bearer ${adminSessToken}` }
    });
    expect(adminBlockedAudit.status).toBe(403);

    // 3. Test Artist blocked from Admin/Super Admin report routes (403)
    expect(
      (await req(workerA, '/api/super-admin/reports?type=daily', { headers: { Authorization: `Bearer ${artistA.token}` } })).status
    ).toBe(403);
    expect(
      (await req(workerA, '/api/admin/reports?type=releases', { headers: { Authorization: `Bearer ${artistA.token}` } })).status
    ).toBe(403);

    // 4. Test ALL 8 Artist report categories + Royalties export + cross-artist isolation
    const artistTypes = [
      'my-releases',
      'release-status',
      'revenue',
      'royalty-statement',
      'payment-history',
      'order-history',
      'subscription',
      'distribution'
    ];
    for (const reportType of artistTypes) {
      const xlsxRes = await req(workerA, `/api/dashboard/reports?type=${reportType}`, {
        headers: { Authorization: `Bearer ${artistA.token}` }
      });
      expect(xlsxRes.status).toBe(200);
      expect(xlsxRes.headers.get('Content-Type')).toBe(MIME_XLSX);
      expect(xlsxRes.headers.get('Content-Disposition')).toContain('.xlsx');
      const parsed = await parseXlsxPreview(new Uint8Array(await xlsxRes.arrayBuffer()));
      expect(parsed.previewable).toBe(true);
      const joined = parsed.rows.map((r) => r.join('|')).join('\n');
      expect(joined).not.toContain('CONFIDENTIAL_ARTIST_B_TRACK');
      expect(joined).not.toContain('report-artist-b@example.com');

      const csvRes = await req(workerB, `/api/dashboard/reports?type=${reportType}&format=csv`, {
        headers: { Authorization: `Bearer ${artistA.token}` }
      });
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers.get('Content-Type')).toBe(MIME_CSV);
      const csvText = await csvRes.text();
      expect(csvText).not.toContain('CONFIDENTIAL_ARTIST_B_TRACK');
      if (reportType === 'my-releases' || reportType === 'distribution') {
        expect(csvText).toContain('नादफेरी संध्या गीत');
      }
    }

    // 5. Royalties export defaults to XLSX and supports CSV
    const royXlsxRes = await req(workerA, '/api/dashboard/royalties/export', {
      headers: { Authorization: `Bearer ${artistA.token}` }
    });
    expect(royXlsxRes.status).toBe(200);
    expect(royXlsxRes.headers.get('Content-Type')).toBe(MIME_XLSX);
    expect(royXlsxRes.headers.get('Content-Disposition')).toContain('.xlsx');
    const royParsed = await parseXlsxPreview(new Uint8Array(await royXlsxRes.arrayBuffer()));
    expect(royParsed.rows.map((r) => r.join('|')).join('\n')).toContain('STMT-UNI-2026-06');

    const royCsvRes = await req(workerA, '/api/dashboard/royalties/export?format=csv', {
      headers: { Authorization: `Bearer ${artistA.token}` }
    });
    expect(royCsvRes.status).toBe(200);
    expect(royCsvRes.headers.get('Content-Type')).toBe(MIME_CSV);
    expect((await royCsvRes.text())).toContain('STMT-UNI-2026-06');

    // 6. AI compliance report defaults to XLSX, supports CSV, redacts internal duplicates for Artist, enforces cross-artist 403
    const compXlsxRes = await req(workerA, '/api/ai/releases/rel_hindi_a/report', {
      headers: { Authorization: `Bearer ${artistA.token}` }
    });
    expect(compXlsxRes.status).toBe(200);
    expect(compXlsxRes.headers.get('Content-Type')).toBe(MIME_XLSX);
    const compParsed = await parseXlsxPreview(new Uint8Array(await compXlsxRes.arrayBuffer()));
    expect(compParsed.sheets).toContain('Compliance Summary');
    expect(compParsed.rows.map((r) => r.join('=')).join('\n')).toContain('नादफेरी संध्या गीत');
    expect(compParsed.rows.map((r) => r.join('=')).join('\n')).not.toContain('internal-ref@example.com');

    const compCrossArtist = await req(workerA, '/api/ai/releases/rel_hindi_a/report', {
      headers: { Authorization: `Bearer ${artistB.token}` }
    });
    expect(compCrossArtist.status).toBe(403);

    // 7. Reject non-spreadsheet download formats (pdf, json, html, txt) with HTTP 400 everywhere
    for (const forbiddenFormat of ['pdf', 'json', 'html', 'txt']) {
      expect(
        (await req(workerA, `/api/super-admin/reports?type=revenue&format=${forbiddenFormat}`, { headers: { Authorization: `Bearer ${superToken}` } })).status
      ).toBe(400);
      expect(
        (await req(workerA, `/api/admin/reports?type=revenue&format=${forbiddenFormat}`, { headers: { Authorization: `Bearer ${adminSessToken}` } })).status
      ).toBe(400);
      expect(
        (await req(workerA, `/api/dashboard/reports?type=revenue&format=${forbiddenFormat}`, { headers: { Authorization: `Bearer ${artistA.token}` } })).status
      ).toBe(400);
      expect(
        (await req(workerA, `/api/dashboard/royalties/export?format=${forbiddenFormat}`, { headers: { Authorization: `Bearer ${artistA.token}` } })).status
      ).toBe(400);
      expect(
        (await req(workerA, `/api/ai/releases/rel_hindi_a/report?format=${forbiddenFormat}`, { headers: { Authorization: `Bearer ${artistA.token}` } })).status
      ).toBe(400);
    }
  });

  it('serves read-only GET /api/super-admin/database-identity only to Super Admin and never exposes secrets', async () => {
    const saToken = await loginSuperAdmin();
    const artist = await registerAndVerifyArtist('db-id-artist@example.com');

    // Create a non-Super-Admin 'admin' user to ensure strict Super Admin-only access
    const adminPasswordHash = await hashPassword('AdminDbIdPass!99');
    await mockSql.query(
      `INSERT INTO users (id, email, full_name, country, password_hash, role, is_active, is_test_user, account_status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      ['usr_dbid_admin', 'dbid-admin@naadferry.in', 'Ops Admin', 'India', adminPasswordHash, 'admin', true, false, 'active', new Date().toISOString()]
    );
    const opsAdminToken = 'ops-admin-dbid-token';
    await mockSql.query(
      `INSERT INTO sessions (token, user_id, expires_at, created_at_ms, last_seen_at_ms) VALUES ($1,$2,$3,$4,$5)`,
      [opsAdminToken, 'usr_dbid_admin', Date.now() + 3_600_000, Date.now(), Date.now()]
    );

    // 1. Public / unauthenticated access rejected (401)
    expect((await req(workerA, '/api/super-admin/database-identity')).status).toBe(401);
    expect(
      (await req(workerA, '/api/super-admin/database-identity', { headers: { Authorization: 'Bearer invalid-token' } })).status
    ).toBe(401);
    expect(
      (await req(workerA, '/api/super-admin/database-identity', { headers: { Authorization: 'Bearer cookie-session' } })).status
    ).toBe(401);

    // 2. Artist access rejected (403)
    expect(
      (await req(workerA, '/api/super-admin/database-identity', { headers: { Authorization: `Bearer ${artist.token}` } })).status
    ).toBe(403);

    // 3. Secondary non-Super Admin access rejected (403)
    expect(
      (await req(workerA, '/api/super-admin/database-identity', { headers: { Authorization: `Bearer ${opsAdminToken}` } })).status
    ).toBe(403);

    // 4. Super Admin access via Bearer token succeeds with ONLY the 3 identity fields + success
    const bearerRes = await req(workerA, '/api/super-admin/database-identity', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(bearerRes.status).toBe(200);
    expect(bearerRes.headers.get('Cache-Control')).toContain('no-store');
    const bearerJson = (await bearerRes.json()) as Record<string, unknown>;
    expect(Object.keys(bearerJson).sort()).toEqual(['database_name', 'database_user', 'schema_name', 'success']);
    expect(bearerJson).toEqual({
      success: true,
      database_name: 'neondb',
      schema_name: 'public',
      database_user: 'neondb_owner'
    });
    const rawBody = JSON.stringify(bearerJson);
    expect(rawBody).not.toContain('DATABASE_URL');
    expect(rawBody).not.toContain('postgres://');
    expect(rawBody).not.toContain('postgresql://');
    expect(rawBody).not.toContain(saToken);

    // 5. Super Admin access via HttpOnly session cookie also succeeds
    const cookieRes = await req(workerB, '/api/super-admin/database-identity', {
      headers: { Cookie: `rad_session=${saToken}` }
    });
    expect(cookieRes.status).toBe(200);
    expect(await cookieRes.json()).toEqual({
      success: true,
      database_name: 'neondb',
      schema_name: 'public',
      database_user: 'neondb_owner'
    });

    // 6. Query failure returns sanitized 503 without leaking connection details
    const leakingErrSql: SqlDriver = {
      async query(rawSql, params) {
        if (rawSql.toLowerCase().includes('current_database()')) {
          throw new Error('Failed connecting to postgresql://secret:pass@ep-hidden.neon.tech/neondb');
        }
        return mockSql.query(rawSql, params);
      }
    };
    const failingWorker = createApp({ sqlDriverFactory: () => leakingErrSql, fetchImpl: stubFetch });
    const failRes = await req(failingWorker, '/api/super-admin/database-identity', {
      headers: { Authorization: `Bearer ${saToken}` }
    });
    expect(failRes.status).toBe(503);
    const failBody = await failRes.text();
    expect(failBody).not.toContain('postgresql://');
    expect(failBody).not.toContain('secret:pass');
    expect(failBody).not.toContain('ep-hidden');
    expect(JSON.parse(failBody)).toEqual({
      success: false,
      error: 'Unable to read database identity.'
    });
  });
});

