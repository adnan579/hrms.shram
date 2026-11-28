// Hardware Biometric Push Gateway Adapters (eSSL ADMS, ZKTeco Push SDK, Matrix COSEC)

export type BiometricVendor = 'ESSL' | 'ZKTECO' | 'MATRIX';

export type NormalizedBiometricPunch = {
  vendor: BiometricVendor;
  serialNumber: string;
  employeeCode: string;
  empCode: string;
  punchTimeIso: string;
  direction: 'IN' | 'OUT' | 'AUTO';
  punchType: 'IN' | 'OUT' | 'AUTO';
  rawPayload: Record<string, unknown>;
};

const COOLDOWN_MS = 3 * 60 * 1000; // 3-minute duplicate bounce window

/**
 * Normalizes vendor-specific biometric payloads (JSON or line-separated ADMS text)
 * into canonical punch events.
 */
export function normalizeBiometricPayload(
  vendorInput: string,
  payload: unknown,
  fallbackSerial = 'DEV-DEFAULT-01',
): NormalizedBiometricPunch[] {
  const upperVendor = vendorInput.toUpperCase();
  const vendor: BiometricVendor =
    upperVendor === 'ZKTECO' || upperVendor === 'MATRIX'
      ? upperVendor
      : 'ESSL';

  // Case A: eSSL / ZKTeco ADMS tab-separated text lines: `EMP-001\t2026-04-15 08:01:00\t0\t15`
  if (typeof payload === 'string') {
    const lines = payload
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsedLines: NormalizedBiometricPunch[] = [];
    for (const line of lines) {
      const parts = line.split('\t');
      const employeeCode = (parts[0] || '').trim();
      if (!employeeCode) continue;
      const rawTime = (parts[1] || '').trim();
      const isoGuess = rawTime.includes('T')
        ? rawTime
        : `${rawTime.replace(' ', 'T')}Z`;
      const parsedDate = new Date(isoGuess);
      const punchTimeIso = Number.isNaN(parsedDate.getTime())
        ? new Date().toISOString()
        : parsedDate.toISOString();
      const statusFlag = (parts[2] || '0').trim().toUpperCase();
      const direction: 'IN' | 'OUT' | 'AUTO' =
        statusFlag === '0' || statusFlag === 'IN'
          ? 'IN'
          : statusFlag === '1' || statusFlag === 'OUT'
            ? 'OUT'
            : 'AUTO';
      parsedLines.push({
        vendor,
        serialNumber: fallbackSerial,
        employeeCode,
        empCode: employeeCode,
        punchTimeIso,
        direction,
        punchType: direction,
        rawPayload: { rawLine: line },
      });
    }
    return parsedLines;
  }

  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const obj = payload as Record<string, unknown>;
  const serialNumber = String(
    obj.serialNumber ?? obj.sn ?? obj.SN ?? obj.device_id ?? fallbackSerial,
  ).trim();

  const list = Array.isArray(obj.records)
    ? obj.records
    : Array.isArray(obj.punches)
      ? obj.punches
      : Array.isArray(obj.events)
        ? obj.events
        : [obj];

  const normalized: NormalizedBiometricPunch[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const employeeCode = String(
      rec.employeeCode ??
        rec.emp_code ??
        rec.pin ??
        rec.PIN ??
        rec.user_id ??
        rec.userId ??
        '',
    ).trim();
    if (!employeeCode) continue;

    const rawTime =
      rec.punchTime ??
      rec.punch_time ??
      rec.event_datetime ??
      rec.timestamp ??
      rec.att_time ??
      new Date().toISOString();
    const parsedDate = new Date(String(rawTime));
    const punchTimeIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const rawDir = String(
      rec.direction ?? rec.status ?? rec.in_out ?? 'AUTO',
    ).toUpperCase();
    const direction: 'IN' | 'OUT' | 'AUTO' =
      rawDir === 'IN' || rawDir === '0'
        ? 'IN'
        : rawDir === 'OUT' || rawDir === '1'
          ? 'OUT'
          : 'AUTO';

    normalized.push({
      vendor,
      serialNumber,
      employeeCode,
      empCode: employeeCode,
      punchTimeIso,
      direction,
      punchType: direction,
      rawPayload: rec,
    });
  }

  return deduplicatePunchesWithCooldown(normalized);
}

/**
 * Filters out accidental double-taps within a 3-minute cooldown window per employee.
 */
export function deduplicatePunchesWithCooldown(
  punches: NormalizedBiometricPunch[],
  cooldownMs = COOLDOWN_MS,
): NormalizedBiometricPunch[] {
  const sorted = [...punches].sort(
    (a, b) =>
      new Date(a.punchTimeIso).getTime() - new Date(b.punchTimeIso).getTime(),
  );
  const lastSeenByEmp = new Map<string, number>();
  const accepted: NormalizedBiometricPunch[] = [];

  for (const p of sorted) {
    const ts = new Date(p.punchTimeIso).getTime();
    const code = p.employeeCode || p.empCode;
    const prev = lastSeenByEmp.get(code);
    if (prev !== undefined && Math.abs(ts - prev) < cooldownMs) {
      continue;
    }
    lastSeenByEmp.set(code, ts);
    accepted.push(p);
  }
  return accepted;
}
