import { Hono } from 'hono';
import { AppHonoEnv, OtpPurpose, Session, StoredUser } from '../types';
import {
  dbDeleteLoginAttempt,
  dbDeleteOtp,
  dbDeleteSession,
  dbDeleteUserByEmail,
  dbDeleteUserSessions,
  dbGetArtistProfileSubmission,
  dbGetDashboard,
  dbGetLoginAttempt,
  dbGetOtp,
  dbGetPlatformSettings,
  dbGetUserByEmail,
  dbSaveAuditLog,
  dbSaveDashboard,
  dbSaveLoginAttempt,
  dbSaveOtp,
  dbSaveSession,
  dbUpsertUser
} from '../db/neon';
import { createEmptyDashboard, evaluateArtistAccessState, resolveCanonicalAccountType, sanitizeUserForClient } from '../lib/catalog';
import { hashPassword, randomHex, verifyAndUpgradePassword } from '../lib/crypto';
import { getSafeEmailDiagnostics, sendAppsScriptOtpEmail } from '../lib/email';
import {
  checkOtpCooldown,
  checkOtpRequestQuota,
  createOtpRecord,
  OTP_COOLDOWN_SECONDS,
  OTP_EXPIRY_SECONDS,
  OTP_MAX_ATTEMPTS,
  recordOtpRequest,
  verifyOtpSubmission
} from '../lib/otp';
import { parseJsonBody } from '../lib/requestBody';
import { authIpRateLimiter } from '../middleware/corsAndSecurity';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionToken,
  isSuperAdminRole,
  resolveAuthenticatedSession,
  SESSION_IDLE_TIMEOUT_MS
} from '../middleware/auth';

export const authRoutes = new Hono<AppHonoEnv>();

