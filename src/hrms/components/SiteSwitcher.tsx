'use client';

import { Building2, Globe, ShieldCheck, UserCheck } from 'lucide-react';
import type { HrmsLocale } from '../i18n/hrmsTranslations';
import { type HrmsRole, useHrms } from './HrmsContext';

const ROLE_LABELS: Record<HrmsRole, string> = {
  COMPANY_OWNER: 'COMPANY_OWNER (Checker + 2FA)',
  HR_PAYROLL_ADMIN: 'HR_PAYROLL_ADMIN (Maker)',
  PLANT_MANAGER: 'PLANT_MANAGER (Site Scoped)',
  SUPERVISOR: 'SUPERVISOR (No Salary/PII)',
  EMPLOYEE: 'EMPLOYEE (Self-Service)',
};

export function SiteSwitcher({ daylight = false }: { daylight?: boolean }) {
  const {
    sites,
    selectedSiteId,
    setSelectedSiteId,
    session,
    switchDemoRole,
    locale,
    setLocale,
  } = useHrms();

  const selectClass = daylight
    ? 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 shadow-xs focus:border-amber-600 focus:outline-hidden'
    : 'rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-500 focus:outline-hidden';

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Plant / Site Filter */}
      <div className="flex items-center gap-1.5">
        <Building2
          className={`h-4 w-4 ${daylight ? 'text-slate-600' : 'text-amber-500'}`}
        />
        <select
          aria-label="Filter by Plant or Site"
          value={selectedSiteId}
          onChange={(e) => setSelectedSiteId(e.target.value)}
          className={selectClass}
        >
          <option value="ALL">All Plants ({sites.length})</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.site_code} — {s.city} ({s.state_code})
            </option>
          ))}
        </select>
      </div>

      {/* Live RBAC Role Switcher (for testing 5-Role Defense-in-Depth) */}
      <div className="flex items-center gap-1.5">
        <UserCheck
          className={`h-4 w-4 ${daylight ? 'text-slate-600' : 'text-emerald-400'}`}
        />
        <select
          aria-label="Active RBAC Role"
          value={session?.role || 'COMPANY_OWNER'}
          onChange={(e) => switchDemoRole(e.target.value as HrmsRole)}
          className={selectClass}
        >
          {(Object.keys(ROLE_LABELS) as HrmsRole[]).map((r) => (
            <option key={r} value={r}>
              Role: {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </div>

      {/* Vernacular Language Switcher (EN / HI / GU / MR) */}
      <div className="flex items-center gap-1.5">
        <Globe
          className={`h-4 w-4 ${daylight ? 'text-slate-600' : 'text-sky-400'}`}
        />
        <select
          aria-label="Select Language"
          value={locale}
          onChange={(e) => setLocale(e.target.value as HrmsLocale)}
          className={selectClass}
        >
          <option value="en">English (EN)</option>
          <option value="hi">हिन्दी (HI)</option>
          <option value="gu">ગુજરાતી (GU)</option>
          <option value="mr">मराठी (MR)</option>
        </select>
      </div>

      <span
        className={`hidden items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium xl:inline-flex ${
          daylight
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
        }`}
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        PostgreSQL FORCE RLS Active
      </span>
    </div>
  );
}
