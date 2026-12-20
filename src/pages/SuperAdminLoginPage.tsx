import React, { useEffect, useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  KeyRound,
  CheckCircle2,
  ArrowLeft,
  RefreshCw
} from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../utils/api';

type LoginStep = 'credentials' | 'otp' | 'forgot' | 'reset';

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

function formatSecondsMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SuperAdminLoginPage: React.FC = () => {
  const { login } = useAuth();
  const { navigate } = useRouter();

  const [step, setStep] = useState<LoginStep>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpCode, setOtpCode] = useState('');
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [resetPassword, setResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (otpExpirySeconds <= 0 && resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpExpirySeconds, resendCooldown]);

  const completeAuthenticatedSession = (data: any) => {
    if (!data?.token || !data?.user) {
      setError('Authentication response missing session details.');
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
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Admin email and password are required.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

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

      if (data?.requiresOtp) {
        setStep('otp');
        setOtpCode('');
        setOtpExpirySeconds(Number(data.expiresInSeconds || 600));
        setResendCooldown(Number(data.cooldownRemainingSeconds || data.cooldownSeconds || 60));
        if (res.ok) {
          setNotice(data.message || `A 6-digit verification code has been sent to ${email.trim()}.`);
        } else {
          setNotice(data.error || `Verification code already sent to ${email.trim()}.`);
        }
        return;
      }

      if (!res.ok || !data?.success) {
        setError(data?.error || `Authentication failed (${res.status}).`);
        return;
      }

      completeAuthenticatedSession(data);
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to reach authentication server.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/verify-login-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: cleanCode
        })
      });
      const data = await parseJsonSafe(res);

      if (!res.ok || !data?.success) {
        setError(data?.error || `OTP verification failed (${res.status}).`);
        return;
      }

      completeAuthenticatedSession(data);
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to verify security code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async (purpose: 'login' | 'reset') => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/resend-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          purpose
        })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Could not resend verification code (${res.status}).`);
        return;
      }

      setOtpExpirySeconds(Number(data.expiresInSeconds || 600));
      setResendCooldown(Number(data.cooldownSeconds || 60));
      setNotice(data.message || 'A new 6-digit verification code has been dispatched.');
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to resend verification code.'));
    } finally {
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your authorized Super Admin email address.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/forgot-password'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        setError(data?.error || `Could not dispatch reset code (${res.status}).`);
        return;
      }
      setStep('reset');
      setOtpCode('');
      setOtpExpirySeconds(Number(data.expiresInSeconds || 600));
      setResendCooldown(Number(data.cooldownSeconds || 60));
      setNotice(data.message || 'If authorized, a 6-digit reset code has been sent to your email.');
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to request password reset.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit reset OTP code from your email.');
      return;
    }
    if (resetPassword.length < 10 || !/[A-Za-z]/.test(resetPassword) || !/[0-9]/.test(resetPassword)) {
      setError('New password must be at least 10 characters and include both letters and numbers.');
      return;
    }
    if (resetPassword !== confirmResetPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/reset-password'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: cleanCode,
          newPassword: resetPassword
        })
      });
      const data = await parseJsonSafe(res);
      if (!res.ok || !data?.success) {
        setError(data?.error || `Password reset failed (${res.status}).`);
        return;
      }

      setPassword('');
      setOtpCode('');
      setResetPassword('');
      setConfirmResetPassword('');
      setStep('credentials');
      setNotice(data.message || 'Super Admin password updated. Please sign in with your new password.');
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to reset Super Admin password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090a0e] text-slate-100 flex flex-col justify-between px-4 py-8">
      <div className="max-w-md w-full mx-auto my-auto">
        <div className="mb-7 text-center">
          <div className="inline-flex justify-center mb-4">
            <BrandLogo size="md" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {step === 'otp'
              ? 'Email Security Verification'
              : step === 'forgot'
                ? 'Reset Admin Password'
                : step === 'reset'
                  ? 'Verify & Set New Password'
                  : 'Super Admin Login'}
          </h1>
          <p className="text-xs text-slate-400 mt-1.5">
            {step === 'otp'
              ? 'Enter the mandatory 6-digit email OTP to access the Super Admin Dashboard'
              : step === 'forgot'
                ? 'Request a 6-digit verification code for your authorized Super Admin account'
                : step === 'reset'
                  ? 'Enter your 6-digit email OTP and choose a new password'
                  : 'Authorized executive access with password and mandatory 6-digit email OTP'}
          </p>
        </div>

        <div className="p-6 sm:p-7 rounded-2xl bg-[#111319] border border-white/[0.08] shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/35 flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {step === 'credentials' && (
            <form onSubmit={handleCredentialsSubmit} className="space-y-5">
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
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-password" className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setNotice(null);
                      setStep('forgot');
                    }}
                    className="text-xs text-[#d4af37] hover:text-[#e5c354] transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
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
                <span>{loading ? 'Sending Verification OTP...' : 'Continue & Send 6-Digit OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtpSubmit} className="space-y-5">
              <div className="p-3 rounded-xl bg-[#090a0e] border border-white/[0.06] text-xs text-slate-300 flex items-center justify-between gap-2">
                <span className="truncate">{email.trim()}</span>
                <span className="font-mono tabular-nums text-[#d4af37] shrink-0">
                  {otpExpirySeconds > 0 ? formatSecondsMmSs(otpExpirySeconds) : 'Expired'}
                </span>
              </div>

              <div>
                <label htmlFor="admin-login-otp" className="block text-xs font-medium text-slate-300 mb-1.5">
                  6-Digit Email Verification Code
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-login-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (error) setError(null);
                    }}
                    placeholder="000000"
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-lg font-mono tracking-[0.35em] tabular-nums text-white placeholder:text-slate-700 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otpCode.length !== 6}
                className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <span>{loading ? 'Verifying OTP...' : 'Verify & Open Super Admin Dashboard'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setOtpCode('');
                    setError(null);
                    setNotice(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Change credentials</span>
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || resending}
                  onClick={() => handleResendOtp('login')}
                  className="inline-flex items-center gap-1.5 text-[#d4af37] hover:text-[#e5c354] disabled:text-slate-500 transition-colors tabular-nums"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  <span>
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : resending ? 'Sending...' : 'Resend OTP'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {step === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-5">
              <div>
                <label htmlFor="admin-forgot-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Authorized Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-forgot-email"
                    type="email"
                    required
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

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <span>{loading ? 'Sending Reset OTP...' : 'Send 6-Digit Reset OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('credentials');
                  setError(null);
                }}
                className="w-full text-xs text-slate-400 hover:text-white inline-flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Super Admin Login</span>
              </button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-reset-otp" className="block text-xs font-medium text-slate-300 mb-1.5">
                  6-Digit Reset OTP Code
                </label>
                <input
                  id="admin-reset-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full h-11 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-base font-mono tracking-[0.3em] tabular-nums text-white placeholder:text-slate-700"
                />
              </div>

              <div>
                <label htmlFor="admin-reset-pw" className="block text-xs font-medium text-slate-300 mb-1.5">
                  New Password (min 10 chars, letters & numbers)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-reset-pw"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="Enter new Super Admin password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((s) => !s)}
                    className="p-2 text-slate-400 hover:text-[#d4af37] absolute right-1.5 top-1/2 -translate-y-1/2"
                    aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="admin-reset-pw-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Confirm New Password
                </label>
                <input
                  id="admin-reset-pw-confirm"
                  type={showResetPassword ? 'text' : 'password'}
                  required
                  value={confirmResetPassword}
                  onChange={(e) => setConfirmResetPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="w-full h-11 px-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <span>{loading ? 'Updating Password...' : 'Confirm Password Reset'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('credentials');
                    setError(null);
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || resending}
                  onClick={() => handleResendOtp('reset')}
                  className="text-[#d4af37] hover:text-[#e5c354] disabled:text-slate-500 tabular-nums"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Reset OTP'}
                </button>
              </div>
            </form>
          )}

          <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
            <span>Initial Admin Setup</span>
            <button
              type="button"
              onClick={() => navigate('/super-admin/signup')}
              className="text-[#d4af37] hover:text-[#e5c354] font-medium transition-colors"
            >
              Super Admin Signup
            </button>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500 mt-8">
        RUDRAATMAA Music Distribution · Restricted Super Admin portal
      </p>
    </div>
  );
};
