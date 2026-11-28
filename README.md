<p align="center"><img src="public/logo.svg" alt="Shramkart: Direct Hands for Indian Industry" width="180"></p>

# Shramkart — Direct Hands for Indian Industry

A two-way marketplace for blue and grey-collar manufacturing work in India. Verified factories and ITI / semi-skilled workers find each other directly. No contractor cut. Free for workers. Factories pay for talent-directory credits.

## What works today

| Area | Status |
| --- | --- |
| Worker and factory sign-up with a 6-digit login code | Works. Codes go out over WhatsApp once you connect the Meta WhatsApp Cloud API (see `docs/DEPLOY.md`). No SMS provider is built. |
| Factory verification | A staff member checks the GSTIN on the official GST portal and approves it in the staff console (`/admin`, password + authenticator app). The server checks the GSTIN format and checksum. |
| Jobs, applications, shortlist, interview, offer, accept, joined | Works and is covered by API tests and a browser test. Joining needs both the worker and the factory. |
| Talent directory | Verified factories only. Phone numbers are masked until the worker applies or the factory spends a credit. |
| Credits and invoices | Server-owned prices. Razorpay Checkout, signature check and webhook are written but not yet tried against a live Razorpay account. |
| DPDP | Versioned consent, nominee, data export, erasure, grievance, audit log. Needs a lawyer to review the wording. |
| Staff console | Verification queue, fee-complaint handling with pause and resume, worker funnel counts. |
| **HRSHRAM (`hrms.shramkart.com`)** | Multi-tenant industrial HRMS & 2026 Indian Labour Code payroll module (`app/(hrms)/hrms/**`, `server/hrms/**`). Includes 1-click 30-second SHA-256 SSO bridge from Shramkart Employer Portal, PostgreSQL `ENABLE + FORCE ROW LEVEL SECURITY` as `hrshram_app_user`, per-tenant AES-256-GCM envelope encryption with blind indexes, 5-role RBAC (`COMPANY_OWNER`, `HR_PAYROLL_ADMIN`, `PLANT_MANAGER`, `SUPERVISOR`, `EMPLOYEE`), integer-paise payroll engine (50% Code on Wages floor, 2x OSH overtime rounding & quarterly caps, EPF ₹25,000 cap, ESIC ₹21,000 cutoff, multi-state PT/LWF, Form VIII OT Register, Tally Prime XML, bilingual QR-verified PDF payslips), offline-first Daylight Factory Gate Kiosk (`/hrms/kiosk`), and Worker ESS Passbook (`/hrms/ess`). |
| Not built yet | Skill video upload and storage, pay-per-hire billing, SMS, real NCVT / DigiLocker lookups, native-language review. |

## How it is built

- **Front end:** React 19, Next.js App Router, and Tailwind.
  - **Shramkart Marketplace (`shramkart.com`):** `/`, `/about`, `/jobs`, `/jobs/[id]`, `/employers`, `/employers/talent`, `/employers/dashboard`, `/me` (with `/me/applications`, `/me/id-card`, `/me/profile`), `/login`, `/privacy`, `/terms`, and the staff console at `/admin`. One shared layout (`app/(public)/layout.tsx`) provides the header, bottom bar, footer, dialogs, toast and analytics, and one data provider (`src/shell/AppProvider.tsx`) holds what the server sent.
  - **HRSHRAM Industrial HRMS (`hrms.shramkart.com` / `/hrms`):** Dual-surface adaptive industrial UI under `app/(hrms)/hrms/**` and `src/hrms/**`:
    - **Surface A (Dark Command Center):** `/hrms` (Overview), `/hrms/employees` (Workforce & AES-256-GCM PII Vault), `/hrms/attendance` (Muster Roll & OSH Quarterly OT Cap Bars), `/hrms/shifts` (Multi-Site GPS Geofence Picker & Shifts), `/hrms/payroll` (Maker-Checker 2FA Payroll Run Wizard, Advances & 2026 Statutory Exports), `/hrms/contractors` (CLRA 3-Way Contractor Invoice Reconciliation), `/hrms/settings` (KMS Envelope Key Rotation, SaaS Seat Metering with 15% Shramkart Bundle Discount, and Append-Only SHA-256 Audit Vault).
    - **Surface B (Daylight High-Glare Factory Floor & Worker ESS):** `/hrms/kiosk` (Offline-capable QR/Selfie/GPS Gate Kiosk with OSH overtime rounding preview & Web Speech TTS) and `/hrms/ess` (Multilingual EN/HI/GU/MR Worker Self-Service Passbook, Bilingual PDF Payslip Download & Public QR Verification).
