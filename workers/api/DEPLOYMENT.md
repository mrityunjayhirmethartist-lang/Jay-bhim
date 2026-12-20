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
- `SUPER_ADMIN_EMAIL`: optional extra email pin (for example `rudraatmaa@gmail.com`). Database `role = 'SUPER_ADMIN'` / `'super_admin'` is **always** verified server-side — email alone never grants admin access.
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

## 4. Separated Authentication Architecture

- **Dedicated Super Admin Login (`/super-admin/login`, `/admin/login`, or standalone Admin Login website):**
  - Displays **only** Admin Email and Password (no OTP, no signup, no artist links).
  - Authenticates against `POST /api/super-admin/login`.
  - Requires an active PostgreSQL user whose database `role` is `'SUPER_ADMIN'` or `'super_admin'` and a valid password hash (`PBKDF2-SHA256`).
  - Sets `HttpOnly; Secure; SameSite=None` session cookie `rad_session` and issues a single-use 60-second `handoffCode` exchanged via `POST /api/super-admin/handoff/exchange` when redirecting from a separate Admin Login website origin to `https://rudraatmamusicdistribution.online/super-admin`.
- **Isolated Artist Login (`/login`):**
  - Exclusively for registered Artists/Users (`POST /api/auth/login` + mandatory 6-digit email OTP via `POST /api/auth/verify-login-otp`).
  - Super Admin accounts are rejected (`HTTP 403`) on `/api/auth/login`, `/api/auth/verify-login-otp`, and `/api/auth/resend-otp`.
- **No Bootstrap:** All `/setup/super-admin`, `/api/super-admin/bootstrap*`, and automatic bootstrap upserts are completely removed.
