# Environments and settings

Shramkart needs three things to run: a PostgreSQL database, a place to run one Node app, and a few settings. Run `npm run doctor` (with the same settings) any time. It tells you in plain words what is missing or unsafe. The server also prints the same warnings when it starts in production.

## Three environments

| | Local (your computer) | Preview / test | Production (real users) |
| --- | --- | --- | --- |
| Database | Throwaway Postgres from `npm run db:local` | A separate Neon branch or project | Its own Neon project with backups on |
| Login codes | Shown on screen | Shown on screen only for allow-listed numbers | WhatsApp only |
| Payments | Credits free (demo) | Razorpay **test** keys | Razorpay **live** keys |
| `NODE_ENV` | development | production | production |

Never point preview at the production database. Never reuse `SESSION_SECRET` between environments.

## Settings

**Must have in production**

| Setting | What to put | If missing |
| --- | --- | --- |
| `DATABASE_URL` | Neon connection string ending `?sslmode=require` | The site shows "starting up or misconfigured" |
| `SESSION_SECRET` | 48+ random characters, kept secret | Server refuses to start |
| `APP_URL` | `https://your-domain` | Cross-site protection is looser; cookies and links can break |
| `ADMIN_BOOTSTRAP_EMAIL` + `ADMIN_BOOTSTRAP_PASSWORD` | Your email and a temporary 12+ character password. Delete the password after first sign-in | Nobody can reach `/admin` until a Super Admin exists |
| `ADMIN_2FA_KEY` (optional) | Long random text that encrypts staff authenticator secrets. Defaults to `SESSION_SECRET`. Do not change after staff enrol | Changing it forces everyone to re-enrol |

**Login codes (WhatsApp)**: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_OTP_TEMPLATE`, optional `WHATSAPP_OTP_LANGUAGE`, `WHATSAPP_API_VERSION`. Without them production cannot send codes.

**Payments**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. All three together. The webhook URL is `/api/webhooks/razorpay`.

**Housekeeping**: `CRON_SECRET` (any long random text). Vercel Cron calls `/api/cron/cleanup` daily with it.

**Monitoring** (optional, see [MONITORING.md](MONITORING.md)): `SENTRY_DSN` sends server errors to Sentry. `CRON_HEARTBEAT_URL` is pinged after each successful cleanup, so a monitor can alert when it stops.

**Speed**: `PUBLIC_CACHE_SEC` is how long the public job list and counters are kept in each server instance's memory (default 30 in production, 0 elsewhere, at most 300). Only public data is cached. A person's own data (profile, applications, dashboards) and the admin console are always read fresh, and HR contact details are added per request, never stored in the cache. A job posted or edited shows up for everyone within this time, or at once on the instance that handled the change.

**Public contact details** (shown in the page footer and the legal pages): `NEXT_PUBLIC_GRIEVANCE_OFFICER_NAME`, `NEXT_PUBLIC_GRIEVANCE_EMAIL`, `NEXT_PUBLIC_HELPLINE`, `NEXT_PUBLIC_COMPANY_ADDRESS`. These are baked in at build time, so redeploy after changing them. The older `VITE_` versions of the same names (for example `VITE_GRIEVANCE_EMAIL`) are still read when the `NEXT_PUBLIC_` one is not set, so an existing deployment keeps working. Since the move to Next.js these were silently ignored until Phase 7, so if you set them earlier, check the footer after your next deploy.

**Pilot switches (for a closed trial only)**: `OTP_DEMO_MODE=true` with `OTP_DEMO_ALLOWLIST=numbers` shows the login code on screen for those numbers. `PAYMENTS_DEMO_MODE=true` gives credits without payment. Remove both before real users or real money.

**HRSHRAM (`hrms.shramkart.com`) settings**

| Setting | What to put | Notes |
| --- | --- | --- |
| `HRMS_HOST` | `hrms.shramkart.com` (default) | Subdomain host routed by `proxy.ts` to `/hrms` and `/api/hrms/*` |
| `NEXT_PUBLIC_HRMS_ORIGIN` | `https://hrms.shramkart.com` (optional) | Target origin for the 1-click Shramkart Employer Portal → HRSHRAM SSO redirect |
| `HRMS_DATABASE_URL` | Pooled PostgreSQL URL (optional; defaults to `DATABASE_URL`) | Connection string used by `withTenantDb` (`SET LOCAL ROLE hrshram_app_user`) |
| `HRMS_KMS_KEY_ARN` | Cloud KMS Key ARN / identifier for production envelope encryption | Wraps per-tenant 256-bit DEKs and blind-index keys (`HRMS_LOCAL_KEK_HEX` is forbidden in `NODE_ENV=production`) |
| `HRMS_LOCAL_KEK_HEX` | 64-character hex string (local/dev only) | Optional local development KEK override; rejected in production |
| `HRMS_SESSION_PEPPER` | 32+ random characters (optional; falls back to `SESSION_SECRET`) | Server-side pepper for HMAC-SHA256 hashing of `hrshram_sid` session tokens, SSO codes, and biometric device keys |
| `HRMS_STORAGE_BUCKET` | Private object storage bucket name (optional) | Bucket for encrypted gate selfies and archived statutory filings |

**Optional**: `AUTO_MIGRATE=false` if you prefer to run `npm run db:migrate` yourself. `OTP_ECHO=false` hides codes in development.

## Keeping it smooth

- **Database:** use a pooled connection string on Vercel (Neon's "pooled connection"). Migrations `001`–`006` automatically create both the marketplace `public` schema and the isolated `hrms` schema with `ENABLE + FORCE ROW LEVEL SECURITY` and the `hrshram_app_user` (`NOSUPERUSER NOBYPASSRLS`) role. Turn on Neon's point-in-time restore. Check storage monthly.
- **Region:** keep Vercel (`sin1` is set) and Neon in the same region (Singapore) to keep requests fast.
- **Health check:** `GET /api/health` returns `{"ok":true}` when the database answers. Point a free uptime monitor (UptimeRobot) at it.
- **Logs:** production writes one JSON line per API call (method, path, status, milliseconds). No phone numbers, PANs, bank accounts, or bodies. Read them in Vercel → Logs.
- **Secrets:** change `SESSION_SECRET` / `HRMS_SESSION_PEPPER` only when you want everyone logged out. Rotate tenant envelope encryption keys from `/hrms/settings` (`Rotate Tenant DEK Envelope Key`).
- **After every deploy:** open `/api/health`, sign in at `/admin`, and verify `/hrms`.
- **Backups:** Neon keeps history. Also export the marketplace audit log (`/admin`) and verify the tamper-evident SHA-256 hash chain in `/hrms/settings` monthly.