- **Back end:** Next.js route handlers and PostgreSQL (`server/` and `server/hrms/`). Every endpoint is a file under `app/api/**/route.ts` wrapped in `nativeRoute` (`server/next/native.ts`). Every input is checked with zod or strict schema validators.
- **Five-Layer Defense-in-Depth Security (Marketplace + HRSHRAM):**
  1. **Edge & Host Isolation (`proxy.ts`):** Separates `hrms.shramkart.com` from `shramkart.com`, blocks cross-site writes, and sets strict Content Security Policy and `Cache-Control: no-store, private` on HRMS/Admin routes.
  2. **Host-Only Session Cookies & 30-Second SSO Bridge:** Marketplace uses `hj_session`, Staff Console uses `hj_admin`, and HRSHRAM uses host-only `hrshram_sid` (`HttpOnly; SameSite=Lax; Path=/`, no wildcard domain). Shramkart employers launch HRSHRAM via a 30-second single-use SHA-256 hashed exchange code (`POST /api/employer/hrms-sso` → `GET /api/hrms/sso/exchange`).
  3. **5-Role RBAC & Site Scoping:** `SUPERVISOR` is hard-blocked (`403`) from all payroll, salary, statutory export, and PII decryption endpoints.
  4. **PostgreSQL `ENABLE + FORCE ROW LEVEL SECURITY`:** All 16 `hrms.*` tables enforce RLS under dedicated role `hrshram_app_user` (`NOSUPERUSER NOBYPASSRLS`) via transaction-local `set_config('app.current_tenant_id', $1, true)` inside `withTenantDb(tenantId, fn)`.
  5. **Envelope Encryption & Hash Chains:** Per-tenant 256-bit DEKs wrapped via KMS KEK with strict AAD binding (`<tenantId>:<table>:<column>:<rowId>`), tenant-salted HMAC-SHA256 blind indexes (`pan_blind_idx`, `bank_account_blind_idx`), UIDAI-compliant last-4 Aadhaar masking, and SHA-256 hash chaining (`prev_hash` → `record_hash` / `entry_hash`) with database triggers blocking `UPDATE`/`DELETE` on `hrms.audit_logs` and locked `hrms.salary_slips`.
- **Hosting:** one Vercel deployment. Next.js builds and serves everything (there is no separate front-end build, and no Express). Unknown `/api` paths answer a JSON 404 from `app/api/[...path]/route.ts`.

Brand files are in `public/`: `logo.svg` (full badge with tagline), `icon.svg` (badge without the tagline, used in the app and as the favicon), and the PNG, ICO and maskable versions for browsers, phones and installed web apps.

Folder map: `app/` (Next.js public pages, `/admin` staff console, `/hrms` industrial HRMS, and `/api` route handlers), `proxy.ts` (subdomain isolation, page security headers, and cross-site write guard), `instrumentation.ts` (error reporting), `server/` (marketplace handlers, services, auth, and `server/hrms/` multi-tenant HRMS engine), `src/` (marketplace UI components and `src/hrms/` dual-surface HRMS components & offline punch queue), `server/migrations/` (`001_init.sql`..`006_hrms_enterprise_scale.sql`), `tests/` (26 Vitest API, RLS, crypto, payroll, statutory, and security suites), `e2e/` (Playwright browser tests), `scripts/` (migrate, create admin, local Postgres, lint, smoke test), `docs/` (guides and architecture reference).

## Run it on your computer

```bash
npm install
npm run db:local          # starts a throwaway PostgreSQL on port 54329 (leave it running)
cp .env.example .env      # then set DATABASE_URL=postgres://hj:hj@localhost:54329/hellojobs_test
                          # and SESSION_SECRET to any 32+ characters, ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD for your first admin
npm run dev               # Next.js pages and API on http://localhost:3000 (HRSHRAM at http://localhost:3000/hrms)
```

In development the login code is shown on screen. In production it is never shown (see `docs/DEPLOY.md` for the pilot switch).

## Checks

```bash
npm run lint                         # TypeScript (strict) + Biome; warnings may not increase
npm run build                        # Next.js production build
TEST_DATABASE_URL=postgres://... npm test        # 26 test files / 201 tests (Marketplace + HRSHRAM RLS, Crypto, Payroll & Statutory gates)
npx playwright install chromium && npm run e2e   # full browser journey
```

CI (`.github/workflows/ci.yml`) runs all of these on every pull request, plus a smoke test of the production build (`npm run preview:check`). See `docs/HRSHRAM_ARCHITECTURE.md` for full details on the HRSHRAM multi-tenant HRMS & payroll subsystem.

## Go live

Follow `docs/DEPLOY.md`. It is written for someone using only a web browser.
