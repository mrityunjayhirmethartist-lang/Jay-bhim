import { Context, MiddlewareHandler } from 'hono';
import { AppHonoEnv, Session, StoredUser } from '../types';
import {
  dbDeleteSession,
  dbGetSession,
  dbGetUserById,
  dbSaveSession
} from '../db/neon';

export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
export const SESSION_ABSOLUTE_MAX_MS = 4 * 60 * 60 * 1000;

export async function resolveAuthenticatedSession(
  c: Context<AppHonoEnv>
): Promise<{ user: StoredUser; session: Session } | null> {
  const cached = c.get('authUser');
  const cachedSess = c.get('authSession');
  if (cached && cachedSess) {
    return { user: cached, session: cachedSess };
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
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
  if (user.role !== 'admin' && user.role !== 'SUPER_ADMIN') {
    return c.json({ error: 'Forbidden: Administrator role required.' }, 403);
  }
  await next();
};

export const requireSuperAdmin: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const user = await getAuthenticatedUser(c);
  if (!user) {
    return c.json({ error: 'Authentication required.' }, 401);
  }
  if (user.role !== 'SUPER_ADMIN') {
    return c.json({ error: 'Forbidden: Super Admin privileges required.' }, 403);
  }
  await next();
};
