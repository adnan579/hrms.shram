import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { proxy } from '../proxy.ts';

const call = (method: string, path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`http://localhost${path}`, { method, headers: { host: 'localhost', ...headers } }));

describe('proxy: cross-site write guard for /api', () => {
  it('refuses a write from another site with a JSON 403 and API headers', async () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = call(method, '/api/jobs', { origin: 'https://evil.example' });
      expect(res.status, method).toBe(403);
      expect(await res.json()).toEqual({ error: 'Cross-site request blocked.' });
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    }
  });

  it('lets same-site writes, Origin-less callers (webhook, cron) and reads through', () => {
    expect(call('POST', '/api/jobs', { origin: 'http://localhost' }).status).toBe(200);
    expect(call('POST', '/api/webhooks/razorpay').status).toBe(200);
    expect(call('GET', '/api/bootstrap', { origin: 'https://evil.example' }).status).toBe(200);
  });

  it('does not touch page requests', () => {
    expect(call('POST', '/jobs', { origin: 'https://evil.example' }).status).toBe(200);
  });
});

describe('proxy: HRSHRAM (hrms.shramkart.com) host routing & isolation', () => {
  it('rewrites clean paths on hrms.shramkart.com to /hrms/* and sets strict no-store cache headers', () => {
    const res = proxy(
      new NextRequest('https://hrms.shramkart.com/payroll', {
        method: 'GET',
        headers: { host: 'hrms.shramkart.com' },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('x-middleware-rewrite')).toContain('/hrms/payroll');
    expect(res.headers.get('cache-control')).toBe('no-store, private');
  });

  it('blocks marketplace paths (/jobs, /employers) on hrms.shramkart.com with 404', () => {
    for (const mpPath of ['/jobs', '/employers', '/about', '/me']) {
      const res = proxy(
        new NextRequest(`https://hrms.shramkart.com${mpPath}`, {
          method: 'GET',
          headers: { host: 'hrms.shramkart.com' },
        }),
      );
      expect(res.status, mpPath).toBe(404);
    }
  });

  it('blocks /hrms/* on strict shramkart.com host with 404 while allowing localhost preview', () => {
    const prodRes = proxy(
      new NextRequest('https://shramkart.com/hrms/payroll', {
        method: 'GET',
        headers: { host: 'shramkart.com' },
      }),
    );
    expect(prodRes.status).toBe(404);

    const localRes = proxy(
      new NextRequest('http://localhost:3000/hrms/payroll', {
        method: 'GET',
        headers: { host: 'localhost:3000' },
      }),
    );
    expect(localRes.status).toBe(200);
    expect(localRes.headers.get('cache-control')).toBe('no-store, private');
  });
});

