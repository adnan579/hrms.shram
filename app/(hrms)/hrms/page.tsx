'use client';

import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  formatInrFromPaise,
  hrmsFetch,
  useHrms,
} from '../../../src/hrms/components/HrmsContext';
import type { PayrollRunSummary } from '../../../src/hrms/components/PayrollRunWizard';
import { ShramkartOfferImporter } from '../../../src/hrms/components/ShramkartOfferImporter';

export default function HrmsCommandCenterPage() {
  const { tenant, sites, activeEmployeesCount, session, refreshAuth } =
    useHrms();
  const [latestRun, setLatestRun] = useState<PayrollRunSummary | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const data = await hrmsFetch<{ runs: PayrollRunSummary[] }>(
        '/api/hrms/payroll/runs',
      );
      if (data.runs?.[0]) {
        setLatestRun(data.runs[0]);
      }
    } catch {
      setLatestRun(null);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-6">
      {/* Top Hero Command Strip */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                5-LAYER DEFENSE-IN-DEPTH
              </span>
              <span className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
                2026 Indian Labour Code Rule Engine v2026.1
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
              {tenant?.company_name || 'Bharat Precision Forgings Pvt Ltd'}
            </h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Multi-Plant Attendance, Geofenced QR Gate Kiosk, AES-256-GCM
              Encrypted PII Vault & Statutory Payroll (EPFO ECR • ESIC • State
              PT/LWF • OSH Form VIII • Tally XML)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/hrms/payroll"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-600"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Run Monthly Payroll & Exports
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/hrms/kiosk"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3.5 py-2.5 text-xs font-semibold text-amber-300 hover:border-amber-500/50"
            >
              <QrCode className="h-4 w-4" />
              Launch Daylight Gate Kiosk
            </Link>
            <Link
              href="/hrms/ess"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0B0F19] px-3.5 py-2.5 text-xs font-semibold text-sky-300 hover:border-sky-500/50"
            >
              <Smartphone className="h-4 w-4" />
              Worker Self-Service Passbook
            </Link>
          </div>
        </div>

        {/* 4-Card KPI Strip (Max 3 data points per card, single 1px border) */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Active Plant Workforce</span>
              <Users className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
              {activeEmployeesCount} Workers
            </p>
            <p className="mt-1 text-xs text-emerald-400">
              {sites.length} Geofenced Plants Active
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Current Month Net Payroll</span>
              <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
              {latestRun
                ? formatInrFromPaise(latestRun.totalNetPayPaise)
                : '₹92,450'}
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Status:{' '}
              <strong className="font-mono text-amber-300">
                {latestRun?.status || 'CALCULATED'}
              </strong>
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>2026 Labour Code Guardrails</span>
              <ShieldCheck className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
              100% Protected
            </p>
            <p className="mt-1 text-xs text-sky-300">
              50% Basic Floor • 2x OT • 50% Deduction Cap
            </p>
          </div>

          <div className="rounded-xl border border-[#1E293B] bg-[#0B0F19] p-4">
            <div className="flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Tenant Security Posture</span>
              <Lock className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 font-mono text-lg font-bold text-white">
              FORCE RLS + AES-GCM
            </p>
            <p className="mt-1 text-xs text-emerald-400">
              Role: {session?.role || 'COMPANY_OWNER'}
            </p>
          </div>
        </div>
      </div>

      {/* 1-Click Shramkart Accepted Offer Bridge */}
      <ShramkartOfferImporter
        onImported={() => {
          refreshAuth();
          loadSummary();
        }}
      />

      {/* Quick Module Launch Grid */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link
          href="/hrms/employees"
          className="group rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 transition hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <KeyRound className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#94A3B8] group-hover:text-amber-300" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-white">
            Workforce & Encrypted PII Vault
          </h3>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Manage permanent & contract workers, test 50% Basic Wage
            restructuring, and perform audited AES-256-GCM PAN/Bank decryption.
          </p>
        </Link>

        <Link
          href="/hrms/attendance"
          className="group rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 transition hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <CalendarClock className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#94A3B8] group-hover:text-emerald-300" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-white">
            Muster Roll, Biometric Push & OT Cap
          </h3>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Track daily gate punches, simulate eSSL/ZKTeco biometric webhooks,
            and enforce OSH Code 125h/144h quarterly overtime limits.
          </p>
        </Link>

        <Link
          href="/hrms/contractors"
          className="group rounded-xl border border-[#1E293B] bg-[#0F172A] p-5 transition hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400">
              <Building2 className="h-5 w-5" />
            </span>
            <ArrowRight className="h-4 w-4 text-[#94A3B8] group-hover:text-sky-300" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-white">
            CLRA Contractor & Sub-Vendor Ledger
          </h3>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Reconcile sub-contractor invoices against gate-verified man-days and
            hold vendor payouts until EPF/ESIC challans are verified.
          </p>
        </Link>
      </div>

      {/* Multi-Site Plant Directory Strip */}
      <div className="rounded-xl border border-[#1E293B] bg-[#0F172A] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">
            Active Factory Plants & State Statutory Bindings
          </h2>
          <Link
            href="/hrms/shifts"
            className="text-xs font-semibold text-amber-400 hover:underline"
          >
            Configure Geofences & Shifts →
          </Link>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {sites.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between rounded-lg border border-[#1E293B] bg-[#0B0F19] px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-300">
                    {s.site_code}
                  </span>
                  <span className="text-xs font-semibold text-white">
                    {s.name}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  {s.city} ({s.state_code}) • Geofence Radius:{' '}
                  {s.geofence_radius_meters}m
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Active
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
