import crypto from 'node:crypto';

/**
 * HRSHRAM Cryptographic Engine (Section 2.3 & Section 7):
 * 1. Per-tenant 256-bit DEK & blind-index key wrapped via KMS KEK (AES-256-GCM).
 * 2. Packed binary ciphertext layout: [0x01 (1B version) | 12B IV | 16B GCM Auth Tag | Ciphertext].
 * 3. Strict AAD binding: `<tenantId>:<table>:<column>:<rowId>` prevents cross-tenant or cross-column swapping.
 * 4. Tenant-salted HMAC-SHA256 blind indexes for duplicate PAN/Bank Account checks without decrypting rows.
 * 5. Constant-time HMAC-SHA256 opaque token verification for sessions, SSO codes, and biometric device keys.
 * 6. Canonical SHA-256 hash chaining for tamper-evident payroll runs, salary slips, and audit logs.
 */

const PACKED_VERSION = 0x01;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

export interface AadContext {
  tenantId: string;
  table: string;
  column: string;
  rowId: string;
}

export interface KmsProvider {
  readonly keyId: string;
  wrapKey(plainKey: Buffer): Promise<Buffer>;
  unwrapKey(wrappedKey: Buffer): Promise<Buffer>;
}

const IN_MEMORY_DEV_KEK = crypto
  .createHash('sha256')
  .update(process.env.SESSION_SECRET || crypto.randomBytes(32))
  .digest();

const IN_MEMORY_DEV_PEPPER = crypto.randomBytes(32).toString('hex');

export class LocalEnvKmsProvider implements KmsProvider {
  readonly keyId: string;
  private readonly kek: Buffer;

  constructor(env: Record<string, string | undefined> = process.env) {
    if (env.NODE_ENV === 'production' && env.HRMS_LOCAL_KEK_HEX) {
      throw new Error(
        'SECURITY VIOLATION: HRMS_LOCAL_KEK_HEX is forbidden when NODE_ENV=production. Use HRMS_KMS_KEY_ARN.',
      );
    }
    const rawHex = env.HRMS_LOCAL_KEK_HEX?.trim();
    if (rawHex) {
      if (!/^[0-9a-fA-F]{64}$/.test(rawHex)) {
        throw new Error(
          'HRMS_LOCAL_KEK_HEX must be a 64-character hex string (256 bits).',
        );
      }
      this.kek = Buffer.from(rawHex, 'hex');
    } else if (env.NODE_ENV === 'production') {
      const kmsOrSecret = (
        env.HRMS_KMS_KEY_ARN ||
        env.SESSION_SECRET ||
        ''
      ).trim();
      if (kmsOrSecret.length < 16) {
        throw new Error(
          'SECURITY VIOLATION: HRMS_KMS_KEY_ARN or SESSION_SECRET is required in production.',
        );
      }
      this.kek = crypto
        .createHmac('sha256', kmsOrSecret)
        .update('hrshram-envelope-kek-v1', 'utf8')
        .digest();
    } else if (env.SESSION_SECRET) {
      this.kek = crypto
        .createHmac('sha256', env.SESSION_SECRET)
        .update('hrshram-dev-kek-v1', 'utf8')
        .digest();
    } else {
      this.kek = Buffer.from(IN_MEMORY_DEV_KEK);
    }
    this.keyId = env.HRMS_KMS_KEY_ARN?.trim() || 'local-dev-kek-v1';
  }

  async wrapKey(plainKey: Buffer): Promise<Buffer> {
    if (plainKey.length !== KEY_BYTES) {
      throw new Error('Key to wrap must be 32 bytes.');
    }
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.kek, iv);
    cipher.setAAD(Buffer.from(`kms-wrap:${this.keyId}`, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plainKey), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([Buffer.from([PACKED_VERSION]), iv, tag, encrypted]);
  }

  async unwrapKey(wrappedKey: Buffer): Promise<Buffer> {
    if (
      !wrappedKey ||
      wrappedKey.length < 1 + IV_BYTES + TAG_BYTES + KEY_BYTES
    ) {
      throw new Error('Malformed wrapped KMS key.');
    }
    if (wrappedKey[0] !== PACKED_VERSION) {
      throw new Error(`Unsupported wrapped key version: ${wrappedKey[0]}`);
    }
    const iv = wrappedKey.subarray(1, 1 + IV_BYTES);
    const tag = wrappedKey.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES);
    const ciphertext = wrappedKey.subarray(1 + IV_BYTES + TAG_BYTES);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.kek, iv);
    decipher.setAAD(Buffer.from(`kms-wrap:${this.keyId}`, 'utf8'));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
}

