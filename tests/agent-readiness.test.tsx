import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
import { GET as getRobotsTxt } from '../app/robots.txt/route.ts';
import sitemap from '../app/sitemap.ts';
import { GET as getLlmsTxt } from '../app/llms.txt/route.ts';
import { GET as getMcpServerCard } from '../app/.well-known/mcp/server-card.json/route.ts';
import { POST as postMcp } from '../app/api/mcp/route.ts';
import { proxy } from '../proxy.ts';
import { buildShramkartJsonLd } from '../server/lib/agent-readiness.ts';
import { Footer } from '../src/components/Footer.tsx';
import { DualLanding } from '../src/components/DualLanding.tsx';
import { registerShramkartWebMcpTools } from '../src/components/WebMcpTools.tsx';
import type { EmployerFactoryProfile } from '../src/types';

const noop = () => {};

describe('shramkart.com agent-readiness suite (15 goals)', () => {
  it('Goals 1 & 3: robots.txt declares Content-Signal and Sitemap directives', async () => {
    const req = new NextRequest('https://shramkart.com/robots.txt', {
      headers: { host: 'shramkart.com', 'x-forwarded-proto': 'https' },
    });
    const res = getRobotsTxt(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const text = await res.text();
    expect(text).toMatch(/Content-Signal:\s*search=yes,\s*ai-input=yes,\s*ai-train=no/);
    expect(text).toContain('Sitemap: https://shramkart.com/sitemap.xml');
  });

  it('Goals 2 & 4: sitemap lists public URLs and carries recent lastmod dates even without APP_URL', async () => {
    const entries = await sitemap();
    expect(entries.length).toBeGreaterThanOrEqual(6);
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith('/'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/about'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/jobs'))).toBe(true);
    expect(urls.some((u) => u.endsWith('/employers'))).toBe(true);
    for (const entry of entries) {
      expect(entry.lastModified).toBeTruthy();
      expect(Number.isNaN(Date.parse(String(entry.lastModified)))).toBe(false);
    }
  });

  it('Goals 6, 7, 8, 9 & 11: JSON-LD structured data covers Organization, LocalBusiness, WebSite, WebApplication, FAQPage, sameAs, and contact details', () => {
    const jsonLd = buildShramkartJsonLd('https://shramkart.com');
    expect(jsonLd['@context']).toBe('https://schema.org');
    const graph = jsonLd['@graph'];
    expect(Array.isArray(graph)).toBe(true);

    const org = graph.find((node) => node['@type'] === 'Organization');
    expect(org).toBeTruthy();
    expect(org?.name).toBe('Shramkart');
    expect(org?.email).toBeTruthy();
    expect(org?.telephone).toBeTruthy();
    expect(Array.isArray(org?.sameAs)).toBe(true);
    expect(org?.sameAs?.length).toBeGreaterThanOrEqual(3);

    const localBiz = graph.find(
      (node) =>
        Array.isArray(node['@type']) &&
        node['@type'].includes('LocalBusiness'),
    );
    expect(localBiz).toBeTruthy();

    const website = graph.find((node) => node['@type'] === 'WebSite');
    expect(website).toBeTruthy();

    const webapp = graph.find((node) => node['@type'] === 'WebApplication');
    expect(webapp).toBeTruthy();

    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    expect(faq).toBeTruthy();
  });

  it('Goals 10 & 11: Footer links about, contact, privacy, and terms pages and exposes mailto: and tel: links', () => {
    const html = renderToStaticMarkup(
      <Footer
        currentLang="en"
        onSelectRole={noop}
        onOpenCalculator={noop}
        onOpenReport={noop}
        onOpenNcvtSearch={noop}
        onOpenLegalModal={noop}
        onOpenAuthModal={noop}
      />,
    );
    expect(html).toContain('href="/about"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('Contact &amp; Grievance Officer');
    expect(html).toContain('href="/llms.txt"');
    expect(html).toMatch(/href="mailto:[^"]+"/);
    expect(html).toMatch(/href="tel:[^"]+"/);
  });

  it('Goal 12: /llms.txt is served with HTTP 200 and summarizes Shramkart with key page links', async () => {
    const req = new NextRequest('https://shramkart.com/llms.txt', {
      headers: { host: 'shramkart.com', 'x-forwarded-proto': 'https' },
    });
    const res = getLlmsTxt(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const body = await res.text();
    expect(body).toContain('# Shramkart');
    expect(body).toContain('https://shramkart.com/jobs');
    expect(body).toContain('https://shramkart.com/about');
    expect(body).toContain('https://shramkart.com/.well-known/mcp/server-card.json');
  });

  it('Goal 13: serves text/markdown when Accept: text/markdown is requested, and passes HTML through otherwise', async () => {
    const mdRes = proxy(
      new NextRequest('https://shramkart.com/', {
        method: 'GET',
        headers: {
          host: 'shramkart.com',
          accept: 'text/markdown, text/html;q=0.8',
        },
      }),
    );
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get('content-type')).toContain('text/markdown');
    expect(mdRes.headers.get('vary')).toContain('Accept');
    const mdBody = await mdRes.text();
    expect(mdBody).toContain('# Shramkart');
    expect(mdBody).toContain('mailto:');

    const htmlRes = proxy(
      new NextRequest('https://shramkart.com/', {
        method: 'GET',
        headers: {
          host: 'shramkart.com',
          accept: 'text/html,application/xhtml+xml',
        },
      }),
    );
    expect(htmlRes.headers.get('content-type') ?? '').not.toContain(
      'text/markdown',
    );
  });

  it('Goal 14: exposes WebMCP tools via declarative form attributes and navigator.modelContext.registerTool()', () => {
    const landingHtml = renderToStaticMarkup(
      <DualLanding
        currentLang="en"
        authSession={null}
        employerProfile={{ id: 'e1', companyName: 'Acme' } as EmployerFactoryProfile}
        jobs={[]}
        candidates={[]}
        onSelectRole={noop}
        onOpenCalculator={noop}
        onOpenReport={noop}
        onOpenAuthModal={noop}
      />,
    );
    expect(landingHtml).toContain('toolname="search_manufacturing_jobs"');
    expect(landingHtml).toContain('tooldescription=');

    const registered: Array<{ name: string; description: string }> = [];
    vi.stubGlobal('window', { location: { origin: 'https://shramkart.com' } });
    vi.stubGlobal('navigator', {
      modelContext: {
        registerTool: (tool: { name: string; description: string }) => {
          registered.push(tool);
        },
      },
    });
    registerShramkartWebMcpTools();
    expect(registered.map((t) => t.name)).toContain('search_manufacturing_jobs');
    expect(registered.map((t) => t.name)).toContain('calculate_take_home_salary');
    vi.unstubAllGlobals();
  });

  it('Goal 15: publishes MCP Server Card (SEP-1649) at /.well-known/mcp/server-card.json and serves /api/mcp', async () => {
    const req = new NextRequest(
      'https://shramkart.com/.well-known/mcp/server-card.json',
      {
        headers: { host: 'shramkart.com', 'x-forwarded-proto': 'https' },
      },
    );
    const res = getMcpServerCard(req);
    expect(res.status).toBe(200);
    const card = await res.json();
    expect(card.name).toBe('shramkart-mcp');
    expect(card.version).toBe('1.0.0');
    expect(card.endpoint).toBe('https://shramkart.com/api/mcp');
    expect(card.capabilities?.tools).toBeTruthy();
    expect(Array.isArray(card.tools)).toBe(true);
    expect(card.tools.length).toBeGreaterThanOrEqual(2);

    const rpcRes = await postMcp(
      new NextRequest('https://shramkart.com/api/mcp', {
        method: 'POST',
        headers: {
          host: 'shramkart.com',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/list',
        }),
      }),
    );
    expect(rpcRes.status).toBe(200);
    const rpcJson = await rpcRes.json();
    expect(rpcJson.result.tools.length).toBeGreaterThanOrEqual(2);
  });
});
