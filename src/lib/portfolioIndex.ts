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

const PAGE = 1000; // PostgREST max-rows default: a bare select silently truncates beyond it
const MAX_PAGES = 100;

/** Every (category_id) link row, paged with .range() on a stable order so counts stay exact past 1000 rows. */
async function fetchAllLinks(db: SupabaseClient): Promise<{ data: { category_id: string }[] | null; error: unknown }> {
  const all: { category_id: string }[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await db
      .from('portfolio_photo_categories')
      .select('category_id')
      .order('category_id', { ascending: true })
      .order('photo_id', { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (error || !data) return { data: null, error: error ?? true };
    all.push(...(data as { category_id: string }[]));
    if (data.length < PAGE) return { data: all, error: null };
  }
  return { data: null, error: 'portfolio: too many links' };
}

export async function fetchPortfolioIndex(db: SupabaseClient): Promise<PortfolioIndex> {
  try {
    const [cats, links] = await Promise.all([db.from('categories').select('*'), fetchAllLinks(db)]);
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
