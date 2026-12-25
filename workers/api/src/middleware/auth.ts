import { Context, MiddlewareHandler } from 'hono';
import { AppHonoEnv, Session, StoredUser, WorkerEnv } from '../types';
import {
  dbDeleteSession,
  dbGetArtistProfileSubmission,
  dbGetSession,
  dbGetUserById,
  dbSaveSession
} from '../db/neon';
import { evaluateArtistAccessState } from '../lib/catalog';
import { ArtistAccessSummary } from '../types';

export const SESSION_COOKIE_NAME = 'rad_session';
export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const SESSION_ABSOLUTE_MAX_MS = 4 * 60 * 60 * 1000;

export function parseCookieHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      const rawVal = part.slice(idx + 1).trim();
      if (!rawVal) return null;
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return null;
}

export function extractSessionToken(c: Context<AppHonoEnv>): string | null {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = parseCookieHeader(c.req.header('Cookie'), SESSION_COOKIE_NAME);
  return cookieToken || null;
}

function isHttpsRequest(c: Context<AppHonoEnv>): boolean {
  const xfProto = (c.req.header('x-forwarded-proto') || '').toLowerCase();
  if (xfProto === 'https') return true;
  try {
    return new URL(c.req.url).protocol === 'https:';
  } catch {
    return c.env?.NODE_ENV === 'production';
  }
}

export function buildSessionCookieHeader(
  c: Context<AppHonoEnv>,
  token: string,
  maxAgeSeconds = Math.round(SESSION_IDLE_TIMEOUT_MS / 1000)
): string {
  const secure = isHttpsRequest(c);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    secure ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function buildClearSessionCookieHeader(c: Context<AppHonoEnv>): string {
  const secure = isHttpsRequest(c);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    secure ? 'SameSite=None' : 'SameSite=Lax'
  ];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

export function isSuperAdminRole(role: unknown): boolean {
  return String(role || '').trim().toUpperCase() === 'SUPER_ADMIN';
}

export function isConfiguredSuperAdmin(user: StoredUser, env: WorkerEnv): boolean {
  if (!isSuperAdminRole(user.role)) return false;
  if (!user.isActive || user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    return false;
  }
  const configuredEmail = (env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  if (configuredEmail) {
    return user.email.trim().toLowerCase() === configuredEmail;
  }
  return true;
}

export async function resolveAuthenticatedSession(
  c: Context<AppHonoEnv>
): Promise<{ user: StoredUser; session: Session } | null> {
  const cached = c.get('authUser');
  const cachedSess = c.get('authSession');
  if (cached && cachedSess) {
    return { user: cached, session: cachedSess };
  }

  const token = extractSessionToken(c);
  if (!token) return null;

  const sql = c.get('sql');
  const session = await dbGetSession(sql, token);
  if (!session) return null;

  const now = Date.now();
  const createdAt = session.createdAt ?? session.expiresAt;
  if (now > session.expiresAt || now - createdAt > SESSION_ABSOLUTE_MAX_MS) {
    await dbDeleteSession(sql, token);
    return null;
  }

  const user = await dbGetUserById(sql, session.userId);
  if (!user || !user.isActive || user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    await dbDeleteSession(sql, token);
    return null;
  }

  // Sliding idle refresh (capped at SESSION_ABSOLUTE_MAX_MS)
  session.lastSeenAt = now;
  const maxAllowedExpiry = createdAt + SESSION_ABSOLUTE_MAX_MS;
  session.expiresAt = Math.min(now + SESSION_IDLE_TIMEOUT_MS, maxAllowedExpiry);
  await dbSaveSession(sql, session);

  c.set('authUser', user);
  c.set('authSession', session);
  return { user, session };
}

export async function getAuthenticatedUser(c: Context<AppHonoEnv>): Promise<StoredUser | null> {
  const resolved = await resolveAuthenticatedSession(c);
  return resolved?.user || null;
}

export const requireAuth: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'Authentication required. Please log in.' }, 401);
  }
  await next();
};

export const requireAdmin: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'Authentication required.' }, 401);
  }
  if (String(user.role || '').trim().toLowerCase() !== 'admin' && !isConfiguredSuperAdmin(user, c.env)) {
    return c.json({ error: 'Forbidden: Administrator role required.' }, 403);
  }
  await next();
};

export const requireSuperAdmin: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) {
    return c.json({ error: 'Authentication required.' }, 401);
  }
  if (!isConfiguredSuperAdmin(resolved.user, c.env)) {
    return c.json({ error: 'Forbidden: Super Admin privileges required.' }, 403);
  }
  await next();
};

export async function getArtistAccessForUser(
  c: Context<AppHonoEnv>,
  user: StoredUser
): Promise<ArtistAccessSummary> {
  const roleUpper = String(user.role || '').trim().toUpperCase();
  if (roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN') {
    return evaluateArtistAccessState(user, null);
  }
  const submission = await dbGetArtistProfileSubmission(c.get('sql'), user.id);
  return evaluateArtistAccessState(user, submission);
}

export async function buildApprovalBlockedResponse(
  c: Context<AppHonoEnv>,
  access: ArtistAccessSummary,
  actionLabel = 'this action'
) {
  const message =
    access.state === 'AGREEMENT_PENDING'
      ? `Access locked: Your profile is approved, but you must download, sign, and upload your official Distribution Agreement before you can perform ${actionLabel}.`
      : access.state === 'AGREEMENT_UNDER_REVIEW'
        ? `Access locked: Your signed Distribution Agreement is under Super Admin review. You cannot perform ${actionLabel} until final approval is granted.`
        : access.state === 'AGREEMENT_REJECTED'
          ? `Access locked: Your signed Distribution Agreement was rejected (${access.agreementRejectionReason || access.rejectionReason || 'Updates required'}). Please re-upload your signed agreement to unlock ${actionLabel}.`
          : access.state === 'PENDING_APPROVAL'
            ? `Access locked: Your Artist Profile is awaiting Super Admin approval. You cannot perform ${actionLabel} until approved.`
            : access.state === 'REJECTED'
              ? `Access locked: Your Artist Profile was rejected (${access.rejectionReason || 'Updates required'}). Please correct and resubmit your profile to unlock ${actionLabel}.`
              : `Access locked: Please complete and submit your Artist Profile for Super Admin approval before you can perform ${actionLabel}.`;

  return c.json(
    {
      error: message,
      code: access.state,
      accessState: access.state,
      redirectTo: access.redirectTo,
      artistAccess: access
    },
    403
  );
}

export const requireApprovedArtist: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'Authentication required. Please log in.' }, 401);
  }
  const access = await getArtistAccessForUser(c, user);
  if (!access.isApproved) {
    return buildApprovalBlockedResponse(c, access, 'restricted dashboard actions');
  }
  await next();
};
