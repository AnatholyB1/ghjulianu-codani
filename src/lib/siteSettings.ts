/**
 * Phase 16: home page images, cube composition and category transition settings.
 *
 * Every read here is fail-soft: a missing table (migration 20261207000008 not applied), a missing row, a network
 * error or a malformed value yields the built-in defaults, so the home page and the portfolio never break because
 * of this feature. Pure helpers (`resolveHomeData`, `buildTransitionConfig`, `pickTransitionPhotos`) hold the logic
 * and are exercised without a database.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

// ── Slots ────────────────────────────────────────────────────────────────

export const SITE_SLOTS = [
  'hero', 'intro_left', 'intro_center', 'intro_right', 'collage_1', 'collage_2', 'collage_3', 'collage_4',
] as const;
export type SiteSlot = (typeof SITE_SLOTS)[number];

/** Static files served when a slot is empty (D-02): the site looks exactly as before. */
export const SLOT_FALLBACK: Record<SiteSlot, string> = {
  hero:         '/furtive-109.jpg',
  intro_left:   '/gauche.jpg',
  intro_center: '/milieu.jpg',
  intro_right:  '/droite.jpg',
  collage_1:    '/furtive-1.jpg',
  collage_2:    '/IMG_1022-2.jpg',
  collage_3:    '/IMG_1684.jpg',
  collage_4:    '/oneshw_1.jpg',
};

/** Admin labels (the admin is French only). */
export const SLOT_LABEL: Record<SiteSlot, string> = {
  hero:         "Accueil, image d'ouverture",
  intro_left:   'Intro, bande de gauche',
  intro_center: 'Intro, bande du centre',
  intro_right:  'Intro, bande de droite',
  collage_1:    'Cube, photo 1',
  collage_2:    'Cube, photo 2',
  collage_3:    'Cube, photo 3',
  collage_4:    'Cube, photo 4',
};

export type CollageLayout = 'a' | 'b' | 'c';
export const COLLAGE_LAYOUTS: readonly CollageLayout[] = ['a', 'b', 'c'];

export interface SiteSettings {
  category_transition_enabled: boolean;
  collage_layout: CollageLayout;
}

/**
 * Used when nothing can be read. The transition stays OFF (identical to the site before this phase); the cube uses
 * composition A "Eclat", the one chosen by the client (V12-OPEN-QUESTIONS, validation of the mockups).
 */
export const DEFAULT_SETTINGS: SiteSettings = { category_transition_enabled: false, collage_layout: 'a' };

export interface SiteImage {
  slot: SiteSlot;
  src: string;
  width: number | null;
  height: number | null;
  /** null: use the default alternative text of the page (translated). */
  alt: string | null;
  /** true when the admin replaced the original file (a row may exist only to carry an alternative text). */
  custom: boolean;
}

export interface HomeData {
  settings: SiteSettings;
  images: Record<SiteSlot, SiteImage>;
  /** false when a read failed (defaults were used for what could not be read). */
  ok: boolean;
}

// ── Validation ───────────────────────────────────────────────────────────

const FALLBACK_STORAGE_PREFIX = 'https://ubxllsvanurkwkohzxau.supabase.co/storage/v1/object/public/';

/** Public storage prefix of the project in NEXT_PUBLIC_SUPABASE_URL (the host next.config remotePatterns allows too); safe fallback otherwise. */
function allowedPrefixes(): string[] {
  try {
    const u = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
    if (u.protocol === 'https:' && u.hostname) return [`https://${u.hostname}/storage/v1/object/public/`];
  } catch { /* unset or malformed: use the fallback */ }
  return [FALLBACK_STORAGE_PREFIX];
}

export function isAllowedImageSrc(src: unknown): src is string {
  if (typeof src !== 'string' || src.length === 0 || src.length > 2048) return false;
  if (src.startsWith('/')) return !src.startsWith('//') && !src.includes('\\');
  return allowedPrefixes().some((p) => src.startsWith(p));
}

export function isSiteSlot(v: unknown): v is SiteSlot {
  return typeof v === 'string' && (SITE_SLOTS as readonly string[]).includes(v);
}

const posInt = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null);

export function defaultImages(): Record<SiteSlot, SiteImage> {
  const out = {} as Record<SiteSlot, SiteImage>;
  for (const slot of SITE_SLOTS) {
    out[slot] = { slot, src: SLOT_FALLBACK[slot], width: null, height: null, alt: null, custom: false };
  }
  return out;
}

