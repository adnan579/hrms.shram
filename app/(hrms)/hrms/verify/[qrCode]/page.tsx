'use client';

import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  formatInrFromPaise,
  hrmsFetch,
} from '../../../../../src/hrms/components/HrmsContext';

type VerifiedSlip = {
  ok: boolean;
  tamperEvidentValid: boolean;
  slipId: string;
  companyName: string;
  employeeName: string;
  employeeCode: string;
  periodYear: number;
  periodMonth: number;
  grossEarningsPaise: number;
  totalDeductionsPaise: number;
  netPayPaise: number;
  recordHash: string;
  isLocked: boolean;
};

export default function HrmsVerifyPayslipPage() {
  const params = useParams<{ qrCode: string }>();
  const qrCode = params?.qrCode || '';
  const [data, setData] = useState<VerifiedSlip | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!qrCode) return;
    hrmsFetch<VerifiedSlip>(
      `/api/hrms/payroll/verify/${encodeURIComponent(qrCode)}`,
    )
      .then(setData)
      .catch((err) => setError((err as Error).message));
  }, [qrCode]);

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="rounded-2xl border border-[#1E293B] bg-[#0F172A] p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              HRSHRAM Tamper-Evident Payslip Certificate
            </h1>
            <p className="font-mono text-xs text-[#94A3B8]">Token: {qrCode}</p>
          </div>
        </div>

        {error && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <div className="mt-5 space-y-3 rounded-xl border border-emerald-500/30 bg-[#0B0F19] p-5 text-xs">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                AUTHENTIC & CRYPTOGRAPHICALLY VERIFIED
              </span>
              <span className="rounded-sm bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                2026 LABOUR CODE
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Employer:</span>
              <span className="font-bold text-white">{data.companyName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Employee:</span>
              <span className="font-bold text-white">
                {data.employeeName} ({data.employeeCode})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Payroll Period:</span>
              <span className="font-mono text-white">
                {data.periodYear}-{String(data.periodMonth).padStart(2, '0')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Gross Earnings:</span>
              <span className="font-mono text-white">
                {formatInrFromPaise(data.grossEarningsPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Total Deductions:</span>
              <span className="font-mono text-amber-300">
                {formatInrFromPaise(data.totalDeductionsPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#1E293B] pt-2.5 text-sm">
              <span className="font-bold text-white">Net Take-Home Pay:</span>
              <span className="font-mono font-bold text-emerald-400">
                {formatInrFromPaise(data.netPayPaise)}
              </span>
            </div>
            <div className="mt-3 rounded-lg border border-[#1E293B] bg-[#0F172A] p-2.5 font-mono text-[10px] text-[#94A3B8]">
              SHA-256 Record Hash: {data.recordHash}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
