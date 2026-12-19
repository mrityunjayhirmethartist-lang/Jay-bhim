// Centralized API Base URL helper for separated Cloudflare Workers architecture:
// - Frontend Worker (rudraatma-music): https://rudraatmamusicdistribution.online
// - Backend API Worker (rudraatma-api-v2): https://api-v2.rudraatmamusicdistribution.online
// In local development, VITE_API_BASE_URL is empty so relative /api/* paths route to the local Express + Vite server.

const DEFAULT_PROD_API_URL = 'https://api-v2.rudraatmamusicdistribution.online';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (import.meta.env.PROD && typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    const isLocalOrPreview =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app') ||
      host.endsWith('.onrender.com');
    if (!isLocalOrPreview) {
      return DEFAULT_PROD_API_URL;
    }
  }
  return '';
}

export const API_BASE_URL = resolveApiBaseUrl();

/**
 * Resolves a backend API or media path against VITE_API_BASE_URL.
 */
export function apiUrl(path: string): string {
  if (!path) return API_BASE_URL || '/';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function parseJsonSafe(res: Response): Promise<any> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    const target = API_BASE_URL || window.location.origin;
    throw new Error(
      `API at ${target} returned HTTP ${res.status} (non-JSON response). Please verify the backend API deployment and try again.`
    );
  }
}

export function formatNetworkError(err: any, fallback: string): string {
  const msg = String(err?.message || '');
  if (
    msg === 'Failed to fetch' ||
    msg === 'Load failed' ||
    msg.includes('NetworkError') ||
    msg.includes('fetch')
  ) {
    const target = API_BASE_URL || 'the backend API';
    return `Unable to reach ${target}. Please check your internet connection and try again.`;
  }
  return msg || fallback;
}
