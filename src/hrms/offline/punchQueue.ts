'use client';

export type QueuedOfflinePunch = {
  clientOfflineId: string;
  employeeId?: string;
  employeeCode: string;
  siteId?: string;
  attendanceDate: string;
  overtimeMinutes: number;
  lat: number;
  lng: number;
  punchSource: 'QR_KIOSK' | 'GPS_SELFIE';
  selfieDataUrl?: string;
  queuedAtIso: string;
};

const STORAGE_KEY = 'hrshram_offline_punch_queue_v1';

export function getOfflinePunchQueue(): QueuedOfflinePunch[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflinePunch(
  item: Omit<QueuedOfflinePunch, 'clientOfflineId' | 'queuedAtIso'>,
): QueuedOfflinePunch {
  const entry: QueuedOfflinePunch = {
    ...item,
    clientOfflineId: `off-${item.employeeCode}-${item.attendanceDate}-${Date.now().toString(36)}`,
    queuedAtIso: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    const current = getOfflinePunchQueue();
    const updated = [...current, entry];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return entry;
}

export function clearOfflinePunchQueue(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export async function flushOfflinePunchQueue(): Promise<{
  flushedCount: number;
  remainingCount: number;
}> {
  const queue = getOfflinePunchQueue();
  if (queue.length === 0) {
    return { flushedCount: 0, remainingCount: 0 };
  }

  const res = await fetch('/api/hrms/attendance/punch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-hrshram-client': '1',
    },
    body: JSON.stringify({ punches: queue }),
  });

  if (!res.ok) {
    throw new Error(`Sync failed with status ${res.status}`);
  }

  clearOfflinePunchQueue();
  return {
    flushedCount: queue.length,
    remainingCount: 0,
  };
}
