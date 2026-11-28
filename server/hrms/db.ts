import { loadConfig } from '../config.ts';
import { createDb, type Db, type Queryable } from '../db.ts';
import { badRequest } from '../lib/errors.ts';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let hrmsPoolSingleton: Db | null = null;

export function assertValidUuid(value: string, label = 'tenantId'): string {
  const trimmed = (value || '').trim();
  if (!UUID_RE.test(trimmed)) {
    throw badRequest(`Invalid UUID for ${label}`);
  }
  return trimmed;
}

export function getHrmsBaseDb(fallbackDb?: Db): Db {
  if (fallbackDb) {
    return fallbackDb;
  }
  if (!hrmsPoolSingleton) {
    const url =
      process.env.HRMS_DATABASE_URL ||
      process.env.HRSHRAM_DATABASE_URL ||
      process.env.TEST_DATABASE_URL ||
      process.env.DATABASE_URL ||
      loadConfig().databaseUrl;
    hrmsPoolSingleton = createDb(url);
  }
  return hrmsPoolSingleton;
}

/**
 * Executes a callback inside a PostgreSQL transaction authenticated as `hrshram_app_user`
 * (NOSUPERUSER, NOBYPASSRLS) with `app.current_tenant_id` scoped to the transaction.
 * Guarantees 100% of queries pass through PostgreSQL FORCE ROW LEVEL SECURITY.
 */
export async function withTenantDb<T>(
  tenantId: string,
  fn: (tx: Queryable) => Promise<T>,
  overrideDb?: Db,
): Promise<T> {
  const validTenantId = assertValidUuid(tenantId, 'tenantId');
  const db = getHrmsBaseDb(overrideDb);

  return db.tx(async (tx) => {
    await tx.query('SET LOCAL ROLE hrshram_app_user');
    await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [
      validTenantId,
    ]);
    return fn(tx);
  });
}

/**
 * Executes a narrowly-scoped pre-tenant auth bootstrap query (e.g. `hrms.resolve_session`,
 * `hrms.consume_sso_code`, `hrms.provision_tenant`, `hrms.verify_qr_slip`) as `hrshram_app_user`
 * using the `SECURITY DEFINER` stored procedures defined in `003_hrms_init.sql` & `006_hrms_enterprise_scale.sql`.
 */
export async function withAuthBootstrapDb<T>(
  fn: (tx: Queryable) => Promise<T>,
  overrideDb?: Db,
): Promise<T> {
  const db = getHrmsBaseDb(overrideDb);
  return db.tx(async (tx) => {
    await tx.query('SET LOCAL ROLE hrshram_app_user');
    return fn(tx);
  });
}
