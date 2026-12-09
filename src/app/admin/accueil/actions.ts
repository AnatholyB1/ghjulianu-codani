'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/utils/supabase/server';
import { expireTransitionConfig } from '@/lib/transitionConfig';
import { requireAdmin } from '@/lib/server/requireAdmin';
import {
  COLLAGE_LAYOUTS,
  SITE_SLOTS,
  SLOT_FALLBACK,
  isSiteSlot,
  type CollageLayout,
  type SiteSlot,
} from '@/lib/siteSettings';

export type AccueilResult = { ok: true } | { ok: false; error: string };

const FAIL: AccueilResult = { ok: false, error: 'Enregistrement impossible, réessayez' };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALT_MAX = 300;
const BUCKET = 'site-assets';

export interface HomeImageInput {
  slot: SiteSlot;
  /** Public URL of an uploaded file in the site-assets bucket, or the static original (SLOT_FALLBACK). */
  src: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface SaveHomeInput {
  transitionEnabled: boolean;
  layout: CollageLayout;
  images: HomeImageInput[];
}

/** Where uploaded files live; anything else is refused (the field comes from the browser). */
function bucketPrefix(): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? `${base.replace(/\/$/, '')}/storage/v1/object/public/${BUCKET}/` : null;
}

function objectPath(src: string): string | null {
  const prefix = bucketPrefix();
  if (!prefix || !src.startsWith(prefix)) return null;
  const path = decodeURIComponent(src.slice(prefix.length));
  return path && !path.includes('..') ? path : null;
}

const dim = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 20000 ? v : null);

/** One save for the whole page (D-09): transition switch, cube composition and the 8 image slots. */
export async function saveHomeSettings(input: SaveHomeInput): Promise<AccueilResult> {
  await requireAdmin();
  try {
    if (typeof input?.transitionEnabled !== 'boolean') return FAIL;
    if (!(COLLAGE_LAYOUTS as readonly unknown[]).includes(input.layout)) return FAIL;
    if (!Array.isArray(input.images)) return FAIL;

    const rows: { slot: SiteSlot; src: string; width: number | null; height: number | null; alt: string | null }[] = [];
    const drop: SiteSlot[] = [];
    const seen = new Set<string>();
    for (const img of input.images) {
      if (!isSiteSlot(img?.slot) || seen.has(img.slot)) return FAIL;
      seen.add(img.slot);
      const alt = typeof img.alt === 'string' ? img.alt.trim().slice(0, ALT_MAX) : '';
      const original = img.src === SLOT_FALLBACK[img.slot];
      if (!original && objectPath(String(img.src)) === null) return FAIL;
      if (original && !alt) drop.push(img.slot); // nothing to keep: the slot is back to the static file
      else rows.push({ slot: img.slot, src: img.src, width: original ? null : dim(img.width), height: original ? null : dim(img.height), alt: alt || null });
    }
    if (seen.size !== SITE_SLOTS.length) return FAIL;

    const supabase = await createClient();
    const { data: before } = await supabase.from('site_images').select('slot, src');

    const s = await supabase.from('site_settings').upsert(
      { id: 1, category_transition_enabled: input.transitionEnabled, collage_layout: input.layout, updated_at: new Date().toISOString() },
      { onConflict: 'id' },
    );
    if (s.error) return FAIL;
    if (rows.length) {
      const r = await supabase.from('site_images').upsert(rows.map((x) => ({ ...x, updated_at: new Date().toISOString() })), { onConflict: 'slot' });
      if (r.error) return FAIL;
    }
    if (drop.length) {
      const d = await supabase.from('site_images').delete().in('slot', drop);
      if (d.error) return FAIL;
    }

    // Files that are no longer referenced (replaced or reverted): remove them, best effort (never fails the save).
    const kept = new Set(rows.map((r) => r.src));
    const orphans = ((before ?? []) as { src: string }[])
      .map((b) => b.src)
      .filter((src) => !kept.has(src))
      .map(objectPath)
      .filter((p): p is string => p !== null);
    if (orphans.length) await supabase.storage.from(BUCKET).remove(orphans).catch(() => undefined);

    revalidatePath('/');
    revalidatePath('/portfolio', 'layout');
    expireTransitionConfig();
    revalidatePath('/admin/accueil');
    return { ok: true };
  } catch {
    return FAIL;
  }
}

/** Slot C4: the 0 to 3 photos shown by the transition towards one category (D-04). Order = order of the strips. */
export async function saveCategoryTransition(categoryId: string, photoIds: string[]): Promise<AccueilResult> {
  await requireAdmin();
  try {
    if (typeof categoryId !== 'string' || !UUID_RE.test(categoryId)) return FAIL;
    if (!Array.isArray(photoIds) || photoIds.some((id) => typeof id !== 'string' || !UUID_RE.test(id))) return FAIL;
    const ids = [...new Set(photoIds)];
    if (ids.length > 3) return { ok: false, error: '3 photos maximum' };

    const supabase = await createClient();
    if (ids.length) {
      const { data, error } = await supabase
        .from('portfolio_photo_categories')
        .select('photo_id')
        .eq('category_id', categoryId)
        .in('photo_id', ids);
      if (error || (data?.length ?? 0) !== ids.length) return { ok: false, error: 'Une photo choisie ne fait plus partie de cette catégorie' };
    }
    const { error } = await supabase.from('categories').update({ transition_photo_ids: ids }).eq('id', categoryId);
    if (error) return FAIL;

    revalidatePath('/portfolio', 'layout');
    expireTransitionConfig();
    revalidatePath('/admin/accueil');
    revalidatePath(`/admin/portfolio/${categoryId}`);
    return { ok: true };
  } catch {
    return FAIL;
  }
}