/** Pure: turns raw rows (any shape) into a safe HomeData. Unknown slots, bad sources and bad values are ignored. */
export function resolveHomeData(settingsRow: unknown, imageRows: unknown, ok = true): HomeData {
  const s = (settingsRow && typeof settingsRow === 'object' ? settingsRow : {}) as Record<string, unknown>;
  const settings: SiteSettings = {
    category_transition_enabled:
      typeof s.category_transition_enabled === 'boolean' ? s.category_transition_enabled : DEFAULT_SETTINGS.category_transition_enabled,
    collage_layout:
      (COLLAGE_LAYOUTS as readonly unknown[]).includes(s.collage_layout) ? (s.collage_layout as CollageLayout) : DEFAULT_SETTINGS.collage_layout,
  };
  const images = defaultImages();
  if (Array.isArray(imageRows)) {
    for (const raw of imageRows) {
      const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      if (!isSiteSlot(r.slot) || !isAllowedImageSrc(r.src)) continue;
      const alt = typeof r.alt === 'string' && r.alt.trim() ? r.alt.trim().slice(0, 300) : null;
      images[r.slot] = { slot: r.slot, src: r.src, width: posInt(r.width), height: posInt(r.height), alt, custom: r.src !== SLOT_FALLBACK[r.slot] };
    }
  }
  return { settings, images, ok };
}

const READ_TIMEOUT_MS = 2500;

// ── Reads ────────────────────────────────────────────────────────────────

/** Never throws. */
export async function fetchHomeData(db: SupabaseClient): Promise<HomeData> {
  try {
    // A hanging database must not hang the home page: give up after READ_TIMEOUT_MS and use the defaults.
    const sig = AbortSignal.timeout(READ_TIMEOUT_MS);
    const [s, i] = await Promise.all([
      db.from('site_settings').select('category_transition_enabled, collage_layout').eq('id', 1).abortSignal(sig).maybeSingle(),
      db.from('site_images').select('slot, src, width, height, alt').abortSignal(sig),
    ]);
    const ok = !s.error && !i.error;
    return resolveHomeData(s.error ? null : s.data, i.error ? null : i.data, ok);
  } catch {
    return resolveHomeData(null, null, false);
  }
}

// ── Category transition ──────────────────────────────────────────────────

export interface TransitionCategory {
  /** Public URL of the category page (used to preload on hover). */
  href: string;
  /** Name shown during the transition (as stored; the overlay upper-cases it). */
  name: string;
  /** Exactly 3 sources (repeated cyclically when the category has fewer photos). */
  srcs: string[];
}
export interface TransitionConfig {
  enabled: boolean;
  /** Keyed by category slug. A category without any photo is absent: no transition towards it. */
  categories: Record<string, TransitionCategory>;
}
export const EMPTY_TRANSITION: TransitionConfig = { enabled: false, categories: {} };

/**
 * D-04 / contract 1.3: the admin's choices first (in selection order, only photos still in the category), then the
 * first photos of the category in display order, then cyclic repetition up to 3. Empty list: no photo at all.
 * `auto[i]` is true for a slot that was not chosen by the admin.
 */
export function pickTransitionPhotos(chosen: string[], ordered: string[]): { ids: string[]; auto: boolean[] } {
  const inCat = new Set(ordered);
  const ids: string[] = [];
  const auto: boolean[] = [];
  for (const id of chosen) {
    if (ids.length < 3 && inCat.has(id) && !ids.includes(id)) { ids.push(id); auto.push(false); }
  }
  for (const id of ordered) {
    if (ids.length >= 3) break;
    if (!ids.includes(id)) { ids.push(id); auto.push(true); }
  }
  if (ids.length === 0) return { ids: [], auto: [] };
  const base = ids.length;
  for (let k = 0; ids.length < 3; k++) { ids.push(ids[k % base]); auto.push(true); }
  return { ids, auto };
}

export interface TransitionInputs {
  enabled: boolean;
  categories: { id: string; slug: string; name: string; href: string }[];
  /** category id -> photo ids chosen by the admin. */
  chosen: Record<string, string[]>;
  /** category id -> photo ids in display order. */
  ordered: Record<string, string[]>;
  /** photo id -> source. */
  srcById: Record<string, string>;
}

export function buildTransitionConfig(x: TransitionInputs): TransitionConfig {
  if (!x.enabled) return EMPTY_TRANSITION;
  const categories: Record<string, TransitionCategory> = {};
  for (const c of x.categories) {
    // An orphan link (photo row gone) must not eat a slot.
    const existing = (x.ordered[c.id] ?? []).filter((id) => isAllowedImageSrc(x.srcById[id]));
    const { ids } = pickTransitionPhotos((x.chosen[c.id] ?? []).filter((id) => isAllowedImageSrc(x.srcById[id])), existing);
    if (ids.length === 3) categories[c.slug] = { href: c.href, name: c.name, srcs: ids.map((id) => x.srcById[id]) };
  }
  return { enabled: true, categories };
}

interface TransitionSources {
  chosen: Record<string, string[]>;
  ordered: Record<string, string[]>;
  srcById: Record<string, string>;
}

const LINK_PAGE = 1000; // PostgREST max-rows: a bare select silently truncates beyond it
const LINK_MAX_PAGES = 50;

