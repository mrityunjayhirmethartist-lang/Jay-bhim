import React from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { apiUrl, formatNetworkError, parseJsonSafe } from '../../utils/api';

export async function labelFetch<T = any>(token: string | null, path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined)
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(apiUrl(path), { ...options, credentials: 'include', headers });
  } catch (err) {
    throw new Error(formatNetworkError(err, 'Unable to connect to the server.'));
  }

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed with HTTP ${res.status}.`) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data as T;
}

export async function downloadLabelCsv(token: string | null, path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(apiUrl(path), { credentials: 'include', headers });
  if (!res.ok) {
    let msg = `Download failed (HTTP ${res.status}).`;
    try {
      const json = await res.json();
      if (json?.error) msg = json.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function formatInr(amount: number | null | undefined): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatNumber(value: number | null | undefined): string {
  return Number(value || 0).toLocaleString('en-IN');
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const PageHeader: React.FC<{ title: string; subtitle?: string; actions?: React.ReactNode }> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-bold text-white font-display tracking-tight">{title}</h1>
      {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export const LabelCard: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`p-5 rounded-2xl bg-[#090e1a] border border-slate-800 ${className}`}>{children}</div>
);

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' | 'slate';
}> = ({ label, value, hint, icon: Icon, tone = 'blue' }) => {
  const toneClasses: Record<string, string> = {
    blue: 'text-blue-400 bg-blue-950/50 border-blue-900/60',
    emerald: 'text-emerald-400 bg-emerald-950/50 border-emerald-900/60',
    amber: 'text-amber-400 bg-amber-950/50 border-amber-900/60',
    violet: 'text-violet-400 bg-violet-950/50 border-violet-900/60',
    rose: 'text-rose-400 bg-rose-950/50 border-rose-900/60',
    slate: 'text-slate-300 bg-slate-900 border-slate-800'
  };
  return (
    <div className="p-4 rounded-2xl bg-[#090e1a] border border-slate-800 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">{label}</div>
        <div className="text-xl font-bold text-white mt-1 truncate">{value}</div>
        {hint && <div className="text-[11px] text-slate-400 mt-1">{hint}</div>}
      </div>
      {Icon && (
        <div className={`p-2 rounded-xl border shrink-0 ${toneClasses[tone]}`}>
          <Icon className="w-4 h-4" />
        </div>
      )}
    </div>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const norm = String(status || '').trim().toUpperCase();
  let cls = 'bg-slate-900 text-slate-300 border-slate-700';
  if (['ACTIVE', 'APPROVED', 'ACCEPTED', 'COMPLETED', 'LIVE', 'DISTRIBUTED', 'DELIVERED'].includes(norm)) {
    cls = 'bg-emerald-950/60 text-emerald-300 border-emerald-800/70';
  } else if (['PENDING', 'PENDING_SIGNATURE', 'PENDING_AUTHORIZATION', 'SUBMITTED', 'PROCESSING', 'UNDER_REVIEW', 'DRAFT'].includes(norm)) {
    cls = 'bg-amber-950/60 text-amber-300 border-amber-800/70';
  } else if (['REJECTED', 'REVOKED', 'FAILED', 'CANCELLED', 'SUSPENDED', 'TERMINATED', 'REMOVED', 'EXPIRED'].includes(norm)) {
    cls = 'bg-rose-950/60 text-rose-300 border-rose-800/70';
  } else if (['SUPERSEDED'].includes(norm)) {
    cls = 'bg-slate-800 text-slate-400 border-slate-700';
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-mono font-semibold uppercase whitespace-nowrap ${cls}`}>
      {String(status || 'UNKNOWN').replace(/_/g, ' ')}
    </span>
  );
};

export const ErrorBanner: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div className="mb-4 p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/70 text-rose-200 text-xs flex items-start gap-2.5">
      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  ) : null;

export const SuccessBanner: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div className="mb-4 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/70 text-emerald-200 text-xs flex items-start gap-2.5">
      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  ) : null;

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Loading data...' }) => (
  <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
    <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
    <span>{label}</span>
  </div>
);

export const EmptyState: React.FC<{ title: string; description: string; action?: React.ReactNode }> = ({ title, description, action }) => (
  <div className="py-12 px-4 text-center">
    <div className="text-sm font-semibold text-white">{title}</div>
    <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
