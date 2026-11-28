'use client';

import {
  CheckCircle2,
  Download,
  FileCheck2,
  QrCode,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SpeakButton } from '../../components/SpeakButton';
import { formatInrFromPaise, hrmsFetch, useHrms } from './HrmsContext';
import type { PayrollSlipRecord } from './PayrollRunWizard';

type QrVerifyResult = {
  ok: boolean;
  tamperEvidentValid: boolean;
  companyName: string;
  employeeName: string;
  employeeCode: string;
  periodYear: number;
  periodMonth: number;
  grossEarningsPaise: number;
  totalDeductionsPaise: number;
  netPayPaise: number;
  recordHash: string;
};

export function WorkerEssHome() {
  const { t, locale } = useHrms();
  const [slips, setSlips] = useState<PayrollSlipRecord[]>([]);
  const [selectedSlipIndex, setSelectedSlipIndex] = useState(0);
  const [qrInput, setQrInput] = useState('');
  const [qrVerified, setQrVerified] = useState<QrVerifyResult | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  const loadSlips = useCallback(async () => {
    try {
      const data = await hrmsFetch<{ slips: PayrollSlipRecord[] }>(
        '/api/hrms/payroll/runs',
      );
      if (data.slips?.[0]) {
        setSlips(data.slips);
        setQrInput(data.slips[0].qrVerificationCode);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSlips();
  }, [loadSlips]);

  const activeSlip = slips[selectedSlipIndex] || slips[0] || null;

  const handleVerifyQr = async (codeToVerify?: string) => {
    const code = (codeToVerify ?? qrInput).trim();
    if (!code) return;
    try {
      setQrError(null);
      const data = await hrmsFetch<QrVerifyResult>(
        `/api/hrms/payroll/verify/${encodeURIComponent(code)}`,
      );
      setQrVerified(data);
    } catch (err) {
      setQrVerified(null);
      setQrError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Daylight ESS Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{t.essTitle}</h1>
              <p className="text-xs font-medium text-slate-600">
                {t.essSubtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {slips.length > 1 && (
            <select
              aria-label="Select Worker Passbook"
              value={selectedSlipIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                setSelectedSlipIndex(idx);
                if (slips[idx]) {
                  setQrInput(slips[idx].qrVerificationCode);
                  setQrVerified(null);
                }
              }}
              className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-900"
            >
              {slips.map((s, idx) => (
                <option key={s.id} value={idx}>
                  {s.employeeCode} — {s.fullName}
                </option>
              ))}
            </select>
          )}

          {activeSlip && (
            <SpeakButton
              id={`hrms-slip-${activeSlip.id}`}
              text={t.speakSummaryText(
                activeSlip.fullName,
                Math.round(activeSlip.netPayPaise / 100).toLocaleString(
                  'en-IN',
                ),
                activeSlip.payableDays,
                (activeSlip.overtimeMinutes / 60).toFixed(1),
              )}
              lang={locale === 'mr' ? 'hi' : locale}
              t={((k: string) =>
                k === 'whStopListen' ? 'Stop' : 'Listen') as never}
            />
          )}
        </div>
      </div>

      {activeSlip && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: High-Contrast Bilingual Payslip Passbook Card */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-amber-400">
                  {activeSlip.employeeCode}
                </span>
                <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                  {activeSlip.fullName}
                </h2>
                <p className="text-xs text-slate-600">
                  Period: {activeSlip.periodYear}-
                  {String(activeSlip.periodMonth).padStart(2, '0')} • Payable
                  Days: {activeSlip.payableDays} / {activeSlip.daysInMonth} •
                  Overtime (2x): {(activeSlip.overtimeMinutes / 60).toFixed(1)}{' '}
                  hrs
                </p>
              </div>

              <a
                href={`/api/hrms/payroll/slips/${activeSlip.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D97706] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
              >
                <Download className="h-4 w-4" />
                {t.downloadPayslipPdf}
              </a>
            </div>

            {/* Net Pay Highlight Box */}
            <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50/70 p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                {t.netPayLabel}
              </span>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono text-3xl font-extrabold tabular-nums text-emerald-950">
                  {formatInrFromPaise(activeSlip.netPayPaise)}
                </span>
                <span className="rounded-md bg-emerald-200/80 px-2.5 py-1 text-xs font-bold text-emerald-950">
                  50% Max Deduction Protected
                </span>
              </div>
            </div>

            {/* Bilingual Earnings vs Deductions Breakdown */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-bold uppercase text-slate-700">
                  {t.grossPayLabel}
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Basic + DA / मूल वेतन:
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatInrFromPaise(
                        activeSlip.basicEarnedPaise + activeSlip.daEarnedPaise,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      HRA + Allowances / भत्ते:
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      {formatInrFromPaise(
                        activeSlip.hraEarnedPaise +
                          activeSlip.specialAllowancePaise,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      2x Overtime / ओवरटाइम:
                    </span>
                    <span className="font-mono font-bold text-amber-800">
                      +{formatInrFromPaise(activeSlip.overtimePayPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                    <span>Gross Total / कुल:</span>
                    <span className="font-mono">
                      {formatInrFromPaise(activeSlip.grossEarningsPaise)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-bold uppercase text-slate-700">
                  {t.deductionsLabel}
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      EPF (12%) / भविष्य निधि:
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      -{formatInrFromPaise(activeSlip.epfEmployeePaise)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      ESIC (0.75%) + PT / बीमा:
                    </span>
                    <span className="font-mono font-bold text-slate-900">
                      -
                      {formatInrFromPaise(
                        activeSlip.esicEmployeePaise +
                          activeSlip.ptPaise +
                          activeSlip.lwfEmployeePaise,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      {t.advanceBalanceLabel}:
                    </span>
                    <span className="font-mono font-bold text-amber-900">
                      -{formatInrFromPaise(activeSlip.advanceRecoveryPaise)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                    <span>Total Deductions / कुल कटौती:</span>
                    <span className="font-mono">
                      -{formatInrFromPaise(activeSlip.totalDeductionsPaise)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Tamper-Evident Payslip QR Verification Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-amber-700" />
                <h3 className="text-base font-bold text-slate-900">
                  {t.verifyQrLabel}
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Every HRSHRAM payslip embeds a cryptographic QR verification
                token backed by the SHA-256 hash chain so workers, labour
                inspectors, and banks can verify authenticity.
              </p>

              <div className="mt-4 space-y-3">
                <label className="block text-xs font-bold text-slate-800">
                  QR Verification Code
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs font-bold text-slate-900"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => handleVerifyQr()}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <FileCheck2 className="h-4 w-4" />
                  Verify Payslip Cryptographic Hash
                </button>
              </div>

              {qrError && (
                <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-900">
                  {qrError}
                </div>
              )}

              {qrVerified && (
                <div className="mt-4 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                    <ShieldCheck className="h-4 w-4" />
                    TAMPER-EVIDENT HASH VERIFIED
                  </div>
                  <div className="mt-2 space-y-1 font-mono text-[11px]">
                    <div>Employer: {qrVerified.companyName}</div>
                    <div>
                      Worker: {qrVerified.employeeName} (
                      {qrVerified.employeeCode})
                    </div>
                    <div>
                      Verified Net Pay:{' '}
                      {formatInrFromPaise(qrVerified.netPayPaise)}
                    </div>
                    <div className="break-all text-[10px] text-emerald-800">
                      SHA-256: {qrVerified.recordHash}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                DPDP Act 2023 Worker Privacy Guarantee
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Your Aadhaar is masked to last-4 digits and your Bank Account &
                PAN are encrypted with AES-256-GCM envelope keys.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
