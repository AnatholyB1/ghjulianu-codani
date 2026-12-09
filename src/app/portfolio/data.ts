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
