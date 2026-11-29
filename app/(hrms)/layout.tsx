import type { Metadata } from 'next';
import type React from 'react';
import '../../src/index.css';
import { HrmsProvider } from '../../src/hrms/components/HrmsContext';
import { HrmsShell } from '../../src/hrms/components/HrmsShell';

// Rendered per request, never prerendered: the strict page policy in proxy.ts lets only scripts that carry
// that request's nonce run, and Next can add the nonce only when it renders the page for the request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'HRSHRAM — Industrial Workforce, Attendance & 2026 Labour Code Payroll',
  description:
    'Multi-tenant industrial HRMS SaaS for Indian factories & MSMEs with PostgreSQL FORCE RLS, AES-256-GCM PII vault, and 2026 Indian Labour Code compliance.',
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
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
