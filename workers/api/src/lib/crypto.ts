import bcrypt from 'bcryptjs';
import { StoredUser, WorkerEnv } from '../types';

const encoder = new TextEncoder();

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < clean.length; i += 2) {
    out[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return out;
}

export function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr;
}

export function randomHex(byteLength: number): string {
  return toHex(randomBytes(byteLength));
}

export function randomOtpCode(): string {
  // Rejection-free modulo-bias-safe 6-digit generator using CSPRNG
  const limit = 4294000000; // multiple of 900000
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return String(100000 + (buf[0] % 900000));
    }
  }
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i++) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function timingSafeEqualHex(hexA: string, hexB: string): boolean {
  if (!/^[a-f0-9]+$/i.test(hexA) || !/^[a-f0-9]+$/i.test(hexB) || hexA.length !== hexB.length) {
    return false;
  }
  const a = fromHex(hexA);
  const b = fromHex(hexB);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const data = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

export async function hmacSha256Hex(secret: string, payload: string | Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const data = typeof payload === 'string' ? encoder.encode(payload) : new Uint8Array(payload);
  const sig = await crypto.subtle.sign('HMAC', key, data);
  return toHex(new Uint8Array(sig));
}

export async function hmacSha256Raw(keyBytes: Uint8Array | string, data: string): Promise<Uint8Array> {
  const rawKey = typeof keyBytes === 'string' ? encoder.encode(keyBytes) : new Uint8Array(keyBytes);
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return new Uint8Array(sig);
}

const PBKDF2_ITERATIONS = 100_000;

/**
 * WebCrypto hardware-accelerated PBKDF2-SHA256 (<1ms CPU on Cloudflare Workers).
 * Format: pbkdf2_sha256$100000$<32hexSalt>$<64hexDerivedKey>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(derived))}`;
}

export async function verifyPbkdf2Password(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10_000 || !saltHex || !expectedHex) return false;
  const salt = fromHex(saltHex);
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new Uint8Array(salt), iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  return timingSafeEqualHex(toHex(new Uint8Array(derived)), expectedHex);
}

/**
 * Verifies PBKDF2-SHA256 (Workers-native), legacy 64-hex SHA-256 (auto-upgraded),
 * optional external bcrypt verifier (PASSWORD_VERIFIER_URL), or bcryptjs compare (auto-upgraded).
 */
export async function verifyAndUpgradePassword(
  user: StoredUser,
  plainPassword: string,
  env: WorkerEnv,
  persistUser: (u: StoredUser) => Promise<void>,
  fetcher: typeof fetch = fetch
): Promise<{ valid: boolean; cpuLimitNote?: string }> {
  if (!user.passwordHash) return { valid: false };

  // 1. Workers-native PBKDF2-SHA256
  if (user.passwordHash.startsWith('pbkdf2_sha256$')) {
    const valid = await verifyPbkdf2Password(plainPassword, user.passwordHash);
    return { valid };
  }

  // 2. Legacy 64-char SHA-256 (transparent upgrade to PBKDF2-SHA256)
  if (/^[a-f0-9]{64}$/i.test(user.passwordHash)) {
    const computed = await sha256Hex(plainPassword);
    if (timingSafeEqualHex(computed, user.passwordHash)) {
      user.passwordHash = await hashPassword(plainPassword);
      await persistUser(user);
      return { valid: true };
    }
    return { valid: false };
  }

  // 3. Legacy bcrypt ($2a$ / $2b$ / $2y$)
  if (user.passwordHash.startsWith('$2a$') || user.passwordHash.startsWith('$2b$') || user.passwordHash.startsWith('$2y$')) {
    // 3a. Optional external verifier service (for cost-12 bcrypt on Workers Free 10ms CPU plans)
    const verifierUrl = (env.PASSWORD_VERIFIER_URL || '').trim();
    if (verifierUrl) {
      try {
        const res = await fetcher(verifierUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(env.PASSWORD_VERIFIER_TOKEN ? { Authorization: `Bearer ${env.PASSWORD_VERIFIER_TOKEN.trim()}` } : {})
          },
          body: JSON.stringify({ password: plainPassword, hash: user.passwordHash })
        });
        if (res.ok) {
          const data = (await res.json()) as { valid?: boolean };
          if (data?.valid) {
            user.passwordHash = await hashPassword(plainPassword);
            await persistUser(user);
            return { valid: true };
          }
          return { valid: false };
        }
      } catch {
        // Fall through to local compare attempt
      }
    }

    // 3b. In-worker bcryptjs comparison (auto-upgrades on first match)
    try {
      const matched = await bcrypt.compare(plainPassword, user.passwordHash);
      if (matched) {
        user.passwordHash = await hashPassword(plainPassword);
        await persistUser(user);
        return { valid: true };
      }
      return { valid: false };
    } catch {
      return {
        valid: false,
        cpuLimitNote:
          'Legacy bcrypt password verification could not complete within Worker CPU budget. Use Forgot Password to upgrade your account hash.'
      };
    }
  }

  return { valid: false };
}

export async function generateUnsubscribeToken(userId: string, email: string, env: WorkerEnv): Promise<string> {
  const secret = (env.UNSUBSCRIBE_SECRET || env.GOOGLE_SCRIPT_SECRET || env.RAZORPAY_KEY_SECRET || '').trim();
  const payload = `${userId}:${email.toLowerCase()}:promo_unsub`;
  if (secret) {
    return (await hmacSha256Hex(secret, payload)).slice(0, 32);
  }
  return (await sha256Hex(payload)).slice(0, 32);
}

export function base64EncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64DecodeToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function base64EncodeText(text: string): string {
  return base64EncodeBytes(encoder.encode(text));
}

const decoder = new TextDecoder();

async function deriveAes256GcmKey(secretMaterial: string): Promise<CryptoKey> {
  const clean = secretMaterial.trim();
  if (!clean) {
    throw new Error('Token encryption key is not configured.');
  }
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(clean));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/**
 * Encrypts sensitive backend tokens (e.g., OAuth refresh tokens) with AES-256-GCM.
 * Format: v1:<ivHex>:<cipherAndTagHex>
 */
export async function encryptSecret(plaintext: string, secretMaterial: string): Promise<string> {
  const key = await deriveAes256GcmKey(secretMaterial);
  const iv = randomBytes(12);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv) },
    key,
    encoder.encode(plaintext)
  );
  return `v1:${toHex(iv)}:${toHex(new Uint8Array(ciphertext))}`;
}

export async function decryptSecret(encoded: string, secretMaterial: string): Promise<string> {
  const parts = encoded.split(':');
  if (parts.length !== 3 || parts[0] !== 'v1' || !parts[1] || !parts[2]) {
    throw new Error('Encrypted token format is invalid.');
  }
  const key = await deriveAes256GcmKey(secretMaterial);
  const iv = fromHex(parts[1]);
  const ciphertext = fromHex(parts[2]);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(iv) },
    key,
    new Uint8Array(ciphertext)
  );
  return decoder.decode(plainBuf);
}