/** Every (category_id, photo_id) link in display order, paged so later categories are never truncated. */
async function fetchAllLinks(
  db: SupabaseClient,
  sig: AbortSignal,
): Promise<{ data: { category_id: string; photo_id: string }[] | null; error: unknown }> {
  const all: { category_id: string; photo_id: string }[] = [];
  for (let page = 0; page < LINK_MAX_PAGES; page++) {
    const { data, error } = await db
      .from('portfolio_photo_categories')
      .select('category_id, photo_id, sort_order')
      .order('sort_order', { ascending: true })
      .order('category_id', { ascending: true })
      .order('photo_id', { ascending: true })
      .range(page * LINK_PAGE, page * LINK_PAGE + LINK_PAGE - 1)
      .abortSignal(sig);
    if (error || !data) return { data: null, error: error ?? true };
    all.push(...(data as { category_id: string; photo_id: string }[]));
    if (data.length < LINK_PAGE) return { data: all, error: null };
  }
  return { data: null, error: 'too many links' };
}

/** Reads what `buildTransitionConfig` needs. null when the links or the photos cannot be read. */
async function readTransitionSources(
  db: SupabaseClient,
  categories: { id: string }[],
  sig: AbortSignal,
): Promise<TransitionSources | null> {
  const [cats, links] = await Promise.all([
    db.from('categories').select('id, transition_photo_ids').abortSignal(sig),
    fetchAllLinks(db, sig),
  ]);
  if (links.error || !links.data) return null;

  const chosen: Record<string, string[]> = {};
  // Column missing (migration not applied) or unreadable: everything is automatic.
  if (!cats.error && Array.isArray(cats.data)) {
    for (const r of cats.data as { id: string; transition_photo_ids: unknown }[]) {
      if (Array.isArray(r.transition_photo_ids)) chosen[r.id] = r.transition_photo_ids.filter((v): v is string => typeof v === 'string').slice(0, 3);
    }
  }
  const ordered: Record<string, string[]> = {};
  for (const l of links.data as { category_id: string; photo_id: string }[]) {
    (ordered[l.category_id] ??= []).push(l.photo_id);
  }
  const need = new Set<string>();
  for (const c of categories) {
    for (const id of chosen[c.id] ?? []) need.add(id);
    // 3 are needed; a few more cover orphan links.
    for (const id of (ordered[c.id] ?? []).slice(0, 12)) need.add(id);
  }
  const srcById: Record<string, string> = {};
  if (need.size > 0) {
    const photos = await db.from('portfolio_photos').select('id, src').in('id', [...need]).abortSignal(sig);
    if (photos.error || !photos.data) return null;
    for (const p of photos.data as { id: string; src: string }[]) srcById[p.id] = p.src;
  }
  return { chosen, ordered, srcById };
}

/** Throws on any read failure (so a cache wrapper never stores a failed read as "no transition"). */
export async function readTransitionConfig(
  db: SupabaseClient,
  categories: { id: string; slug: string; name: string; href: string }[],
): Promise<TransitionConfig> {
  if (categories.length === 0) return EMPTY_TRANSITION;
  const sig = AbortSignal.timeout(READ_TIMEOUT_MS);
  const s = await db.from('site_settings').select('category_transition_enabled').eq('id', 1).abortSignal(sig).maybeSingle();
  if (s.error) throw new Error('site_settings unreadable');
  const enabled = s.data?.category_transition_enabled === true;
  if (!enabled) return EMPTY_TRANSITION;
  const src = await readTransitionSources(db, categories, sig);
  if (!src) throw new Error('transition sources unreadable');
  return buildTransitionConfig({ enabled, categories, ...src });
}

/** Never throws: any failure disables the transition (plain navigation). */
export async function fetchTransitionConfig(
  db: SupabaseClient,
  categories: { id: string; slug: string; name: string; href: string }[],
): Promise<TransitionConfig> {
  try {
    return await readTransitionConfig(db, categories);
  } catch {
    return EMPTY_TRANSITION;
  }
}

export interface TransitionPreviewRow {
  id: string;
  slug: string;
  name: string;
  /** 3 sources, or [] when the category has no photo. */
  srcs: string[];
  auto: boolean[];
  chosen: number;
}

/** Admin: what the transition towards each category shows, and how much of it was chosen by hand. Never throws. */
export async function fetchTransitionPreview(
  db: SupabaseClient,
  categories: { id: string; slug: string; name: string }[],
): Promise<TransitionPreviewRow[]> {
  try {
    const src = await readTransitionSources(db, categories, AbortSignal.timeout(READ_TIMEOUT_MS * 2));
    return categories.map((c) => {
      const base = { id: c.id, slug: c.slug, name: c.name };
      if (!src) return { ...base, srcs: [], auto: [], chosen: 0 };
      const ok = (id: string) => isAllowedImageSrc(src.srcById[id]);
      const { ids, auto } = pickTransitionPhotos((src.chosen[c.id] ?? []).filter(ok), (src.ordered[c.id] ?? []).filter(ok));
      return { ...base, srcs: ids.map((id) => src.srcById[id]), auto, chosen: auto.filter((a) => !a).length };
    });
  } catch {
    return categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name, srcs: [], auto: [], chosen: 0 }));
  }
}
