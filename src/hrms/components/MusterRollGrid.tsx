'use client';

import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Cpu,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { hrmsFetch, useHrms } from './HrmsContext';
import { SupervisorApprovalQueue } from './SupervisorApprovalQueue';

export type MusterAttendanceLog = {
  id: string;
  employee_id: string;
  employee_code: string;
  full_name: string;
  trade: string;
  attendance_date: string;
  punch_source: string;
  geofence_distance_meters: number | null;
  geofence_valid: boolean;
  status: string;
  regular_minutes: number;
  overtime_minutes: number;
  supervisor_approved: boolean;
};

export type MusterWorkerSummary = {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  trade: string;
  presentDays: number;
  totalOtMinutes: number;
  otCapStatus: {
    capMinutes: number;
    usedMinutes: number;
    utilizationPct: number;
    warning80Pct: boolean;
    exceeded100Pct: boolean;
  };
};

export function MusterRollGrid() {
  const { selectedSiteId } = useHrms();
  const [summary, setSummary] = useState<MusterWorkerSummary[]>([]);
  const [logs, setLogs] = useState<MusterAttendanceLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [bioMsg, setBioMsg] = useState<string | null>(null);

  const loadMuster = useCallback(async () => {
    try {
      setLoading(true);
      const q =
        selectedSiteId && selectedSiteId !== 'ALL'
          ? `?siteId=${encodeURIComponent(selectedSiteId)}`
          : '';
      const data = await hrmsFetch<{
        logs: MusterAttendanceLog[];
        musterSummary: MusterWorkerSummary[];
      }>(`/api/hrms/attendance/muster${q}`);
      setLogs(data.logs || []);
      setSummary(data.musterSummary || []);
    } catch {
      setLogs([]);
      setSummary([]);
    } finally {
      setLoading(false);
    }
  }, [selectedSiteId]);

  useEffect(() => {
    loadMuster();
  }, [loadMuster]);

  const simulateBiometricPush = async () => {
    try {
      setBioMsg(null);
      const res = await hrmsFetch<{
        vendor: string;
        normalizedCount: number;
        matchedEmployeePunches: number;
      }>('/api/hrms/biometric/push/ESSL', {
        method: 'POST',
        body: JSON.stringify({
          serialNumber: 'ESSL-CHAKAN-GATE1',
          records: [
            {
              pin: 'EMP-001',
              punch_time: new Date().toISOString(),
              status: 'IN',
            },
            {
              pin: 'EMP-002',
              punch_time: new Date().toISOString(),
              status: 'IN',
            },
          ],
        }),
      });
      setBioMsg(
        `Ingested ${res.matchedEmployeePunches} hardware biometric punches from ${res.vendor} ADMS Gateway (3-minute duplicate bounce protection active).`,
      );
      await loadMuster();
    } catch (err) {
      setBioMsg((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Hardware Biometric Simulator */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-bold text-white">
              Monthly Muster Roll & OSH Code Quarterly Overtime Cap Tracker
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Enforces OSH Code 2020 Section 27: 2.0x overtime wage rate +
            quarterly overtime cap monitoring (125 hrs MH/GJ • 144 hrs Central).
          </p>
        </div>

        <button
          type="button"
          onClick={simulateBiometricPush}
          className="inline-flex items-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
        >
          <Cpu className="h-4 w-4" />
          Simulate eSSL / ZKTeco Hardware Push
        </button>
      </div>

      {bioMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bioMsg}</span>
        </div>
      )}

      {/* Muster Roll & Quarterly OT Cap Table */}
      <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A]">
        <div className="border-b border-[#1E293B] px-5 py-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
            Active Plant Muster & Overtime Cap Utilization ({summary.length}{' '}
            Workers)
          </h3>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-[#94A3B8]">
            Loading plant muster roll...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Worker & Trade</th>
                  <th className="px-4 py-3 text-right">Payable Days</th>
                  <th className="px-4 py-3 text-right">Approved OT (2x)</th>
                  <th className="px-4 py-3">
                    OSH Quarterly OT Cap (125h Limit)
                  </th>
                  <th className="px-4 py-3">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {summary.map((row) => {
                  const otHours = (row.totalOtMinutes / 60).toFixed(1);
                  const capHours = (row.otCapStatus.capMinutes / 60).toFixed(0);
                  return (
                    <tr
                      key={row.employeeId}
                      className="hover:bg-slate-900/60"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-amber-300">
                        {row.employeeCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">
                          {row.fullName}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {row.trade}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-white">
                        {row.presentDays} / 26d
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-amber-300">
                        {otHours} hrs ({row.totalOtMinutes}m)
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className={`h-full ${
                                row.otCapStatus.exceeded100Pct
                                  ? 'bg-red-500'
                                  : row.otCapStatus.warning80Pct
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{
                                width: `${Math.min(100, Math.max(8, row.otCapStatus.utilizationPct))}%`,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                            {otHours}h / {capHours}h (
                            {row.otCapStatus.utilizationPct}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.otCapStatus.exceeded100Pct ? (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                            <AlertTriangle className="h-3 w-3" />
                            Cap Exceeded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <Clock className="h-3 w-3" />
                            OSH Sec 27 Compliant
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Supervisor Overtime & Gate Punch Approval Queue */}
      <SupervisorApprovalQueue logs={logs} onApproved={loadMuster} />
    </div>
  );
}
