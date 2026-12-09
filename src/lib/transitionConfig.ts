import { createClient } from '@supabase/supabase-js';
import { revalidateTag, unstable_cache } from 'next/cache';
import { fetchPortfolioIndex, categoryHref } from '@/lib/portfolioIndex';
import { EMPTY_TRANSITION, readTransitionConfig, type TransitionConfig } from '@/lib/siteSettings';

/** Tag revalidated by every admin action that can change the transition (switch, chosen photos, categories, links). */
export const TRANSITION_TAG = 'transition-config';

/** Safety net only: the admin actions expire the entry immediately. */
const TTL_SECONDS = 300;

const cached = unstable_cache(
  async (): Promise<TransitionConfig> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error('supabase env missing');
    // Anon client: this data is public, and no cookies may be read inside a cached function.
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const index = await fetchPortfolioIndex(db);
    if (!index.ok) throw new Error('portfolio index unreadable');
    // Throws on a failed read: a failure is never cached as "no transition".
    return readTransitionConfig(
      db,
      index.categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name, href: categoryHref(c) })),
    );
  },
  ['category-transition-config'],
  { tags: [TRANSITION_TAG], revalidate: TTL_SECONDS },
);

/** Never throws: plain navigation (no transition) when the database cannot be read. */
export async function getTransitionConfig(): Promise<TransitionConfig> {
  try {
    return await cached();
  } catch {
    return EMPTY_TRANSITION;
  }
}

/** Call from admin server actions after any change that affects the transition. */
export function expireTransitionConfig(): void {
  try {
    revalidateTag(TRANSITION_TAG, { expire: 0 });
  } catch {
    /* outside a request scope: the TTL covers it */
  }
}