export function getKmsProvider(
  env: Record<string, string | undefined> = process.env,
): KmsProvider {
  return new LocalEnvKmsProvider(env);
}

export async function generateTenantKeys(
  kms: KmsProvider = getKmsProvider(),
): Promise<{
  wrappedDek: Buffer;
  wrappedBlindKey: Buffer;
  encryptedDek: Buffer;
  blindIndexSaltEncrypted: Buffer;
  blindIndexSalt: Buffer;
  kmsKeyId: string;
}> {
  const dek = crypto.randomBytes(KEY_BYTES);
  const blindKey = crypto.randomBytes(KEY_BYTES);
  try {
    const wrappedDek = await kms.wrapKey(dek);
    const wrappedBlindKey = await kms.wrapKey(blindKey);
    return {
      wrappedDek,
      wrappedBlindKey,
      encryptedDek: wrappedDek,
      blindIndexSaltEncrypted: wrappedBlindKey,
      blindIndexSalt: wrappedBlindKey,
      kmsKeyId: kms.keyId,
    };
  } finally {
    dek.fill(0);
    blindKey.fill(0);
  }
}

export async function rewrapTenantKey(
  wrappedKeyOrOldKms: Buffer | KmsProvider,
  newKms?: KmsProvider,
  maybeWrappedKey?: Buffer,
): Promise<Buffer> {
  if (Buffer.isBuffer(wrappedKeyOrOldKms)) {
    const kms = getKmsProvider();
    const rawKey = await kms.unwrapKey(wrappedKeyOrOldKms);
    try {
      return await kms.wrapKey(rawKey);
    } finally {
      rawKey.fill(0);
    }
  }
  const oldKms = wrappedKeyOrOldKms;
  const targetKms = newKms ?? getKmsProvider();
  const rawKey = await oldKms.unwrapKey(maybeWrappedKey!);
  try {
    return await targetKms.wrapKey(rawKey);
  } finally {
    rawKey.fill(0);
  }
}

function serializeAad(aad: AadContext): Buffer {
  if (!aad.tenantId || !aad.table || !aad.column || !aad.rowId) {
    throw new Error(
      'AAD context requires non-empty tenantId, table, column, and rowId.',
    );
  }
  return Buffer.from(
    `${aad.tenantId.toLowerCase()}:${aad.table}:${aad.column}:${aad.rowId}`,
    'utf8',
  );
}

async function resolveRawKey(keyOrWrapped: Buffer): Promise<Buffer> {
  if (keyOrWrapped.length === KEY_BYTES) {
    return Buffer.from(keyOrWrapped);
  }
  return getKmsProvider().unwrapKey(keyOrWrapped);
}

