import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  computeBlindIndex,
  computeChainHash,
  decryptField,
  encryptField,
  generateTenantKeys,
  hashOpaqueToken,
  rewrapTenantKey,
  verifyHashChain,
  verifyOpaqueToken,
} from '../server/hrms/crypto.ts';
import { withTenantDb } from '../server/hrms/db.ts';
import { makeEnv, type TestEnv } from './helpers/app.ts';

describe('HRSHRAM Cryptographic Gate: Envelope AES-256-GCM AAD Binding, Blind Indexes & Hash Chain Immutability', () => {
  let env: TestEnv;
  let tenantAId = '';

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.HRSHRAM_DATABASE_URL = process.env.TEST_DATABASE_URL;
    env = makeEnv();
    await env.reset();

    const keys = await generateTenantKeys();
    const res = await env.db.query<{
      tenant_id: string;
      membership_id: string;
    }>(
      `SELECT * FROM hrms.provision_tenant(
        $1, $2, 'Crypto Test Foundry', '27AAACC3333C1Z1',
        'MH', $3, $4, '9833333333', 'Crypto Owner'
      )`,
      [
        `crypto-emp-${crypto.randomUUID().slice(0, 8)}`,
        `crypto-foundry-${crypto.randomUUID().slice(0, 8)}`,
        keys.encryptedDek,
        keys.blindIndexSaltEncrypted,
      ],
    );
    tenantAId = res.rows[0]!.tenant_id;
  });

  afterAll(async () => {
    await env.close();
  });

  it('Test 1 (AAD Swap Rejection): Ciphertext copied across rows, columns, or tenants fails AES-GCM tag verification', async () => {
    const keysA = await generateTenantKeys();
    const aadEmp1 = {
      tenantId: '11111111-1111-4111-8111-111111111111',
      table: 'employees',
      column: 'pan_encrypted',
      rowId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    };

    const ciphertext = await encryptField(
      keysA.wrappedDek,
      'ABCDE1234F',
      aadEmp1,
    );

    // Valid decrypt succeeds
    const decrypted = await decryptField(keysA.wrappedDek, ciphertext, aadEmp1);
    expect(decrypted).toBe('ABCDE1234F');

    // Swapping rowId (Employee 1 -> Employee 2) must throw GCM authentication failure
    await expect(
      decryptField(keysA.wrappedDek, ciphertext, {
        ...aadEmp1,
        rowId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      }),
    ).rejects.toThrow();

    // Swapping column (pan_encrypted -> bank_account_encrypted) must throw
    await expect(
      decryptField(keysA.wrappedDek, ciphertext, {
        ...aadEmp1,
        column: 'bank_account_encrypted',
      }),
    ).rejects.toThrow();

    // Swapping tenantId must throw
    await expect(
      decryptField(keysA.wrappedDek, ciphertext, {
        ...aadEmp1,
        tenantId: '22222222-2222-4222-8222-222222222222',
      }),
    ).rejects.toThrow();

    // Key rotation re-wrap preserves DEK decryptability
    const rewrapped = await rewrapTenantKey(keysA.wrappedDek);
    expect(await decryptField(rewrapped, ciphertext, aadEmp1)).toBe(
      'ABCDE1234F',
    );
  });

  it('Test 2 (Blind Index Isolation & Constant-Time Opaque Token Verification): Same PAN across two tenants produces different blind indexes', async () => {
    const keysA = await generateTenantKeys();
    const keysB = await generateTenantKeys();

    const idxA = await computeBlindIndex(
      keysA.blindIndexSalt,
      '11111111-1111-4111-8111-111111111111',
      'pan',
      'abcde1234f',
    );
    const idxAUpper = await computeBlindIndex(
      keysA.blindIndexSalt,
      '11111111-1111-4111-8111-111111111111',
      'pan',
      '  ABCDE1234F ',
    );
    const idxB = await computeBlindIndex(
      keysB.blindIndexSalt,
      '22222222-2222-4222-8222-222222222222',
      'pan',
      'ABCDE1234F',
    );

    // Normalized case/whitespace within same tenant matches
    expect(idxA).toEqual(idxAUpper);
    // Cross-tenant blind index for identical PAN never collides
    expect(idxA).not.toEqual(idxB);

    // Opaque token constant-time check
    const rawToken = 'session_secret_token_12345';
    const digest = hashOpaqueToken(rawToken);
    expect(verifyOpaqueToken(rawToken, digest)).toBe(true);
    expect(verifyOpaqueToken('wrong_token', digest)).toBe(false);

    // Production fail-closed KMS checks
    const { LocalEnvKmsProvider } = await import('../server/hrms/crypto.ts');
    expect(
      () =>
        new LocalEnvKmsProvider({
          NODE_ENV: 'production',
          HRMS_LOCAL_KEK_HEX: '0'.repeat(64),
        }),
    ).toThrow(/forbidden when NODE_ENV=production/i);
    expect(
      () =>
        new LocalEnvKmsProvider({
          NODE_ENV: 'production',
        }),
    ).toThrow(/HRMS_KMS_KEY_ARN or SESSION_SECRET is required in production/i);
  });

  it('Test 3 (Hash Chain Tamper Detection & Database Trigger Immutability): Detects altered chain records and blocks UPDATE/DELETE on audit_logs & locked slips', async () => {
    const payload1 = { slipId: 's1', netPayPaise: 1850000 };
    const hash1 = computeChainHash('GENESIS', payload1);
    const payload2 = { slipId: 's2', netPayPaise: 2100000 };
    const hash2 = computeChainHash(hash1, payload2);

    const validVerify = verifyHashChain([
      { prevHash: 'GENESIS', currentHash: hash1, payload: payload1 },
      { prevHash: hash1, currentHash: hash2, payload: payload2 },
    ]);
    expect(validVerify.valid).toBe(true);
    expect(validVerify.brokenAtIndex).toBe(-1);

    // Tamper with payload1 netPayPaise by 1 paisa
    const tamperedVerify = verifyHashChain([
      {
        prevHash: 'GENESIS',
        currentHash: hash1,
        payload: { slipId: 's1', netPayPaise: 1850001 },
      },
      { prevHash: hash1, currentHash: hash2, payload: payload2 },
    ]);
    expect(tamperedVerify.valid).toBe(false);
    expect(tamperedVerify.brokenAtIndex).toBe(0);

    // Verify PostgreSQL triggers block UPDATE and DELETE on hrms.audit_logs and locked hrms.salary_slips
    const { auditId, slipId } = await withTenantDb(tenantAId, async (q) => {
      const auditRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.audit_logs (
          tenant_id, actor_role, action, target_type, prev_hash, entry_hash
        ) VALUES ($1, 'COMPANY_OWNER', 'TEST_AUDIT_ENTRY', 'tenant', 'GENESIS', 'h1') RETURNING id::text`,
        [tenantAId],
      );

      const empId = crypto.randomUUID();
      await q.query(
        `INSERT INTO hrms.employees (
          id, tenant_id, employee_code, full_name, phone, trade, skill_grade, basic_paise
        ) VALUES ($1, $2, 'EMP-IMM', 'Immutable Worker', '9799990001', 'Welder', 'SKILLED', 1500000)`,
        [empId, tenantAId],
      );

      const runRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.payroll_runs (
          tenant_id, period_year, period_month, status, employee_count, prev_hash, run_hash
        ) VALUES ($1, 2026, 3, 'LOCKED', 1, 'GENESIS', 'run_hash_locked') RETURNING id`,
        [tenantAId],
      );
      const slipRes = await q.query<{ id: string }>(
        `INSERT INTO hrms.salary_slips (
          tenant_id, payroll_run_id, employee_id, period_year, period_month,
          days_in_month, payable_days, basic_earned_paise,
          gross_earnings_paise, total_deductions_paise, net_pay_paise, qr_verification_code,
          is_locked, prev_hash, record_hash
        ) VALUES (
          $1, $2, $3, 2026, 3, 26, 26, 1500000, 1500000, 180000, 1320000,
          'QR-IMM-001', true, 'GENESIS', 'slip_hash_locked'
        ) RETURNING id`,
        [tenantAId, runRes.rows[0]!.id, empId],
      );

      return {
        auditId: auditRes.rows[0]!.id,
        slipId: slipRes.rows[0]!.id,
      };
    });

    await expect(
      withTenantDb(tenantAId, (q) =>
        q.query(`UPDATE hrms.audit_logs SET action = 'TAMPERED' WHERE id = $1`, [
          auditId,
        ]),
      ),
    ).rejects.toThrow(/append-only/i);

    await expect(
      withTenantDb(tenantAId, (q) =>
        q.query('DELETE FROM hrms.audit_logs WHERE id = $1', [auditId]),
      ),
    ).rejects.toThrow(/append-only/i);

    await expect(
      withTenantDb(tenantAId, (q) =>
        q.query(
          'UPDATE hrms.salary_slips SET net_pay_paise = 9999999 WHERE id = $1',
          [slipId],
        ),
      ),
    ).rejects.toThrow(/immutable/i);
  });
});
