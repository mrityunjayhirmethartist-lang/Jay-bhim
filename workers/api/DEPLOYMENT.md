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

## 4. Mobile-Friendly Super Admin Bootstrap

1. Open `https://api-v2.rudraatmamusicdistribution.online/setup/super-admin` in your mobile browser.
2. Enter:
   - `SUPER_ADMIN_BOOTSTRAP_SECRET`
   - Your configured `SUPER_ADMIN_EMAIL`
   - A strong password (10+ characters) and confirmation
3. Submit the form.
   - Passwords are hashed server-side using PBKDF2-SHA256 (`100,000` iterations) via `hashPassword()`.
   - Updating an existing Super Admin revokes all previous sessions.
   - 5 invalid bootstrap attempts from an IP lock bootstrap for 15 minutes (`HTTP 429`).
   - No secret, password, or hash is ever embedded in HTML, JavaScript, logs, or API responses.

### CLI / `curl` Fallback

```bash
curl -X POST https://api-v2.rudraatmamusicdistribution.online/api/super-admin/bootstrap \
  -H "Content-Type: application/json" \
  -d '{
    "bootstrapSecret": "<YOUR_SUPER_ADMIN_BOOTSTRAP_SECRET>",
    "email": "<YOUR_SUPER_ADMIN_EMAIL>",
    "password": "<STRONG_PASSWORD_MIN_10_CHARS>",
    "fullName": "Rudraatma Super Admin"
  }'
```

## 5. Authentication Behavior

- **Super Admin Login (`POST /api/auth/login` or `POST /api/super-admin/login`)**: Configured `SUPER_ADMIN_EMAIL` with valid password signs in directly and redirects to `/super-admin` (no login OTP or 2FA PIN). Accounts with `role: "SUPER_ADMIN"` that do not match `SUPER_ADMIN_EMAIL` are denied.
- **Artist / Normal User Login (`POST /api/auth/login`)**: Active registered users sign in directly with email and password and redirect to `/dashboard`. Normal users receive `HTTP 403` on all `/api/super-admin/*` endpoints.
- **Signup OTP & Password Reset OTP**: Remain active and enforced via Google Apps Script (`GOOGLE_SCRIPT_URL` + `GOOGLE_SCRIPT_SECRET`).
- **Sessions & Lockout**: Sessions use `rad_session` (`HttpOnly; Secure; SameSite=None`) backed by PostgreSQL, with rate limiting and failed-attempt lockouts preserved.

## 6. Post-Setup Hygiene

- After confirming Super Admin login works on `https://rudraatmamusicdistribution.online/login` or `/super-admin/login`, rotate or remove `SUPER_ADMIN_BOOTSTRAP_SECRET` if you do not need bootstrap active:
  ```bash
  npx wrangler secret delete SUPER_ADMIN_BOOTSTRAP_SECRET
  ```
- Keep `robots.txt` blocking `/setup/` (already configured).
