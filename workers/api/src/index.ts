import { Hono } from 'hono';
import { AppHonoEnv, SqlDriver, WorkerEnv } from './types';
import { createNeonSqlDriver, resolveDatabaseUrl } from './db/neon';
import { corsAndSecurityHeaders } from './middleware/corsAndSecurity';
import { healthRoutes } from './routes/health';
import { authRoutes } from './routes/auth';
import { notificationRoutes } from './routes/notifications';
import { paymentRoutes } from './routes/payments';
import { dashboardRoutes } from './routes/dashboard';
import { integrationRoutes } from './routes/integrations';
import { documentRoutes } from './routes/documents';
import { agreementRoutes } from './routes/agreements';
import { archiveRoutes } from './routes/archive';
import { adminRoutes } from './routes/admin';
import { aiRoutes } from './routes/ai';
import { superAdminRoutes } from './routes/superAdmin';
import { labelRoutes } from './routes/label';

export interface CreateAppOptions {
  sqlDriverFactory?: (env: WorkerEnv) => SqlDriver;
  fetchImpl?: typeof fetch;
}

const UNCONFIGURED_SQL_DRIVER: SqlDriver = {
  async query() {
    throw new Error('Neon PostgreSQL DATABASE_URL is not configured.');
  }
};

export function createApp(options: CreateAppOptions = {}): Hono<AppHonoEnv> {
  const app = new Hono<AppHonoEnv>();

  app.use('*', corsAndSecurityHeaders);

  app.use('*', async (c, next) => {
    const startedAt = Date.now();
    c.set('fetcher', options.fetchImpl || fetch);

    const method = c.req.method.toUpperCase();
    const contentType = (c.req.header('content-type') || '').toLowerCase();
    if (
      (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') &&
      contentType.includes('application/json')
    ) {
      try {
        const rawText = await c.req.raw.clone().text();
        if (rawText.trim().length > 0) {
          JSON.parse(rawText);
        }
      } catch {
        return c.json({ error: 'Invalid JSON request body.' }, 400);
      }
    }

    await next();

    // Log method, path, status, and latency only — never log headers, tokens, query params, or DB URLs
    if (c.env?.NODE_ENV !== 'test') {
      console.log(`[rudraatma-api-v2] ${method} ${c.req.path} -> ${c.res.status} (${Date.now() - startedAt}ms)`);
    }
  });

  const attachSqlMiddleware = async (c: any, next: () => Promise<void>) => {
    if (options.sqlDriverFactory) {
      c.set('sql', options.sqlDriverFactory(c.env));
      await next();
      return;
    }

    if (resolveDatabaseUrl(c.env)) {
      c.set('sql', createNeonSqlDriver(c.env));
      await next();
      return;
    }

    if (
      c.req.path === '/health' ||
      c.req.path === '/api/health' ||
      c.req.path === '/ready' ||
      c.req.path === '/api/ready' ||
      c.req.path === '/api/razorpay/config' ||
      c.req.path === '/api/paypal/config'
    ) {
      c.set('sql', UNCONFIGURED_SQL_DRIVER);
      await next();
      return;
    }

    return c.json(
      {
        error: 'Database service unavailable.',
        dataUnavailable: true
      },
      503
    );
  };

  app.use('/health', attachSqlMiddleware);
  app.use('/ready', attachSqlMiddleware);
  app.use('/api/*', attachSqlMiddleware);

  app.get('/', (c) =>
    c.json({
      status: 'ok',
      service: 'rudraatma-api-v2',
      runtime: 'cloudflare-workers'
    })
  );

  app.route('/', healthRoutes);
  app.route('/', authRoutes);
  app.route('/', notificationRoutes);
  app.route('/', paymentRoutes);
  app.route('/', dashboardRoutes);
  app.route('/', integrationRoutes);
  app.route('/', documentRoutes);
  app.route('/', agreementRoutes);
  app.route('/', archiveRoutes);
  app.route('/', adminRoutes);
  app.route('/', aiRoutes);
  app.route('/', superAdminRoutes);
  app.route('/', labelRoutes);

  app.notFound((c) => c.json({ error: 'API endpoint not found.', path: c.req.path }, 404));

  app.onError((err, c) => {
    const safeMsg = err instanceof Error ? err.message : 'Internal server error.';
    console.error(`[rudraatma-api-v2] Unhandled error on ${c.req.method} ${c.req.path}:`, safeMsg);
    const isProd = c.env?.NODE_ENV === 'production';
    return c.json(
      {
        error: isProd ? 'Internal server error.' : safeMsg
      },
      500
    );
  });

  return app;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const defaultApp = createApp();

export default {
  fetch(request: Request, env: WorkerEnv, ctx?: ExecutionContextLike): Promise<Response> | Response {
    return defaultApp.fetch(request, env, ctx as any);
  }
};
