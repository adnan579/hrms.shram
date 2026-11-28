'use client';

import {
  AlertTriangle,
  Eye,
  FileSpreadsheet,
  Lock,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  type EmployeeVaultRecord,
  EncryptedPiiDrawer,
} from '../../../../src/hrms/components/EncryptedPiiDrawer';
import {
  formatInrFromPaise,
  hrmsFetch,
  useHrms,
} from '../../../../src/hrms/components/HrmsContext';
import { ShramkartOfferImporter } from '../../../../src/hrms/components/ShramkartOfferImporter';

export default function HrmsEmployeesPage() {
  const { selectedSiteId, session, refreshAuth } = useHrms();
  const [employees, setEmployees] = useState<EmployeeVaultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmp, setSelectedEmp] = useState<EmployeeVaultRecord | null>(
    null,
  );
  const [showAddForm, setShowAddForm] = useState(false);

  // New employee form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [trade, setTrade] = useState('CNC Operator');
  const [basicRupees, setBasicRupees] = useState('12000');
  const [daRupees, setDaRupees] = useState('1500');
  const [hraRupees, setHraRupees] = useState('3500');
  const [specialRupees, setSpecialRupees] = useState('2000');
  const [pan, setPan] = useState('ABCDE9988F');
  const [bankAccount, setBankAccount] = useState('50100998877665');
  const [bankIfsc, setBankIfsc] = useState('HDFC0000142');
  const [aadhaar, setAadhaar] = useState('998877665432');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const q =
        selectedSiteId && selectedSiteId !== 'ALL'
          ? `?siteId=${encodeURIComponent(selectedSiteId)}`
          : '';
      const data = await hrmsFetch<{ employees: EmployeeVaultRecord[] }>(
        `/api/hrms/employees${q}`,
      );
      setEmployees(data.employees || []);
    } catch {
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [selectedSiteId]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setStatusMsg(null);
      await hrmsFetch('/api/hrms/employees', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          phone,
          trade,
          basicPaise: Math.round(Number(basicRupees) * 100),
          daPaise: Math.round(Number(daRupees) * 100),
          hraPaise: Math.round(Number(hraRupees) * 100),
          specialAllowancePaise: Math.round(Number(specialRupees) * 100),
          pan,
          bankAccount,
          bankIfsc,
          aadhaar,
        }),
      });
      setFullName('');
      setPhone('');
      setShowAddForm(false);
      setStatusMsg(
        'Employee onboarded with AES-256-GCM envelope encryption, HMAC blind index, and masked last-4 Aadhaar.',
      );
      await refreshAuth();
      await loadEmployees();
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkCsvSample = async () => {
    try {
      setStatusMsg(null);
      const res = await hrmsFetch<{ importedCount: number }>(
        '/api/hrms/employees/bulk-csv',
        {
          method: 'POST',
          body: JSON.stringify({
            rows: [
              {
                fullName: 'Kiran Babanrao Gaikwad',
                phone: '9823077111',
                trade: 'Press Brake Operator',
                basicPaise: 1_300_000,
                daPaise: 150_000,
                hraPaise: 350_000,
                specialAllowancePaise: 200_000,
              },
              {
                fullName: 'Prakash Narayan Solanki',
                phone: '9823077222',
                trade: 'Die Maintenance Fitter',
                basicPaise: 1_450_000,
                daPaise: 200_000,
                hraPaise: 400_000,
                specialAllowancePaise: 250_000,
              },
            ],
          }),
        },
      );
      setStatusMsg(
        `Bulk CSV Onboarding: Imported ${res.importedCount} factory workers into tenant vault.`,
      );
      await refreshAuth();
      await loadEmployees();
    } catch (err) {
      setStatusMsg((err as Error).message);
    }
  };

  const isSupervisor = session?.role === 'SUPERVISOR';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div>
          <h1 className="text-lg font-bold text-white">
            Industrial Workforce Directory & Encrypted PII Vault
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            AES-256-GCM Envelope Encryption with AAD Binding • HMAC-SHA256 Blind
            Indexes • Masked Last-4 Aadhaar (Decision D1)
          </p>
        </div>

        {!isSupervisor && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBulkCsvSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-slate-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-amber-400" />
              Bulk CSV Import (+2 Workers)
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Onboard New Worker
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* Manual Onboarding Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateEmployee}
          className="rounded-xl border border-amber-500/40 bg-[#0F172A] p-5"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Onboard New Employee (AES-256-GCM Envelope Encrypted)
            </h3>
          </div>
          <div className="mt-4 grid gap-3 text-xs sm:grid-cols-4">
            <label className="block text-[#94A3B8]">
              Full Name
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sandeep Rajaram Kadam"
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              10-Digit Mobile
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9823019283"
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Industrial Trade
              <input
                type="text"
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Aadhaar (Only Last-4 Stored)
              <input
                type="text"
                value={aadhaar}
                onChange={(e) => setAadhaar(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>

            <label className="block text-[#94A3B8]">
              Basic Wage (INR/mo)
              <input
                type="number"
                value={basicRupees}
                onChange={(e) => setBasicRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              DA (INR/mo)
              <input
                type="number"
                value={daRupees}
                onChange={(e) => setDaRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              HRA + Special (INR/mo)
              <input
                type="number"
                value={hraRupees}
                onChange={(e) => setHraRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Special Allowance (INR)
              <input
                type="number"
                value={specialRupees}
                onChange={(e) => setSpecialRupees(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>

            <label className="block text-[#94A3B8]">
              PAN (AES-GCM Encrypted)
              <input
                type="text"
                value={pan}
                onChange={(e) => setPan(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Bank Account (AES-GCM)
              <input
                type="text"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              Bank IFSC
              <input
                type="text"
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-500"
              >
                {saving ? 'Encrypting...' : 'Save & Encrypt'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* 1-Click Shramkart Accepted Offer Importer */}
      {!isSupervisor && (
        <ShramkartOfferImporter
          onImported={() => {
            refreshAuth();
            loadEmployees();
          }}
        />
      )}

      {/* Employee Directory Table */}
      <div className="overflow-hidden rounded-xl border border-[#1E293B] bg-[#0F172A]">
        <div className="border-b border-[#1E293B] px-5 py-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
            Employee Master Register ({employees.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-[#94A3B8]">
            Loading workforce register...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1E293B] bg-[#0B0F19] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Full Name & Mobile</th>
                  <th className="px-4 py-3">Trade & Grade</th>
                  {!isSupervisor && (
                    <>
                      <th className="px-4 py-3 text-right">Basic + DA</th>
                      <th className="px-4 py-3 text-right">Monthly Gross</th>
                      <th className="px-4 py-3">50% Basic Wage Rule</th>
                      <th className="px-4 py-3">Aadhaar / UAN</th>
                      <th className="px-4 py-3">Encrypted PII Vault</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B]">
                {employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-900/60">
                    <td className="px-4 py-3 font-mono font-semibold text-amber-300">
                      {emp.employeeCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">
                        {emp.fullName}
                      </div>
                      <div className="font-mono text-[11px] text-[#94A3B8]">
                        +91 {emp.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-white">{emp.trade}</div>
                      <div className="text-[11px] text-[#94A3B8]">
                        {emp.skillGrade}
                      </div>
                    </td>
                    {!isSupervisor && (
                      <>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                          {formatInrFromPaise(
                            (emp.basicPaise || 0) + (emp.daPaise || 0),
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-white">
                          {formatInrFromPaise(emp.grossMonthlyPaise || 0)}
                        </td>
                        <td className="px-4 py-3">
                          {emp.fiftyPercentWageWarn ? (
                            <span className="inline-flex items-center gap-1 rounded-sm bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                              <AlertTriangle className="h-3 w-3" />
                              &lt;50% Basic (Auto-Deemed)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                              <ShieldCheck className="h-3 w-3" />
                              50% Floor OK
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                          <div>XXXX-XXXX-{emp.aadhaarLast4 || '4829'}</div>
                          <div>UAN: {emp.uan || '101492837461'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedEmp(emp)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                          >
                            <Lock className="h-3 w-3" />
                            <Eye className="h-3 w-3" />
                            Inspect PII Vault
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EncryptedPiiDrawer
        employee={selectedEmp}
        onClose={() => setSelectedEmp(null)}
      />
    </div>
  );
}
