import { Context } from 'hono';
import { AppHonoEnv } from '../types';

export async function parseJsonBody<T = Record<string, any>>(c: Context<AppHonoEnv>): Promise<T> {
  try {
    const body = await c.req.json();
    return (body && typeof body === 'object' ? body : {}) as T;
  } catch {
    return {} as T;
  }
}
