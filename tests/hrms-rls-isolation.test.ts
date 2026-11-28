import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as createEmployerSsoRoute } from '../app/api/employer/hrms-sso/route.ts';
import { POST as revealPiiRoute } from '../app/api/hrms/employees/[id]/reveal-pii/route.ts';
import { GET as payrollRunsRoute } from '../app/api/hrms/payroll/runs/route.ts';
import { GET as exchangeSsoRoute } from '../app/api/hrms/sso/exchange/route.ts';
import { provisionOrFindTenantForEmployer } from '../server/hrms/auth.ts';
import {
  computeBlindIndex,
  encryptField,
  generateTenantKeys,
  hashOpaqueToken,
} from '../server/hrms/crypto.ts';
import { withAuthBootstrapDb, withTenantDb } from '../server/hrms/db.ts';
import { makeEnv, registerEmployer, type TestEnv } from './helpers/app.ts';

describe('HRSHRAM Security Gate: PostgreSQL RLS Tenant Isolation, RBAC & Cross-Domain SSO', () => {
  let env: TestEnv;
  let tenantAId = '';
  let tenantBId = '';
  let empAId = '';
  let empBId = '';
  let slipBId = '';
  let advBId = '';

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.HRSHRAM_DATABASE_URL = process.env.TEST_DATABASE_URL;
    env = makeEnv();
    await env.reset();

    const keysA = await generateTenantKeys();
    const keysB = await generateTenantKeys();

    const resA = await env.db.query<{
      tenant_id: string;
      membership_id: string;
    }>(
      `SELECT * FROM hrms.provision_tenant(
        $1, $2, 'Tenant Alpha Metals Pvt Ltd', '27AAACA1111A1Z5',
        'MH', $3, $4, '9811111111', 'Alpha Owner'
      )`,
      [
        `emp-alpha-${crypto.randomUUID().slice(0, 8)}`,
        `tenant-alpha-${crypto.randomUUID().slice(0, 8)}`,
        keysA.encryptedDek,
        keysA.blindIndexSaltEncrypted,
      ],
    );
    tenantAId = resA.rows[0]!.tenant_id;

    const resB = await env.db.query<{
      tenant_id: string;
      membership_id: string;
    }>(
      `SELECT * FROM hrms.provision_tenant(
        $1, $2, 'Tenant Beta Forgings Ltd', '24AAACB2222B1Z3',
        'GJ', $3, $4, '9822222222', 'Beta Owner'
      )`,
      [
        `emp-beta-${crypto.randomUUID().slice(0, 8)}`,
        `tenant-beta-${crypto.randomUUID().slice(0, 8)}`,
        keysB.encryptedDek,
        keysB.blindIndexSaltEncrypted,
      ],
    );
    tenantBId = resB.rows[0]!.tenant_id;

    // Seed Employee in Tenant A
    empAId = await withTenantDb(tenantAId, async (q) => {
      const id = crypto.randomUUID();
      const encPan = await encryptField(keysA.encryptedDek, 'ABCDE1111A', {
        tenantId: tenantAId,
        table: 'employees',
        column: 'pan_encrypted',
        rowId: id,
      });
      const panIdx = await computeBlindIndex(
        keysA.blindIndexSaltEncrypted,
        tenantAId,
        'ABCDE1111A',
      );
      await q.query(
        `INSERT INTO hrms.employees (
          id, tenant_id, employee_code, full_name, phone, trade, skill_grade,
          pan_encrypted, pan_blind_idx, basic_paise, hra_paise
        ) VALUES ($1, $2, 'EMP-A01', 'Ramesh Alpha', '9711110001', 'Fitter', 'SKILLED', $3, $4, 1500000, 500000)`,
        [id, tenantAId, encPan, panIdx],
      );
      return id;
    });

    // Seed Employee, Advance, and Payroll Slip in Tenant B
    await withTenantDb(tenantBId, async (q) => {
      empBId = crypto.randomUUID();
      const encPan = await encryptField(keysB.encryptedDek, 'ABCDE2222B', {
        tenantId: tenantBId,
        table: 'employees',
        column: 'pan_encrypted',
        rowId: empBId,
      });
      const panIdx = await computeBlindIndex(
        keysB.blindIndexSaltEncrypted,
        tenantBId,
        'ABCDE2222B',
      );
      await q.query(
        `INSERT INTO hrms.employees (
          id, tenant_id, employee_code, full_name, phone, trade, skill_grade,
          pan_encrypted, pan_blind_idx, basic_paise, hra_paise
        ) VALUES ($1, $2, 'EMP-B01', 'Suresh Beta', '9722220002', 'CNC Operator', 'HIGHLY_SKILLED', $3, $4, 1800000, 600000)`,
        [empBId, tenantBId, encPan, panIdx],
      );

      const advRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.advances_ledger (
          tenant_id, employee_id, tx_type, amount_paise, running_balance_paise, prev_hash, record_hash
        ) VALUES ($1, $2, 'DISBURSEMENT', 200000, 200000, 'GENESIS', 'hash_adv_b') RETURNING id`,
        [tenantBId, empBId],
      );
      advBId = advRes.rows[0]!.id;

      const runRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.payroll_runs (
          tenant_id, period_year, period_month, status, employee_count, prev_hash, run_hash
        ) VALUES ($1, 2026, 4, 'CALCULATED', 1, 'GENESIS', 'hash_run_b') RETURNING id`,
        [tenantBId],
      );
      const runBId = runRes.rows[0]!.id;

      const slipRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.salary_slips (
          tenant_id, payroll_run_id, employee_id, period_year, period_month,
          days_in_month, payable_days, basic_earned_paise,
          gross_earnings_paise, total_deductions_paise, net_pay_paise, qr_verification_code,
          prev_hash, record_hash
        ) VALUES (
          $1, $2, $3, 2026, 4, 26, 26, 1800000, 2400000, 216000, 2184000,
          'QR-BETA-001', 'GENESIS', 'hash_slip_b'
        ) RETURNING id`,
        [tenantBId, runBId, empBId],
      );
      slipBId = slipRes.rows[0]!.id;
    });
  });

  afterAll(async () => {
    await env.close();
  });

  it('Test 1 (Cross-Tenant Read & Update Zero-Leakage): Tenant A cannot read or update Tenant B employees, salary slips, or advances', async () => {
    await withTenantDb(tenantAId, async (q) => {
      const ownEmp = await q.query(
        'SELECT id FROM hrms.employees WHERE id = $1',
        [empAId],
      );
      expect(ownEmp.rowCount).toBe(1);

      const crossEmp = await q.query(
        'SELECT id FROM hrms.employees WHERE id = $1',
        [empBId],
      );
      expect(crossEmp.rowCount).toBe(0);

      const crossSlip = await q.query(
        'SELECT id FROM hrms.salary_slips WHERE id = $1',
        [slipBId],
      );
      expect(crossSlip.rowCount).toBe(0);

      const crossAdv = await q.query(
        'SELECT id FROM hrms.advances_ledger WHERE id = $1',
        [advBId],
      );
      expect(crossAdv.rowCount).toBe(0);

      const updEmp = await q.query(
        'UPDATE hrms.employees SET basic_paise = 9999999 WHERE id = $1',
        [empBId],
      );
      expect(updEmp.rowCount).toBe(0);

      const updAdv = await q.query(
        'UPDATE hrms.advances_ledger SET running_balance_paise = 0 WHERE id = $1',
        [advBId],
      );
      expect(updAdv.rowCount).toBe(0);
    });
  });

  it('Test 2 (Fail-Closed Default): Querying hrms.employees without setting app.current_tenant_id returns zero rows', async () => {
    await withAuthBootstrapDb(async (q) => {
      const res = await q.query('SELECT id FROM hrms.employees');
      expect(res.rowCount).toBe(0);

      const slips = await q.query('SELECT id FROM hrms.salary_slips');
      expect(slips.rowCount).toBe(0);
    });
  });

  it('Test 3 (RBAC Supervisor Block): SUPERVISOR role receives 403 Forbidden on payroll runs and PII reveal routes', async () => {
    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashOpaqueToken(rawToken);

    await withTenantDb(tenantAId, async (q) => {
      const m = await q.query<{ id: string }>(
        `INSERT INTO hrms.tenant_memberships (
          tenant_id, full_name, phone, role, is_active
        ) VALUES ($1, 'Floor Supervisor', '9811119999', 'SUPERVISOR', true) RETURNING id`,
        [tenantAId],
      );
      const supMemberId = m.rows[0]!.id;
      await q.query(
        `INSERT INTO hrms.sessions (
          tenant_id, membership_id, token_hash, ip_address, user_agent, expires_at
        ) VALUES ($1, $2, $3, '127.0.0.1', 'vitest', NOW() + INTERVAL '24 hours')`,
        [tenantAId, supMemberId, tokenHash],
      );
    });

    const payrollRes = await payrollRunsRoute(
      new Request('http://localhost:3000/api/hrms/payroll/runs', {
        method: 'GET',
        headers: { cookie: `hrshram_sid=${rawToken}` },
      }),
    );
    expect(payrollRes.status).toBe(403);

    const piiRes = await revealPiiRoute(
      new Request(
        `http://localhost:3000/api/hrms/employees/${empAId}/reveal-pii`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: `hrshram_sid=${rawToken}`,
          },
          body: JSON.stringify({
            reason: 'Supervisor attempting unauthorized PII view',
          }),
        },
      ),
      { params: Promise.resolve({ id: empAId }) },
    );
    expect(piiRes.status).toBe(403);
  });

  it('Test 4 (Cross-Domain SSO Single-Use & Host-Only Cookie): SSO code exchanges once and second replay fails with 401', async () => {
    const agent = env.agent();
    const { res: regRes } = await registerEmployer(agent);
    expect(regRes.status).toBe(201);
    const employerCookie =
      regRes.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
    expect(employerCookie).toContain('hj_session=');

    // 1. Mint 30-second single-use SSO code
    const ssoRes = await createEmployerSsoRoute(
      new Request('http://localhost:3000/api/employer/hrms-sso', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          cookie: employerCookie,
        },
        body: JSON.stringify({ next: '/hrms/payroll' }),
      }),
    );
    expect(ssoRes.status).toBe(200);
    const ssoData = (await ssoRes.json()) as {
      code: string;
      redirectUrl: string;
      expiresInSeconds: number;
    };
    expect(ssoData.code).toBeTruthy();
    expect(ssoData.expiresInSeconds).toBe(30);

    // 2. First exchange succeeds (302 Redirect + Set-Cookie: hrshram_sid without Domain=)
    const exchange1 = await exchangeSsoRoute(
      new Request(
        `http://localhost:3000/api/hrms/sso/exchange?code=${encodeURIComponent(ssoData.code)}&next=/hrms/payroll`,
        {
          method: 'GET',
        },
      ),
    );
    expect(exchange1.status).toBe(302);
    const setCookie = exchange1.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('hrshram_sid=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie.toLowerCase()).not.toContain('domain=');

    // 3. Second replay attempt with same SSO code fails with 401
    const exchange2 = await exchangeSsoRoute(
      new Request(
        `http://localhost:3000/api/hrms/sso/exchange?code=${encodeURIComponent(ssoData.code)}&next=/hrms/payroll`,
        {
          method: 'GET',
        },
      ),
    );
    expect(exchange2.status).toBe(401);

    // Also confirm idempotent tenant provisioning for the same employer
    const empRow = await env.db.query<{ id: string }>(
      'SELECT id FROM employers LIMIT 1',
    );
    await withAuthBootstrapDb(async (tx) => {
      const firstProvision = await provisionOrFindTenantForEmployer(tx, {
        shramkartEmployerId: empRow.rows[0]!.id,
        companyName: 'Precision Auto Components Pvt Ltd',
        gstin: '27AAPFU0939F1ZV',
        ownerPhone: '9820098200',
        ownerName: 'Sunita Rao',
      });
      const secondProvision = await provisionOrFindTenantForEmployer(tx, {
        shramkartEmployerId: empRow.rows[0]!.id,
        companyName: 'Precision Auto Components Pvt Ltd',
        gstin: '27AAPFU0939F1ZV',
        ownerPhone: '9820098200',
        ownerName: 'Sunita Rao',
      });
      expect(firstProvision.tenantId).toBe(secondProvision.tenantId);
    });
  });
});