// 1. Register New Artist / Label Account
authRoutes.post('/api/auth/register', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const settings = await dbGetPlatformSettings(sql);
  if (!settings.newRegistrationsEnabled) {
    return c.json({ error: 'New artist registrations are currently paused by the platform administrator.' }, 503);
  }

  const body = await parseJsonBody<{
    fullName?: string;
    email?: string;
    country?: string;
    password?: string;
    selectedPlanId?: string;
    accountType?: string;
  }>(c);
  const { fullName, email, country, password, selectedPlanId } = body;

  const rawAccountType = body.accountType === undefined || body.accountType === null || String(body.accountType).trim() === ''
    ? 'ARTIST'
    : String(body.accountType).trim().toUpperCase();
  if (rawAccountType !== 'ARTIST' && rawAccountType !== 'LABEL') {
    return c.json(
      {
        error: 'Please choose a valid account type: Independent Artist or Music Label.',
        code: 'INVALID_ACCOUNT_TYPE'
      },
      400
    );
  }
  const chosenAccountType: 'ARTIST' | 'LABEL' = rawAccountType;
  const lockedArtistType: 'Individual Artist' | 'Label' = chosenAccountType === 'LABEL' ? 'Label' : 'Individual Artist';

  if (!fullName || !email || !country || !password) {
    return c.json({ error: 'All fields are required for registration.' }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return c.json({ error: 'Please enter a valid email address.' }, 400);
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return c.json({ error: 'Password must be at least 8 characters long and include both letters and numbers.' }, 400);
  }

  const existing = await dbGetUserByEmail(sql, cleanEmail);
  if (existing && isSuperAdminRole(existing.role)) {
    return c.json({ error: 'Super Admin accounts must sign in using the dedicated Admin Login page.' }, 403);
  }
  if (existing && existing.isActive) {
    return c.json({ error: 'An active account with this email already exists. Please login instead.' }, 409);
  }

  const quota = await checkOtpRequestQuota(sql, cleanEmail, 'signup');
  if (!quota.allowed) {
    return c.json(
      { error: `Too many OTP requests for this email. Please wait ${quota.retryAfterSeconds}s and try again.` },
      429
    );
  }

  const existingOtp = await dbGetOtp(sql, cleanEmail, 'signup');
  const cooldown = checkOtpCooldown(existingOtp);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another verification code.` },
      429
    );
  }

  const passwordHash = await hashPassword(password);
  const user: StoredUser = existing
    ? {
        ...existing,
        fullName: fullName.trim(),
        country: country.trim(),
        passwordHash,
        // Allow changing account type only before the account is verified & activated.
        role: chosenAccountType,
        artistProfile: {
          ...(existing.artistProfile || {}),
          artistType: lockedArtistType
        },
        selectedPlanId: selectedPlanId || existing.selectedPlanId
      }
    : {
        id: 'usr_' + randomHex(4),
        fullName: fullName.trim(),
        email: cleanEmail,
        country: country.trim(),
        passwordHash,
        role: chosenAccountType,
        isActive: false,
        accountStatus: 'active',
        artistProfile: {
          artistType: lockedArtistType
        },
        artistProfileStatus: 'DRAFT',
        selectedPlanId,
        createdAt: new Date().toISOString()
      };

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: 'signup' });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: 'signup' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to deliver verification OTP email.', emailError: true }, 502);
  }

  await dbUpsertUser(sql, user);
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, 'signup');

  const dash = await dbGetDashboard(sql, user);
  await dbSaveDashboard(sql, user.id, dash);

  return c.json({
    success: true,
    message: `A 6-digit verification code has been sent to ${cleanEmail}. Please check your inbox.`,
    email: cleanEmail,
    accountType: chosenAccountType,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// 2. Verify Signup OTP
async function handleVerifySignupOtp(c: any) {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string }>(c);
  const { email } = body;
  const otp = String(body.code ?? body.otp ?? '').trim();
  if (!email || !otp) {
    return c.json({ error: 'Email and OTP code are required.' }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'No registration found for this email.' }, 404);
  }
  if (isSuperAdminRole(user.role)) {
    return c.json({ error: 'This endpoint is only available for Artist registration verification.' }, 403);
  }
  if (user.isActive) {
    return c.json({ error: 'This account is already verified. Please sign in.' }, 400);
  }
  if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    return c.json(
      { error: user.statusReason || `Your account has been ${user.accountStatus}. Contact Naadferry Music Distribution Support.` },
      403
    );
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'signup',
    enteredCode: otp
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  user.isActive = true;
  await dbUpsertUser(sql, user);
  const existingDash = await dbGetDashboard(sql, user);
  await dbSaveDashboard(sql, user.id, existingDash || createEmptyDashboard(user));

  const now = Date.now();
  const token = randomHex(32);
  const session: Session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  c.header('Set-Cookie', buildSessionCookieHeader(c, token, Math.round(SESSION_IDLE_TIMEOUT_MS / 1000)));

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const access = evaluateArtistAccessState(user, submission);
  const accountType = resolveCanonicalAccountType(user);

  return c.json({
    success: true,
    token,
    expiresAt: session.expiresAt,
    accountType,
    redirectTo: access.redirectTo,
    accessState: access.state,
    artistAccess: access,
    user: sanitizeUserForClient(user, access)
  });
}

authRoutes.post('/api/auth/verify-otp', authIpRateLimiter, handleVerifySignupOtp);
authRoutes.post('/api/auth/verify-signup-otp', authIpRateLimiter, handleVerifySignupOtp);

// 3. Change Registration Email Before Verification
authRoutes.post('/api/auth/change-registration-email', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ oldEmail?: string; newEmail?: string }>(c);
  const oldEmail = (body.oldEmail || '').trim().toLowerCase();
  const newEmail = (body.newEmail || '').trim().toLowerCase();
  if (!oldEmail || !newEmail) {
    return c.json({ error: 'Both current and new email addresses are required.' }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return c.json({ error: 'Please enter a valid new email address.' }, 400);
  }

  const existingNew = await dbGetUserByEmail(sql, newEmail);
  if (existingNew && existingNew.isActive) {
    return c.json({ error: 'That email address is already registered and verified.' }, 409);
  }

  const pendingUser = await dbGetUserByEmail(sql, oldEmail);
  if (!pendingUser || pendingUser.isActive) {
    return c.json({ error: 'No pending unverified registration found for the original email.' }, 404);
  }

  const { code, record } = await createOtpRecord({ email: newEmail, purpose: 'signup' });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: newEmail, otp: code, purpose: 'signup' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to deliver OTP to new email.' }, 502);
  }

  pendingUser.email = newEmail;
  await dbDeleteOtp(sql, oldEmail, 'signup');
  await dbDeleteUserByEmail(sql, oldEmail);
  await dbUpsertUser(sql, pendingUser);
  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, newEmail, 'signup');

  return c.json({
    success: true,
    email: newEmail,
    message: `Verification code sent to ${newEmail}.`
  });
});

// 4. Login Step 1 (Password + Security Lockout + Mandatory Artist 2FA OTP Dispatch)
authRoutes.post('/api/auth/login', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; password?: string }>(c);
  const { email, password } = body;
  if (!email || !password) {
    return c.json({ error: 'Email and password are required.' }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const now = Date.now();

  const attemptState = await dbGetLoginAttempt(sql, cleanEmail);
  if (attemptState && attemptState.lockedUntil > now) {
    const minsLeft = Math.max(1, Math.ceil((attemptState.lockedUntil - now) / 60000));
    return c.json(
      { error: `Account temporarily locked due to multiple failed attempts. Please retry in ${minsLeft} minute(s).` },
      429
    );
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const passRes = await verifyAndUpgradePassword(
    user,
    password,
    c.env,
    (u) => dbUpsertUser(sql, u),
    c.get('fetcher')
  );
  if (!passRes.valid) {
    const prevCount = attemptState && now - attemptState.lastAttempt < 15 * 60 * 1000 ? attemptState.count : 0;
    const nextCount = prevCount + 1;
    const lockedUntil = nextCount >= 5 ? now + 15 * 60 * 1000 : 0;
    await dbSaveLoginAttempt(sql, cleanEmail, { count: nextCount, lockedUntil, lastAttempt: now });
    return c.json({ error: passRes.cpuLimitNote || 'Invalid email or password.' }, 401);
  }

  await dbDeleteLoginAttempt(sql, cleanEmail);

  if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    return c.json(
      { error: user.statusReason || `Your account has been ${user.accountStatus}. Contact Naadferry Music Distribution Support.` },
      403
    );
  }

  if (!user.isActive) {
    const existingSignupOtp = await dbGetOtp(sql, cleanEmail, 'signup');
    const signupCooldown = checkOtpCooldown(existingSignupOtp, now);
    if (!signupCooldown.allowed) {
      return c.json(
        {
          error: `Email verification is required before signing in. A verification OTP was already sent—please check your inbox or wait ${signupCooldown.remainingSeconds} seconds to request another.`,
          needsVerification: true,
          requiresVerification: true,
          otpAlreadySent: true,
          cooldownRemainingSeconds: signupCooldown.remainingSeconds,
          email: cleanEmail
        },
        403
      );
    }

    const signupQuota = await checkOtpRequestQuota(sql, cleanEmail, 'signup', now);
    if (!signupQuota.allowed) {
      return c.json(
        {
          error: `Too many verification OTP requests. Please wait ${signupQuota.retryAfterSeconds}s and try again.`,
          needsVerification: true,
          requiresVerification: true,
          email: cleanEmail
        },
        429
      );
    }

    const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: 'signup', now });
    const mailRes = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: 'signup' }, c.get('fetcher'));
    if (!mailRes.delivered) {
      return c.json({ error: mailRes.error || 'Account pending verification, and OTP delivery failed.' }, 502);
    }
    await dbSaveOtp(sql, record);
    await recordOtpRequest(sql, cleanEmail, 'signup', now);
    return c.json(
      {
        error: 'Email verification is required before signing in. A fresh verification OTP has been sent to your email.',
        needsVerification: true,
        requiresVerification: true,
        email: cleanEmail
      },
      403
    );
  }

  if (isSuperAdminRole(user.role)) {
    return c.json(
      { error: 'Super Admin accounts must sign in using the dedicated Admin Login page.' },
      403
    );
  }

  // Mandatory 6-digit login OTP verification for every Artist / non-SUPER_ADMIN login.
  // Never issue a session token or auth cookie until /api/auth/verify-login-otp succeeds.
  const existingLoginOtp = await dbGetOtp(sql, cleanEmail, 'login');
  const loginCooldown = checkOtpCooldown(existingLoginOtp, now);
  if (!loginCooldown.allowed) {
    return c.json(
      {
        error: `A login verification code was already sent to ${cleanEmail}. Please check your inbox or wait ${loginCooldown.remainingSeconds} seconds before requesting a new code.`,
        requiresOtp: true,
        otpAlreadySent: true,
        cooldownRemainingSeconds: loginCooldown.remainingSeconds,
        email: cleanEmail
      },
      429
    );
  }

  const loginQuota = await checkOtpRequestQuota(sql, cleanEmail, 'login', now);
  if (!loginQuota.allowed) {
    return c.json(
      {
        error: `Too many login OTP requests. Please wait ${loginQuota.retryAfterSeconds}s and try again.`,
        requiresOtp: true,
        email: cleanEmail
      },
      429
    );
  }

  const { code: loginCode, record: loginRecord } = await createOtpRecord({ email: cleanEmail, purpose: 'login', now });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: loginCode, purpose: 'login' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json(
      {
        error: mailResult.error || 'Failed to send login verification OTP email. Please try again.',
        emailError: true
      },
      502
    );
  }

  await dbSaveOtp(sql, loginRecord);
  await recordOtpRequest(sql, cleanEmail, 'login', now);

  return c.json({
    success: true,
    requiresOtp: true,
    email: cleanEmail,
    message: `A 6-digit login verification code has been sent to ${cleanEmail}. Please enter it to access your dashboard.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// 5. Login Step 2 (Verify 2FA OTP -> Issue Session Token)
authRoutes.post('/api/auth/verify-login-otp', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string }>(c);
  const { email } = body;
  const otp = String(body.code ?? body.otp ?? '').trim();
  if (!email || !otp) {
    return c.json({ error: 'Email and 6-digit login verification code are required.' }, 400);
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'Account not found.' }, 404);
  }
  if (!user.isActive) {
    return c.json(
      {
        error: 'Email verification is required before signing in.',
        needsVerification: true,
        requiresVerification: true,
        email: cleanEmail
      },
      403
    );
  }
  if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    return c.json({ error: user.statusReason || `Your account is ${user.accountStatus}.` }, 403);
  }
  if (isSuperAdminRole(user.role)) {
    return c.json({ error: 'Super Admin accounts must sign in using the dedicated Admin Login page.' }, 403);
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'login',
    enteredCode: otp,
    missingMessage: 'No active login verification code found. Please sign in again.',
    invalidPrefix: 'Invalid 2FA verification code'
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  const now = Date.now();
  const token = randomHex(32);
  const session: Session = {
    token,
    userId: user.id,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
  await dbSaveSession(sql, session);
  c.header('Set-Cookie', buildSessionCookieHeader(c, token, Math.round(SESSION_IDLE_TIMEOUT_MS / 1000)));

  const submission = await dbGetArtistProfileSubmission(sql, user.id);
  const access = evaluateArtistAccessState(user, submission);
  const accountType = resolveCanonicalAccountType(user);

  return c.json({
    success: true,
    accountType,
    redirectTo: access.redirectTo,
    accessState: access.state,
    artistAccess: access,
    token,
    expiresAt: session.expiresAt,
    user: sanitizeUserForClient(user, access)
  });
});

