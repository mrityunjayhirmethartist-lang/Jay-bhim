import React, { useEffect, useState } from 'react';
import {
  Shield,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  KeyRound,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { OtpInput } from '../components/auth/OtpInput';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../utils/api';

type SuperAdminAuthView = 'credentials' | 'otp' | 'forgot-request' | 'forgot-reset';

export const SuperAdminLoginPage: React.FC = () => {
  const { login } = useAuth();
  const { navigate } = useRouter();

  const [view, setView] = useState<SuperAdminAuthView>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorPin, setTwoFactorPin] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Step 2: 6-digit Email OTP verification
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [cooldown, setCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(600);

  // Forgot / Reset Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtpDigits, setResetOtpDigits] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (view !== 'otp' || expirySeconds <= 0) return;
    const timer = setInterval(() => setExpirySeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [view, expirySeconds]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Super Admin email and password are required.');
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
          password,
          ...(requiresTwoFactor && twoFactorPin ? { twoFactorPin } : {})
        })
      });
      const data = await parseJsonSafe(res);

      if (data.requiresTwoFactor || data.requires2FA) {
        setRequiresTwoFactor(true);
        setError(data.error || 'Two-Factor Security PIN required.');
        return;
      }

      if (!res.ok || !data.success) {
        setError(data.error || `Authentication failed (${res.status}).`);
        return;
      }

      if (data.requiresOtp) {
        setOtpDigits(['', '', '', '', '', '']);
        setCooldown(data.cooldownSeconds || 60);
        setExpirySeconds(data.expiresInSeconds || 600);
        setNotice(data.message || `A 6-digit verification code was sent to ${email.trim()}.`);
        setView('otp');
        return;
      }

      if (data.token && data.user) {
        login(data.token, data.user);
        navigate('/super-admin');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, `Unable to reach authentication server. Please verify ${apiUrl('/health')}.`));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }
    if (expirySeconds <= 0) {
      setError('Verification code expired (10-minute limit). Request a new code.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(apiUrl('/api/super-admin/verify-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code
        })
      });
      const data = await parseJsonSafe(res);

      if (!res.ok || !data.success || !data.token || !data.user) {
        setError(data.error || 'Invalid or expired Super Admin OTP.');
        return;
      }

      login(data.token, data.user);
      navigate('/super-admin');
    } catch (err: any) {
      setError(formatNetworkError(err, 'Failed to verify security OTP. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async (purpose: 'login' | 'reset') => {
    if (cooldown > 0) return;
    setError(null);
    setNotice(null);

    const targetEmail = (purpose === 'reset' ? forgotEmail : email).trim();
    if (!targetEmail) {
      setError('Email address is required.');
      return;
    }

    try {
      const res = await fetch(apiUrl('/api/super-admin/resend-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, purpose })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data.success) {
        setCooldown(data.cooldownSeconds || 60);
        if (purpose === 'login') {
          setExpirySeconds(data.expiresInSeconds || 600);
          setOtpDigits(['', '', '', '', '', '']);
        } else {
          setResetOtpDigits(['', '', '', '', '', '']);
        }
        setNotice(data.message || `Fresh 6-digit verification code sent to ${targetEmail}.`);
      } else {
        setError(data.error || 'Unable to resend verification code.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to resend verification code.'));
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setError('Super Admin email address is required.');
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
        body: JSON.stringify({ email: forgotEmail.trim() })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data.success) {
        setResetOtpDigits(['', '', '', '', '', '']);
        setCooldown(data.cooldownSeconds || 60);
        setNotice(data.message || 'If the email matches the executive account, a 6-digit reset code was sent.');
        setView('forgot-reset');
      } else {
        setError(data.error || 'Unable to request Super Admin password reset.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Failed to contact authentication server.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = resetOtpDigits.join('');
    if (code.length !== 6) {
      setError('Enter the complete 6-digit verification code.');
      return;
    }
    if (newPassword.length < 10 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password must be at least 10 characters and include letters and numbers.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New Password and Confirm Password do not match.');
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
          email: forgotEmail.trim(),
          code,
          newPassword
        })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data.success) {
        setResetSuccess(true);
        setEmail(forgotEmail.trim());
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => {
          setResetSuccess(false);
          setView('credentials');
          setNotice('Password updated. Sign in with your new credentials.');
        }, 1800);
      } else {
        setError(data.error || 'Failed to reset password.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Failed to update password.'));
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
            Rudraatma Music Distribution
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Super Admin Console
          </h1>
          <p className="text-xs text-slate-400 mt-1.5">
            {view === 'credentials' && 'Sign in with your executive administrator credentials'}
            {view === 'otp' && 'Step 2 of 2: Enter the 6-digit security verification code'}
            {view === 'forgot-request' && 'Executive administrator password recovery'}
            {view === 'forgot-reset' && 'Verify 6-digit email OTP and set a strong new password'}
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
            <div className="p-3.5 rounded-xl bg-[#1a1608] border border-[#d4af37]/40 flex items-start gap-2.5 text-xs text-[#f3dc8a]">
              <CheckCircle2 className="w-4 h-4 text-[#d4af37] shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {view === 'credentials' && (
            <form onSubmit={handleCredentialsSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rudraatmamusic@gmail.com"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setError(null);
                      setNotice(null);
                      setView('forgot-request');
                    }}
                    className="text-xs text-[#d4af37] hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter executive password"
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#d4af37]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {requiresTwoFactor && (
                <div>
                  <label className="block text-xs font-medium text-[#d4af37] mb-1.5">
                    Two-Factor Security PIN
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#d4af37] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={twoFactorPin}
                      onChange={(e) => setTwoFactorPin(e.target.value)}
                      placeholder="Enter 2FA security PIN"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090a0e] border border-[#d4af37]/50 focus:border-[#d4af37] focus:outline-none text-sm text-white tabular-nums"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <span>{loading ? 'Verifying Credentials...' : 'Continue to Email OTP'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {view === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#090a0e] border border-white/[0.08] text-xs font-mono text-[#d4af37]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{email}</span>
                </div>
                <p className="text-xs text-slate-400">
                  Code expires in:{' '}
                  <strong className={`font-mono ${expirySeconds < 60 ? 'text-rose-400' : 'text-[#d4af37]'}`}>
                    {formatTime(expirySeconds)}
                  </strong>
                </p>
              </div>

              <div className="py-1">
                <OtpInput
                  digits={otpDigits}
                  onChange={setOtpDigits}
                  disabled={loading}
                  autoFocus={true}
                  hasError={Boolean(error)}
                />
              </div>

              <button
                type="submit"
                disabled={loading || otpDigits.join('').length !== 6 || expirySeconds <= 0}
                className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Verifying OTP...' : 'Verify & Open Super Admin'}</span>
              </button>

              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  disabled={cooldown > 0}
                  onClick={() => handleResendOtp('login')}
                  className={`flex items-center gap-1.5 ${
                    cooldown > 0 ? 'text-slate-600 cursor-not-allowed' : 'text-[#d4af37] hover:underline'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView('credentials');
                    setError(null);
                    setNotice(null);
                  }}
                  className="flex items-center gap-1 hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              </div>
            </form>
          )}

          {view === 'forgot-request' && (
            <form onSubmit={handleForgotRequest} className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Registered Super Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#d4af37]/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="rudraatmamusic@gmail.com"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white placeholder:text-slate-600"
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

              <div className="pt-2 border-t border-white/[0.06] flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setView('credentials');
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Return to Sign In</span>
                </button>
              </div>
            </form>
          )}

          {view === 'forgot-reset' && (
            resetSuccess ? (
              <div className="p-4 rounded-xl bg-[#090a0e] border border-emerald-500/40 text-center space-y-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <p className="font-semibold text-white">Password Reset Successful</p>
                <p className="text-slate-400">All previous sessions were revoked. Redirecting to sign in...</p>
              </div>
            ) : (
              <form onSubmit={handleForgotReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">
                    6-Digit Reset Verification Code
                  </label>
                  <OtpInput
                    digits={resetOtpDigits}
                    onChange={setResetOtpDigits}
                    disabled={loading}
                    autoFocus={true}
                    hasError={Boolean(error)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    New Password (min 10 chars, letters & numbers)
                  </label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#090a0e] border border-white/[0.08] focus:border-[#d4af37]/70 focus:outline-none text-sm text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || resetOtpDigits.join('').length !== 6}
                  className="w-full h-11 rounded-xl bg-[#d4af37] hover:bg-[#e5c354] text-[#090a0e] font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  <span>{loading ? 'Updating Password...' : 'Reset Password'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    disabled={cooldown > 0}
                    onClick={() => handleResendOtp('reset')}
                    className={cooldown > 0 ? 'text-slate-600 cursor-not-allowed' : 'text-[#d4af37] hover:underline'}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setView('credentials');
                      setError(null);
                      setNotice(null);
                    }}
                    className="hover:text-white flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
              </form>
            )
          )}

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="hover:text-[#d4af37] transition"
            >
              Artist & Label Login
            </button>
            <span className="text-slate-500">2FA Protected Session</span>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-slate-500 mt-8">
        Rudraatma Music Distribution · Protected executive portal
      </p>
    </div>
  );
};
