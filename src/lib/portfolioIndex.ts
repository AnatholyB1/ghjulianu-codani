/**
 * Public portfolio index (phase 12): every category with its photo count, read with a caller-supplied
 * Supabase client (cookie client in server components, anon client in the sitemap). Unlike the C1 list
 * helpers, a read error is reported (`ok: false`) so callers can tell "no photos" from "could not read".
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category } from '@/lib/db.types';
import { sortCategories } from '@/lib/categories';

export interface IndexedCategory extends Category {
  photoCount: number;
}

export interface PortfolioIndex {
  ok: boolean;
  /** Canonical order (C1): EVENTS first. Includes empty categories (needed to preview them, D-07). */
  categories: IndexedCategory[];
}

export async function fetchPortfolioIndex(db: SupabaseClient): Promise<PortfolioIndex> {
  try {
    const [cats, links] = await Promise.all([
      db.from('categories').select('*'),
      db.from('portfolio_photo_categories').select('category_id'),
    ]);
    // An empty categories table cannot happen once phase 11 is applied (EVENTS is protected): treat it as a failed read.
    if (cats.error || links.error || !cats.data || !links.data || cats.data.length === 0) {
      return { ok: false, categories: [] };
    }
    const counts = new Map<string, number>();
    for (const row of links.data as { category_id: string }[]) {
      counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
    }
    const categories = sortCategories(cats.data as Category[]).map((c) => ({ ...c, photoCount: counts.get(c.id) ?? 0 }));
    return { ok: true, categories };
  } catch {
    return { ok: false, categories: [] };
  }
}

/** URL of a category page: the default category lives at /portfolio (single canonical URL, D-01). */
export function categoryHref(c: Pick<Category, 'slug' | 'is_default'>): string {
  return c.is_default ? '/portfolio' : `/portfolio/${c.slug}`;
}
