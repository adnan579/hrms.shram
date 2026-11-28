'use client';

import {
  AlertTriangle,
  CheckCircle2,
  HardHat,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  formatInrFromPaise,
  hrmsFetch,
} from '../../../../src/hrms/components/HrmsContext';

type ContractorRow = {
  id: string;
  company_name: string;
  gstin: string | null;
  clra_license_number: string | null;
  contact_person: string | null;
  phone: string;
  epf_code: string | null;
  esic_code: string | null;
};

type ContractorInvoiceRow = {
  id: string;
  contractor_id: string;
  contractor_name: string;
  clra_license_number: string | null;
  period_year: number;
  period_month: number;
  claimed_headcount: number;
  claimed_man_days: string | number;
  claimed_amount_paise: string | number;
  verified_man_days: string | number;
  verified_amount_paise: string | number;
  prev_month_epf_ecr_challan_no: string | null;
  prev_month_esic_challan_no: string | null;
  challan_verified: boolean;
  status: string;
};

export default function HrmsContractorsPage() {
  const [contractors, setContractors] = useState<ContractorRow[]>([]);
  const [invoices, setInvoices] = useState<ContractorInvoiceRow[]>([]);
  const [companyName, setCompanyName] = useState('');
  const [clraNo, setClraNo] = useState('CLRA/MH/2026/00912');
  const [gstin, setGstin] = useState('27AABCS1429B1Z2');
  const [epfChallan, setEpfChallan] = useState('TRRN-20260319002');
  const [esicChallan, setEsicChallan] = useState('');

  const loadContractors = useCallback(async () => {
    try {
      const data = await hrmsFetch<{
        contractors: ContractorRow[];
        invoices: ContractorInvoiceRow[];
      }>('/api/hrms/contractors/reconcile');
      setContractors(data.contractors || []);
      setInvoices(data.invoices || []);
    } catch {
      setContractors([]);
      setInvoices([]);
    }
  }, []);

  useEffect(() => {
    loadContractors();
  }, [loadContractors]);

  const handleAddContractor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    await hrmsFetch('/api/hrms/contractors/reconcile', {
      method: 'POST',
      body: JSON.stringify({
        companyName,
        clraLicenseNumber: clraNo,
        gstin,
      }),
    });
    setCompanyName('');
    await loadContractors();
  };

  const handleReconcile = async (contractorId: string) => {
    await hrmsFetch('/api/hrms/contractors/reconcile', {
      method: 'POST',
      body: JSON.stringify({
        contractorId,
        claimedManDays: 450,
        verifiedManDays: 422,
        dailyRatePaise: 80000,
        prevMonthEpfEcrChallanNo: epfChallan,
        prevMonthEsicChallanNo: esicChallan,
      }),
    });
    await loadContractors();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div className="flex items-center gap-2">
          <HardHat className="h-5 w-5 text-amber-400" />
          <h1 className="text-lg font-bold text-white">
            CLRA Sub-Contractor Ledger & 3-Way Gate Muster Reconciliation
          </h1>
        </div>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Protects Principal Employers under OSH Code 2020: Reconciles
          sub-vendor billed man-days against actual gate punches and places an
          automatic Compliance Hold if previous-month EPF/ESIC challans are
          missing.
        </p>
      </div>

      {/* Reconciled Contractor Invoices Table */}
      <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A]">
        <div className="border-b border-[#1E293B] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
            3-Way Contractor Invoice vs Gate Muster Audit ({invoices.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Contractor & CLRA License</th>
                <th className="px-4 py-3 text-right">Claimed Man-Days</th>
                <th className="px-4 py-3 text-right">Gate Verified</th>
                <th className="px-4 py-3 text-right">Claimed Bill</th>
                <th className="px-4 py-3 text-right">Approved Payout</th>
                <th className="px-4 py-3">EPF / ESIC Challan Proof</th>
                <th className="px-4 py-3">Principal Liability Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B]">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-900/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">
                      {inv.contractor_name}
                    </div>
                    <div className="font-mono text-[11px] text-[#94A3B8]">
                      {inv.clra_license_number}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#94A3B8]">
                    {inv.claimed_man_days}d
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                    {inv.verified_man_days}d
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#94A3B8]">
                    {formatInrFromPaise(Number(inv.claimed_amount_paise))}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-white">
                    {formatInrFromPaise(Number(inv.verified_amount_paise))}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    <div>EPF: {inv.prev_month_epf_ecr_challan_no || 'MISSING'}</div>
                    <div>ESIC: {inv.prev_month_esic_challan_no || 'MISSING'}</div>
                  </td>
                  <td className="px-4 py-3">
                    {inv.challan_verified ? (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        APPROVED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-red-500/15 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        HOLD_COMPLIANCE
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contractor Action Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
          <h3 className="text-sm font-bold text-white">
            Test Statutory Challan Compliance Hold
          </h3>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Leave ESIC Challan blank to see HRSHRAM automatically place the
            contractor invoice on <code>HOLD_COMPLIANCE</code>.
          </p>
          <div className="mt-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[#94A3B8]">
                Prev Month EPF TRRN
                <input
                  type="text"
                  value={epfChallan}
                  onChange={(e) => setEpfChallan(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block text-[#94A3B8]">
                Prev Month ESIC Challan
                <input
                  type="text"
                  placeholder="Leave empty to trigger HOLD"
                  value={esicChallan}
                  onChange={(e) => setEsicChallan(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
            </div>
            {contractors[0] && (
              <button
                type="button"
                onClick={() => {
                  const first = contractors[0];
                  if (first) handleReconcile(first.id);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D97706] py-2.5 font-semibold text-white hover:bg-amber-600"
              >
                <CheckCircle2 className="h-4 w-4" />
                Run 3-Way Reconciliation for {contractors[0].company_name}
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleAddContractor}
          className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5"
        >
          <h3 className="text-sm font-bold text-white">
            Onboard New Sub-Contractor (Form XII Register)
          </h3>
          <div className="mt-4 space-y-3 text-xs">
            <label className="block text-[#94A3B8]">
              Contractor Agency Name
              <input
                type="text"
                required
                placeholder="Deccan Industrial Fabrication Labour Co."
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[#94A3B8]">
                CLRA License Number
                <input
                  type="text"
                  value={clraNo}
                  onChange={(e) => setClraNo(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
              <label className="block text-[#94A3B8]">
                GSTIN
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-2.5 font-semibold text-amber-300 hover:bg-amber-500/25"
            >
              <Plus className="h-4 w-4" />
              Register Contractor in Form XII
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
