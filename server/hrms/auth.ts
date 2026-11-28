import crypto from 'node:crypto';
import type { Db, Queryable } from '../db.ts';
import { forbidden, unauthorized } from '../lib/errors.ts';
import {
  computeChainHash,
  generateTenantKeys,
  hashOpaqueToken,
} from './crypto.ts';
import { withAuthBootstrapDb } from './db.ts';

export const HRSHRAM_COOKIE = 'hrshram_sid';

export type HrmsRole =
  | 'COMPANY_OWNER'
  | 'HR_PAYROLL_ADMIN'
  | 'PLANT_MANAGER'
  | 'SUPERVISOR'
  | 'EMPLOYEE';

export const ALL_HRMS_ROLES: HrmsRole[] = [
  'COMPANY_OWNER',
  'HR_PAYROLL_ADMIN',
  'PLANT_MANAGER',
  'SUPERVISOR',
  'EMPLOYEE',
];

export const PAYROLL_READ_ROLES: HrmsRole[] = [
  'COMPANY_OWNER',
  'HR_PAYROLL_ADMIN',
  'PLANT_MANAGER',
];

export const PAYROLL_WRITE_ROLES: HrmsRole[] = [
  'COMPANY_OWNER',
  'HR_PAYROLL_ADMIN',
];

export const ATTENDANCE_OPS_ROLES: HrmsRole[] = [
  'COMPANY_OWNER',
  'HR_PAYROLL_ADMIN',
  'PLANT_MANAGER',
  'SUPERVISOR',
];

export type HrmsRequestLike = {
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
};

export type HrmsSessionContext = {
  sessionId: string;
  tenantId: string;
  membershipId: string;
  role: HrmsRole;
  assignedSiteIds: string[];
  totpVerifiedAt: string | null;
  phone: string;
  fullName: string;
  employeeId: string | null;
  totpSecretEncrypted: Buffer | null;
  totpEnabled: boolean;
};

/**
 * Host-only cookie builder for `hrshram_sid` (no `Domain=` attribute so it never leaks across subdomains).
 */
