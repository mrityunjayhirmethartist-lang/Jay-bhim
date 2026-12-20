import React, { useState } from 'react';
import {
  Shield,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../utils/api';

function resolveSafeMainAppOrigin(): string {
  const configured = (import.meta.env.VITE_MAIN_APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      const host = parsed.hostname.toLowerCase();
      if (
        (parsed.protocol === 'https:' &&
          (host === 'rudraatmamusicdistribution.online' || host === 'www.rudraatmamusicdistribution.online')) ||
        host === 'localhost' ||
        host === '127.0.0.1'
      ) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed VITE_MAIN_APP_URL and fall back to safe default
    }
  }
  if (typeof window !== 'undefined') {
    if (window.location.hostname.toLowerCase() === 'admin.rudraatmamusicdistribution.online') {
      return 'https://rudraatmamusicdistribution.online';
    }
    return window.location.origin;
  }
  return 'https://rudraatmamusicdistribution.online';
}

export const SuperAdminLoginPage: React.FC = () => {
  const { login } = useAuth();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Admin email and password are required.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password
        })
      });
      const data = await parseJsonSafe(res);

      if (!res.ok || !data?.success || !data.token || !data.user) {
        setError(data?.error || `Authentication failed (${res.status}).`);
        return;
      }

      if (String(data.user.role || '').trim().toUpperCase() !== 'SUPER_ADMIN') {
        setError('This account is not authorized for Super Admin access.');
        return;
      }

      login(data.token, data.user);

      const targetOrigin = resolveSafeMainAppOrigin();
      if (typeof window !== 'undefined' && targetOrigin !== window.location.origin && data.handoffCode) {
        window.location.replace(`${targetOrigin}/super-admin?handoff=${encodeURIComponent(data.handoffCode)}`);
        return;
      }

      navigate('/super-admin', { replace: true });
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to reach authentication server.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090a0e] text-slate-100 flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto my-auto">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#111319] border border-[#d4af37]/40 mb-4 shadow-[0_8px_32px_rgba(212,175,55,0.12)]">
            <Shield className="w-7 h-7 text-[#d4af37]" />
          </div>
          <p className="text-xs font-semibold text-[#d4af37] mb-1">
            RUDRAATMAA Music Distribution
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Super Admin Login
          </h1>
          <p className="text-xs text-slate-400 mt-1.5">
            Sign in with your authorized Super Admin email and password
          </p>
        </div>

        <div className="p-6 sm:p-7 rounded-2xl bg-[#111319] border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="rudraatmaa@gmail.com"
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter Super Admin password"
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="p-2 text-slate-400 hover:text-[#d4af37] absolute right-1.5 top-1/2 -translate-y-1/2"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <span>{loading ? 'Signing In...' : 'Sign In to Super Admin'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500 mt-8">
        RUDRAATMAA Music Distribution · Restricted Super Admin portal
      </p>
    </div>
  );
};
