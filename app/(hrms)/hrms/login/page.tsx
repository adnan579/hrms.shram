'use client';

import { Factory, Lock, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  type HrmsRole,
  hrmsFetch,
  useHrms,
} from '../../../../src/hrms/components/HrmsContext';

export default function HrmsLoginPage() {
  const router = useRouter();
  const { refreshAuth, switchDemoRole } = useHrms();
  const [phone, setPhone] = useState('9820098200');
  const [companyName, setCompanyName] = useState(
    'Bharat Precision Forgings Pvt Ltd',
  );
  const [gstin, setGstin] = useState('27AABCB1234F1Z5');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      await hrmsFetch('/api/hrms/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          companyName,
          gstin,
          password: password || undefined,
        }),
      });
      await refreshAuth();
      router.push('/hrms');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRole = async (role: HrmsRole) => {
    await switchDemoRole(role);
    router.push(role === 'EMPLOYEE' ? '/hrms/ess' : '/hrms');
  };

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="rounded-2xl border border-[#1E293B] bg-[#0F172A] p-6 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Factory className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">
              HRSHRAM Tenant Authentication
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Host-only session cookie (hrshram_sid) • Scrypt KDF • PostgreSQL
              FORCE RLS
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="mt-5 space-y-3.5 text-xs">
          <label className="block text-[#94A3B8]">
            Registered Mobile Number (10 Digits)
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3.5 py-2.5 font-mono text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-[#94A3B8]">
              Factory / Company Name
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-white"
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

          <label className="block text-[#94A3B8]">
            Password / PIN (Optional for initial setup)
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="mt-1 w-full rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3.5 py-2.5 text-white"
            />
          </label>

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D97706] py-2.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {loading ? 'Provisioning Tenant Session...' : 'Sign In to HRSHRAM'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#1E293B] pt-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Instant RBAC Role Evaluation Presets
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {(
              [
                'COMPANY_OWNER',
                'HR_PAYROLL_ADMIN',
                'PLANT_MANAGER',
                'SUPERVISOR',
                'EMPLOYEE',
              ] as HrmsRole[]
            ).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => handleQuickRole(role)}
                className="rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3 py-2 text-left font-mono text-[11px] text-slate-200 hover:border-amber-500/40"
              >
                Switch → {role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
