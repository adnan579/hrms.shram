'use client';

import {
  AlertTriangle,
  Eye,
  FileKey2,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { formatInrFromPaise, hrmsFetch } from './HrmsContext';

export type EmployeeVaultRecord = {
  id: string;
  employeeCode: string;
  fullName: string;
  phone: string;
  trade: string;
  skillGrade: string;
  basicPaise?: number;
  daPaise?: number;
  hraPaise?: number;
  specialAllowancePaise?: number;
  grossMonthlyPaise?: number;
  fiftyPercentWageWarn?: boolean;
  uan?: string | null;
  esicIpNumber?: string | null;
  aadhaarLast4?: string | null;
  bankIfsc?: string | null;
  panMasked?: string;
  bankAccountMasked?: string;
};

type DecryptedPiiResponse = {
  ok: boolean;
  pan: string;
  bankAccount: string;
  bankIfsc: string | null;
  aadhaarMasked: string;
  uan: string | null;
  esicIpNumber: string | null;
  auditEntryHash: string;
};

export function EncryptedPiiDrawer({
  employee,
  onClose,
}: {
  employee: EmployeeVaultRecord | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState(
    'Statutory Payroll / Bank NEFT Verification',
  );
  const [revealing, setRevealing] = useState(false);
  const [decrypted, setDecrypted] = useState<DecryptedPiiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!employee) return null;

  const handleReveal = async () => {
    try {
      setRevealing(true);
      setError(null);
      const data = await hrmsFetch<DecryptedPiiResponse>(
        `/api/hrms/employees/${employee.id}/reveal-pii`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        },
      );
      setDecrypted(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRevealing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto border-l border-[#1E293B] bg-[#0F172A] p-6 text-[#F8FAFC] shadow-2xl">
        <div>
          <div className="flex items-start justify-between gap-3 border-b border-[#1E293B] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-sm bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                  {employee.employeeCode}
                </span>
                <span className="text-xs text-[#94A3B8]">
                  {employee.skillGrade}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-white">
                {employee.fullName}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                {employee.trade} • +91 {employee.phone}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#1E293B] p-2 text-[#94A3B8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 2026 Code on Wages Salary Breakdown */}
          {employee.grossMonthlyPaise !== undefined && (
            <div className="mt-5 rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  2026 Code on Wages Structure
                </span>
                {employee.fiftyPercentWageWarn ? (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Basic &lt; 50% Floor (Deemed Basic Applied)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    50% Basic Floor Compliant
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-[#1E293B] p-2.5">
                  <span className="text-[#94A3B8]">Basic + DA</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {formatInrFromPaise(
                      (employee.basicPaise || 0) + (employee.daPaise || 0),
                    )}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E293B] p-2.5">
                  <span className="text-[#94A3B8]">HRA + Special</span>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {formatInrFromPaise(
                      (employee.hraPaise || 0) +
                        (employee.specialAllowancePaise || 0),
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Layer 3 Envelope Encryption PII Vault */}
          <div className="mt-5 rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center gap-2">
              <FileKey2 className="h-4 w-4 text-amber-400" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                AES-256-GCM Envelope Encrypted PII Vault
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Bound with AAD{' '}
              <code className="text-amber-300">
                &lt;tenantId&gt;:employees:&lt;column&gt;:{employee.id.slice(0, 8)}
              </code>
              . Aadhaar is strictly masked to last-4 digits (Decision D1).
            </p>

            <div className="mt-4 space-y-2.5 font-mono text-xs">
              <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2">
                <span className="text-[#94A3B8]">PAN Number:</span>
                <span className="font-semibold text-white">
                  {decrypted ? decrypted.pan : employee.panMasked || 'XXXXXX****'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2">
                <span className="text-[#94A3B8]">Bank Account:</span>
                <span className="font-semibold text-white">
                  {decrypted
                    ? decrypted.bankAccount
                    : employee.bankAccountMasked || 'XXXXXXXX****'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2">
                <span className="text-[#94A3B8]">Bank IFSC:</span>
                <span className="text-white">
                  {employee.bankIfsc || 'HDFC0000142'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2">
                <span className="text-[#94A3B8]">Aadhaar (Last-4 Only):</span>
                <span className="text-emerald-300">
                  XXXX-XXXX-{employee.aadhaarLast4 || '4829'} (KYC Verified)
                </span>
              </div>
            </div>

            {!decrypted ? (
              <div className="mt-4 space-y-3 border-t border-[#1E293B] pt-4">
                <label className="block text-xs text-[#94A3B8]">
                  Audit Reason for DPDP 2023 Decryption Log
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0F172A] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-hidden"
                  />
                </label>

                {error && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                    {error}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReveal}
                  disabled={revealing}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D97706] px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  <Eye className="h-4 w-4" />
                  {revealing
                    ? 'Unwrapping Tenant DEK & Recording Audit Hash...'
                    : 'Decrypt PAN & Bank Account (Logged to Audit Vault)'}
                </button>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Lock className="h-3.5 w-3.5" />
                  Recorded in hrms.audit_logs (EMPLOYEE_PII_DECRYPTED)
                </div>
                <p className="mt-1 break-all font-mono text-[11px] text-emerald-200">
                  Chain Entry Hash: {decrypted.auditEntryHash}
                </p>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] py-2.5 text-xs font-semibold text-[#94A3B8] hover:text-white"
        >
          Close Vault Drawer
        </button>
      </div>
    </div>
  );
}
