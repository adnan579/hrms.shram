import { type NextRequest, NextResponse } from 'next/server';
import { resolveSiteOrigin } from '../../server/lib/agent-readiness';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest): NextResponse {
  const baseUrl = resolveSiteOrigin(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.headers.get('x-forwarded-proto'),
  );
  const body = [
    '# Shramkart robots.txt — Content Signals & Agent Discovery',
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /me',
    'Disallow: /employers/talent',
    'Disallow: /employers/dashboard',
    'Disallow: /admin',
    'Disallow: /hrms',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
