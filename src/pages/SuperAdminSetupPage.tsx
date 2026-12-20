import React, { useEffect, useState } from 'react';
import { Shield, Mail, Lock, KeyRound, User, CheckCircle2, AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../utils/api';

interface BootstrapStatus {
  loading: boolean;
  configured: boolean;
  superAdminExists: boolean;
  error: string | null;
}

export const SuperAdminSetupPage: React.FC = () => {
  const { navigate } = useRouter();

  const [status, setStatus] = useState<BootstrapStatus>({
    loading: true,
    configured: false,
    superAdminExists: false,
    error: null
  });
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch(apiUrl('/api/super-admin/bootstrap-status'), {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store'
        });
        const data = await parseJsonSafe(res);
        if (!active) return;
        if (!res.ok) {
          setStatus({
            loading: false,
            configured: false,
            superAdminExists: false,
            error: data?.error || 'Unable to check setup status right now.'
          });
          return;
        }
        setStatus({
          loading: false,
          configured: Boolean(data?.configured),
          superAdminExists: Boolean(data?.superAdminExists),
          error: null
        });
      } catch (err: any) {
        if (!active) return;
        setStatus({
          loading: false,
          configured: false,
          superAdminExists: false,
          error: formatNetworkError(err, 'Unable to reach the server to check setup status.')
        });
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!bootstrapSecret.trim()) {
      setError('Bootstrap authorization secret is required.');
      return;
    }
    if (!email.trim()) {
      setError('Configured Super Admin email is required.');
      return;
    }
    if (password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/super-admin/bootstrap'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bootstrapSecret: bootstrapSecret.trim(),
          email: email.trim(),
          fullName: fullName.trim() || undefined,
          password
        })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Unable to save Super Admin credentials. Please check your details and try again.');
        return;
      }

      setSuccessMessage(
        data.message || 'Super Admin account initialized. You can now sign in on the main login page.'
      );
      setStatus((prev) => ({ ...prev, superAdminExists: true }));
      setBootstrapSecret('');
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(formatNetworkError(err, 'Network error while saving Super Admin credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center px-4 py-10 font-sans">
      <div className="w-full max-w-md bg-[#090e1a] border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
            <Shield className="w-6 h-6 text-amber-400" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-white font-display">
            One-Time Super Admin Setup
          </h1>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Initialize or update your Super Admin password directly from your browser. Your configured bootstrap secret is required.
          </p>
        </div>

        <div
          className={`p-3 rounded-xl text-xs border ${
            status.loading
              ? 'bg-slate-900 border-slate-800 text-slate-300'
              : status.error || !status.configured
                ? 'bg-amber-950/40 border-amber-700/50 text-amber-200'
                : status.superAdminExists
                  ? 'bg-blue-950/40 border-blue-700/50 text-blue-200'
                  : 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
          }`}
        >
          {status.loading && 'Checking setup status...'}
          {!status.loading && status.error && status.error}
          {!status.loading && !status.error && !status.configured &&
            'Bootstrap is not configured on the server yet. Set SUPER_ADMIN_BOOTSTRAP_SECRET in Cloudflare Worker secrets to enable this page.'}
          {!status.loading && !status.error && status.configured && status.superAdminExists &&
            'A Super Admin account already exists. Enter the bootstrap secret to reset its password and revoke old sessions.'}
          {!status.loading && !status.error && status.configured && !status.superAdminExists &&
            'Ready for initial one-time Super Admin setup.'}
        </div>

        {error && (
          <div className="p-3 rounded-xl text-xs text-rose-200 bg-rose-950/40 border border-rose-800/80 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl text-xs text-emerald-200 bg-emerald-950/40 border border-emerald-700/60 space-y-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
              <span>{successMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition"
            >
              Go to Login
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          <div>
            <label htmlFor="setup-secret" className="block text-xs font-medium text-slate-300 mb-1">
              Bootstrap Secret *
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="setup-secret"
                type={showSecret ? 'text' : 'password'}
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                required
                placeholder="Enter bootstrap authorization secret"
                className="w-full pl-10 pr-10 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                className="p-1 text-slate-400 hover:text-white absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="setup-email" className="block text-xs font-medium text-slate-300 mb-1">
              Super Admin Email *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="setup-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Configured SUPER_ADMIN_EMAIL"
                className="w-full pl-10 pr-3.5 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="setup-name" className="block text-xs font-medium text-slate-300 mb-1">
              Full Name (optional)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="setup-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rudraatma Super Admin"
                className="w-full pl-10 pr-3.5 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="setup-password" className="block text-xs font-medium text-slate-300 mb-1">
              New Password (min 10 characters) *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="setup-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={10}
                placeholder="Enter strong password"
                className="w-full pl-10 pr-10 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="p-1 text-slate-400 hover:text-white absolute right-3 top-1/2 -translate-y-1/2"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="setup-confirm" className="block text-xs font-medium text-slate-300 mb-1">
              Confirm New Password *
            </label>
            <input
              id="setup-confirm"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={10}
              placeholder="Re-enter password"
              className="w-full px-3.5 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || (!status.loading && !status.configured)}
            className="w-full py-3 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-[#070b14] transition disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Save Super Admin Account'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-800 flex justify-center">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Login</span>
          </button>
        </div>
      </div>
    </div>
  );
};
