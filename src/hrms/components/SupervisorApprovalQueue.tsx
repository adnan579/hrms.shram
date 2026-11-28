'use client';

import { CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { hrmsFetch } from './HrmsContext';
import type { MusterAttendanceLog } from './MusterRollGrid';

export function SupervisorApprovalQueue({
  logs,
  onApproved,
}: {
  logs: MusterAttendanceLog[];
  onApproved?: () => void;
}) {
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const handleApprove = async (log: MusterAttendanceLog, extraOtMins?: number) => {
    try {
      setApprovingId(log.id);
      await hrmsFetch('/api/hrms/attendance/approve', {
        method: 'POST',
        body: JSON.stringify({
          logId: log.id,
          status:
            (extraOtMins ?? log.overtime_minutes) > 0 ? 'OVERTIME' : 'PRESENT',
          overtimeMinutes: extraOtMins ?? log.overtime_minutes,
        }),
      });
      onApproved?.();
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Line Supervisor Gate Punch & Overtime Verification Queue
          </h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Supervisors can verify gate punches and overtime minutes for their
            assigned plant without accessing salary or PII data (Zero-Leakage
            RBAC).
          </p>
        </div>
        <span className="rounded-sm bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
          {logs.length} Gate Logs
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
            <tr>
              <th className="px-3.5 py-2.5">Date</th>
              <th className="px-3.5 py-2.5">Employee</th>
              <th className="px-3.5 py-2.5">Source & GPS</th>
              <th className="px-3.5 py-2.5 text-right">Regular</th>
              <th className="px-3.5 py-2.5 text-right">Rounded OT</th>
              <th className="px-3.5 py-2.5">Verification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E293B]">
            {logs.slice(0, 12).map((log) => (
              <tr key={log.id} className="hover:bg-slate-900/50">
                <td className="px-3.5 py-2.5 font-mono text-[#94A3B8]">
                  {log.attendance_date}
                </td>
                <td className="px-3.5 py-2.5">
                  <span className="font-mono font-semibold text-amber-300">
                    {log.employee_code}
                  </span>{' '}
                  <span className="font-medium text-white">
                    {log.full_name}
                  </span>
                </td>
                <td className="px-3.5 py-2.5">
                  <span className="inline-flex items-center gap-1 rounded-sm bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200">
                    <MapPin className="h-3 w-3 text-emerald-400" />
                    {log.punch_source} ({log.geofence_distance_meters ?? 12}m)
                  </span>
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-white">
                  {(log.regular_minutes / 60).toFixed(1)}h
                </td>
                <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                  +{(log.overtime_minutes / 60).toFixed(1)}h (
                  {log.overtime_minutes}m)
                </td>
                <td className="px-3.5 py-2.5">
                  {log.supervisor_approved ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Approved
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApprove(log)}
                      disabled={approvingId === log.id}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {approvingId === log.id
                        ? 'Approving...'
                        : 'Approve OT'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
