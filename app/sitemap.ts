import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { resolveSiteOrigin } from '../server/lib/agent-readiness';
import { publicJobIndex } from '../server/services/publicJobs';

export const dynamic = 'force-dynamic';

async function resolveBaseUrl(): Promise<string> {
  try {
    const hdrs = await headers();
    return resolveSiteOrigin(
      hdrs.get('x-forwarded-host') ?? hdrs.get('host'),
      hdrs.get('x-forwarded-proto'),
    );
  } catch {
    return resolveSiteOrigin();
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = await resolveBaseUrl();
  const now = new Date().toISOString();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/jobs`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/employers`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${baseUrl}/llms.txt`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
  ];

  try {
    const ids = await publicJobIndex();
    const jobEntries: MetadataRoute.Sitemap = ids.map((id) => ({
      url: `${baseUrl}/jobs/${encodeURIComponent(id)}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.75,
    }));
    return [...staticEntries, ...jobEntries];
  } catch (error) {
    console.error('[sitemap]', error instanceof Error ? error.message : error);
    return staticEntries;
  }
}