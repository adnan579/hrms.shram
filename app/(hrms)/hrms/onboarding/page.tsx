'use client';

import { CheckCircle2, Factory, Rocket } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { hrmsFetch, useHrms } from '../../../../src/hrms/components/HrmsContext';

export default function HrmsOnboardingPage() {
  const router = useRouter();
  const { tenant, refreshAuth } = useHrms();
  const [companyName, setCompanyName] = useState(
    tenant?.company_name || 'Bharat Precision Forgings Pvt Ltd',
  );
  const [gstin, setGstin] = useState(tenant?.gstin || '27AABCB1234F1Z5');
  const [primaryStateCode, setPrimaryStateCode] = useState(
    tenant?.primary_state_code || 'MH',
  );
  const [epfoId, setEpfoId] = useState('MHPUN2026991');
  const [esicCode, setEsicCode] = useState('33002026991000101');
  const [saving, setSaving] = useState(false);

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      await hrmsFetch('/api/hrms/tenants', {
        method: 'PATCH',
        body: JSON.stringify({
          companyName,
          gstin,
          primaryStateCode,
          epfoEstablishmentId: epfoId,
          esicEmployerCode: esicCode,
        }),
      });
      await refreshAuth();
      router.push('/hrms');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl py-4">
      <div className="rounded-2xl border border-[#1E293B] bg-[#0F172A] p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Factory className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              60-Second Industrial Factory Onboarding
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Forever-Free up to 10 active workers • Automatic 2026 State PT/LWF
              Slab Binding
            </p>
          </div>
        </div>

        <form onSubmit={handleComplete} className="mt-5 space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[#94A3B8]">
              Legal Company / Factory Name
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              />
            </label>
            <label className="block text-[#94A3B8]">
              15-Digit GSTIN
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-[#94A3B8]">
              Primary Factory State
              <select
                value={primaryStateCode}
                onChange={(e) => setPrimaryStateCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
              >
                <option value="MH">Maharashtra (MH)</option>
                <option value="GJ">Gujarat (GJ)</option>
                <option value="KA">Karnataka (KA)</option>
                <option value="TN">Tamil Nadu (TN)</option>
                <option value="HR">Haryana (HR)</option>
                <option value="UP">Uttar Pradesh (UP)</option>
                <option value="DL">Delhi (DL)</option>
                <option value="WB">West Bengal (WB)</option>
                <option value="RJ">Rajasthan (RJ)</option>
                <option value="MP">Madhya Pradesh (MP)</option>
              </select>
            </label>

            <label className="block text-[#94A3B8]">
              EPFO Establishment Code
              <input
                type="text"
                value={epfoId}
                onChange={(e) => setEpfoId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>

            <label className="block text-[#94A3B8]">
              ESIC Employer Code (17-Digit)
              <input
                type="text"
                value={esicCode}
                onChange={(e) => setEsicCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 font-mono text-white"
              />
            </label>
          </div>

          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-emerald-300">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              Per-Tenant AES-256-GCM DEK & Blind Index Salt Provisioned
            </div>
            <p className="mt-1 text-[11px] text-emerald-200">
              All employee PAN and Bank Account numbers will be envelope-encrypted
              with AAD binding before storage.
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D97706] py-3 text-xs font-bold text-white hover:bg-amber-600"
          >
            <Rocket className="h-4 w-4" />
            {saving
              ? 'Activating Factory Workspace...'
              : 'Save & Launch HRSHRAM Command Center'}
          </button>
        </form>
      </div>
    </div>
  );
}
