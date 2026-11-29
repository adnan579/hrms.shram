import { type NextRequest, NextResponse } from 'next/server';
import {
  buildLlmsTxt,
  resolveSiteOrigin,
} from '../../server/lib/agent-readiness';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest): NextResponse {
  const baseUrl = resolveSiteOrigin(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.headers.get('x-forwarded-proto'),
  );
  const body = buildLlmsTxt(baseUrl);

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
