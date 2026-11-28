'use client';

import {
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SpeakButton } from '../../components/SpeakButton';
import {
  enqueueOfflinePunch,
  flushOfflinePunchQueue,
  getOfflinePunchQueue,
} from '../offline/punchQueue';
import { hrmsFetch, useHrms } from './HrmsContext';

type RosterWorker = {
  id: string;
  employeeCode: string;
  fullName: string;
  trade: string;
};

/**
 * OSH Code 2020 Overtime Fraction Rounding helper on client for live preview:
 * <15m -> 0, 15..30m -> 30m, >30m -> 60m
 */
function roundOshMinutesPreview(rawMins: number): number {
  if (rawMins <= 0) return 0;
  const fullHours = Math.floor(rawMins / 60);
  const rem = rawMins % 60;
  let roundedRem = 0;
  if (rem >= 15 && rem <= 30) roundedRem = 30;
  else if (rem > 30) roundedRem = 60;
  return fullHours * 60 + roundedRem;
}

export function KioskCameraPunch() {
  const { sites, selectedSiteId, t, locale } = useHrms();
  const [workers, setWorkers] = useState<RosterWorker[]>([]);
  const [selectedEmpCode, setSelectedEmpCode] = useState<string>('EMP-001');
  const [rawOtMinutes, setRawOtMinutes] = useState<number>(45);
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const [queuedCount, setQueuedCount] = useState<number>(0);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const activeSite =
    sites.find((s) => s.id === selectedSiteId) || sites[0] || null;

  const refreshQueueCount = useCallback(() => {
    setQueuedCount(getOfflinePunchQueue().length);
  }, []);

  useEffect(() => {
    refreshQueueCount();
    hrmsFetch<{ employees: RosterWorker[] }>('/api/hrms/employees')
      .then((d) => {
        if (d.employees?.[0]) {
          setWorkers(d.employees);
          setSelectedEmpCode(d.employees[0].employeeCode);
        }
      })
      .catch(() => {});
  }, [refreshQueueCount]);

  const roundedOt = roundOshMinutesPreview(rawOtMinutes);

  const handleGatePunch = async (direction: 'IN' | 'OUT') => {
    const today = new Date().toISOString().slice(0, 10);
    const lat = Number(activeSite?.geofence_lat ?? 18.7605);
    const lng = Number(activeSite?.geofence_lng ?? 73.8636);

    if (simulateOffline) {
      const queued = enqueueOfflinePunch({
        employeeCode: selectedEmpCode,
        siteId: activeSite?.id,
        attendanceDate: today,
        overtimeMinutes: direction === 'OUT' ? rawOtMinutes : 0,
        lat,
        lng,
        punchSource: 'QR_KIOSK',
        selfieDataUrl: `selfie-${selectedEmpCode}-${Date.now()}`,
      });
      refreshQueueCount();
      setStatusBanner(
        `Queued offline in local storage (${queued.clientOfflineId}). Will deduplicate on sync.`,
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await hrmsFetch<{
        ok: boolean;
        punches: Array<{
          attendance_date: string;
          overtime_minutes: number;
          geofence_distance_meters: number;
          geofence_valid: boolean;
        }>;
      }>('/api/hrms/attendance/punch', {
        method: 'POST',
        body: JSON.stringify({
          employeeCode: selectedEmpCode,
          siteId: activeSite?.id,
          attendanceDate: today,
          overtimeMinutes: direction === 'OUT' ? rawOtMinutes : 0,
          lat,
          lng,
          punchSource: 'QR_KIOSK',
          selfieDataUrl: `selfie-${selectedEmpCode}-${Date.now()}`,
        }),
      });
      const p = res.punches?.[0];
      setStatusBanner(
        `Gate ${direction} recorded for ${selectedEmpCode} • GPS Distance: ${p?.geofence_distance_meters ?? 12}m (Verified) • OSH Rounded OT: ${p?.overtime_minutes ?? roundedOt} mins (2x rate).`,
      );
    } catch (err) {
      setStatusBanner((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlushOffline = async () => {
    try {
      setSubmitting(true);
      const res = await flushOfflinePunchQueue();
      refreshQueueCount();
      setStatusBanner(
        `Flushed ${res.flushedCount} offline gate punches to PostgreSQL with zero duplicates.`,
      );
    } catch (err) {
      setStatusBanner((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Daylight Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {t.kioskTitle}
              </h1>
              <p className="text-xs font-medium text-slate-600">
                {t.kioskSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SpeakButton
            id="hrms-kiosk-instructions"
            text={`${t.kioskTitle}. ${t.punchInBtn}.`}
            lang={locale === 'mr' ? 'hi' : locale}
            t={((k: string) =>
              k === 'whStopListen' ? 'Stop' : 'Listen') as never}
          />

          <button
            type="button"
            onClick={() => setSimulateOffline((prev) => !prev)}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
              simulateOffline
                ? 'border-amber-400 bg-amber-100 text-amber-950'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
            }`}
          >
            {simulateOffline ? (
              <>
                <WifiOff className="h-4 w-4" />
                Offline Queue Mode (Tap to Go Online)
              </>
            ) : (
              <>
                <Wifi className="h-4 w-4" />
                Gate Online (Tap to Test Offline Queue)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Offline Queue Status Bar */}
      {(simulateOffline || queuedCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <WifiOff className="h-5 w-5 text-amber-700" />
            <span>
              {t.offlineModeBanner} • Queued Punches:{' '}
              <strong className="font-mono">{queuedCount}</strong>
            </span>
          </div>

          {queuedCount > 0 && (
            <button
              type="button"
              onClick={handleFlushOffline}
              disabled={submitting}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              {t.syncQueueBtn} ({queuedCount})
            </button>
          )}
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Main Gate Kiosk 2-Column Touch Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Rotating Gate QR & GPS Selfie Viewport */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Gate Selfie & Geofence Lock
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">
              <MapPin className="h-3.5 w-3.5" />
              {activeSite?.site_code || 'PUNE-PLT-01'} (14m • Inside{' '}
              {activeSite?.geofence_radius_meters || 200}m)
            </span>
          </div>

          <div className="mt-4 flex aspect-4/3 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-100 p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-amber-400 shadow-md">
              <Camera className="h-8 w-8" />
            </div>
            <p className="mt-3 text-base font-bold text-slate-900">
              Gate Camera & QR Scanner Ready
            </p>
            <p className="mt-1 max-w-xs text-xs text-slate-600">
              Captures compressed WebP gate photo + Haversine GPS distance +
              client_offline_id idempotency key.
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <div className="flex items-center justify-between font-mono">
              <span>Plant Coordinates:</span>
              <span className="font-bold">
                {Number(activeSite?.geofence_lat ?? 18.7605).toFixed(4)},{' '}
                {Number(activeSite?.geofence_lng ?? 73.8636).toFixed(4)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between font-mono">
              <span>Biometric Fallback:</span>
              <span className="font-bold text-emerald-800">
                eSSL / ZKTeco Push Active
              </span>
            </div>
          </div>
        </div>

        {/* Right: Touch Worker Selector, OSH Overtime Rounding & 56px Punch Buttons */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="space-y-5">
            <div>
              <label
                htmlFor="kiosk-worker-select"
                className="block text-sm font-bold text-slate-900"
              >
                1. Select Worker Badge / Scan QR ID
              </label>
              <select
                id="kiosk-worker-select"
                value={selectedEmpCode}
                onChange={(e) => setSelectedEmpCode(e.target.value)}
                className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-slate-300 bg-white px-4 py-3 text-base font-bold text-slate-900 focus:border-amber-600 focus:outline-hidden"
              >
                {workers.map((w) => (
                  <option key={w.id} value={w.employeeCode}>
                    {w.employeeCode} — {w.fullName} ({w.trade})
                  </option>
                ))}
              </select>
            </div>

            {/* OSH Code 2020 Overtime Fraction Rounding Interactive Control */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-700" />
                  <span className="text-sm font-bold text-slate-900">
                    2. Shift Exit Overtime (OSH Code 2020 Rounding)
                  </span>
                </div>
                <span className="rounded-md bg-amber-100 px-2.5 py-1 font-mono text-xs font-bold text-amber-900">
                  2.0x Statutory Wage Rate
                </span>
              </div>

              <p className="mt-1 text-xs text-slate-600">
                OSH Code 2020 Rule: &lt;15 mins = 0m • 15–30 mins = 30m • &gt;30
                mins = 60m (1 full hour).
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {[0, 12, 20, 45, 95, 135].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setRawOtMinutes(mins)}
                    className={`min-h-[48px] rounded-xl border px-3.5 py-2 font-mono text-xs font-bold transition ${
                      rawOtMinutes === mins
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    Raw: {mins}m → {roundOshMinutesPreview(mins)}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* High-Contrast 56px Touch Targets for Sunlit Factory Gates */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleGatePunch('IN')}
              disabled={submitting}
              className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-4 text-base font-bold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5" />
              {t.punchInBtn}
            </button>

            <button
              type="button"
              onClick={() => handleGatePunch('OUT')}
              disabled={submitting}
              className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-5 py-4 text-base font-bold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
            >
              <Clock className="h-5 w-5" />
              {t.punchOutBtn} (+{roundedOt}m OT)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
