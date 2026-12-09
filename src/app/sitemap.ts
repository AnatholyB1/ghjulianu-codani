import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { albums } from '@/data/albums';
import { fetchPortfolioIndex } from '@/lib/portfolioIndex';

// Categories come from the database: never prerendered at build time (it would freeze the list).
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ghjulianucodani.com';
  const now  = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}`,            lastModified: now, changeFrequency: 'monthly',  priority: 1.0 },
    { url: `${base}/albums`,     lastModified: now, changeFrequency: 'weekly',   priority: 0.9 },
    { url: `${base}/about`,      lastModified: now, changeFrequency: 'yearly',   priority: 0.6 },
    { url: `${base}/contact`,    lastModified: now, changeFrequency: 'yearly',   priority: 0.7 },
    { url: `${base}/tarifs`,     lastModified: now, changeFrequency: 'monthly',  priority: 0.7 },
    { url: `${base}/don`,        lastModified: now, changeFrequency: 'yearly',   priority: 0.4 },
  ];

  const albumRoutes: MetadataRoute.Sitemap = albums.map((album) => ({
    url:             `${base}/albums/${album.slug}`,
    lastModified:    now,
    changeFrequency: 'monthly',
    priority:        0.8,
  }));

  const { routes: categoryEntries, defaultHasPhotos } = await categoryRoutes(base, now);
  // /portfolio is noindex when the default category is empty: keep it out of the sitemap then. On a read error
  // (unknown state) keep it, as before.
  const portfolioRoute: MetadataRoute.Sitemap = defaultHasPhotos
    ? [{ url: `${base}/portfolio`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 }]
    : [];
  return [staticRoutes[0], ...portfolioRoute, ...staticRoutes.slice(1), ...categoryEntries, ...albumRoutes];
}

/**
 * One entry per non-default category that has at least one photo (D-10; the default one is /portfolio itself).
 * Anonymous read, no cookies. On any read error the sitemap simply stays the static one: it must never throw.
 */
async function categoryRoutes(
  base: string,
  now: Date,
): Promise<{ routes: MetadataRoute.Sitemap; defaultHasPhotos: boolean }> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return { routes: [], defaultHasPhotos: true };
    const index = await fetchPortfolioIndex(createClient(url, key, { auth: { persistSession: false } }));
    if (!index.ok) return { routes: [], defaultHasPhotos: true };
    const routes = index.categories
      .filter((c) => !c.is_default && c.photoCount > 0)
      .map((c) => ({
        url:             `${base}/portfolio/${encodeURIComponent(c.slug)}`,
        lastModified:    now,
        changeFrequency: 'weekly' as const,
        priority:        0.8,
      }));
    const def = index.categories.find((c) => c.is_default);
    return { routes, defaultHasPhotos: !def || def.photoCount > 0 };
  } catch {
    return { routes: [], defaultHasPhotos: true };
  }
}
