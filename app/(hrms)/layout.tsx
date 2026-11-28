import type { Metadata } from 'next';
import type React from 'react';
import { HrmsProvider } from '../../src/hrms/components/HrmsContext';
import { HrmsShell } from '../../src/hrms/components/HrmsShell';

export const metadata: Metadata = {
  title: 'HRSHRAM — Industrial Workforce, Attendance & 2026 Labour Code Payroll',
  description:
    'Multi-tenant industrial HRMS SaaS for Indian factories & MSMEs with PostgreSQL FORCE RLS, AES-256-GCM PII vault, and 2026 Indian Labour Code compliance.',
};

export default function HrmsRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <HrmsProvider>
      <HrmsShell>{children}</HrmsShell>
    </HrmsProvider>
  );
}
