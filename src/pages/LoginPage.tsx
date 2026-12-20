import React, { useState, useEffect } from 'react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { PublicFooter } from '../components/layout/PublicFooter';
import { Eye, EyeOff, Lock, Mail, ArrowRight, AlertCircle, CheckCircle2, ShieldCheck, RefreshCw, ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../components/common/BrandLogo';
import { OtpInput } from '../components/auth/OtpInput';
import { apiUrl, parseJsonSafe, formatNetworkError } from '../utils/api';

export const LoginPage: React.FC = () => {
  const { navigate, queryParam } = useRouter();
  const { login, selectedPlanId, setSelectedPlanId } = useAuth();

  const noticeParam = queryParam('notice');
  const planIdParam = queryParam('planId') || selectedPlanId || undefined;
  const redirectTarget = queryParam('redirect') || (planIdParam ? `/checkout?planId=${planIdParam}` : '/dashboard');

  useEffect(() => {
    if (queryParam('planId')) {
      setSelectedPlanId(queryParam('planId'));
    }
  }, [queryParam]);

  // Login Flow Step State ('credentials' -> 'otp' mandatory for Artists; direct redirect for SUPER_ADMIN)
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(600);
  const [otpLoading, setOtpLoading] = useState(false);
  const [needsInitialAdminSetup, setNeedsInitialAdminSetup] = useState(false);

  // Forgot password modal state
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [forgotOtpDigits, setForgotOtpDigits] = useState(['', '', '', '', '', '']);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);

  // Check if one-time Super Admin initialization is still needed (reveals only booleans, zero secrets)
  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/super-admin/bootstrap-status'), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setNeedsInitialAdminSetup(Boolean(data.configured && !data.superAdminExists));
      })
      .catch(() => {
        // Ignore non-critical setup status check errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Forgot password cooldown timer
  useEffect(() => {
    let timer: any;
    if (forgotCooldown > 0) {
      timer = setInterval(() => {
        setForgotCooldown((c) => Math.max(0, c - 1));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [forgotCooldown]);

  // Login OTP cooldown & expiry timers
  useEffect(() => {
    if (step !== 'otp') return;
    const timer = setInterval(() => {
      setOtpCooldown((c) => Math.max(0, c - 1));
      setOtpExpirySeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Step 1: Email + Password Authentication
  // - Authorized SUPER_ADMIN receives direct session and goes straight to /super-admin (no OTP/2FA)
  // - Every Artist receives requiresOtp: true and MUST verify a 6-digit email OTP before entering /dashboard
  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Email address and password are required.');
      return;
    }

    setLoading(true);
    setError(null);
    setOtpNotice(null);

    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data?.success && data.requiresOtp === true) {
        const targetEmail = String(data.email || email.trim()).toLowerCase();
        setOtpEmail(targetEmail);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpCooldown(Number(data.cooldownSeconds) || 60);
        setOtpExpirySeconds(Number(data.expiresInSeconds) || 600);
        setOtpNotice(
          data.message || `A 6-digit verification code has been sent to ${targetEmail}.`
        );
        setStep('otp');
      } else if (res.status === 429 && data?.requiresOtp === true && data?.otpAlreadySent === true) {
        const targetEmail = String(data.email || email.trim()).toLowerCase();
        setOtpEmail(targetEmail);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpCooldown(Number(data.cooldownRemainingSeconds) || 60);
        setOtpExpirySeconds(600);
        setOtpNotice(data.error || `A verification code was already sent to ${targetEmail}.`);
        setStep('otp');
      } else if (
        res.ok &&
        data?.success &&
        data.requiresOtp === false &&
        data.token &&
        data.user &&
        data.user.role === 'SUPER_ADMIN'
      ) {
        login(data.token, data.user);
        navigate('/super-admin');
      } else if (res.ok && data?.success && data.user && data.user.role !== 'SUPER_ADMIN') {
        setError('OTP verification is required to complete Artist sign-in.');
      } else if (data && data.needsVerification) {
        // Account unverified - navigate to signup email verification
        navigate(`/signup?verifyEmail=${encodeURIComponent(data.email || email)}`);
      } else {
        setError(data?.error || 'Invalid email or password.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to complete login. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Mandatory Artist Login OTP Verification
  const handleOtpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }
    if (otpExpirySeconds <= 0) {
      setError('This verification code has expired. Please request a new code.');
      return;
    }

    setOtpLoading(true);
    setError(null);
    setOtpNotice(null);

    try {
      const res = await fetch(apiUrl('/api/auth/verify-login-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: otpEmail || email.trim(),
          code,
          otp: code
        })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data?.success && data.token && data.user) {
        login(data.token, data.user);
        if (data.user.role === 'SUPER_ADMIN') {
          navigate('/super-admin');
        } else {
          const safeUserTarget =
            redirectTarget.startsWith('/') && !redirectTarget.startsWith('/super-admin')
              ? redirectTarget
              : '/dashboard';
          navigate(safeUserTarget);
        }
      } else {
        setError(data?.error || 'Invalid or expired verification code.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Unable to verify OTP. Please try again.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleOtpResend = async () => {
    if (otpCooldown > 0 || otpLoading) return;
    setError(null);
    setOtpNotice(null);
    setOtpLoading(true);

    try {
      const res = await fetch(apiUrl('/api/auth/resend-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: otpEmail || email.trim(),
          purpose: 'login',
          type: 'login'
        })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data?.success) {
        setOtpDigits(['', '', '', '', '', '']);
        setOtpCooldown(Number(data.cooldownSeconds) || 60);
        setOtpExpirySeconds(Number(data.expiresInSeconds) || 600);
        setOtpNotice(data.message || `A fresh 6-digit verification code has been sent to ${otpEmail}.`);
      } else {
        setError(data?.error || 'Failed to resend login verification code.');
      }
    } catch (err: any) {
      setError(formatNetworkError(err, 'Failed to resend login verification code.'));
    } finally {
      setOtpLoading(false);
    }
  };

  // Forgot password request code
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;

    setForgotLoading(true);
    setForgotError(null);

    try {
      const res = await fetch(apiUrl('/api/auth/forgot-password'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data.success) {
        setForgotStep('verify');
        setForgotCooldown(data.cooldownSeconds || 60);
      } else {
        setForgotError(data.error || 'Failed to dispatch password reset code.');
      }
    } catch (err: any) {
      setForgotError(formatNetworkError(err, 'Failed to dispatch password reset code.'));
    } finally {
      setForgotLoading(false);
    }
  };

  // Forgot password verify code & reset password
  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = forgotOtpDigits.join('');
    if (code.length !== 6) {
      setForgotError('Please enter the complete 6-digit reset code.');
      return;
    }

    if (!newPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setForgotError('New password must be at least 8 characters long and include both letters and numbers.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setForgotError('Password and Confirm Password do not match.');
      return;
    }

    setForgotLoading(true);
    setForgotError(null);

    try {
      const res = await fetch(apiUrl('/api/auth/reset-password'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          code,
          newPassword,
          confirmPassword
        })
      });
      const data = await parseJsonSafe(res);

      if (res.ok && data.success) {
        setResetSuccess(true);
        setTimeout(() => {
          setForgotModalOpen(false);
          setForgotStep('request');
          setResetSuccess(false);
          setEmail(forgotEmail);
          setPassword('');
        }, 2200);
      } else {
        setForgotError(data.error || 'Password reset failed.');
      }
    } catch (err: any) {
      setForgotError(formatNetworkError(err, 'Password reset failed due to a network error.'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans">
      <PublicHeader />

      <main className="flex-1 py-12 sm:py-16 flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Card */}
          <div className="p-7 sm:p-9 rounded-2xl bg-[#090e1a] border border-slate-800 shadow-2xl">
            <div>
              <div className="text-center mb-6">
                <div className="flex justify-center mb-3">
                  {step === 'otp' ? (
                    <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center">
                      <ShieldCheck className="w-6 h-6 text-cyan-400" />
                    </div>
                  ) : (
                    <BrandLogo size="lg" variant="icon" />
                  )}
                </div>
                <h1 className="text-2xl font-bold text-white font-display">
                  {step === 'otp' ? 'Verify Login Code' : 'Sign In to Rudraatma Music'}
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  {step === 'otp'
                    ? `Enter the 6-digit code sent to ${otpEmail || email}`
                    : 'Enter your registered email and password to access your dashboard'}
                </p>
              </div>

                {/* Mandatory Authentication Notice */}
                {step === 'credentials' && noticeParam && (
                  <div className="mb-5 p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/60 flex items-start gap-3 text-amber-200 text-xs shadow-lg shadow-amber-950/30">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-100">{noticeParam}</p>
                      {planIdParam && (
                        <p className="text-[11px] text-amber-300/80 mt-1">
                          Selected Plan: <span className="font-mono text-white font-bold">{planIdParam}</span>. Complete login to continue straight to checkout.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {step === 'otp' && otpNotice && (
                  <div className="mb-5 p-3 rounded-lg text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800/80 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                    <span>{otpNotice}</span>
                  </div>
                )}

                {error && (
                  <div className="mb-5 p-3 rounded-lg text-xs text-rose-300 bg-rose-950/40 border border-rose-800/80 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{error}</span>
                  </div>
                )}

                {step === 'otp' ? (
                  <form onSubmit={handleOtpVerifySubmit} className="space-y-5">
                    <div className="text-center">
                      <p className="text-[11px] text-slate-400 mb-3">
                        Code expires in{' '}
                        <strong
                          className={`font-mono font-bold ${otpExpirySeconds < 60 ? 'text-rose-400' : 'text-amber-400'}`}
                        >
                          {formatTimer(otpExpirySeconds)}
                        </strong>
                      </p>
                      <OtpInput
                        digits={otpDigits}
                        onChange={(nextDigits) => {
                          setOtpDigits(nextDigits);
                          if (error) setError(null);
                        }}
                        disabled={otpLoading}
                        autoFocus={true}
                        hasError={Boolean(error)}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={otpLoading || otpDigits.join('').length !== 6 || otpExpirySeconds <= 0}
                      className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 disabled:opacity-50"
                    >
                      {otpLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Verify &amp; Login</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-800">
                      <button
                        type="button"
                        disabled={otpCooldown > 0 || otpLoading}
                        onClick={handleOtpResend}
                        className={`inline-flex items-center gap-1.5 ${
                          otpCooldown > 0 || otpLoading
                            ? 'text-slate-600 cursor-not-allowed'
                            : 'text-blue-400 hover:text-blue-300 font-medium'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{otpCooldown > 0 ? `Resend in ${otpCooldown}s` : 'Resend Code'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStep('credentials');
                          setOtpDigits(['', '', '', '', '', '']);
                          setError(null);
                          setOtpNotice(null);
                          setPassword('');
                        }}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleCredentialsSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError(null);
                          }}
                          required
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-3.5 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="login-password" className="text-xs font-medium text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotModalOpen(true);
                            setForgotEmail(email);
                            setForgotStep('request');
                            setForgotError(null);
                          }}
                          className="text-xs text-blue-400 hover:underline"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (error) setError(null);
                          }}
                          required
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-11 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="p-2 text-slate-400 hover:text-white absolute right-2 top-1/2 -translate-y-1/2 focus:outline-none"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 disabled:opacity-50 mt-2"
                    >
                      <span>{loading ? 'Logging in...' : 'Login'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {step === 'credentials' && needsInitialAdminSetup && (
                  <div className="mt-5 p-3 rounded-xl bg-amber-950/35 border border-amber-600/40 text-center text-xs text-amber-200">
                    Super Admin not initialized yet.{' '}
                    <a
                      href="/setup/super-admin"
                      onClick={(e) => {
                        e.preventDefault();
                        navigate('/setup/super-admin');
                      }}
                      className="font-semibold text-amber-300 underline hover:text-amber-200"
                    >
                      Run one-time setup
                    </a>
                  </div>
                )}

                {/* Registration Link */}
                {step === 'credentials' && (() => {
                  const p = new URLSearchParams();
                  if (planIdParam) p.set('planId', planIdParam);
                  const explicitRedirect = queryParam('redirect');
                  if (explicitRedirect || planIdParam) p.set('redirect', redirectTarget);
                  if (noticeParam) p.set('notice', noticeParam);
                  const q = p.toString();
                  const signUpHref = q ? `/signup?${q}` : '/signup';
                  return (
                    <div className="mt-6 text-center text-sm text-slate-300 pt-5 border-t border-slate-800">
                      Don&apos;t have an account?{' '}
                      <a
                        href={signUpHref}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(signUpHref);
                        }}
                        className="inline-flex items-center text-blue-400 hover:text-blue-300 hover:underline font-semibold py-1 focus:outline-none focus:ring-2 focus:ring-blue-500/50 rounded"
                      >
                        Sign Up
                      </a>
                    </div>
                  );
                })()}
              </div>
          </div>
        </div>
      </main>

      {/* Forgot Password Modal (6-digit OTP verification) */}
      {forgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setForgotModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#0b1120] border border-slate-800 rounded-2xl p-6 sm:p-7 shadow-2xl animate-in zoom-in-95 duration-150">
            <h3 className="text-base font-bold text-white font-display mb-1">
              Reset Your Account Password
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {forgotStep === 'request'
                ? 'Enter your registered email address to receive a 6-digit password reset code.'
                : `Enter the 6-digit code sent to ${forgotEmail} along with your new password.`}
            </p>

            {forgotError && (
              <div className="mb-4 p-3 rounded-lg text-xs text-rose-300 bg-rose-950/40 border border-rose-800/80 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{forgotError}</span>
              </div>
            )}

            {resetSuccess ? (
              <div className="p-4 rounded-xl bg-slate-900 border border-emerald-800/60 text-xs text-emerald-300 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <p className="font-semibold text-white">Password Updated Successfully!</p>
                <p className="text-slate-400">Returning to login to sign in with your new credentials...</p>
              </div>
            ) : forgotStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Registered Email Address</label>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-3 bg-slate-900 border border-slate-800 rounded-xl text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setForgotModalOpen(false)}
                    className="px-3.5 py-2 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm disabled:opacity-50"
                  >
                    {forgotLoading ? 'Sending Code...' : 'Send 6-Digit Code'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleForgotReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-2">6-Digit Reset Code (Expires in 10 min)</label>
                  <OtpInput
                    digits={forgotOtpDigits}
                    onChange={setForgotOtpDigits}
                    disabled={forgotLoading}
                    hasError={Boolean(forgotError)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">New Password (8+ chars, letters &amp; numbers)</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={forgotCooldown > 0}
                    onClick={handleForgotRequest}
                    className={`text-xs ${forgotCooldown > 0 ? 'text-slate-600' : 'text-blue-400 hover:underline'}`}
                  >
                    {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : 'Resend Code'}
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setForgotStep('request')}
                      className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || forgotOtpDigits.join('').length !== 6}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg shadow-sm disabled:opacity-50"
                    >
                      {forgotLoading ? 'Updating...' : 'Set New Password'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <PublicFooter />
    </div>
  );
};
