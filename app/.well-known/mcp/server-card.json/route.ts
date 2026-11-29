import { type NextRequest, NextResponse } from 'next/server';
import {
  buildMcpServerCard,
  resolveSiteOrigin,
} from '../../../../server/lib/agent-readiness';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest): NextResponse {
  const baseUrl = resolveSiteOrigin(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    request.headers.get('x-forwarded-proto'),
  );
  const card = buildMcpServerCard(baseUrl);

  return NextResponse.json(card, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    },
  });
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}
