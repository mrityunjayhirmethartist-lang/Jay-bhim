import { OtpPurpose, OtpRecord, SqlDriver } from '../types';
import { randomBytes, randomOtpCode, sha256Hex, timingSafeEqualHex, toHex } from './crypto';
import { dbDeleteOtp, dbGetOtp, dbSaveOtp, dbRecordOtpQuota, dbCheckOtpQuota } from '../db/neon';

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_EXPIRY_SECONDS = OTP_EXPIRY_MINUTES * 60;
export const OTP_EXPIRY_MS = OTP_EXPIRY_SECONDS * 1000;

export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_COOLDOWN_MS = OTP_COOLDOWN_SECONDS * 1000;

export const OTP_MAX_ATTEMPTS = 5;

export const OTP_REQUEST_WINDOW_MS = 15 * 60 * 1000;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;

export function normalizeOtpEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export async function hashOtpCode(email: string, purpose: OtpPurpose, code: string): Promise<string> {
  const normalizedEmail = normalizeOtpEmail(email);
  const cleanCode = String(code || '').trim();
  const salt = toHex(randomBytes(16));
  const digest = await sha256Hex(`${salt}|${normalizedEmail}|${purpose}|${cleanCode}`);
  return `${salt}$${digest}`;
}

export async function verifyOtpHash(
  email: string,
  purpose: OtpPurpose,
  enteredCode: string,
  storedHash: string
): Promise<boolean> {
  const cleanCode = String(enteredCode || '').trim();
  if (!/^\d{6}$/.test(cleanCode) || !storedHash) return false;
  const normalizedEmail = normalizeOtpEmail(email);

  if (storedHash.includes('$')) {
    const [salt, expectedHex] = storedHash.split('$');
    if (!salt || !expectedHex || !/^[a-f0-9]{64}$/i.test(expectedHex)) return false;
    const computedHex = await sha256Hex(`${salt}|${normalizedEmail}|${purpose}|${cleanCode}`);
    return timingSafeEqualHex(expectedHex, computedHex);
  }

  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    const computedHex = await sha256Hex(cleanCode);
    return timingSafeEqualHex(storedHash, computedHex);
  }

  return false;
}

export function checkOtpCooldown(
  existingOtp: Pick<OtpRecord, 'lastSentAt'> | null | undefined,
  now: number = Date.now()
): { allowed: boolean; remainingSeconds: number } {
  if (!existingOtp || typeof existingOtp.lastSentAt !== 'number') {
    return { allowed: true, remainingSeconds: 0 };
  }
  const elapsed = now - existingOtp.lastSentAt;
  if (elapsed < OTP_COOLDOWN_MS) {
    return {
      allowed: false,
      remainingSeconds: Math.max(1, Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000))
    };
  }
  return { allowed: true, remainingSeconds: 0 };
}

export async function createOtpRecord(params: {
  email: string;
  purpose: OtpPurpose;
  code?: string;
  now?: number;
}): Promise<{ code: string; record: OtpRecord }> {
  const now = params.now ?? Date.now();
  const normalizedEmail = normalizeOtpEmail(params.email);
  const code = params.code ?? randomOtpCode();
  const record: OtpRecord = {
    email: normalizedEmail,
    codeHash: await hashOtpCode(normalizedEmail, params.purpose, code),
    expiresAt: now + OTP_EXPIRY_MS,
    attempts: 0,
    lastSentAt: now,
    purpose: params.purpose
  };
  return { code, record };
}

export type VerifyOtpSubmissionResult = { ok: true } | { ok: false; status: 400 | 429; error: string };

export async function verifyOtpSubmission(params: {
  sql: SqlDriver;
  email: string;
  purpose: OtpPurpose;
  enteredCode: string;
  now?: number;
  missingMessage?: string;
  expiredMessage?: string;
  lockedMessage?: string;
  invalidPrefix?: string;
}): Promise<VerifyOtpSubmissionResult> {
  const now = params.now ?? Date.now();
  const normalizedEmail = normalizeOtpEmail(params.email);
  const record = await dbGetOtp(params.sql, normalizedEmail, params.purpose);

  if (!record || record.email !== normalizedEmail || record.purpose !== params.purpose) {
    return {
      ok: false,
      status: 400,
      error:
        params.missingMessage ||
        'No active verification code was requested for this email. Please request a new code.'
    };
  }

  if (now > record.expiresAt) {
    await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
    return {
      ok: false,
      status: 400,
      error:
        params.expiredMessage ||
        'This verification code has expired (10-minute limit). Please request a fresh code.'
    };
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
    return {
      ok: false,
      status: 429,
      error:
        params.lockedMessage ||
        'Too many incorrect attempts (maximum 5 attempts reached). Please request a new verification code.'
    };
  }

  const isValid = await verifyOtpHash(normalizedEmail, params.purpose, params.enteredCode, record.codeHash);
  if (!isValid) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
      return {
        ok: false,
        status: 429,
        error:
          params.lockedMessage ||
          'Too many incorrect attempts (maximum 5 attempts reached). For your security, this verification code has been invalidated. Please request a new code.'
      };
    }

    await dbSaveOtp(params.sql, record);
    const remaining = OTP_MAX_ATTEMPTS - record.attempts;
    const label = params.invalidPrefix || 'Invalid verification code';
    return {
      ok: false,
      status: 400,
      error: `${label}. ${remaining} attempt(s) remaining.`
    };
  }

  await dbDeleteOtp(params.sql, normalizedEmail, params.purpose);
  return { ok: true };
}

export async function checkOtpRequestQuota(
  sql: SqlDriver,
  email: string,
  purpose: OtpPurpose,
  now: number = Date.now()
): Promise<{ allowed: boolean; retryAfterSeconds: number; countInWindow: number }> {
  return dbCheckOtpQuota(sql, normalizeOtpEmail(email), purpose, OTP_REQUEST_WINDOW_MS, OTP_MAX_REQUESTS_PER_WINDOW, now);
}

export async function recordOtpRequest(sql: SqlDriver, email: string, purpose: OtpPurpose, now: number = Date.now()): Promise<void> {
  await dbRecordOtpQuota(sql, normalizeOtpEmail(email), purpose, OTP_REQUEST_WINDOW_MS, now);
}
