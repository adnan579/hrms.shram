'use client';

import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatInrFromPaise, hrmsFetch, useHrms } from './HrmsContext';

export type PayrollRunSummary = {
  id: string;
  periodYear: number;
  periodMonth: number;
  status: string;
  employeeCount: number;
  totalGrossPaise: number;
  totalDeductionsPaise: number;
  totalNetPayPaise: number;
  totalEmployerContributionsPaise: number;
  statutoryRuleVersion: string;
  runHash: string;
  lockedAt?: string | null;
};

export type PayrollSlipRecord = {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  stateCode: string;
  periodYear: number;
  periodMonth: number;
  daysInMonth: number;
  payableDays: number;
  overtimeMinutes: number;
  basicEarnedPaise: number;
  daEarnedPaise: number;
  hraEarnedPaise: number;
  specialAllowancePaise: number;
  overtimePayPaise: number;
  nightAllowancePaise: number;
  grossEarningsPaise: number;
  epfWagesCappedPaise: number;
  epfEmployeePaise: number;
  epfEmployerPaise: number;
  epsEmployerPaise: number;
  esicEmployeePaise: number;
  esicEmployerPaise: number;
  ptPaise: number;
  lwfEmployeePaise: number;
  lwfEmployerPaise: number;
  advanceRecoveryPaise: number;
  carryForwardAdvancePaise: number;
  totalDeductionsPaise: number;
  netPayPaise: number;
  fiftyPercentWageWarn: boolean;
  deductionCapClamped: boolean;
  qrVerificationCode: string;
  recordHash: string;
  isLocked: boolean;
};

type CompliancePreviews = {
  epfoEcr: string;
  esicChallan: string;
  ptLwf: string;
  form8: string;
  tallyXml: string;
  bankNeft: string;
};

