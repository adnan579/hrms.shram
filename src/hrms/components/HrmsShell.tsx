'use client';

import {
  ArrowLeft,
  Building2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Factory,
  FileSpreadsheet,
  HardHat,
  LayoutDashboard,
  Lock,
  QrCode,
  Shield,
  Smartphone,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type React from 'react';
import { useHrms } from './HrmsContext';
import { SiteSwitcher } from './SiteSwitcher';

export function HrmsShell({
  children,
  surface = 'command',
}: {
  children: React.ReactNode;
  surface?: 'command' | 'daylight';
}) {
  const pathname = usePathname();
  const { tenant, session, activeEmployeesCount, t } = useHrms();

  const normalizedPath =
    !pathname || pathname === '/'
      ? '/hrms'
      : pathname.startsWith('/hrms')
        ? pathname
        : `/hrms${pathname}`;

  const isDaylight =
    surface === 'daylight' ||
    normalizedPath.startsWith('/hrms/kiosk') ||
    normalizedPath.startsWith('/hrms/ess');

  const marketplacePortalHref =
    typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('hrms.') ||
      window.location.hostname.startsWith('hrms-'))
      ? `${window.location.protocol}//${window.location.hostname.replace(/^hrms[.-]/, '')}/employers/dashboard`
      : '/employers/dashboard';

  const navItems = [
    { href: '/hrms', label: t.navOverview, icon: LayoutDashboard },
    { href: '/hrms/employees', label: t.navEmployees, icon: Users },
    { href: '/hrms/attendance', label: t.navAttendance, icon: CalendarClock },
    { href: '/hrms/shifts', label: t.navShifts, icon: Building2 },
    { href: '/hrms/payroll', label: t.navPayroll, icon: FileSpreadsheet },
    { href: '/hrms/contractors', label: t.navContractors, icon: HardHat },
    { href: '/hrms/settings', label: t.navSettings, icon: Shield },
  ];

  // Surface B: Daylight Mode (Factory Gate Kiosk & Worker ESS)
  if (isDaylight) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <Link
                href="/hrms"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <ArrowLeft className="h-4 w-4" />
                Command Center
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold tracking-tight text-slate-900">
                    HRSHRAM
                  </span>
                  <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                    DAYLIGHT FIELD SURFACE
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {tenant?.company_name || 'Bharat Precision Forgings Pvt Ltd'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SiteSwitcher daylight />
              <div className="flex items-center gap-1.5">
                <Link
                  href="/hrms/kiosk"
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    normalizedPath.startsWith('/hrms/kiosk')
                      ? 'bg-[#D97706] text-white'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <QrCode className="h-4 w-4" />
                  {t.navKiosk}
                </Link>
                <Link
                  href="/hrms/ess"
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    normalizedPath.startsWith('/hrms/ess')
                      ? 'bg-[#0F172A] text-white'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  {t.navEss}
                </Link>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    );
  }

  // Surface A: Employer & HR Command Center (High-Clarity Enterprise Slate #0B0F19)
  return (
    <div className="min-h-screen bg-[#0B0F19] text-[#F8FAFC]">
      {/* Top Industrial Command Header */}
      <header className="sticky top-0 z-30 border-b border-[#1E293B] bg-[#0B0F19]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/hrms" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-400">
                <Factory className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-white">
                    HRSHRAM
                  </span>
                  <span className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                    hrms.shramkart.com
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  {tenant?.company_name || 'Bharat Precision Forgings Pvt Ltd'}{' '}
                  {tenant?.gstin ? `• GSTIN ${tenant.gstin}` : ''}
                </p>
              </div>
            </Link>

            <a
              href={marketplacePortalHref}
              className="hidden items-center gap-1.5 rounded-lg border border-[#1E293B] bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-slate-700 hover:text-white lg:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Shramkart Hiring Portal
            </a>
          </div>

          <SiteSwitcher />
        </div>

        {/* Secondary Navigation Bar */}
        <div className="border-t border-[#1E293B] bg-[#0F172A]/80">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 overflow-x-auto px-4 py-2 sm:px-6">
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/hrms'
                    ? normalizedPath === '/hrms'
                    : normalizedPath.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/40'
                        : 'text-[#94A3B8] hover:bg-slate-800/60 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 font-mono text-xs text-[#94A3B8] md:inline-flex">
                <CreditCard className="h-3.5 w-3.5 text-amber-400" />
                Seats:{' '}
                <strong className="tabular-nums text-white">
                  {activeEmployeesCount}/{tenant?.included_seats ?? 10}
                </strong>{' '}
                ({tenant?.plan_tier ?? 'FREE_MICRO'})
              </span>

              <Link
                href="/hrms/kiosk"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                <QrCode className="h-3.5 w-3.5" />
                {t.navKiosk}
              </Link>
              <Link
                href="/hrms/ess"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {t.navEss}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {children}
      </main>

      {/* Security & Statutory Compliance Footer */}
      <footer className="mt-12 border-t border-[#1E293B] bg-[#0F172A]/60 py-4 text-xs text-[#94A3B8]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t.labourCodeBadge} (Code on Wages 50% Floor • OSH 2x OT • EPF ₹25k • ESIC ₹21k)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-amber-400" />
              AES-256-GCM Envelope DEK + SHA-256 Hash-Chained Ledger
            </span>
          </div>
          <div className="font-mono text-[11px]">
            Tenant: {tenant?.slug || 'bharat-precision-forgings'} • Actor:{' '}
            {session?.fullName || 'Vikramaditya Deshmukh'} ({session?.role || 'COMPANY_OWNER'})
          </div>
        </div>
      </footer>
    </div>
  );
}
