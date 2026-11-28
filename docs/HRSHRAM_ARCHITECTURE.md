# HRSHRAM Engineering Architecture & Security Reference (`hrms.shramkart.com`)

HRSHRAM is the multi-tenant industrial HRMS, attendance, CLRA contractor compliance, and 2026 Indian Labour Code payroll platform integrated into the Shramkart codebase.

## 1. Five-Layer Defense-in-Depth Multi-Tenant Isolation

1. **Layer 1 — Edge & Subdomain Isolation (`proxy.ts`):**
   - Requests to `hrms.shramkart.com` are restricted exclusively to `/hrms/*` and `/api/hrms/*`. Marketplace routes (`/jobs`, `/employers`, `/admin`, `/api/admin/*`, `/api/jobs/*`) return `404` at the edge on the HRSHRAM host.
   - Requests to strict `shramkart.com` / `www.shramkart.com` hosts block `/hrms/*` and `/api/hrms/*` with `404`.
   - Every response on HRSHRAM carries `Cache-Control: no-store, private` and `X-Robots-Tag: noindex, nofollow`.

2. **Layer 2 — Host-Only Session Cookie & 30-Second Single-Use SSO Bridge (`server/hrms/auth.ts`):**
   - HRSHRAM uses a dedicated host-only cookie `hrshram_sid` (`HttpOnly; SameSite=Lax; Path=/`, `Secure` in production, no wildcard `Domain=.shramkart.com`), completely isolated from Shramkart's `hj_session` and `/admin`'s `hj_admin`.
   - Session tokens are 32-byte random values hashed with HMAC-SHA256 (`HRMS_SESSION_PEPPER` / `SESSION_SECRET`) and verified in constant time (`crypto.timingSafeEqual`).
   - Verified Shramkart employers launch HRSHRAM in 1 click via `POST /api/employer/hrms-sso`, which mints a 30-second single-use SHA-256 hashed exchange code stored in `hrms.sso_exchange_codes` and consumed atomically by `GET /api/hrms/sso/exchange`.

3. **Layer 3 — 5-Role RBAC & Plant/Site Scoping (`server/hrms/auth.ts` & `server/hrms/handlers.ts`):**
   - Roles: `COMPANY_OWNER`, `HR_PAYROLL_ADMIN`, `PLANT_MANAGER`, `SUPERVISOR`, `EMPLOYEE`.
   - `PLANT_MANAGER` and `SUPERVISOR` are restricted to their `assigned_site_ids`.
   - **Zero-Leakage Supervisor Rule:** `SUPERVISOR` is strictly denied (`403 Forbidden`) across all payroll runs, salary figures, advances, statutory filings, and PII decryption routes.

4. **Layer 4 — PostgreSQL `ENABLE + FORCE ROW LEVEL SECURITY` (`server/hrms/db.ts` & `003`..`006` migrations):**
   - All 16 `hrms.*` tables (`tenants`, `sites`, `tenant_memberships`, `sessions`, `sso_exchange_codes`, `shifts`, `employees`, `attendance_logs`, `leave_ledger`, `salary_advances`, `payroll_runs`, `salary_slips`, `contractors`, `contractor_invoices`, `audit_logs`, `subscription_usage_meters`, `biometric_devices`) have `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
   - `withTenantDb(tenantId, fn)` validates the UUID, opens a transaction, executes `SET LOCAL ROLE hrshram_app_user` (`NOSUPERUSER NOBYPASSRLS`), and sets transaction-local `SELECT set_config('app.current_tenant_id', $1, true)`.
   - If `app.current_tenant_id` is unset or empty, RLS policies fail closed and return zero rows.

5. **Layer 5 — Envelope Encryption, Blind Indexes, UIDAI Aadhaar Rule & Hash Chains (`server/hrms/crypto.ts`):**
   - Each tenant has its own 256-bit Data Encryption Key (`encrypted_dek`) and blind-index key (`blind_index_salt_encrypted`) wrapped by the KMS KEK (`LocalEnvKmsProvider` / `HRMS_KMS_KEY_ARN`).
   - Sensitive columns (`pan_encrypted`, `bank_account_encrypted`, `totp_secret_encrypted`) use AES-256-GCM in packed binary format (`[0x01 | 12B IV | 16B AuthTag | Ciphertext]`) bound to Additional Authenticated Data (`<tenantId>:<table>:<column>:<rowId>`). Swapping ciphertext across tenants, tables, columns, or rows fails GCM tag authentication.
   - Duplicate PAN/bank account detection uses tenant-salted HMAC-SHA256 blind indexes (`pan_blind_idx`, `bank_account_blind_idx`).
   - Per UIDAI Compliance Decision D1, full 12-digit Aadhaar numbers are never stored—only `aadhaar_last4` (`CHAR(4)`) and `aadhaar_verified` (`BOOLEAN`).
   - `hrms.audit_logs`, `hrms.payroll_runs`, and `hrms.salary_slips` maintain a canonical SHA-256 hash chain (`prev_hash` → `entry_hash` / `run_hash` / `record_hash`). PostgreSQL triggers and `REVOKE UPDATE, DELETE ON hrms.audit_logs FROM hrshram_app_user` enforce append-only immutability.

## 2. 2026 Indian Labour Code Payroll & Statutory Engine (`server/hrms/payroll-engine.ts`)

- **Zero Floating-Point Money:** 100% of wages, earnings, deductions, advances, and statutory contributions are stored and computed in integer paise (`BIGINT`, ₹1 = 100 paise).
- **Code on Wages 2019 (Section 2(y)) 50% Basic Wage Floor:** If `Basic + DA < 50%` of regular gross earnings (`Basic + DA + HRA + Special Allowance`), the excess allowance is added back to Deemed Basic Wages for statutory calculations and flagged (`fifty_percent_wage_warn = true`).
- **OSH Code 2020 (Section 27) 2x Overtime & Fraction Rounding:** Daily overtime minutes are rounded (`<15m → 0m`, `15..30m → 30m`, `>30m → 60m`) and paid at **2x** the ordinary hourly rate. Quarterly overtime is tracked against state caps (Maharashtra 115 hrs, Gujarat/Karnataka/Tamil Nadu 125 hrs, Telangana 144 hrs).
- **Code on Wages (Section 18) 50% Maximum Deduction Ceiling:** Total monthly deductions cannot exceed 50% of gross wages; excess advance recoveries automatically clamp and carry forward (`carry_forward_advance_paise`).
- **Statutory Ceilings & Multi-State Slabs (`server/hrms/statutory-exports.ts`):**
  - **EPFO ECR v2 (`#~#` 11-column format):** Employee 12%, Employer EPS 8.33% + EPF 3.67% capped at ₹25,000/month (`2,500,000` paise).
  - **ESIC Monthly Return CSV:** Employee 0.75% (`ceil`), Employer 3.25% (`round`) up to ₹21,000/month (`2,100,000` paise).
  - **State PT & LWF (`MH`, `GJ`, `KA`, `TN`, `TS`):** Includes Maharashtra February ₹300 PT exception and state LWF contribution months.
  - **Form VIII Overtime Register CSV, Tally Prime XML `<ENVELOPE>` Journal Voucher, Bulk NEFT CSV, and Bilingual (EN/HI) QR-Verified PDF Payslips (`server/hrms/pdf-payslip.ts`).**