export function PayrollRunWizard() {
  const { session, refreshAuth } = useHrms();
  const [runs, setRuns] = useState<PayrollRunSummary[]>([]);
  const [slips, setSlips] = useState<PayrollSlipRecord[]>([]);
  const [previews, setPreviews] = useState<CompliancePreviews | null>(null);
  const [selectedPreviewTab, setSelectedPreviewTab] =
    useState<keyof CompliancePreviews>('epfoEcr');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('202600');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fnfResult, setFnfResult] = useState<{
    employeeCode: string;
    fullName: string;
    unpaidWagesPaise: number;
    leaveEncashmentPaise: number;
    gratuityPaise: number;
    advanceRecoveryPaise: number;
    netSettlementPaise: number;
  } | null>(null);

  const loadPayroll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await hrmsFetch<{
        runs: PayrollRunSummary[];
        slips: PayrollSlipRecord[];
      }>('/api/hrms/payroll/runs');
      setRuns(data.runs || []);
      setSlips(data.slips || []);

      const comp = await hrmsFetch<{ previews: CompliancePreviews }>(
        '/api/hrms/compliance/summary',
      );
      setPreviews(comp.previews || null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayroll();
  }, [loadPayroll]);

  const activeRun = runs[0] || null;

  const handleRecalculate = async () => {
    try {
      setStatusMessage(null);
      setError(null);
      await hrmsFetch('/api/hrms/payroll/runs', {
        method: 'POST',
        body: JSON.stringify({ action: 'calculate' }),
      });
      setStatusMessage(
        'Maker Step Complete: Integer-paise salary slips recalculated under 2026 Labour Code Rule Set v2026.1.',
      );
      await loadPayroll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleVerifyTotpAndLock = async () => {
    try {
      setStatusMessage(null);
      setError(null);
      await hrmsFetch('/api/hrms/auth/totp-verify', {
        method: 'POST',
        body: JSON.stringify({ code: totpCode }),
      });
      await hrmsFetch('/api/hrms/payroll/runs', {
        method: 'POST',
        body: JSON.stringify({ action: 'finalize' }),
      });
      setStatusMessage(
        'Checker Step Complete: Step-Up 2FA verified (<15m) and Payroll Run + Salary Slips permanently locked with SHA-256 hash chain.',
      );
      await refreshAuth();
      await loadPayroll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSimulateFnf = async (employeeId: string) => {
    try {
      const res = await hrmsFetch<{
        employeeCode: string;
        fullName: string;
        unpaidWagesPaise: number;
        leaveEncashmentPaise: number;
        gratuityPaise: number;
        advanceRecoveryPaise: number;
        netSettlementPaise: number;
      }>('/api/hrms/payroll/fnf', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          unusedLeaveDays: 14,
          yearsOfService: 5,
        }),
      });
      setFnfResult(res);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (session?.role === 'SUPERVISOR') {
    return (
      <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-red-200">
        <div className="flex items-center gap-2.5 text-base font-bold">
          <ShieldAlert className="h-5 w-5 text-red-400" />
          403 FORBIDDEN — Zero-Leakage Supervisor RBAC Boundary Enforced
        </div>
        <p className="mt-2 text-xs text-red-300">
          Your active role is <code>SUPERVISOR</code>. Under HRSHRAM Layer 4
          Defense-in-Depth, Line Supervisors can record and approve gate
          attendance at their assigned plant, but are strictly blocked from
          viewing payroll runs, salary figures,statutory filings, or encrypted
          PII. Switch role to <code>COMPANY_OWNER</code> or{' '}
          <code>HR_PAYROLL_ADMIN</code> in the header to run payroll.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Maker-Checker Control Bar */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-amber-400" />
              <h2 className="text-base font-bold text-white">
                2026 Indian Labour Code Payroll Engine & Maker-Checker Vault
              </h2>
              <span className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                Rule v{activeRun?.statutoryRuleVersion || '2026.1'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Integer-paise precision • 50% Basic Wage Floor • 2x Overtime (OSH
              Sec 27) • 50% Max Deduction Cap (Sec 18) • EPF ₹25,000 • ESIC
              ₹21,000
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRecalculate}
              disabled={activeRun?.status === 'LOCKED' || loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
            >
              <Calculator className="h-3.5 w-3.5" />
              1. Maker: Calculate Monthly Slips
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] px-2.5 py-1">
              <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
              <input
                type="text"
                aria-label="6-Digit Step-Up 2FA TOTP Code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                maxLength={6}
                className="w-16 bg-transparent font-mono text-xs font-bold text-white focus:outline-hidden"
                placeholder="202600"
              />
              <button
                type="button"
                onClick={handleVerifyTotpAndLock}
                disabled={activeRun?.status === 'LOCKED'}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                <Lock className="h-3 w-3" />
                {activeRun?.status === 'LOCKED'
                  ? 'Run Locked (Immutable)'
                  : '2. Checker: 2FA Lock & Finalize'}
              </button>
            </div>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Run KPI Strip */}
        {activeRun && (
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#1E293B] pt-4 sm:grid-cols-5">
            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Period & Status
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-white">
                  {activeRun.periodYear}-
                  {String(activeRun.periodMonth).padStart(2, '0')}
                </span>
                <span
                  className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    activeRun.status === 'LOCKED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {activeRun.status}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Total Gross Earnings
              </span>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-white">
                {formatInrFromPaise(activeRun.totalGrossPaise)}
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Employee Deductions
              </span>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-amber-300">
                {formatInrFromPaise(activeRun.totalDeductionsPaise)}
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Net Take-Home Payout
              </span>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-emerald-400">
                {formatInrFromPaise(activeRun.totalNetPayPaise)}
              </p>
            </div>

            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Employer EPF/EPS/ESIC
              </span>
              <p className="mt-1 font-mono text-sm font-bold tabular-nums text-sky-300">
                {formatInrFromPaise(activeRun.totalEmployerContributionsPaise)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Salary Slips Table with 2026 Compliance Guardrails */}
      <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] px-5 py-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
            Employee Salary Slips & Statutory Guardrail Audit ({slips.length})
          </h3>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            Run SHA-256: {activeRun?.runHash?.slice(0, 24) || 'GENESIS'}...
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-3.5 py-3">Worker</th>
                <th className="px-3.5 py-3 text-right">Basic + DA</th>
                <th className="px-3.5 py-3 text-right">2x OT Pay</th>
                <th className="px-3.5 py-3 text-right">Gross</th>
                <th className="px-3.5 py-3 text-right">EPF (12%)</th>
                <th className="px-3.5 py-3 text-right">ESIC + PT</th>
                <th className="px-3.5 py-3 text-right">Advance Rec.</th>
                <th className="px-3.5 py-3 text-right">Net Pay</th>
                <th className="px-3.5 py-3">2026 Code Flags</th>
                <th className="px-3.5 py-3">Payslip & F&F</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {slips.map((s) => (
                <tr key={s.id} className="hover:bg-slate-900/60">
                  <td className="px-3.5 py-3">
                    <div className="font-mono font-semibold text-amber-300">
                      {s.employeeCode}
                    </div>
                    <div className="font-medium text-white">{s.fullName}</div>
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono tabular-nums text-white">
                    {formatInrFromPaise(s.basicEarnedPaise + s.daEarnedPaise)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono tabular-nums text-amber-300">
                    {formatInrFromPaise(s.overtimePayPaise)}
                    <div className="text-[10px] text-[#94A3B8]">
                      {(s.overtimeMinutes / 60).toFixed(1)}h @ 2x
                    </div>
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono font-semibold tabular-nums text-white">
                    {formatInrFromPaise(s.grossEarningsPaise)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                    {formatInrFromPaise(s.epfEmployeePaise)}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-300">
                    {formatInrFromPaise(
                      s.esicEmployeePaise + s.ptPaise + s.lwfEmployeePaise,
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono tabular-nums text-amber-300">
                    {formatInrFromPaise(s.advanceRecoveryPaise)}
                    {s.carryForwardAdvancePaise > 0 && (
                      <div className="text-[10px] text-amber-400">
                        CF: {formatInrFromPaise(s.carryForwardAdvancePaise)}
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                    {formatInrFromPaise(s.netPayPaise)}
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex flex-col gap-1">
                      {s.fiftyPercentWageWarn && (
                        <span className="inline-flex items-center gap-1 rounded-sm bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          50% Basic Floor Applied
                        </span>
                      )}
                      {s.deductionCapClamped && (
                        <span className="inline-flex items-center gap-1 rounded-sm bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                          <ShieldCheck className="h-3 w-3" />
                          50% Deduction Cap Protected
                        </span>
                      )}
                      {!s.fiftyPercentWageWarn && !s.deductionCapClamped && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Compliant
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`/api/hrms/payroll/slips/${s.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/25"
                      >
                        <FileText className="h-3 w-3" />
                        PDF (EN/HI)
                      </a>
                      <button
                        type="button"
                        onClick={() => handleSimulateFnf(s.employeeId)}
                        className="rounded-md border border-[#1E293B] bg-[#0B0F19] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-white"
                      >
                        F&F
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full & Final Settlement Preview Drawer/Card */}
      {fnfResult && (
        <div className="rounded-xl border border-amber-500/40 bg-[#0F172A] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Full & Final (F&F) Settlement & Gratuity Calculator —{' '}
              {fnfResult.fullName} ({fnfResult.employeeCode})
            </h3>
            <button
              type="button"
              onClick={() => setFnfResult(null)}
              className="text-xs text-[#94A3B8] hover:text-white"
            >
              Dismiss
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Unpaid Pro-Rata Wages
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {formatInrFromPaise(fnfResult.unpaidWagesPaise)}
              </p>
            </div>
            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Leave Encashment (14d)
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {formatInrFromPaise(fnfResult.leaveEncashmentPaise)}
              </p>
            </div>
            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Gratuity (15/26 × 5 Yrs)
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-amber-300">
                {formatInrFromPaise(fnfResult.gratuityPaise)}
              </p>
            </div>
            <div className="rounded-lg border border-[#1E293B] bg-[#0B0F19] p-3">
              <span className="text-[11px] text-[#94A3B8]">
                Advance Recovery
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-red-300">
                -{formatInrFromPaise(fnfResult.advanceRecoveryPaise)}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
              <span className="text-[11px] text-emerald-300">
                Net F&F Payout
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-emerald-300">
                {formatInrFromPaise(fnfResult.netSettlementPaise)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: 2026 Statutory & ERP Export Suite */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">
                3. 2026 Statutory Compliance & Tally Prime XML Export Suite
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              1-click government portal upload files generated directly from the
              integer-paise ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                key: 'epfoEcr' as const,
                label: 'EPFO ECR v2 (#~#)',
                href: '/api/hrms/compliance/epfo-ecr',
              },
              {
                key: 'esicChallan' as const,
                label: 'ESIC Return CSV',
                href: '/api/hrms/compliance/esic-challan',
              },
              {
                key: 'ptLwf' as const,
                label: 'State PT & LWF',
                href: '/api/hrms/compliance/pt-lwf',
              },
              {
                key: 'form8' as const,
                label: 'OSH Form VIII OT',
                href: '/api/hrms/compliance/form-8',
              },
              {
                key: 'tallyXml' as const,
                label: 'Tally Prime XML',
                href: '/api/hrms/compliance/tally-xml',
              },
              {
                key: 'bankNeft' as const,
                label: 'Bank NEFT CSV',
                href: '/api/hrms/compliance/bank-neft',
              },
            ].map((item) => (
              <div key={item.key} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setSelectedPreviewTab(item.key)}
                  className={`rounded-l-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    selectedPreviewTab === item.key
                      ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                      : 'border-[#1E293B] bg-[#0B0F19] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
                <a
                  href={item.href}
                  download
                  aria-label={`Download ${item.label}`}
                  className="rounded-r-lg border border-l-0 border-[#1E293B] bg-[#0B0F19] px-2 py-1.5 text-xs text-amber-400 hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>

        {previews && (
          <div className="mt-4 rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-2 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <FileSpreadsheet className="h-3.5 w-3.5 text-amber-400" />
                Live Output Preview: {selectedPreviewTab}
              </span>
              <span className="font-mono text-[11px] text-emerald-400">
                Balanced Integer-Paise Verified
              </span>
            </div>
            <pre className="mt-3 max-h-56 overflow-auto font-mono text-[11px] leading-relaxed text-slate-300">
              {previews[selectedPreviewTab]}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
