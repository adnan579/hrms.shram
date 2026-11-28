-- Phase 2 (WP 2.1–2.4): Date-Effective Statutory Rules, Multi-State PT/LWF Slabs, Statutory Filings, Razorpay Subscription Invoices, Seat Metering & Notification Logs

-- 1. Date-Effective Statutory Rules (zero hardcoded constants in payroll-engine)
CREATE TABLE hrms.statutory_rules (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  rule_code                  text NOT NULL,
  effective_from             date NOT NULL,
  effective_to               date,
  epf_wage_ceiling_paise     bigint NOT NULL DEFAULT 2500000 CHECK (epf_wage_ceiling_paise > 0),
  epf_employee_bps           int  NOT NULL DEFAULT 1200 CHECK (epf_employee_bps >= 0),
  epf_employer_bps           int  NOT NULL DEFAULT 367 CHECK (epf_employer_bps >= 0),
  eps_employer_bps           int  NOT NULL DEFAULT 833 CHECK (eps_employer_bps >= 0),
  esic_wage_ceiling_paise    bigint NOT NULL DEFAULT 2100000 CHECK (esic_wage_ceiling_paise > 0),
  esic_employee_bps          int  NOT NULL DEFAULT 75 CHECK (esic_employee_bps >= 0),
  esic_employer_bps          int  NOT NULL DEFAULT 325 CHECK (esic_employer_bps >= 0),
  osh_quarterly_ot_cap_mins  int  NOT NULL DEFAULT 8640 CHECK (osh_quarterly_ot_cap_mins > 0),
  ca_verified_by             text NOT NULL DEFAULT 'CA Baseline 2026-09',
  created_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, rule_code, effective_from)
);
CREATE INDEX hrms_statutory_rules_tenant_eff_idx ON hrms.statutory_rules (tenant_id, effective_from DESC);

-- 2. Multi-State Professional Tax (PT) & Labour Welfare Fund (LWF) Slabs
CREATE TABLE hrms.state_pt_lwf_slabs (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  state_code                 text NOT NULL,
  min_gross_paise            bigint NOT NULL CHECK (min_gross_paise >= 0),
  max_gross_paise            bigint NOT NULL CHECK (max_gross_paise >= min_gross_paise),
  pt_monthly_paise           bigint NOT NULL DEFAULT 0 CHECK (pt_monthly_paise >= 0),
  february_pt_paise          bigint NOT NULL DEFAULT 0 CHECK (february_pt_paise >= 0),
  lwf_employee_paise         bigint NOT NULL DEFAULT 0 CHECK (lwf_employee_paise >= 0),
  lwf_employer_paise         bigint NOT NULL DEFAULT 0 CHECK (lwf_employer_paise >= 0),
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_state_slabs_tenant_state_idx ON hrms.state_pt_lwf_slabs (tenant_id, state_code, min_gross_paise);

-- 3. Statutory Filings (EPFO ECR, ESIC, PT, Form VIII, Tally XML export history & checksums)
CREATE TABLE hrms.statutory_filings (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  payroll_run_id             uuid REFERENCES hrms.payroll_runs(id) ON DELETE RESTRICT,
  period_month               text NOT NULL,
  report_type                text NOT NULL CHECK (report_type IN ('ECR', 'ESIC', 'PT', 'FORM8', 'TALLY', 'TDS_130')),
  record_count               int  NOT NULL DEFAULT 0 CHECK (record_count >= 0),
  total_amount_paise         bigint NOT NULL DEFAULT 0 CHECK (total_amount_paise >= 0),
  sha256_checksum            text NOT NULL,
  generated_by               uuid REFERENCES hrms.tenant_memberships(id),
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_statutory_filings_tenant_period_idx ON hrms.statutory_filings (tenant_id, period_month, report_type);

-- 4. Razorpay Subscription Invoices
CREATE TABLE hrms.subscription_invoices (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  invoice_number             text NOT NULL,
  plan_tier                  text NOT NULL CHECK (plan_tier IN ('FREE_MICRO', 'STARTER', 'GROWTH', 'ENTERPRISE')),
  billing_cycle              text NOT NULL DEFAULT 'MONTHLY' CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
  active_seats_billed        int  NOT NULL CHECK (active_seats_billed >= 0),
  subtotal_paise             bigint NOT NULL CHECK (subtotal_paise >= 0),
  discount_paise             bigint NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  gst_paise                  bigint NOT NULL DEFAULT 0 CHECK (gst_paise >= 0),
  total_paise                bigint NOT NULL CHECK (total_paise >= 0),
  razorpay_subscription_id   text,
  razorpay_payment_id        text,
  status                     text NOT NULL DEFAULT 'PAID' CHECK (status IN ('DRAFT', 'PAID', 'FAILED', 'HALTED')),
  period_start               date NOT NULL DEFAULT CURRENT_DATE,
  period_end                 date NOT NULL DEFAULT (CURRENT_DATE + 30),
  created_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, invoice_number)
);
CREATE INDEX hrms_sub_invoices_tenant_created_idx ON hrms.subscription_invoices (tenant_id, created_at DESC);

-- 5. Daily Active-Seat Usage Snapshots
CREATE TABLE hrms.seat_usage_snapshots (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  snapshot_date              date NOT NULL DEFAULT CURRENT_DATE,
  active_employees_count     int  NOT NULL CHECK (active_employees_count >= 0),
  seat_limit                 int  NOT NULL CHECK (seat_limit > 0),
  overage_seats              int  NOT NULL DEFAULT 0 CHECK (overage_seats >= 0),
  created_at                 timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, snapshot_date)
);
CREATE INDEX hrms_seat_snapshots_tenant_date_idx ON hrms.seat_usage_snapshots (tenant_id, snapshot_date DESC);

-- 6. WhatsApp & Notification Logs
CREATE TABLE hrms.notification_logs (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  recipient_phone            text NOT NULL,
  template_name              text NOT NULL,
  channel                    text NOT NULL DEFAULT 'WHATSAPP' CHECK (channel IN ('WHATSAPP', 'SMS', 'IN_APP')),
  delivery_status            text NOT NULL DEFAULT 'SENT' CHECK (delivery_status IN ('QUEUED', 'SENT', 'DELIVERED', 'FAILED')),
  provider_message_id        text,
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_notifications_tenant_created_idx ON hrms.notification_logs (tenant_id, created_at DESC);

-- ENABLE + FORCE ROW LEVEL SECURITY across all Phase 2 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'statutory_rules',
    'state_pt_lwf_slabs',
    'statutory_filings',
    'subscription_invoices',
    'seat_usage_snapshots',
    'notification_logs'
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
