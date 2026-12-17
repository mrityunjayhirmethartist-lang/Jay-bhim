import { MiddlewareHandler } from 'hono';
import { AppHonoEnv, WorkerEnv } from '../types';
import { dbCheckIpRateLimit } from '../db/neon';

export function isOriginAllowed(origin: string | undefined, env: WorkerEnv): boolean {
  if (!origin) return true;
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  const configuredOrigins = [
    env.FRONTEND_URL,
    env.APP_URL,
    'https://rudraatmamusic.netlify.app',
    'https://rudraatma-music.netlify.app',
    'https://rudraatmamusic.com',
    'https://www.rudraatmamusic.com',
    'https://rudraatma-music.workers.dev',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173'
  ]
    .filter((o): o is string => Boolean(o && o.trim()))
    .map((o) => o.trim().replace(/\/+$/, ''));

  if (
    configuredOrigins.includes(cleanOrigin) ||
    /^https:\/\/rudraatma[^.]*\.(netlify\.app|onrender\.com|pages\.dev)$/i.test(cleanOrigin) ||
    /^https:\/\/rudraatma[^.]*(\.[^.]+)?\.workers\.dev$/i.test(cleanOrigin) ||
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(cleanOrigin) ||
    cleanOrigin === 'https://aistudio.google.com'
  ) {
    return true;
  }

  if (env.NODE_ENV !== 'production' && (cleanOrigin.startsWith('http://localhost:') || cleanOrigin.startsWith('http://127.0.0.1:'))) {
    return true;
  }

  return false;
}

export const corsAndSecurityHeaders: MiddlewareHandler<AppHonoEnv> = async (c, next) => {
  const origin = c.req.header('Origin');
  const allowed = isOriginAllowed(origin, c.env);

  if (origin && !allowed) {
    if (c.req.method === 'OPTIONS') {
      return c.json({ error: `CORS policy blocked origin: ${origin}` }, 403);
    }
    return c.json({ error: `CORS policy blocked origin: ${origin}` }, 403);
  }

  if (c.req.method === 'OPTIONS') {
    const resHeaders: Record<string, string> = {
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, Origin',
      'Access-Control-Expose-Headers': 'Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin'
    };
    if (origin && allowed) {
      resHeaders['Access-Control-Allow-Origin'] = origin;
      resHeaders['Access-Control-Allow-Credentials'] = 'true';
    }
    return c.body(null, 204, resHeaders);
  }

  await next();

  if (origin && allowed) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Expose-Headers', 'Content-Disposition, X-RateLimit-Limit, X-RateLimit-Remaining');
    c.header('Vary', 'Origin');
  }

  // Never cache private auth/dashboard/admin API responses
  const path = c.req.path;
  if (
    path.startsWith('/api/auth') ||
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
