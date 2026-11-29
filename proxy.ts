import { type NextRequest, NextResponse } from 'next/server';
import {
  buildPageMarkdown,
  resolveSiteOrigin,
} from './server/lib/agent-readiness';
import {
  apiHeaders,
  isSameOrigin,
  MUTATING_METHODS,
} from './server/lib/security-headers';

const PUBLIC_MARKDOWN_PATHS = new Set([
  '/',
  '/about',
  '/jobs',
  '/employers',
  '/privacy',
  '/terms',
]);

function wantsMarkdown(request: NextRequest, pathname: string): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const normalized = pathname.replace(/\/$/, '') || '/';
  if (!PUBLIC_MARKDOWN_PATHS.has(normalized)) return false;
  const accept = request.headers.get('accept') ?? '';
  return /\btext\/(x-)?markdown\b/i.test(accept);
}

const MARKETPLACE_ONLY_PREFIXES = [
  '/admin',
  '/jobs',
  '/employers',
  '/about',
  '/me',
  '/api/admin',
  '/api/admin-auth',
  '/api/jobs',
  '/api/candidates',
  '/api/applications',
  '/api/offers',
  '/api/employer',
  '/api/credits',
  '/api/drives',
  '/api/checkins',
];

function isHrmsSubdomainHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const hostname = (hostHeader.split(':')[0] ?? '').trim().toLowerCase();
  const configured = (
    (process.env.HRMS_HOST || 'hrms.shramkart.com').split(':')[0] ?? ''
  )
    .trim()
    .toLowerCase();
  return (
    hostname === configured ||
    hostname.startsWith('hrms.') ||
    hostname.startsWith('hrms-')
  );
}

function isStrictMarketplaceDomain(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const hostname = (hostHeader.split(':')[0] ?? '').trim().toLowerCase();
  return hostname === 'shramkart.com' || hostname === 'www.shramkart.com';
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * API requests: the first line of defence against cross-site writes. A browser write that names another site in its
 * Origin header is refused here, before any route code runs. (`nativeRoute` repeats the check, so a route is still
 * safe if this file is ever bypassed.) Calls with no Origin (Razorpay's webhook, cron, curl) pass through.
 */
function guardApi(
  request: NextRequest,
  extraHeaders?: Record<string, string>,
): NextResponse {
  const isPublicMcp = request.nextUrl.pathname === '/api/mcp';
  if (
    !isPublicMcp &&
    MUTATING_METHODS.has(request.method) &&
    !isSameOrigin(
      request.headers.get('origin'),
      request.headers.get('host'),
      process.env.APP_URL,
    )
  ) {
    return NextResponse.json(
      { error: 'Cross-site request blocked.' },
      {
        status: 403,
        headers: apiHeaders(process.env.NODE_ENV === 'production'),
      },
    );
  }
  const requestHeaders = new Headers(request.headers);
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      requestHeaders.set(k, v);
    }
  }
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if (extraHeaders?.['x-hrshram-verified-host'] === '1') {
    response.headers.set('x-hrshram-verified-host', '1');
    response.headers.set('Cache-Control', 'no-store, private');
  }
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostHeader =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const hrmsHost = isHrmsSubdomainHost(hostHeader);
  const strictMarketplaceHost = isStrictMarketplaceDomain(hostHeader);
  const isHrmsPath =
    pathname === '/hrms' ||
    pathname.startsWith('/hrms/') ||
    pathname.startsWith('/api/hrms/');

  // 1. On hrms.shramkart.com: reject marketplace and marketplace-admin routes at the edge
  if (hrmsHost) {
    for (const blocked of MARKETPLACE_ONLY_PREFIXES) {
      if (matchesPrefix(pathname, blocked)) {
        return NextResponse.json(
          { error: 'Not found on HRSHRAM host.' },
          {
            status: 404,
            headers: apiHeaders(process.env.NODE_ENV === 'production'),
          },
        );
      }
    }

    if (pathname.startsWith('/api/')) {
      return guardApi(request, { 'x-hrshram-verified-host': '1' });
    }
  }

  // 2. On strict shramkart.com host: block /api/hrms/* and /hrms/* so HRSHRAM is isolated to hrms.shramkart.com
  if (strictMarketplaceHost && isHrmsPath) {
    return NextResponse.json(
      { error: 'Not found on marketplace host.' },
      {
        status: 404,
        headers: apiHeaders(process.env.NODE_ENV === 'production'),
      },
    );
  }

  if (pathname.startsWith('/api/')) {
    return guardApi(
      request,
      isHrmsPath ? { 'x-hrshram-verified-host': '1' } : undefined,
    );
  }

  // 3. Content negotiation for AI agents requesting Markdown (Accept: text/markdown)
  if (!hrmsHost && wantsMarkdown(request, pathname)) {
    const baseUrl = resolveSiteOrigin(
      hostHeader,
      request.headers.get('x-forwarded-proto'),
    );
    const md = buildPageMarkdown(pathname, baseUrl);
    return new NextResponse(md, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        Vary: 'Accept',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Determine if a clean path on hrms.shramkart.com (e.g. / or /payroll) should rewrite to /hrms/*
  const isStaticAssetPath =
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/.well-known/') ||
    /\.[a-z0-9]+$/i.test(pathname);
  let hrmsRewriteUrl: URL | null = null;
  if (hrmsHost && !pathname.startsWith('/hrms') && !isStaticAssetPath) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === '/' ? '/hrms' : `/hrms${pathname}`;
    hrmsRewriteUrl = url;
  }

  const isAdmin =
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/hrms' ||
    pathname.startsWith('/hrms/') ||
    hrmsHost;

  if (process.env.NODE_ENV !== 'production') {
    const requestHeaders = new Headers(request.headers);
    if (isHrmsPath || hrmsHost) {
      requestHeaders.set('x-hrshram-verified-host', '1');
    }
    const response = hrmsRewriteUrl
      ? NextResponse.rewrite(hrmsRewriteUrl, {
          request: { headers: requestHeaders },
        })
      : NextResponse.next({
          request: { headers: requestHeaders },
        });
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set(
      'Permissions-Policy',
      'camera=(self), microphone=(), geolocation=(self), payment=(self)',
    );
    if (isHrmsPath || hrmsHost) {
      response.headers.set('x-hrshram-verified-host', '1');
      response.headers.set('Cache-Control', 'no-store, private');
      response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    } else if (isAdmin) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow');
      response.headers.set('Cache-Control', 'no-store');
    }
    return response;
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://checkout.razorpay.com`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://lumberjack.razorpay.com",
    "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', policy);
  requestHeaders.set('x-nonce', nonce);
  if (isHrmsPath || hrmsHost) {
    requestHeaders.set('x-hrshram-verified-host', '1');
  }
  const response = hrmsRewriteUrl
    ? NextResponse.rewrite(hrmsRewriteUrl, {
        request: { headers: requestHeaders },
      })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains',
  );
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    isHrmsPath || hrmsHost
      ? 'camera=(self), microphone=(), geolocation=(self), payment=(self)'
      : 'camera=(), microphone=(), geolocation=(), payment=(self)',
  );
  if (isHrmsPath || hrmsHost) {
    response.headers.set('x-hrshram-verified-host', '1');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'no-store, private');
  } else if (isAdmin) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'no-store');
  }
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|icon.svg).*)',
  ],
};