// 6. Resend OTP
authRoutes.post('/api/auth/resend-otp', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; purpose?: OtpPurpose; type?: OtpPurpose }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  const rawPurpose = body.purpose || body.type;
  const purpose: OtpPurpose = rawPurpose === 'login' || rawPurpose === 'reset' ? rawPurpose : 'signup';
  if (!cleanEmail) {
    return c.json({ error: 'Email is required to resend verification code.' }, 400);
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'No account associated with this email address.' }, 404);
  }

  if (isSuperAdminRole(user.role)) {
    return c.json({ error: 'Super Admin accounts must sign in using the dedicated Admin Login page.' }, 403);
  }

  if (purpose === 'login') {
    if (!user.isActive || user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
      return c.json({ error: 'Account is unavailable for login verification.' }, 403);
    }
  }

  const existing = await dbGetOtp(sql, cleanEmail, purpose);
  if (purpose === 'login' && !existing) {
    return c.json({ error: 'No active login verification session found. Please enter your email and password again.' }, 400);
  }
  const cooldown = checkOtpCooldown(existing);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting a new code.` },
      429
    );
  }

  const quota = await checkOtpRequestQuota(sql, cleanEmail, purpose);
  if (!quota.allowed) {
    return c.json(
      { error: `OTP request quota reached. Please wait ${quota.retryAfterSeconds} seconds.` },
      429
    );
  }

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to resend OTP email.' }, 502);
  }

  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, purpose);

  return c.json({
    success: true,
    message: `A new 6-digit verification code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// 7. Forgot Password (Dispatch Reset OTP)
