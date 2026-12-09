import { cache } from 'react';
import { createClient } from '@/utils/supabase/server';
import { getPortfolioPhotos } from '@/lib/categories';
import { fetchPortfolioIndex } from '@/lib/portfolioIndex';
import type { PortfolioOrder, PortfolioPhoto } from '@/lib/db.types';

/** One index read per request, shared by layout, page and generateMetadata. */
export const loadPortfolioIndex = cache(async () => fetchPortfolioIndex(await createClient()));

/** One photo read (and one shuffle in random mode) per request and category, shared by page and metadata. */
export const loadCategoryPhotos = cache(
  async (categoryId: string, order: PortfolioOrder): Promise<PortfolioPhoto[]> =>
    getPortfolioPhotos(categoryId, order, await createClient()),
);

/**
 * Deterministic cover (Open Graph) photo of a category: lowest link sort_order, read apart from the grid so the
 * random shuffle never reaches it. Tie-break on photo id keeps it stable. Null when the read fails or is empty.
 */
export const loadCategoryCover = cache(async (categoryId: string): Promise<PortfolioPhoto | null> => {
  try {
    const db = await createClient();
    const { data } = await db
      .from('portfolio_photo_categories')
      .select('sort_order, photo_id, photo:portfolio_photos(*)')
      .eq('category_id', categoryId)
      .order('sort_order', { ascending: true })
      .order('photo_id', { ascending: true })
      .limit(1);
    const row = ((data ?? []) as unknown as { photo: PortfolioPhoto | null }[])[0];
    return row?.photo ?? null;
  } catch {
    return null;
  }
});
