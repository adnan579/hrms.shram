-- Phase 1 (WP 1.1–1.4): HRSHRAM Multi-Tenant Core Schema, 100% FORCE RLS, Immutability Triggers & SECURITY DEFINER Bootstrap Functions

CREATE SCHEMA IF NOT EXISTS hrms;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hrshram_app_user') THEN
    CREATE ROLE hrshram_app_user LOGIN PASSWORD 'hrshram_app_pw' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSE
    ALTER ROLE hrshram_app_user NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  EXECUTE format('GRANT hrshram_app_user TO %I', current_user);
END
$$;

GRANT USAGE ON SCHEMA hrms TO hrshram_app_user;

-- Fail-closed tenant context reader: returns NULL when app.current_tenant_id is unset or empty.
CREATE OR REPLACE FUNCTION hrms.current_tenant_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN NULLIF(current_setting('app.current_tenant_id', true), '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    ELSE NULL
  END;
$$;

GRANT EXECUTE ON FUNCTION hrms.current_tenant_id() TO hrshram_app_user;

-- 1. Tenants
CREATE TABLE hrms.tenants (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     uuid NOT NULL GENERATED ALWAYS AS (id) STORED,
  slug                          text NOT NULL UNIQUE,
  company_name                  text NOT NULL,
  gstin                         text,
  epfo_establishment_id         text,
  esic_employer_code            text,
  lin_number                    text,
  primary_state_code            text NOT NULL DEFAULT 'MH',
  state_code                    text NOT NULL DEFAULT 'MH',
  shramkart_employer_id         text UNIQUE,
  plan_tier                     text NOT NULL DEFAULT 'FREE_MICRO' CHECK (plan_tier IN ('FREE_MICRO', 'STARTER', 'GROWTH', 'ENTERPRISE')),
  included_seats                int  NOT NULL DEFAULT 10 CHECK (included_seats > 0),
  seat_limit                    int  NOT NULL DEFAULT 10 CHECK (seat_limit > 0),
  subscription_status           text NOT NULL DEFAULT 'TRIALING' CHECK (subscription_status IN ('TRIALING', 'ACTIVE', 'PAST_DUE', 'HALTED', 'CANCELLED')),
  shramkart_bundle_discount_pct int  NOT NULL DEFAULT 0 CHECK (shramkart_bundle_discount_pct BETWEEN 0 AND 100),
  trial_ends_at                 timestamptz,
  encrypted_dek                 bytea NOT NULL,
  blind_index_salt_encrypted    bytea NOT NULL,
  kms_key_version               int  NOT NULL DEFAULT 1,
  kms_key_id                    text NOT NULL DEFAULT 'local-dev-kek-v1',
  byok_kms_key_arn              text,
  byok_key_revoked              boolean NOT NULL DEFAULT false,
  created_at                    timestamptz NOT NULL DEFAULT now(),
  updated_at                    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_tenants_tenant_id_idx ON hrms.tenants (tenant_id);

-- 2. Tenant Memberships (5-role RBAC)
CREATE TABLE hrms.tenant_memberships (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  phone                  text NOT NULL,
  email                  text,
  full_name              text NOT NULL,
  role                   text NOT NULL CHECK (role IN ('COMPANY_OWNER', 'HR_PAYROLL_ADMIN', 'PLANT_MANAGER', 'SUPERVISOR', 'EMPLOYEE')),
  password_hash          text,
  totp_secret_encrypted  bytea,
  totp_enabled           boolean NOT NULL DEFAULT false,
  last_totp_verified_at  timestamptz,
  assigned_site_ids      uuid[] NOT NULL DEFAULT '{}',
  employee_id            uuid,
  is_active              boolean NOT NULL DEFAULT true,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, phone)
);
CREATE INDEX hrms_memberships_tenant_role_idx ON hrms.tenant_memberships (tenant_id, role);

-- 3. Host-Only Sessions
CREATE TABLE hrms.sessions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  membership_id          uuid NOT NULL REFERENCES hrms.tenant_memberships(id) ON DELETE CASCADE,
  token_hash             bytea NOT NULL UNIQUE,
  totp_verified_at       timestamptz,
  ip_address             text,
  user_agent             text,
  expires_at             timestamptz NOT NULL,
  revoked_at             timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_sessions_tenant_member_idx ON hrms.sessions (tenant_id, membership_id);

-- 4. 30-Second Single-Use Cross-Domain SSO Exchange Codes
CREATE TABLE hrms.sso_exchange_codes (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  membership_id          uuid NOT NULL REFERENCES hrms.tenant_memberships(id) ON DELETE CASCADE,
  code_hash              bytea NOT NULL UNIQUE,
  shramkart_employer_id  text NOT NULL,
  expires_at             timestamptz NOT NULL,
  consumed_at            timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_sso_codes_tenant_expires_idx ON hrms.sso_exchange_codes (tenant_id, expires_at);

-- 5. Factory Sites & Geofences
CREATE TABLE hrms.sites (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  site_code              text NOT NULL,
  name                   text NOT NULL,
  state_code             text NOT NULL DEFAULT 'MH',
  city                   text NOT NULL DEFAULT 'Pune',
  address                text,
  geofence_lat           double precision NOT NULL DEFAULT 18.7605,
  geofence_lng           double precision NOT NULL DEFAULT 73.8636,
  geofence_radius_meters int  NOT NULL DEFAULT 200 CHECK (geofence_radius_meters BETWEEN 25 AND 5000),
  qr_rotating_secret     text,
  kiosk_pin_hash         text,
  is_active              boolean NOT NULL DEFAULT true,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, site_code)
);
CREATE INDEX hrms_sites_tenant_state_idx ON hrms.sites (tenant_id, state_code);

-- 6. Shift Templates & Rotational Rules
CREATE TABLE hrms.shifts (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  site_id                  uuid REFERENCES hrms.sites(id) ON DELETE RESTRICT,
  shift_code               text NOT NULL,
  name                     text NOT NULL,
  start_time               text NOT NULL,
  end_time                 text NOT NULL,
  grace_late_mins          int  NOT NULL DEFAULT 15 CHECK (grace_late_mins >= 0),
  grace_early_leave_mins   int  NOT NULL DEFAULT 15 CHECK (grace_early_leave_mins >= 0),
  half_day_min_hours       numeric(4,2) NOT NULL DEFAULT 4.0,
  full_day_min_hours       numeric(4,2) NOT NULL DEFAULT 8.0,
  ot_starts_after_hours    numeric(4,2) NOT NULL DEFAULT 8.5,
  night_allowance_paise    bigint NOT NULL DEFAULT 0 CHECK (night_allowance_paise >= 0),
  is_night_shift           boolean NOT NULL DEFAULT false,
  created_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, shift_code)
);
CREATE INDEX hrms_shifts_tenant_site_idx ON hrms.shifts (tenant_id, site_id);

