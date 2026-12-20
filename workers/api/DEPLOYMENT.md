# RUDRAATMAA Music Distribution API (`rudraatma-api-v2`) — Deployment & Auth Architecture

This Worker serves the production backend at `https://api-v2.rudraatmamusicdistribution.online`.

## 1. Required Cloudflare Secrets

Set these secrets from inside `workers/api` (never commit values to Git):

```bash
cd workers/api
npx wrangler secret put DATABASE_URL
npx wrangler secret put BREVO_API_KEY
```

Optional / recommended secrets:
- `SUPER_ADMIN_EMAIL`: authorized Super Admin email allowlist (`rudraatmaa@gmail.com`). Database `role = 'SUPER_ADMIN'` / `'super_admin'` is **always** verified server-side — email alone never grants admin access.
- `SUPER_ADMIN_INVITE_KEY`: authorization secret required on `/api/super-admin/register` only when zero active `SUPER_ADMIN` rows exist in `public.users`.
- `ADMIN_LOGIN_URL`: HTTPS origin of a separate external Admin Login website (for example `https://admin.rudraatmamusicdistribution.online`), if hosted on another domain.
- `ALLOWED_ORIGINS`: comma-separated HTTPS origins permitted by CORS (in addition to `FRONTEND_URL`, `APP_URL`, `ADMIN_LOGIN_URL`, `https://rudraatmamusicdistribution.online`, and `https://admin.rudraatmamusicdistribution.online`).
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `FRONTEND_URL`, `APP_URL`, `GOOGLE_SCRIPT_URL`, `GOOGLE_SCRIPT_SECRET`.
- If rotating away from the old removed bootstrap secret:
  ```bash
  npx wrangler secret delete SUPER_ADMIN_BOOTSTRAP_SECRET
  ```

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

## 4. Separated Authentication Architecture (Unified Backend + Mandatory Email OTP)

- **Dedicated Super Admin Portal (`/super-admin/login`, `/super-admin/signup`, or standalone `rudraatmaa-admin` Pages app at `https://admin.rudraatmamusicdistribution.online`):**
  - Authenticates directly against `rudraatma-api-v2` and main Neon `public.users` (zero Neon Auth dependency).
  - Every Super Admin login completes Step 1 (`POST /api/super-admin/login` credential + DB role verification) followed by mandatory Step 2 **6-digit Brevo Email OTP** verification (`POST /api/super-admin/verify-login-otp`).
  - Initial onboarding (`POST /api/super-admin/register` + `POST /api/super-admin/verify-signup-otp`) enforces a 4-part anti-escalation gate: zero active `SUPER_ADMIN` rows in `public.users`, match against `SUPER_ADMIN_EMAIL`, constant-time match against `SUPER_ADMIN_INVITE_KEY`, and mandatory 6-digit Email OTP verification.
  - Issues `HttpOnly; Secure; SameSite=None` session cookie `rad_session` and a single-use 60-second `handoffCode` exchanged via `POST /api/super-admin/handoff/exchange` when redirecting to `https://rudraatmamusicdistribution.online/super-admin`.
- **Isolated Artist Portal (`/login` & `/signup`):**
  - Exclusively for registered Artists/Users (`POST /api/auth/register`, `POST /api/auth/login` + mandatory 6-digit email OTP via `POST /api/auth/verify-login-otp`). Normal signup always sets `role = 'artist'`.
  - Super Admin accounts are rejected (`HTTP 403`) on `/api/auth/login`, `/api/auth/verify-login-otp`, and `/api/auth/resend-otp`.