export function buildHrshramSessionCookie(
  rawToken: string,
  maxAgeSeconds = 86400,
): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${HRSHRAM_COOKIE}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearHrshramSessionCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${HRSHRAM_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function readHrshramCookie(req: HrmsRequestLike): string | null {
  const rawHeader = req.headers?.cookie;
  const cookieStr = Array.isArray(rawHeader)
    ? rawHeader.join('; ')
    : (rawHeader ?? '');
  if (!cookieStr) return null;
  for (const part of cookieStr.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === HRSHRAM_COOKIE) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function assertVerifiedHrmsHost(req: HrmsRequestLike): void {
  const verifiedHeader = req.headers?.['x-hrshram-verified-host'];
  const clientHeader = req.headers?.['x-hrshram-client'];
  const hostHeader = (
    String(
      req.headers?.['x-forwarded-host'] ?? req.headers?.host ?? '',
    ).split(':')[0] ?? ''
  ).toLowerCase();

  const isHrmsHost =
    verifiedHeader === '1' ||
    clientHeader === '1' ||
    hostHeader.startsWith('hrms.') ||
    hostHeader.startsWith('hrms-') ||
    (process.env.HRMS_HOST &&
      hostHeader === process.env.HRMS_HOST.toLowerCase());

  if (!isHrmsHost && hostHeader && !hostHeader.includes('localhost')) {
    throw forbidden('HRSHRAM API requires hrms host context.');
  }
}

export async function resolveHrmsSessionFromToken(
  rawToken: string,
  overrideDb?: Db,
): Promise<HrmsSessionContext | null> {
  if (!rawToken) return null;
  const tokenHash = hashOpaqueToken(rawToken);
  return withAuthBootstrapDb(async (tx) => {
    const res = await tx.query<{
      session_id: string;
      tenant_id: string;
      membership_id: string;
      role: HrmsRole;
      assigned_site_ids: string[] | null;
      totp_verified_at: string | Date | null;
      phone: string;
      full_name: string;
      employee_id: string | null;
      totp_secret_encrypted: Buffer | null;
      totp_enabled: boolean;
    }>('SELECT * FROM hrms.resolve_session($1)', [tokenHash]);

    const row = res.rows[0];
    if (!row) return null;
    return {
      sessionId: row.session_id,
      tenantId: row.tenant_id,
      membershipId: row.membership_id,
      role: row.role,
      assignedSiteIds: Array.isArray(row.assigned_site_ids)
        ? row.assigned_site_ids
        : [],
      totpVerifiedAt: row.totp_verified_at
        ? new Date(row.totp_verified_at).toISOString()
        : null,
      phone: row.phone,
      fullName: row.full_name,
      employeeId: row.employee_id,
      totpSecretEncrypted: row.totp_secret_encrypted,
      totpEnabled: Boolean(row.totp_enabled),
    };
  }, overrideDb);
}

export async function requireHrmsSession(
  req: HrmsRequestLike,
  allowedRoles: HrmsRole[] = ALL_HRMS_ROLES,
  overrideDb?: Db,
): Promise<HrmsSessionContext> {
  assertVerifiedHrmsHost(req);
  const rawToken = readHrshramCookie(req);
  if (!rawToken) {
    throw unauthorized('HRSHRAM authentication required.');
  }
  const session = await resolveHrmsSessionFromToken(rawToken, overrideDb);
  if (!session) {
    throw unauthorized('Invalid or expired HRSHRAM session.');
  }
  if (!allowedRoles.includes(session.role)) {
    throw forbidden(
      `ROLE_FORBIDDEN: Role '${session.role}' cannot access this resource.`,
    );
  }
  return session;
}

export function requireFreshTotp(
  session: HrmsSessionContext,
  maxMinutes = 15,
): void {
  if (session.role !== 'COMPANY_OWNER') {
    throw forbidden(
      'MAKER_CHECKER_REQUIRED: Only COMPANY_OWNER can finalize or disburse payroll runs.',
    );
  }
  if (!session.totpVerifiedAt) {
    throw forbidden(
      'STEP_UP_2FA_REQUIRED: Fresh TOTP 2FA verification (<15m) is required to finalize payroll.',
    );
  }
  const verifiedMs = new Date(session.totpVerifiedAt).getTime();
  const ageMs = Date.now() - verifiedMs;
  if (Number.isNaN(verifiedMs) || ageMs > maxMinutes * 60 * 1000) {
    throw forbidden(
      'STEP_UP_2FA_EXPIRED: TOTP verification is older than 15 minutes. Please re-verify 2FA.',
    );
  }
}

export function assertSiteAccess(
  session: HrmsSessionContext,
  siteId?: string | null,
): void {
  if (!siteId) return;
  if (session.role === 'COMPANY_OWNER' || session.role === 'HR_PAYROLL_ADMIN') {
    return;
  }
  if (
    session.assignedSiteIds.length > 0 &&
    !session.assignedSiteIds.includes(siteId)
  ) {
    throw forbidden(
      'SITE_SCOPE_FORBIDDEN: Access restricted to assigned plant/site IDs.',
    );
  }
}

export async function appendHrmsAuditLog(
  tx: Queryable,
  input: {
    tenantId: string;
    actorMembershipId?: string | null;
    actorRole: string;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
): Promise<string> {
  const prevRes = await tx.query<{ entry_hash: string }>(
    `SELECT entry_hash FROM hrms.audit_logs
      WHERE tenant_id = $1
      ORDER BY id DESC
      LIMIT 1`,
    [input.tenantId],
  );
  const prevHash = prevRes.rows[0]?.entry_hash ?? 'GENESIS';
  const metadata = input.metadata ?? {};
  const entryHash = computeChainHash(prevHash, {
    tenantId: input.tenantId,
    actorMembershipId: input.actorMembershipId ?? null,
    actorRole: input.actorRole,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId ?? null,
    metadata,
  });

  await tx.query(
    `INSERT INTO hrms.audit_logs (
       tenant_id, actor_membership_id, actor_role, action,
       target_type, target_id, metadata, ip_address, user_agent,
       prev_hash, entry_hash
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11)`,
    [
      input.tenantId,
      input.actorMembershipId ?? null,
      input.actorRole,
      input.action,
      input.targetType,
      input.targetId ?? null,
      JSON.stringify(metadata),
      input.ipAddress ?? null,
      input.userAgent ?? null,
      prevHash,
      entryHash,
    ],
  );

  return entryHash;
}

export async function provisionOrFindTenantForEmployer(
  tx: Queryable,
  input: {
    shramkartEmployerId: string;
    companyName: string;
    gstin: string | null;
    ownerPhone: string;
    ownerName: string;
  },
): Promise<{ tenantId: string; membershipId: string }> {
  const keys = await generateTenantKeys();
  const slugBase = input.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  const slug = `${slugBase || 'factory'}-${crypto.randomBytes(3).toString('hex')}`;

  const res = await tx.query<{ tenant_id: string; membership_id: string }>(
    `SELECT * FROM hrms.provision_tenant($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      input.shramkartEmployerId,
      slug,
      input.companyName,
      input.gstin,
      'MH',
      keys.encryptedDek,
      keys.blindIndexSaltEncrypted,
      input.ownerPhone,
      input.ownerName,
    ],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error('Failed to provision HRSHRAM tenant.');
  }
  return {
    tenantId: row.tenant_id,
    membershipId: row.membership_id,
  };
}