-- 7. Employees Master (Integer Paise & Packed AES-256-GCM BYTEA PII + Blind Indexes, Masked Last-4 Aadhaar Only per UIDAI D1)
CREATE TABLE hrms.employees (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  site_id                  uuid REFERENCES hrms.sites(id) ON DELETE RESTRICT,
  shift_id                 uuid REFERENCES hrms.shifts(id) ON DELETE RESTRICT,
  contractor_id            uuid,
  shramkart_worker_id      text,
  shramkart_offer_id       text,
  employee_code            text NOT NULL,
  full_name                text NOT NULL,
  phone                    text NOT NULL,
  trade                    text NOT NULL,
  skill_grade              text NOT NULL DEFAULT 'SKILLED',
  joining_date             date NOT NULL DEFAULT CURRENT_DATE,
  employment_type          text NOT NULL DEFAULT 'PERMANENT' CHECK (employment_type IN ('PERMANENT', 'CONTRACT', 'DAILY_WAGE', 'PIECE_RATE')),
  status                   text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'EXITED')),
  basic_paise              bigint NOT NULL DEFAULT 0 CHECK (basic_paise >= 0),
  da_paise                 bigint NOT NULL DEFAULT 0 CHECK (da_paise >= 0),
  hra_paise                bigint NOT NULL DEFAULT 0 CHECK (hra_paise >= 0),
  special_allowance_paise  bigint NOT NULL DEFAULT 0 CHECK (special_allowance_paise >= 0),
  pf_applicable            boolean NOT NULL DEFAULT true,
  esic_applicable          boolean NOT NULL DEFAULT true,
  pt_applicable            boolean NOT NULL DEFAULT true,
  uan                      text,
  esic_ip_number           text,
  aadhaar_last4            text CHECK (aadhaar_last4 IS NULL OR aadhaar_last4 ~ '^[0-9]{4}$'),
  aadhaar_kyc_verified     boolean NOT NULL DEFAULT false,
  pan_encrypted            bytea,
  pan_blind_idx            bytea,
  bank_account_encrypted   bytea,
  bank_account_blind_idx   bytea,
  bank_ifsc                text,
  dpdp_consent_at          timestamptz NOT NULL DEFAULT now(),
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_code)
);
CREATE INDEX hrms_employees_tenant_status_idx ON hrms.employees (tenant_id, status, site_id);
CREATE UNIQUE INDEX hrms_employees_tenant_pan_blind_idx ON hrms.employees (tenant_id, pan_blind_idx) WHERE pan_blind_idx IS NOT NULL;