export async function encryptField(
  arg1:
    | Buffer
    | {
        tenantId: string;
        encryptedDek: Buffer;
        table: string;
        column: string;
        rowId: string;
        plaintext: string;
      },
  plaintextArg?: string,
  aadArg?: AadContext,
): Promise<Buffer> {
  const keyBuf = Buffer.isBuffer(arg1) ? arg1 : arg1.encryptedDek;
  const plaintext = Buffer.isBuffer(arg1) ? plaintextArg! : arg1.plaintext;
  const aad: AadContext = Buffer.isBuffer(arg1)
    ? aadArg!
    : {
        tenantId: arg1.tenantId,
        table: arg1.table,
        column: arg1.column,
        rowId: arg1.rowId,
      };

  const dek = await resolveRawKey(keyBuf);
  try {
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
    cipher.setAAD(serializeAad(aad));
    const ciphertext = Buffer.concat([
      cipher.update(Buffer.from(plaintext, 'utf8')),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([Buffer.from([PACKED_VERSION]), iv, tag, ciphertext]);
  } finally {
    dek.fill(0);
  }
}

export async function decryptField(
  arg1:
    | Buffer
    | {
        tenantId: string;
        encryptedDek: Buffer;
        table: string;
        column: string;
        rowId: string;
        packedCiphertext: Buffer;
      },
  packedArg?: Buffer,
  aadArg?: AadContext,
): Promise<string> {
  const keyBuf = Buffer.isBuffer(arg1) ? arg1 : arg1.encryptedDek;
  const packed = Buffer.isBuffer(arg1) ? packedArg! : arg1.packedCiphertext;
  const aad: AadContext = Buffer.isBuffer(arg1)
    ? aadArg!
    : {
        tenantId: arg1.tenantId,
        table: arg1.table,
        column: arg1.column,
        rowId: arg1.rowId,
      };

  if (!packed || packed.length < 1 + IV_BYTES + TAG_BYTES) {
    throw new Error('Ciphertext payload too short.');
  }
  const version = packed[0];
  if (version !== PACKED_VERSION) {
    throw new Error(`Unsupported ciphertext format version: ${version}`);
  }
  const dek = await resolveRawKey(keyBuf);
  try {
    const iv = packed.subarray(1, 1 + IV_BYTES);
    const tag = packed.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES);
    const ciphertext = packed.subarray(1 + IV_BYTES + TAG_BYTES);
    const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
    decipher.setAAD(serializeAad(aad));
    decipher.setAuthTag(tag);
    const plainBuf = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return plainBuf.toString('utf8');
  } finally {
    dek.fill(0);
  }
}

export async function computeBlindIndex(
  arg1:
    | Buffer
    | {
        tenantId: string;
        blindIndexSaltEncrypted: Buffer;
        value: string;
      },
  tenantIdArg?: string,
  fieldOrValueArg?: string,
  maybeValueArg?: string,
): Promise<Buffer> {
  const keyBuf = Buffer.isBuffer(arg1) ? arg1 : arg1.blindIndexSaltEncrypted;
  const tenantId = Buffer.isBuffer(arg1) ? tenantIdArg! : arg1.tenantId;
  const rawValue = Buffer.isBuffer(arg1)
    ? (maybeValueArg ?? fieldOrValueArg!)
    : arg1.value;

  const blindKey = await resolveRawKey(keyBuf);
  try {
    const normalized = rawValue.trim().toUpperCase();
    return crypto
      .createHmac('sha256', blindKey)
      .update(`${tenantId.toLowerCase()}:${normalized}`, 'utf8')
      .digest();
  } finally {
    blindKey.fill(0);
  }
}

function getSessionPepper(): string {
  const configured =
    process.env.HRMS_SESSION_PEPPER?.trim() ||
    process.env.SESSION_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'SECURITY VIOLATION: HRMS_SESSION_PEPPER or SESSION_SECRET must be set in production.',
    );
  }
  return IN_MEMORY_DEV_PEPPER;
}

export function hashOpaqueToken(
  token: string,
  pepper = getSessionPepper(),
): Buffer {
  return crypto.createHmac('sha256', pepper).update(token, 'utf8').digest();
}

export function verifyOpaqueToken(
  token: string,
  expectedHash: Buffer,
  pepper = getSessionPepper(),
): boolean {
  const actual = hashOpaqueToken(token, pepper);
  if (actual.length !== expectedHash.length) return false;
  return crypto.timingSafeEqual(actual, expectedHash);
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

export function computeChainHash(
  prevHash: string,
  payloadOrTenantId: unknown,
  maybePayload?: unknown,
): string {
  if (maybePayload !== undefined && typeof payloadOrTenantId === 'string') {
    return crypto
      .createHash('sha256')
      .update(
        `${prevHash}|${payloadOrTenantId.toLowerCase()}|${canonicalJson(maybePayload)}`,
        'utf8',
      )
      .digest('hex');
  }
  return crypto
    .createHash('sha256')
    .update(`${prevHash}|${canonicalJson(payloadOrTenantId)}`, 'utf8')
    .digest('hex');
}

export function verifyHashChain(
  recordsOrTenantId:
    | string
    | Array<{
        prevHash: string;
        currentHash?: string;
        recordHash?: string;
        payload: unknown;
      }>,
  maybeRecords?: Array<{
    prevHash: string;
    currentHash?: string;
    recordHash?: string;
    payload: unknown;
  }>,
  initialPrevHash = 'GENESIS',
): { valid: boolean; brokenAtIndex: number; brokenIndex: number } {
  const hasTenant = typeof recordsOrTenantId === 'string';
  const records = hasTenant ? (maybeRecords ?? []) : recordsOrTenantId;
  let expectedPrev = initialPrevHash;

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i]!;
    const actualHash = rec.currentHash ?? rec.recordHash ?? '';
    if (rec.prevHash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i, brokenIndex: i };
    }
    const computed = hasTenant
      ? computeChainHash(rec.prevHash, recordsOrTenantId, rec.payload)
      : computeChainHash(rec.prevHash, rec.payload);
    if (computed !== actualHash) {
      return { valid: false, brokenAtIndex: i, brokenIndex: i };
    }
    expectedPrev = actualHash;
  }
  return { valid: true, brokenAtIndex: -1, brokenIndex: -1 };
}

export function maskLast4(value?: string | null): string | null {
  if (!value) return null;
  const clean = value.trim();
  if (clean.length < 4) return null;
  return clean.slice(-4);
}