authRoutes.post('/api/auth/forgot-password', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  if (!cleanEmail) {
    return c.json({ error: 'Please enter your registered email address.' }, 400);
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user || isSuperAdminRole(user.role)) {
    return c.json({
      success: true,
      message: 'If an account matches this email, a 6-digit reset verification code has been sent.'
    });
  }

  const existing = await dbGetOtp(sql, cleanEmail, 'reset');
  const cooldown = checkOtpCooldown(existing);
  if (!cooldown.allowed) {
    return c.json(
      { error: `Please wait ${cooldown.remainingSeconds} seconds before requesting another reset code.` },
      429
    );
  }

  const quota = await checkOtpRequestQuota(sql, cleanEmail, 'reset');
  if (!quota.allowed) {
    return c.json(
      { error: `Too many password reset attempts. Please wait ${quota.retryAfterSeconds}s.` },
      429
    );
  }

  const { code, record } = await createOtpRecord({ email: cleanEmail, purpose: 'reset' });
  const mailResult = await sendAppsScriptOtpEmail(c.env, { email: cleanEmail, otp: code, purpose: 'reset' }, c.get('fetcher'));
  if (!mailResult.delivered) {
    return c.json({ error: mailResult.error || 'Failed to send password reset code.' }, 502);
  }

  await dbSaveOtp(sql, record);
  await recordOtpRequest(sql, cleanEmail, 'reset');

  return c.json({
    success: true,
    message: `A 6-digit password reset code has been sent to ${cleanEmail}.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// 8. Reset Password (Verify OTP & Upgrade Hash to PBKDF2-SHA256)
authRoutes.post('/api/auth/reset-password', authIpRateLimiter, async (c) => {
  const sql = c.get('sql');
  const body = await parseJsonBody<{ email?: string; otp?: string; code?: string; newPassword?: string }>(c);
  const cleanEmail = (body.email || '').trim().toLowerCase();
  const otp = String(body.code ?? body.otp ?? '').trim();
  const { newPassword } = body;

  if (!cleanEmail || !otp || !newPassword) {
    return c.json({ error: 'Email, OTP code, and new password are required.' }, 400);
  }
  if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return c.json({ error: 'New password must be at least 8 characters long and include both letters and numbers.' }, 400);
  }

  const user = await dbGetUserByEmail(sql, cleanEmail);
  if (!user) {
    return c.json({ error: 'Account not found.' }, 404);
  }
  if (isSuperAdminRole(user.role)) {
    return c.json({ error: 'Super Admin accounts must be managed via the Admin console.' }, 403);
  }

  const verifyRes = await verifyOtpSubmission({
    sql,
    email: cleanEmail,
    purpose: 'reset',
    enteredCode: otp,
    invalidPrefix: 'Invalid reset OTP'
  });
  if (!verifyRes.ok) {
    return c.json({ error: verifyRes.error }, verifyRes.status);
  }

  user.passwordHash = await hashPassword(newPassword);
  await dbUpsertUser(sql, user);
  await dbDeleteLoginAttempt(sql, cleanEmail);
  await dbDeleteUserSessions(sql, user.id);
  c.header('Set-Cookie', buildClearSessionCookieHeader(c));

  return c.json({
    success: true,
    message: 'Password updated successfully. You may now log in with your new credentials.'
  });
});

// 9. Safe Email Relay Status Diagnostics (Never exposes URLs or secrets)
function handleEmailStatus(c: any) {
  const diag = getSafeEmailDiagnostics(c.env);
  return c.json({
    configured: diag.configured,
    provider: diag.provider,
    transport: diag.transport,
    senderEmail: diag.senderEmail,
    replyTo: diag.replyTo,
    missingVars: diag.missingVars,
    warnings: diag.warnings,
    otpPolicy: {
      expirySeconds: OTP_EXPIRY_SECONDS,
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      maxAttempts: OTP_MAX_ATTEMPTS
    }
  });
}

authRoutes.get('/api/auth/smtp-status', handleEmailStatus);
authRoutes.get('/api/auth/email-status', handleEmailStatus);

// 10. Current Session Validation
authRoutes.get('/api/auth/session', async (c) => {
  const resolved = await resolveAuthenticatedSession(c);
  if (!resolved) {
    return c.json({ error: 'Unauthorized or session expired.' }, 401);
  }
  const submission = await dbGetArtistProfileSubmission(c.get('sql'), resolved.user.id);
  const access = evaluateArtistAccessState(resolved.user, submission);
  const accountType = resolveCanonicalAccountType(resolved.user);
  return c.json({
    authenticated: true,
    expiresAt: resolved.session.expiresAt,
    accountType,
    redirectTo: access.redirectTo,
    accessState: access.state,
    artistAccess: access,
    user: sanitizeUserForClient(resolved.user, access)
  });
});

// 11. Logout
authRoutes.post('/api/auth/logout', async (c) => {
  const token = extractSessionToken(c);
  if (token) {
    await dbDeleteSession(c.get('sql'), token);
  }
  c.header('Set-Cookie', buildClearSessionCookieHeader(c));
  return c.json({ success: true });
});