-- 8. Attendance Logs (Offline Idempotency & Geofence Validation)
CREATE TABLE hrms.attendance_logs (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  employee_id                uuid NOT NULL REFERENCES hrms.employees(id) ON DELETE RESTRICT,
  site_id                    uuid REFERENCES hrms.sites(id) ON DELETE RESTRICT,
  shift_id                   uuid REFERENCES hrms.shifts(id) ON DELETE RESTRICT,
  attendance_date            date NOT NULL,
  punch_in_at                timestamptz NOT NULL DEFAULT now(),
  punch_out_at               timestamptz,
  punch_source               text NOT NULL DEFAULT 'QR_KIOSK',
  punch_in_lat               double precision,
  punch_in_lng               double precision,
  geofence_distance_meters   int,
  geofence_valid             boolean NOT NULL DEFAULT true,
  selfie_storage_key         text,
  client_offline_id          text,
  status                     text NOT NULL DEFAULT 'PRESENT',
  regular_minutes            int  NOT NULL DEFAULT 480 CHECK (regular_minutes >= 0),
  overtime_minutes           int  NOT NULL DEFAULT 0 CHECK (overtime_minutes >= 0),
  supervisor_approved        boolean NOT NULL DEFAULT false,
  approved_by_membership_id  uuid REFERENCES hrms.tenant_memberships(id),
  approved_at                timestamptz,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id, attendance_date)
);
CREATE INDEX hrms_attendance_tenant_date_idx ON hrms.attendance_logs (tenant_id, attendance_date);

