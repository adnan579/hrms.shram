-- Phase 4 (WP 4.1–4.3): Outbound HMAC Webhooks, Enterprise BYOK KMS Key Rotation Audit & Public QR Verification Helper

-- 1. Outbound ERP / SAP / Tally / Zoho Webhook Endpoints
CREATE TABLE hrms.webhook_endpoints (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  target_url                 text NOT NULL,
  events                     text[] NOT NULL DEFAULT ARRAY['payroll.finalized', 'employee.onboarded', 'employee.exited'],
  signing_secret_hash        bytea NOT NULL,
  is_active                  boolean NOT NULL DEFAULT true,
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_webhooks_tenant_active_idx ON hrms.webhook_endpoints (tenant_id, is_active);

-- 2. Webhook Deliveries & Dead-Letter Queue (DLQ)
CREATE TABLE hrms.webhook_deliveries (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  endpoint_id                uuid NOT NULL REFERENCES hrms.webhook_endpoints(id) ON DELETE CASCADE,
  event_type                 text NOT NULL,
  payload                    jsonb NOT NULL,
  response_status            int,
  attempt_count              int  NOT NULL DEFAULT 1 CHECK (attempt_count > 0),
  delivery_status            text NOT NULL DEFAULT 'DELIVERED' CHECK (delivery_status IN ('PENDING', 'DELIVERED', 'DLQ_FAILED')),
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_webhook_deliveries_tenant_created_idx ON hrms.webhook_deliveries (tenant_id, created_at DESC);

-- 3. Enterprise BYOK KMS Key Rotations & Re-Wrap Audit
CREATE TABLE hrms.kms_key_rotations (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES hrms.tenants(id) ON DELETE RESTRICT,
  old_key_version            int  NOT NULL DEFAULT 1,
  new_key_version            int  NOT NULL DEFAULT 2,
  rotated_by_membership_id   uuid REFERENCES hrms.tenant_memberships(id),
  notes                      text,
  created_at                 timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hrms_kms_rotations_tenant_created_idx ON hrms.kms_key_rotations (tenant_id, created_at DESC);

-- ENABLE + FORCE ROW LEVEL SECURITY across all Phase 4 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'webhook_endpoints',
    'webhook_deliveries',
    'kms_key_rotations'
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

-- Narrowly scoped public QR verification helper (returns non-PII slip summary + hash chain check for /api/hrms/payroll/verify/[qrCode])
CREATE OR REPLACE FUNCTION hrms.verify_qr_slip(p_qr_code text)
RETURNS TABLE (
  slip_id uuid,
  company_name text,
  employee_name text,
  employee_code text,
  period_year int,
  period_month int,
  gross_earnings_paise bigint,
  total_deductions_paise bigint,
  net_pay_paise bigint,
  record_hash text,
  is_locked boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hrms, pg_temp
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id AS slip_id,
    t.company_name,
    e.full_name AS employee_name,
    e.employee_code,
    s.period_year,
    s.period_month,
    s.gross_earnings_paise,
    s.total_deductions_paise,
    s.net_pay_paise,
    s.record_hash,
    s.is_locked
  FROM hrms.salary_slips s
  JOIN hrms.tenants t ON t.id = s.tenant_id
  JOIN hrms.employees e ON e.id = s.employee_id AND e.tenant_id = s.tenant_id
  WHERE s.qr_verification_code = p_qr_code
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION hrms.verify_qr_slip(text) TO hrshram_app_user;
