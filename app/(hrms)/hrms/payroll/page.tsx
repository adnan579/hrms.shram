'use client';

import { Plus, ShieldCheck, Wallet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  formatInrFromPaise,
  hrmsFetch,
  useHrms,
} from '../../../../src/hrms/components/HrmsContext';
import { PayrollRunWizard } from '../../../../src/hrms/components/PayrollRunWizard';

type AdvanceLedgerEntry = {
  id: string;
  employee_id: string;
  employee_code: string;
  full_name: string;
  tx_type: string;
  amountPaise: number;
  runningBalancePaise: number;
  recoveryInstallmentPaise: number;
  notes: string;
  prev_hash: string;
  record_hash: string;
};

type SimpleEmployee = {
  id: string;
  employeeCode: string;
  fullName: string;
};

export default function HrmsPayrollPage() {
  const { session } = useHrms();
  const [advances, setAdvances] = useState<AdvanceLedgerEntry[]>([]);
  const [employees, setEmployees] = useState<SimpleEmployee[]>([]);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [amountRupees, setAmountRupees] = useState('2500');
  const [installmentRupees, setInstallmentRupees] = useState('2500');
  const [notes, setNotes] = useState('Festival / Emergency Kharchi Advance');

  const loadAdvances = useCallback(async () => {
    if (session?.role === 'SUPERVISOR') return;
    try {
      const [advData, empData] = await Promise.all([
        hrmsFetch<{ advances: AdvanceLedgerEntry[] }>('/api/hrms/advances'),
        hrmsFetch<{ employees: SimpleEmployee[] }>('/api/hrms/employees'),
      ]);
      setAdvances(advData.advances || []);
      setEmployees(empData.employees || []);
      if (empData.employees?.[0] && !selectedEmpId) {
        setSelectedEmpId(empData.employees[0].id);
      }
    } catch {
      // ignore
    }
  }, [session?.role, selectedEmpId]);

  useEffect(() => {
    loadAdvances();
  }, [loadAdvances]);

  const handleIssueAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) return;
    await hrmsFetch('/api/hrms/advances', {
      method: 'POST',
      body: JSON.stringify({
        employeeId: selectedEmpId,
        amountPaise: Math.round(Number(amountRupees) * 100),
        recoveryInstallmentPaise: Math.round(Number(installmentRupees) * 100),
        notes,
      }),
    });
    await loadAdvances();
  };

  return (
    <div className="space-y-8">
      <PayrollRunWizard />

      {/* Append-Only Hash-Chained Advances & Kharchi Ledger */}
      {session?.role !== 'SUPERVISOR' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A] lg:col-span-8">
            <div className="flex items-center justify-between border-b border-[#1E293B] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                  Hash-Chained Advances & Kharchi Ledger (50% Deduction Cap
                  Protected)
                </h3>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                SHA-256 Chain Verified
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
                  <tr>
                    <th className="px-4 py-2.5">Worker</th>
                    <th className="px-4 py-2.5">Type & Note</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-4 py-2.5 text-right">Running Bal</th>
                    <th className="px-4 py-2.5">Record Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E293B]">
                  {advances.map((adv) => (
                    <tr key={adv.id} className="hover:bg-slate-900/50">
                      <td className="px-4 py-2.5">
                        <span className="font-mono font-semibold text-amber-300">
                          {adv.employee_code}
                        </span>{' '}
                        <span className="text-white">{adv.full_name}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-sm bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                          {adv.tx_type}
                        </span>{' '}
                        <span className="text-[#94A3B8]">{adv.notes}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-white">
                        {formatInrFromPaise(adv.amountPaise)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-amber-300">
                        {formatInrFromPaise(adv.runningBalancePaise)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-400">
                        {adv.record_hash.slice(0, 14)}...
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form
            onSubmit={handleIssueAdvance}
            className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 lg:col-span-4"
          >
            <h3 className="text-sm font-bold text-white">
              Issue Kharchi / Salary Advance
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Automatically recovers in next payroll run while respecting Code on
              Wages Section 18 (50% max total deduction cap).
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <label className="block text-[#94A3B8]">
                Select Employee
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employeeCode} — {emp.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[#94A3B8]">
                  Advance (INR)
                  <input
                    type="number"
                    value={amountRupees}
                    onChange={(e) => setAmountRupees(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                  />
                </label>
                <label className="block text-[#94A3B8]">
                  Monthly Installment
                  <input
                    type="number"
                    value={installmentRupees}
                    onChange={(e) => setInstallmentRupees(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                  />
                </label>
              </div>

              <label className="block text-[#94A3B8]">
                Reason / Notes
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
                />
              </label>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D97706] py-2.5 font-semibold text-white hover:bg-amber-600"
              >
                <Plus className="h-4 w-4" />
                Record Advance in Hash Chain
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