-- 9. Advances / Kharchi Ledger
CREATE TABLE hrms.advances_ledger (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  employee_id                uuid NOT NULL REFERENCES hrms.employees(id) ON DELETE RESTRICT,
  tx_type                    text NOT NULL DEFAULT 'DISBURSEMENT',
  amount_paise               bigint NOT NULL CHECK (amount_paise >= 0),
  running_balance_paise      bigint NOT NULL CHECK (running_balance_paise >= 0),
  recovery_installment_paise bigint NOT NULL DEFAULT 0 CHECK (recovery_installment_paise >= 0),
  notes                      text,
  created_by_membership_id   uuid REFERENCES hrms.tenant_memberships(id),
  prev_hash                  text NOT NULL DEFAULT 'GENESIS',
  record_hash                text NOT NULL,
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_advances_tenant_emp_idx ON hrms.advances_ledger (tenant_id, employee_id, created_at DESC);

-- 10. Monthly Payroll Runs
CREATE TABLE hrms.payroll_runs (
  id                                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                          uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  site_id                            uuid REFERENCES hrms.sites(id) ON DELETE RESTRICT,
  period_year                        int  NOT NULL DEFAULT 2026,
  period_month                       int  NOT NULL DEFAULT 4,
  status                             text NOT NULL DEFAULT 'CALCULATED' CHECK (status IN ('DRAFT', 'CALCULATED', 'LOCKED', 'FINALIZED')),
  employee_count                     int  NOT NULL DEFAULT 0 CHECK (employee_count >= 0),
  total_gross_paise                  bigint NOT NULL DEFAULT 0 CHECK (total_gross_paise >= 0),
  total_deductions_paise             bigint NOT NULL DEFAULT 0 CHECK (total_deductions_paise >= 0),
  total_net_pay_paise                bigint NOT NULL DEFAULT 0 CHECK (total_net_pay_paise >= 0),
  total_employer_contributions_paise bigint NOT NULL DEFAULT 0 CHECK (total_employer_contributions_paise >= 0),
  statutory_rule_version             text NOT NULL DEFAULT '2026.1',
  calculated_by_membership_id        uuid REFERENCES hrms.tenant_memberships(id),
  approved_by_membership_id          uuid REFERENCES hrms.tenant_memberships(id),
  prev_hash                          text NOT NULL DEFAULT 'GENESIS',
  run_hash                           text NOT NULL,
  locked_at                          timestamptz,
  created_at                         timestamptz NOT NULL DEFAULT now(),
  updated_at                         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_payroll_runs_tenant_period_idx ON hrms.payroll_runs (tenant_id, period_year DESC, period_month DESC);

-- 11. Immutable Hash-Chained Salary Slips
CREATE TABLE hrms.salary_slips (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  payroll_run_id               uuid NOT NULL REFERENCES hrms.payroll_runs(id) ON DELETE RESTRICT,
  employee_id                  uuid NOT NULL REFERENCES hrms.employees(id) ON DELETE RESTRICT,
  period_year                  int  NOT NULL DEFAULT 2026,
  period_month                 int  NOT NULL DEFAULT 4,
  days_in_month                int  NOT NULL DEFAULT 26,
  payable_days                 numeric(5,2) NOT NULL DEFAULT 26,
  overtime_minutes             int  NOT NULL DEFAULT 0 CHECK (overtime_minutes >= 0),
  basic_earned_paise           bigint NOT NULL DEFAULT 0 CHECK (basic_earned_paise >= 0),
  da_earned_paise              bigint NOT NULL DEFAULT 0 CHECK (da_earned_paise >= 0),
  hra_earned_paise             bigint NOT NULL DEFAULT 0 CHECK (hra_earned_paise >= 0),
  special_allowance_paise      bigint NOT NULL DEFAULT 0 CHECK (special_allowance_paise >= 0),
  overtime_pay_paise           bigint NOT NULL DEFAULT 0 CHECK (overtime_pay_paise >= 0),
  night_allowance_paise        bigint NOT NULL DEFAULT 0 CHECK (night_allowance_paise >= 0),
  gross_earnings_paise         bigint NOT NULL DEFAULT 0 CHECK (gross_earnings_paise >= 0),
  epf_wages_capped_paise       bigint NOT NULL DEFAULT 0 CHECK (epf_wages_capped_paise >= 0),
  epf_employee_paise           bigint NOT NULL DEFAULT 0 CHECK (epf_employee_paise >= 0),
  epf_employer_paise           bigint NOT NULL DEFAULT 0 CHECK (epf_employer_paise >= 0),
  eps_employer_paise           bigint NOT NULL DEFAULT 0 CHECK (eps_employer_paise >= 0),
  esic_employee_paise          bigint NOT NULL DEFAULT 0 CHECK (esic_employee_paise >= 0),
  esic_employer_paise          bigint NOT NULL DEFAULT 0 CHECK (esic_employer_paise >= 0),
  pt_paise                     bigint NOT NULL DEFAULT 0 CHECK (pt_paise >= 0),
  lwf_employee_paise           bigint NOT NULL DEFAULT 0 CHECK (lwf_employee_paise >= 0),
  lwf_employer_paise           bigint NOT NULL DEFAULT 0 CHECK (lwf_employer_paise >= 0),
  tds_paise                    bigint NOT NULL DEFAULT 0 CHECK (tds_paise >= 0),
  advance_recovery_paise       bigint NOT NULL DEFAULT 0 CHECK (advance_recovery_paise >= 0),
  carry_forward_advance_paise  bigint NOT NULL DEFAULT 0 CHECK (carry_forward_advance_paise >= 0),
  total_deductions_paise       bigint NOT NULL DEFAULT 0 CHECK (total_deductions_paise >= 0),
  net_pay_paise                bigint NOT NULL DEFAULT 0 CHECK (net_pay_paise >= 0),
  fifty_percent_wage_warn      boolean NOT NULL DEFAULT false,
  deduction_cap_clamped        boolean NOT NULL DEFAULT false,
  qr_verification_code         text NOT NULL UNIQUE,
  prev_hash                    text NOT NULL DEFAULT 'GENESIS',
  record_hash                  text NOT NULL,
  is_locked                    boolean NOT NULL DEFAULT false,
  pdf_storage_key              text,
  payout_utr                   text,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, payroll_run_id, employee_id)
);
CREATE INDEX hrms_salary_slips_tenant_emp_idx ON hrms.salary_slips (tenant_id, employee_id, period_year DESC, period_month DESC);

-- 12. Append-Only Hash-Chained Audit Logs
CREATE TABLE hrms.audit_logs (
  id                     bigserial PRIMARY KEY,
  tenant_id              uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  actor_membership_id    uuid,
  actor_role             text NOT NULL,
  action                 text NOT NULL,
  target_type            text NOT NULL,
  target_id              text,
  metadata               jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address             text,
  user_agent             text,
  prev_hash              text NOT NULL,
  entry_hash             text NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_audit_logs_tenant_created_idx ON hrms.audit_logs (tenant_id, id DESC);

-- Immutability Trigger on hrms.salary_slips (blocks any financial/hash edit or delete once is_locked = true)
CREATE OR REPLACE FUNCTION hrms.enforce_locked_salary_slip_immutability()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_locked THEN
      RAISE EXCEPTION 'Locked salary slips are immutable and cannot be deleted.';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.is_locked THEN
    IF NEW.net_pay_paise IS DISTINCT FROM OLD.net_pay_paise
       OR NEW.gross_earnings_paise IS DISTINCT FROM OLD.gross_earnings_paise
       OR NEW.total_deductions_paise IS DISTINCT FROM OLD.total_deductions_paise
       OR NEW.record_hash IS DISTINCT FROM OLD.record_hash
       OR NEW.prev_hash IS DISTINCT FROM OLD.prev_hash
       OR NEW.is_locked IS DISTINCT FROM OLD.is_locked
       OR (OLD.pdf_storage_key IS NOT NULL AND NEW.pdf_storage_key IS DISTINCT FROM OLD.pdf_storage_key)
    THEN
      RAISE EXCEPTION 'Locked salary slip fields and hash chain are immutable.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_salary_slips_immutability
BEFORE UPDATE OR DELETE ON hrms.salary_slips
FOR EACH ROW EXECUTE FUNCTION hrms.enforce_locked_salary_slip_immutability();

-- Append-Only Trigger on hrms.audit_logs
CREATE OR REPLACE FUNCTION hrms.enforce_append_only_audit_logs()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'hrms.audit_logs is strictly append-only; UPDATE and DELETE are forbidden.';
END;
$$;

CREATE TRIGGER trg_audit_logs_append_only
BEFORE UPDATE OR DELETE ON hrms.audit_logs
FOR EACH ROW EXECUTE FUNCTION hrms.enforce_append_only_audit_logs();

-- ENABLE + FORCE ROW LEVEL SECURITY across all 12 Phase 1 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'tenants',
    'tenant_memberships',
    'sessions',
    'sso_exchange_codes',
    'sites',
    'shifts',
    'employees',
    'attendance_logs',
    'advances_ledger',
    'payroll_runs',
    'salary_slips',
    'audit_logs'
  ]
  LOOP
    EXECUTE format('ALTER TABLE hrms.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE hrms.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON hrms.%I FOR ALL TO hrshram_app_user USING (tenant_id = hrms.current_tenant_id()) WITH CHECK (tenant_id = hrms.current_tenant_id())',
      tbl
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON hrms.%I TO hrshram_app_user', tbl);
  END LOOP;
END
$$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA hrms TO hrshram_app_user;

-- Controlled Pre-Auth Bootstrap Function 1: hrms.resolve_session(BYTEA)
CREATE OR REPLACE FUNCTION hrms.resolve_session(p_token_hash bytea)
RETURNS TABLE (
  session_id uuid,
  tenant_id uuid,
  membership_id uuid,
  role text,
  assigned_site_ids uuid[],
  totp_verified_at timestamptz,
  phone text,
  full_name text,
  employee_id uuid,
  totp_secret_encrypted bytea,
  totp_enabled boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hrms, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id AS session_id,
    s.tenant_id,
    s.membership_id,
    m.role,
    m.assigned_site_ids,
    COALESCE(s.totp_verified_at, m.last_totp_verified_at) AS totp_verified_at,
    m.phone,
    m.full_name,
    m.employee_id,
    m.totp_secret_encrypted,
    m.totp_enabled
  FROM hrms.sessions s
  JOIN hrms.tenant_memberships m ON m.id = s.membership_id AND m.tenant_id = s.tenant_id
  WHERE s.token_hash = p_token_hash
    AND s.revoked_at IS NULL
    AND s.expires_at > now()
    AND m.is_active = true
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION hrms.resolve_session(bytea) TO hrshram_app_user;

-- Controlled Pre-Auth Bootstrap Function 2: hrms.consume_sso_code(BYTEA)
CREATE OR REPLACE FUNCTION hrms.consume_sso_code(p_code_hash bytea)
RETURNS TABLE (
  tenant_id uuid,
  membership_id uuid,
  shramkart_employer_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hrms, pg_temp
AS $$
DECLARE
  v_row hrms.sso_exchange_codes%ROWTYPE;
BEGIN
  UPDATE hrms.sso_exchange_codes c
     SET consumed_at = now()
   WHERE c.code_hash = p_code_hash
     AND c.consumed_at IS NULL
     AND c.expires_at > now()
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY SELECT v_row.tenant_id, v_row.membership_id, v_row.shramkart_employer_id;
END;
$$;

GRANT EXECUTE ON FUNCTION hrms.consume_sso_code(bytea) TO hrshram_app_user;

-- Controlled Pre-Auth Bootstrap Function 3: hrms.provision_tenant(...)
CREATE OR REPLACE FUNCTION hrms.provision_tenant(
  p_shramkart_employer_id text,
  p_slug text,
  p_company_name text,
  p_gstin text,
  p_state_code text,
  p_encrypted_dek bytea,
  p_blind_index_salt_encrypted bytea,
  p_owner_phone text,
  p_owner_name text
)
RETURNS TABLE (
  tenant_id uuid,
  membership_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hrms, pg_temp
AS $$
DECLARE
  v_tenant_id uuid;
  v_member_id uuid;
BEGIN
  IF p_shramkart_employer_id IS NOT NULL THEN
    SELECT t.id INTO v_tenant_id FROM hrms.tenants t WHERE t.shramkart_employer_id = p_shramkart_employer_id LIMIT 1;
    IF v_tenant_id IS NOT NULL THEN
      SELECT m.id INTO v_member_id
        FROM hrms.tenant_memberships m
       WHERE m.tenant_id = v_tenant_id AND m.role = 'COMPANY_OWNER'
       ORDER BY m.created_at ASC LIMIT 1;
      RETURN QUERY SELECT v_tenant_id, v_member_id;
      RETURN;
    END IF;
  END IF;

  INSERT INTO hrms.tenants (
    slug, company_name, gstin, shramkart_employer_id, primary_state_code, state_code,
    encrypted_dek, blind_index_salt_encrypted
  ) VALUES (
    p_slug, p_company_name, COALESCE(p_gstin, '27AAPFU0939F1ZV'), p_shramkart_employer_id,
    COALESCE(p_state_code, 'MH'), COALESCE(p_state_code, 'MH'),
    p_encrypted_dek, p_blind_index_salt_encrypted
  ) RETURNING id INTO v_tenant_id;

  INSERT INTO hrms.tenant_memberships (
    tenant_id, phone, full_name, role, is_active
  ) VALUES (
    v_tenant_id, p_owner_phone, p_owner_name, 'COMPANY_OWNER', true
  ) RETURNING id INTO v_member_id;

  RETURN QUERY SELECT v_tenant_id, v_member_id;
END;
$$;

GRANT EXECUTE ON FUNCTION hrms.provision_tenant(text, text, text, text, text, bytea, bytea, text, text) TO hrshram_app_user;
