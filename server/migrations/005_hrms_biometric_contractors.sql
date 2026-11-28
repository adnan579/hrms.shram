-- Phase 3 (WP 3.1–3.4): Biometric Hardware Cloud Sync, Contractor Master & Billing Reconciliation, Leave Balances & 2-Working-Day F&F Settlements

-- 1. Biometric Gate Devices (eSSL, ZKTeco, Matrix ADMS)
CREATE TABLE hrms.biometric_devices (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  site_id                    uuid REFERENCES hrms.sites(id) ON DELETE RESTRICT,
  serial_number              text NOT NULL,
  vendor                     text NOT NULL CHECK (vendor IN ('ESSL', 'ZKTECO', 'MATRIX')),
  device_name                text NOT NULL,
  push_secret_hash           bytea NOT NULL,
  last_heartbeat_at          timestamptz,
  status                     text NOT NULL DEFAULT 'ONLINE' CHECK (status IN ('ONLINE', 'OFFLINE', 'SUSPENDED')),
  created_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, serial_number)
);
CREATE INDEX hrms_biometric_devices_tenant_site_idx ON hrms.biometric_devices (tenant_id, site_id);

-- 2. Raw Biometric Punches Archive
CREATE TABLE hrms.raw_biometric_punches (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  serial_number              text NOT NULL,
  vendor                     text NOT NULL,
  vendor_employee_code       text NOT NULL,
  punch_time                 timestamptz NOT NULL,
  direction                  text NOT NULL DEFAULT 'AUTO',
  raw_payload                jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed                  boolean NOT NULL DEFAULT false,
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_raw_biometric_tenant_emp_ts_idx ON hrms.raw_biometric_punches (tenant_id, vendor_employee_code, punch_time DESC);

-- 3. Contractors Master (CLRA / OSH Code)
CREATE TABLE hrms.contractors (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  company_name               text NOT NULL,
  gstin                      text,
  clra_license_number        text,
  clra_valid_until           date,
  contact_person             text,
  phone                      text,
  epf_code                   text,
  esic_code                  text,
  compliance_hold            boolean NOT NULL DEFAULT false,
  status                     text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_contractors_tenant_status_idx ON hrms.contractors (tenant_id, status);

-- 4. Contractor Invoices & Gate-to-Invoice Variance Reconciliations
CREATE TABLE hrms.contractor_invoices (
  id                              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                       uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  contractor_id                   uuid NOT NULL REFERENCES hrms.contractors(id) ON DELETE RESTRICT,
  period_year                     int  NOT NULL DEFAULT 2026,
  period_month                    int  NOT NULL DEFAULT 4,
  claimed_headcount               int  NOT NULL DEFAULT 0,
  claimed_man_days                numeric(8,2) NOT NULL DEFAULT 0,
  claimed_amount_paise            bigint NOT NULL DEFAULT 0 CHECK (claimed_amount_paise >= 0),
  verified_man_days               numeric(8,2) NOT NULL DEFAULT 0,
  verified_amount_paise           bigint NOT NULL DEFAULT 0 CHECK (verified_amount_paise >= 0),
  prev_month_epf_ecr_challan_no   text,
  prev_month_esic_challan_no      text,
  challan_verified                boolean NOT NULL DEFAULT false,
  status                          text NOT NULL DEFAULT 'HOLD_COMPLIANCE',
  created_at                      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, contractor_id, period_year, period_month)
);
CREATE INDEX hrms_contractor_invoices_tenant_period_idx ON hrms.contractor_invoices (tenant_id, period_year DESC, period_month DESC);

-- 5. OSH Code Leave Balances (1 earned leave day per 20 days worked + casual/sick leave)
CREATE TABLE hrms.leave_balances (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  employee_id                uuid NOT NULL REFERENCES hrms.employees(id) ON DELETE RESTRICT,
  calendar_year              int  NOT NULL CHECK (calendar_year >= 2025),
  days_worked_ytd            numeric(6,2) NOT NULL DEFAULT 0 CHECK (days_worked_ytd >= 0),
  earned_leave_accrued       numeric(5,2) NOT NULL DEFAULT 0 CHECK (earned_leave_accrued >= 0),
  earned_leave_used          numeric(5,2) NOT NULL DEFAULT 0 CHECK (earned_leave_used >= 0),
  casual_sick_balance        numeric(5,2) NOT NULL DEFAULT 12 CHECK (casual_sick_balance >= 0),
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, employee_id, calendar_year)
);
CREATE INDEX hrms_leave_balances_tenant_emp_idx ON hrms.leave_balances (tenant_id, employee_id);

-- 6. Full-and-Final (F&F) Exit Settlements (Code on Wages 2-Working-Day Settlement Rule)
CREATE TABLE hrms.fnf_settlements (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  employee_id                uuid NOT NULL REFERENCES hrms.employees(id) ON DELETE RESTRICT,
  exit_date                  date NOT NULL DEFAULT CURRENT_DATE,
  last_working_date          date NOT NULL DEFAULT CURRENT_DATE,
  unpaid_wages_paise         bigint NOT NULL DEFAULT 0 CHECK (unpaid_wages_paise >= 0),
  unpaid_ot_paise            bigint NOT NULL DEFAULT 0 CHECK (unpaid_ot_paise >= 0),
  leave_encashment_paise     bigint NOT NULL DEFAULT 0 CHECK (leave_encashment_paise >= 0),
  gratuity_paise             bigint NOT NULL DEFAULT 0 CHECK (gratuity_paise >= 0),
  advance_recovery_paise     bigint NOT NULL DEFAULT 0 CHECK (advance_recovery_paise >= 0),
  net_settlement_paise       bigint NOT NULL CHECK (net_settlement_paise >= 0),
  status                     text NOT NULL DEFAULT 'CALCULATED',
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_fnf_tenant_emp_idx ON hrms.fnf_settlements (tenant_id, employee_id);

-- ENABLE + FORCE ROW LEVEL SECURITY across all Phase 3 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'biometric_devices',
    'raw_biometric_punches',
    'contractors',
    'contractor_invoices',
    'leave_balances',
    'fnf_settlements'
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
