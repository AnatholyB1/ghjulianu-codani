/**
 * Shared category module (phase 11, contract C1). Consumed by phases 12, 13, 14 and 16.
 *
 * Pure helpers (`slugify`, `sortCategories`, `shuffle`) are safe anywhere. The queries take a Supabase client
 * so they work from server components (cookie client) and from client components; when no client is given they
 * lazily build the server one (server-only code paths).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Category, PortfolioOrder, PortfolioPhoto } from '@/lib/db.types';

/** Canonical order of categories: is_default DESC, position ASC, name ASC. */
export function sortCategories<T extends Pick<Category, 'is_default' | 'position' | 'name'>>(list: T[]): T[] {
  return list.slice().sort((a, b) => {
    if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
    if (a.position !== b.position) return a.position - b.position;
    return a.name.localeCompare(b.name, 'fr');
  });
}

/** NFD + accent removal, then `[^a-z0-9]+` -> `-`, trimmed. Computed at creation only (D-07). */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** Fisher-Yates, returns a new array. */
export function shuffle<T>(arr: T[]): T[] {
  const result = arr.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

async function client(c?: SupabaseClient): Promise<SupabaseClient> {
  if (c) return c;
  const { createClient } = await import('@/utils/supabase/server');
  return (await createClient()) as unknown as SupabaseClient;
}

export async function listCategories(c?: SupabaseClient): Promise<Category[]> {
  const db = await client(c);
  const { data } = await db.from('categories').select('*');
  return sortCategories((data ?? []) as Category[]);
}

export async function getDefaultCategory(c?: SupabaseClient): Promise<Category | null> {
  const db = await client(c);
  const { data } = await db.from('categories').select('*').eq('is_default', true).maybeSingle();
  return (data as Category | null) ?? null;
}

export async function getCategoryBySlug(slug: string, c?: SupabaseClient): Promise<Category | null> {
  const db = await client(c);
  const { data } = await db.from('categories').select('*').eq('slug', slug).maybeSingle();
  return (data as Category | null) ?? null;
}

/**
 * Photos of a category in display order. `manual`: link sort_order ASC (then newest first); `random`: a fresh
 * shuffle on every call (server-side, no seed: D-03).
 */
export async function getPortfolioPhotos(
  categoryId: string,
  order: PortfolioOrder,
  c?: SupabaseClient,
): Promise<PortfolioPhoto[]> {
  const db = await client(c);
  const { data } = await db
    .from('portfolio_photo_categories')
    .select('sort_order, photo:portfolio_photos(*)')
    .eq('category_id', categoryId)
    .order('sort_order', { ascending: true });
  const rows = (data ?? []) as unknown as { sort_order: number; photo: PortfolioPhoto | null }[];
  const photos = rows.filter((r) => r.photo).map((r) => ({ ...(r.photo as PortfolioPhoto), sort_order: r.sort_order }));
  return order === 'random' ? shuffle(photos) : photos;
}
