import { MiddlewareHandler } from 'hono';
import { AppHonoEnv, WorkerEnv } from '../types';
import { dbCheckIpRateLimit } from '../db/neon';

export function isOriginAllowed(origin: string | undefined, env: WorkerEnv): boolean {
  if (!origin) return true;
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  const extraOrigins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => /^https:\/\//i.test(o));

  const configuredOrigins = [
    env.FRONTEND_URL,
    env.APP_URL,
    env.ADMIN_LOGIN_URL,
    ...extraOrigins,
    'https://rudraatmamusicdistribution.online',
    'https://www.rudraatmamusicdistribution.online',
    'https://admin.rudraatmamusicdistribution.online'
  ]
    .filter((o): o is string => Boolean(o && o.trim()))
    .map((o) => o.trim().replace(/\/+$/, ''));

  if (configuredOrigins.includes(cleanOrigin)) {
    return true;
  }

  if (env.NODE_ENV !== 'production') {
    if (
      cleanOrigin.startsWith('http://localhost:') ||
      cleanOrigin.startsWith('http://127.0.0.1:') ||
      /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(cleanOrigin) ||
      cleanOrigin === 'https://aistudio.google.com'
    ) {
      return true;
    }
  }

  return false;
}

export const corsAndSecurityHeaders: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const origin = c.req.header('Origin');
  const allowed = isOriginAllowed(origin, c.env);

  if (origin && !allowed) {
    return c.json({ error: `CORS policy blocked origin: ${origin}` }, 403);
  }

  if (c.req.method === 'OPTIONS') {
    const resHeaders: Record<string, string> = {
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, Origin',
      'Access-Control-Expose-Headers': 'Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining',
      'Access-Control-Max-Age': '86400',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      Vary: 'Origin'
    };
    if (origin && allowed) {
      resHeaders['Access-Control-Allow-Origin'] = origin;
      resHeaders['Access-Control-Allow-Credentials'] = 'true';
    }
    return c.body(null, 204, resHeaders);
  }

  await next();

  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  if (origin && allowed) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Expose-Headers', 'Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining');
    c.header('Vary', 'Origin');
  }

  // Never cache private auth/dashboard/admin/health API responses
  const path = c.req.path;
  if (
    path === '/health' ||
    path === '/ready' ||
    path.startsWith('/api/health') ||
    path.startsWith('/api/ready') ||
    path.startsWith('/api/auth') ||
    path.startsWith('/api/profile') ||
    path.startsWith('/api/artist-profile') ||
    path.startsWith('/api/dashboard') ||
    path.startsWith('/api/admin') ||
    path.startsWith('/api/super-admin') ||
    path.startsWith('/api/notifications') ||
    path.startsWith('/api/youtube') ||
    path.startsWith('/api/drive') ||
    path.startsWith('/api/sheets') ||
    path.startsWith('/api/gmail')
  ) {
    c.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    c.header('Pragma', 'no-cache');
    c.header('Expires', '0');
  }
};

export function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown-ip'
  );
}

export const authIpRateLimiter: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const ip = getClientIp(c.req.raw);
  const sql = c.get('sql');
  const check = await dbCheckIpRateLimit(sql, `ip_auth:${ip}`, 15 * 60 * 1000, 25);
  c.header('X-RateLimit-Limit', '25');
  c.header('X-RateLimit-Remaining', String(check.remaining));
  if (!check.allowed) {
    return c.json(
      { error: 'Too many authentication requests from this IP. Please wait 15 minutes and try again.' },
      429
    );
  }
  await next();
};
