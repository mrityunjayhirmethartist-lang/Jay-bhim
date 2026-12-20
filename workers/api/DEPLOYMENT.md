# RUDRAATMA Music Distribution API (`rudraatma-api-v2`) — Deployment & Mobile Super Admin Setup

This Worker serves the production backend at `https://api-v2.rudraatmamusicdistribution.online`.

## 1. Required Cloudflare Secrets

Set these secrets from inside `workers/api` (never commit values to Git):

```bash
cd workers/api
npx wrangler secret put DATABASE_URL
npx wrangler secret put SUPER_ADMIN_EMAIL
npx wrangler secret put SUPER_ADMIN_BOOTSTRAP_SECRET
npx wrangler secret put GOOGLE_SCRIPT_URL
npx wrangler secret put GOOGLE_SCRIPT_SECRET
```

Optional / feature-specific secrets: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL`, `APP_URL`, `SUPER_ADMIN_PASSWORD_HASH`.

## 2. Pre-Deploy Verification

```bash
cd workers/api
npm ci
npm run typecheck
npm test
npm run dry-run
```

## 3. Manual Production Deployment

```bash
cd workers/api
npx wrangler deploy
```

After deploying, verify:

- `GET https://api-v2.rudraatmamusicdistribution.online/health` → HTTP 200 `{ "status": "ok", "service": "rudraatma-api-v2", "database": "connected" }`
- `GET https://api-v2.rudraatmamusicdistribution.online/ready` → HTTP 200 `{ "status": "ready", ... }`

## 4. One-Time Browser Super Admin Setup (No Terminal Needed)

If the Super Admin account is not yet initialized in Neon PostgreSQL, open either page in your mobile browser:
- `https://rudraatmamusicdistribution.online/setup/super-admin` (or click the banner shown on `/login` when uninitialized)
- `https://api-v2.rudraatmamusicdistribution.online/setup/super-admin` (direct Worker fallback)

Enter:
- `SUPER_ADMIN_BOOTSTRAP_SECRET`
- Your configured `SUPER_ADMIN_EMAIL` (must match the exact email set in Cloudflare Worker secrets)
- A strong password (10+ characters) and confirmation

Safeguards:
- Passwords are hashed server-side using PBKDF2-SHA256 (`100,000` iterations) via `hashPassword()`.
- Updating an existing Super Admin revokes all previous sessions and clears any prior login lockout.
- 5 invalid bootstrap attempts from an IP lock bootstrap for 15 minutes (`HTTP 429`).
- No secret, password, or hash is ever embedded in HTML, JavaScript, logs, or API responses.

## 5. Unified Authentication Behavior

- **One Common Login Page (`/login`):** Both Super Admin and normal artists use the same email and password form. `/super-admin/login` redirects to `/login`.
- **Automatic Role Detection (`POST /api/auth/login`):**
  - Configured `SUPER_ADMIN_EMAIL` (recommended: `rudraatmaa@gmail.com`) with `role: "SUPER_ADMIN"` in the database and a valid password signs in directly and redirects straight to `/super-admin` (no login OTP, 2FA, or PIN).
  - Accounts with `role: "SUPER_ADMIN"` that do not match `SUPER_ADMIN_EMAIL` are denied (`HTTP 403`).
  - **Every Artist / non-`SUPER_ADMIN` login requires mandatory 6-digit email OTP verification** via `POST /api/auth/verify-login-otp` before any session token or HttpOnly cookie is issued. No OTP bypass option exists.
- **Signup OTP & Password Reset OTP:** Remain active and enforced via Google Apps Script (`GOOGLE_SCRIPT_URL` + `GOOGLE_SCRIPT_SECRET`). Password reset enforces 10+ characters for `SUPER_ADMIN` and clears any prior login lockout.
- **Sessions & Lockout:** Sessions use `rad_session` (`HttpOnly; Secure; SameSite=None`) backed by PostgreSQL, with rate limiting and failed-attempt lockouts preserved.

## 6. Post-Setup Hygiene

- After confirming Super Admin login works on `https://rudraatmamusicdistribution.online/login`, delete or rotate `SUPER_ADMIN_BOOTSTRAP_SECRET` if you do not need bootstrap active:
  ```bash
  npx wrangler secret delete SUPER_ADMIN_BOOTSTRAP_SECRET
  ```
- Keep `robots.txt` blocking `/setup/` (already configured).
