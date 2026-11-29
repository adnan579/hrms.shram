import type { Metadata, Viewport } from 'next';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import '../../src/index.css';
import { AppProvider } from '../../src/shell/AppProvider';
import { SiteShell } from '../../src/shell/SiteShell';
import { languageForCookie } from '../../src/utils/routes';
import { cookies, headers } from 'next/headers';
import { pageSeed } from '../../server/next/page-data';
import {
  buildShramkartJsonLd,
  resolveSiteOrigin,
} from '../../server/lib/agent-readiness';

const title = 'Shramkart — Direct Hands for Indian Industry';
const description =
  'Direct Hands for Indian Industry. Zero Middlemen. 100% Fair Pay. Two-way blue and grey-collar workforce marketplace connecting manufacturing units with verified ITI technicians.';
const defaultSiteUrl =
  process.env.APP_URL?.trim().replace(/\/$/, '') || 'https://shramkart.com';

export const metadata: Metadata = {
  metadataBase: new URL(defaultSiteUrl),
  title,
  description,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title,
    description,
    type: 'website',
    url: '/',
    siteName: 'Shramkart',
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
  },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = { themeColor: '#F5A524' };

const WEBMCP_INLINE_SCRIPT = `
(function() {
  try {
    if (typeof navigator === 'undefined' || !navigator.modelContext || typeof navigator.modelContext.registerTool !== 'function') return;
    navigator.modelContext.registerTool({
      name: 'search_manufacturing_jobs',
      description: 'Search verified Indian manufacturing and ITI technician jobs on Shramkart by industrial hub, city, state, or listing type.',
      inputSchema: {
        type: 'object',
        properties: {
          hub: { type: 'string', description: 'Industrial hub, city, or state (e.g., Pune, Chakan, Sanand, Chennai).' },
          mode: { type: 'string', enum: ['jobs', 'iti', 'drives'], description: 'Listing mode: jobs, iti, or drives.' }
        }
      },
      execute: async function(args) {
        var params = new URLSearchParams();
        if (args && args.hub) params.set('hub', String(args.hub));
        if (args && args.mode) params.set('mode', String(args.mode));
        var res = await fetch('/api/jobs' + (params.toString() ? '?' + params.toString() : ''));
        return res.json();
      }
    });
    navigator.modelContext.registerTool({
      name: 'calculate_take_home_salary',
      description: 'Calculate 2026 Indian Labour Code compliant monthly take-home salary, EPF (12%), ESIC (0.75%), and 2x overtime pay.',
      inputSchema: {
        type: 'object',
        properties: {
          grossMonthlySalary: { type: 'number', description: 'Monthly gross salary in INR (e.g., 21000).' },
          overtimeHours: { type: 'number', description: 'Monthly overtime hours worked.' }
        },
        required: ['grossMonthlySalary']
      },
      execute: async function(args) {
        var gross = Math.max(0, Number((args && args.grossMonthlySalary) || 21000));
        var ot = Math.max(0, Number((args && args.overtimeHours) || 0));
        var basic = Math.round(gross * 0.55);
        var epf = Math.round(Math.min(basic, 15000) * 0.12);
        var esic = gross <= 21000 ? Math.ceil(gross * 0.0075) : 0;
        var otPay = Math.round(ot * (gross / (26 * 8)) * 2);
        return { grossMonthlySalaryInr: gross, basicWageInr: basic, epfInr: epf, esicInr: esic, overtimePayInr: otPay, netTakeHomeInr: gross - epf - esic + otPay };
      }
    });
  } catch (e) {}
})();
`.trim();

// Rendered per request (never prerendered): the page policy in proxy.ts needs a fresh nonce, and the shared data
// below is specific to the person asking.
export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const hdrs = await headers();
  const language = languageForCookie(cookieStore.get('hj_language')?.value);
  const nonce = hdrs.get('x-nonce') ?? undefined;
  const siteOrigin = resolveSiteOrigin(
    hdrs.get('x-forwarded-host') ?? hdrs.get('host'),
    hdrs.get('x-forwarded-proto'),
  );
  const jsonLd = buildShramkartJsonLd(siteOrigin);
  const seed = await pageSeed();

  return (
    <AppProvider
      initialSnapshot={seed?.snapshot}
      initialSession={seed?.session}
      initialLanguage={language}
    >
      <script
        type="application/ld+json"
        nonce={nonce}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted server-built Schema.org JSON-LD
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        nonce={nonce}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static WebMCP tool registration bootstrap
        dangerouslySetInnerHTML={{ __html: WEBMCP_INLINE_SCRIPT }}
      />
      <SiteShell>{children}</SiteShell>
      <Analytics />
      <SpeedInsights />
    </AppProvider>
  );
}
