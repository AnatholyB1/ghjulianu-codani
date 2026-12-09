'use server';

import { createClient } from '@/utils/supabase/server';
import { requireAdmin } from '@/lib/server/requireAdmin';
import { expireTransitionConfig } from '@/lib/transitionConfig';
import { isUploadBucket, uploadExtension } from '@/lib/uploadPolicy';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomBytes } from 'crypto';
import { slugify, sortCategories } from '@/lib/categories';
import type { Category, PortfolioOrder } from '@/lib/db.types';

/**
 * Generates a 6-character access code mixing lowercase, uppercase,
 * digits and special characters. 64-char alphabet → no modulo bias.
 */
function generateAccessCode(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#!$';
  const bytes = randomBytes(6);
  return Array.from(bytes).map(b => chars[b % chars.length]).join('');
}

// ── CATEGORIES ────────────────────────────────────────────────

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);
const validIds = (ids: unknown): string[] => (Array.isArray(ids) ? ids.filter(isUuid) : []);

const DEFAULT_PROTECTED_MSG = 'La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée.';
const NAME_MAX = 60;

function revalidateCategories() {
  revalidatePath('/admin/portfolio');
  revalidatePath('/admin/categories');
  revalidatePath('/admin/albums');
  revalidatePath('/portfolio');
  revalidatePath('/albums');
  expireTransitionConfig();
}

function checkName(raw: unknown): { name: string } | { error: string } {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!name || name.length > NAME_MAX) return { error: `Saisissez un nom (${NAME_MAX} caractères maximum).` };
  if (!slugify(name)) return { error: 'Le nom doit contenir au moins une lettre ou un chiffre.' };
  return { name };
}

/** Creates a category (slug computed once, never recomputed). Appended after the existing ones. */
export async function createCategoryChecked(rawName: string): Promise<ActionResult<{ id: string; slug: string }>> {
  await requireAdmin();
  const checked = checkName(rawName);
  if ('error' in checked) return { ok: false, error: checked.error };
  const { name } = checked;
  const slug = slugify(name);
  const supabase = await createClient();
  const { data: last } = await supabase.from('categories').select('position').order('position', { ascending: false }).limit(1).maybeSingle();
  const position = ((last?.position as number | undefined) ?? 0) + 1;
  const { data, error } = await supabase.from('categories').insert({ name, slug, position }).select('id, slug').single();
  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: `Une catégorie ${name.toUpperCase()} existe déjà (adresse /portfolio/${slug}). Choisissez un autre nom.` };
    }
    return { ok: false, error: 'La catégorie n’a pas pu être créée. Réessayez.' };
  }
  revalidateCategories();
  return { ok: true, id: data.id as string, slug: data.slug as string };
}

/** Renames a category. The slug is kept (stable public URL). */
export async function renameCategory(id: string, rawName: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: 'Catégorie introuvable.' };
  const checked = checkName(rawName);
  if ('error' in checked) return { ok: false, error: checked.error };
  const supabase = await createClient();
  const { data: clash } = await supabase.from('categories').select('id').eq('slug', slugify(checked.name)).neq('id', id).maybeSingle();
  if (clash) {
    return { ok: false, error: `Une catégorie ${checked.name.toUpperCase()} existe déjà (adresse /portfolio/${slugify(checked.name)}). Choisissez un autre nom.` };
  }
  const { error } = await supabase.from('categories').update({ name: checked.name }).eq('id', id);
  if (error) return { ok: false, error: 'Le renommage n’a pas été enregistré. Réessayez.' };
  revalidateCategories();
  return { ok: true };
}

/** What deleting a category would do (shown in the confirmation). */
export async function getCategoryDeleteImpact(id: string): Promise<ActionResult<{ photos: number; albums: number; isDefault: boolean; slug: string; name: string }>> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: 'Catégorie introuvable.' };
  const supabase = await createClient();
  const { data: cat } = await supabase.from('categories').select('id, name, slug, is_default').eq('id', id).maybeSingle();
  if (!cat) return { ok: false, error: 'Catégorie introuvable.' };
  const [{ count: photos }, { count: albums }] = await Promise.all([
    supabase.from('portfolio_photo_categories').select('photo_id', { count: 'exact', head: true }).eq('category_id', id),
    supabase.from('albums').select('id', { count: 'exact', head: true }).eq('category_id', id),
  ]);
  return { ok: true, photos: photos ?? 0, albums: albums ?? 0, isDefault: !!cat.is_default, slug: cat.slug as string, name: cat.name as string };
}

/** Deletes a non-default category: albums go to EVENTS first, photo links cascade. */
export async function deleteCategoryChecked(id: string): Promise<ActionResult<{ photos: number; albums: number }>> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: 'Catégorie introuvable.' };
  const supabase = await createClient();
  const { data: cat } = await supabase.from('categories').select('id, is_default').eq('id', id).maybeSingle();
  if (!cat) return { ok: false, error: 'Catégorie introuvable.' };
  if (cat.is_default) return { ok: false, error: DEFAULT_PROTECTED_MSG };
  const { data: def } = await supabase.from('categories').select('id').eq('is_default', true).maybeSingle();
  if (!def) return { ok: false, error: 'La catégorie par défaut EVENTS est introuvable.' };
  const impact = await getCategoryDeleteImpact(id);
  // Atomic path: RPC delete_category_checked (migration 20261207000001) moves the albums
  // and deletes in one transaction. PGRST202 = function not deployed yet -> legacy two-step path.
  const { error: rpcErr } = await supabase.rpc('delete_category_checked', { p_id: id });
  if (rpcErr && rpcErr.code === 'PGRST202') {
    const { error: moveErr } = await supabase.from('albums').update({ category_id: def.id }).eq('category_id', id);
    if (moveErr) return { ok: false, error: 'Les albums n’ont pas pu être déplacés vers EVENTS. Rien n’a été supprimé.' };
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      return { ok: false, error: error.code === '23001' || /par défaut/.test(error.message) ? DEFAULT_PROTECTED_MSG : 'La suppression a échoué. Réessayez.' };
    }
  } else if (rpcErr) {
    return { ok: false, error: rpcErr.code === '23001' || /par défaut/.test(rpcErr.message) ? DEFAULT_PROTECTED_MSG : 'La suppression a échoué. Réessayez.' };
  }
  revalidateCategories();
  return { ok: true, photos: impact.ok ? impact.photos : 0, albums: impact.ok ? impact.albums : 0 };
}

/** Moves a category one step up/down among the non-default ones (EVENTS is always first). */
export async function moveCategory(id: string, direction: 'up' | 'down'): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: 'Catégorie introuvable.' };
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('id, name, position, is_default');
  const list = sortCategories((data ?? []) as Category[]).filter((c) => !c.is_default);
  const i = list.findIndex((c) => c.id === id);
  const j = direction === 'up' ? i - 1 : i + 1;
  if (i === -1 || j < 0 || j >= list.length) return { ok: false, error: 'Cette catégorie ne peut pas aller plus loin.' };
  [list[i], list[j]] = [list[j], list[i]];
  const results = await Promise.all(list.map((c, idx) => supabase.from('categories').update({ position: idx + 1 }).eq('id', c.id)));
  if (results.some((r) => r.error)) return { ok: false, error: 'L’ordre des catégories n’a pas été enregistré.' };
  revalidateCategories();
  return { ok: true };
}

export async function setCategoryOrderMode(id: string, mode: PortfolioOrder): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id) || (mode !== 'manual' && mode !== 'random')) return { ok: false, error: 'Mode d’ordre invalide.' };
  const supabase = await createClient();
  const { error } = await supabase.from('categories').update({ portfolio_order: mode }).eq('id', id);
  if (error) return { ok: false, error: 'Le mode n’a pas été enregistré. Réessayez.' };
  revalidatePath('/admin/portfolio');
  revalidatePath('/portfolio');
  return { ok: true };
}

// Legacy form-action wrappers (used by /admin/categories): same rules, throw on error.
export async function createCategory(formData: FormData) {
  const r = await createCategoryChecked((formData.get('name') as string) ?? '');
  if (!r.ok) throw new Error(r.error);
}

export async function updateCategory(id: string, formData: FormData) {
  const r = await renameCategory(id, (formData.get('name') as string) ?? '');
  if (!r.ok) throw new Error(r.error);
}

export async function deleteCategory(id: string) {
  const r = await deleteCategoryChecked(id);
  if (!r.ok) throw new Error(r.error);
}

// ── ALBUMS ─────────────────────────────────────────────────────

/**
 * D-11: an album always has a category. An empty or unknown value falls back to the default category (EVENTS).
 * Returns null only if the default category itself cannot be read.
 */
async function resolveAlbumCategoryId(supabase: Awaited<ReturnType<typeof createClient>>, raw: FormDataEntryValue | null): Promise<string | null> {
  if (isUuid(raw)) {
    const { data } = await supabase.from('categories').select('id').eq('id', raw).maybeSingle();
    if (data?.id) return data.id as string;
  }
  const { data: def } = await supabase.from('categories').select('id').eq('is_default', true).maybeSingle();
  return (def?.id as string | undefined) ?? null;
}

export async function createAlbum(formData: FormData) {
  await requireAdmin();
  const supabase    = await createClient();
  const title       = String(formData.get('title') ?? '').trim();
  if (!title) throw new Error('Le titre est obligatoire.');
  if (title.length > 200) throw new Error('Le titre est trop long (200 caractères maximum).');
  // Accent-insensitive slug; falls back to album-<short id> when nothing usable remains (e.g. a title of symbols only).
  const slug        = slugify(title) || `album-${randomBytes(4).toString('hex')}`;
  const year        = (formData.get('year') as string) || null;
  const location    = (formData.get('location') as string) || null;
  const category_id = await resolveAlbumCategoryId(supabase, formData.get('category_id'));
  const description = (formData.get('description') as string) || null;
  const cover_url   = (formData.get('cover_url') as string) || null;
  const bg_url      = (formData.get('background_url') as string) || null;
  const is_public   = formData.get('is_public') === 'true';
  const access_key  = is_public ? null : generateAccessCode();

  // ALB-05 / D-09: a new album goes on top of the list (admin and public order are sort_order DESC).
  const { data: top } = await supabase.from('albums').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
  const sort_order = ((top?.sort_order as number | undefined) ?? 0) + 1;

  const { data, error } = await supabase
    .from('albums')
    .insert({ title, slug, year, location, category_id, sort_order, description, cover_url, background_url: bg_url, is_public, access_key })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  revalidatePath('/admin/albums');
  revalidatePath('/albums');
  redirect(`/admin/albums/${data.id}`);
}

export async function updateAlbum(id: string, formData: FormData) {
  await requireAdmin();
  const supabase    = await createClient();
  const title       = (formData.get('title') as string).trim();
  const year        = (formData.get('year') as string) || null;
  const location    = (formData.get('location') as string) || null;
  const category_id = await resolveAlbumCategoryId(supabase, formData.get('category_id'));
  const description = (formData.get('description') as string) || null;
  const cover_url   = (formData.get('cover_url') as string) || null;
  const bg_url      = (formData.get('background_url') as string) || null;
  const is_public   = formData.get('is_public') === 'true';

  // Fetch current to preserve/generate access_key
  const { data: current } = await supabase.from('albums').select('access_key').eq('id', id).single();
  const access_key = is_public ? null : (current?.access_key ?? generateAccessCode());

  const { error } = await supabase
    .from('albums')
    .update({ title, year, location, category_id, description, cover_url, background_url: bg_url, is_public, access_key })
    .eq('id', id);

  if (error) throw new Error(error.message);
  revalidatePath('/admin/albums');
  revalidatePath('/admin/albums/' + id);
  revalidatePath('/albums');
}

export async function deleteAlbum(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from('albums').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/admin/albums');
  revalidatePath('/albums');
  redirect('/admin/albums');
}

/**
 * Persists a new sort order for albums.
 * `orderedIds` is the full list of album IDs in the desired display order (first = shown first).
 * Each album receives sort_order = n - index (so first item has highest sort_order,
 * matching the existing `ORDER BY sort_order DESC`).
 */
export async function reorderAlbums(rawIds: string[]) {
  await requireAdmin();
  const supabase = await createClient();
  if (!Array.isArray(rawIds) || rawIds.length === 0 || !rawIds.every(isUuid) || new Set(rawIds).size !== rawIds.length) {
    throw new Error('Ordre invalide.');
  }
  const orderedIds = rawIds;
  const { data: existing, error: readErr } = await supabase.from('albums').select('id').in('id', orderedIds);
  if (readErr) throw new Error(readErr.message);
  if ((existing ?? []).length !== orderedIds.length) throw new Error('Ordre invalide : album introuvable.');
  const n = orderedIds.length;
  const results = await Promise.all(
    orderedIds.map((id, idx) =>
      supabase.from('albums').update({ sort_order: n - idx }).eq('id', id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
  revalidatePath('/admin/albums');
  revalidatePath('/albums');
}

/**
 * ALB-05 / D-09: rewrites sort_order from created_at (newest = highest = first in the lists).
 * Replaces the manual order, which is why the UI asks for confirmation first.
 */
export async function sortAlbumsByDate(): Promise<ActionResult<{ count: number }>> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from('albums').select('id').order('created_at', { ascending: false }).order('id');
  if (error) return { ok: false, error: 'La liste des albums n’a pas pu être lue. Réessayez.' };
  const ids = (data ?? []).map((a) => a.id as string);
  const results = await Promise.all(ids.map((id, idx) => supabase.from('albums').update({ sort_order: ids.length - idx }).eq('id', id)));
  if (results.some((r) => r.error)) return { ok: false, error: 'Le tri n’a pas été enregistré en entier. Réessayez.' };
  revalidatePath('/admin/albums');
  revalidatePath('/albums');
  return { ok: true, count: ids.length };
}

export async function regenerateAccessKey(id: string) {
  await requireAdmin();
  const supabase   = await createClient();
  const access_key = generateAccessCode();
  const { error }  = await supabase.from('albums').update({ access_key }).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/albums/${id}`);
}

// ── ALBUM PHOTOS ───────────────────────────────────────────────

export async function addAlbumPhoto(album_id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const src      = (formData.get('src') as string).trim();
  const alt      = (formData.get('alt') as string) || null;
  const width    = parseInt(formData.get('width') as string) || 1200;
  const height   = parseInt(formData.get('height') as string) || 800;

  const { error } = await supabase.from('album_photos').insert({ album_id, src, alt, width, height });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/albums/${album_id}`);
}

export async function saveAlbumPhoto(album_id: string, src: string, width: number, height: number) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from('album_photos').insert({ album_id, src, width, height });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/albums/${album_id}`);
  revalidatePath(`/albums`);
}

export async function deleteAlbumPhoto(id: string, album_id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from('album_photos').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/albums/${album_id}`);
}

/**
 * Persists a new sort order for album photos.
 * `orderedIds` is the full list of photo IDs in the desired display order.
 * Each photo receives sort_order = its index in that array.
 */
export async function reorderAlbumPhotos(albumId: string, orderedIds: string[]) {
  await requireAdmin();
  const supabase = await createClient();
  const updates  = orderedIds.map((id, idx) => ({ id, sort_order: idx }));
  const { error } = await supabase
    .from('album_photos')
    .upsert(updates, { onConflict: 'id' });
  if (error) throw new Error(error.message);
  // Revalidate the public album page so visitors see the new order immediately.
  revalidatePath('/albums');
}

// ── PORTFOLIO ─────────────────────────────────────────────────

function revalidatePortfolio() {
  revalidatePath('/admin/portfolio');
  revalidatePath('/portfolio');
  expireTransitionConfig();
}

/** sort_order that puts a new link first in the category (min - 1). */
async function topSortOrder(supabase: Awaited<ReturnType<typeof createClient>>, categoryId: string): Promise<number> {
  const { data } = await supabase
    .from('portfolio_photo_categories')
    .select('sort_order')
    .eq('category_id', categoryId)
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();
  return data ? (data.sort_order as number) - 1 : 0;
}

/** Links photos to a category, first in the category (newest first keeps the order they were given). Already-linked photos are kept. */
async function linkPhotos(supabase: Awaited<ReturnType<typeof createClient>>, categoryId: string, photoIds: string[]) {
  if (photoIds.length === 0) return null;
  const { data: existing } = await supabase.from('portfolio_photo_categories').select('photo_id').eq('category_id', categoryId).in('photo_id', photoIds);
  const have = new Set((existing ?? []).map((r) => r.photo_id as string));
  const fresh = photoIds.filter((id) => !have.has(id));
  if (fresh.length === 0) return null;
  const top = await topSortOrder(supabase, categoryId);
  const start = top - fresh.length + 1;
  const rows = fresh.map((photo_id, i) => ({ photo_id, category_id: categoryId, sort_order: start + i }));
  const { error } = await supabase.from('portfolio_photo_categories').insert(rows);
  return error;
}

async function insertPhoto(src: string, alt: string | null, width: number, height: number, categoryId?: string | null): Promise<string> {
  const supabase = await createClient();
  let target = isUuid(categoryId) ? categoryId : null;
  if (!target) {
    const { data: def } = await supabase.from('categories').select('id').eq('is_default', true).maybeSingle();
    target = (def?.id as string | undefined) ?? null;
  }
  const { data, error } = await supabase.from('portfolio_photos').insert({ src, alt, width, height }).select('id').single();
  if (error) throw new Error(error.message);
  if (target) {
    const linkErr = await linkPhotos(supabase, target, [data.id as string]);
    if (linkErr) throw new Error(linkErr.message);
  }
  revalidatePortfolio();
  return data.id as string;
}

export async function addPortfolioPhoto(formData: FormData) {
  await requireAdmin();
  const src    = (formData.get('src') as string).trim();
  const alt    = (formData.get('alt') as string) || null;
  const width  = parseInt(formData.get('width') as string) || 1200;
  const height = parseInt(formData.get('height') as string) || 800;
  await insertPhoto(src, alt, width, height, (formData.get('category_id') as string) || null);
}

/** Creates the photo and links it first in `categoryId` (EVENTS when omitted). */
export async function savePortfolioPhoto(src: string, width: number, height: number, categoryId?: string | null) {
  await requireAdmin();
  await insertPhoto(src, null, width, height, categoryId);
}

export async function deletePortfolioPhoto(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from('portfolio_photos').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePortfolio();
}

/** Result-returning variant for the library (permanent deletion lives there only). */
export async function deletePortfolioPhotoChecked(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!isUuid(id)) return { ok: false, error: 'Photo introuvable.' };
  const supabase = await createClient();
  const { error } = await supabase.from('portfolio_photos').delete().eq('id', id);
  if (error) return { ok: false, error: 'La suppression a échoué. Réessayez.' };
  revalidatePortfolio();
  return { ok: true };
}

/** Adds photos to a category, first in the category. */
export async function addPhotosToCategory(categoryId: string, photoIds: string[]): Promise<ActionResult<{ added: number }>> {
  await requireAdmin();
  const ids = validIds(photoIds);
  if (!isUuid(categoryId) || ids.length === 0) return { ok: false, error: 'Sélection invalide.' };
  const supabase = await createClient();
  const { count: before } = await supabase.from('portfolio_photo_categories').select('photo_id', { count: 'exact', head: true }).eq('category_id', categoryId);
  const error = await linkPhotos(supabase, categoryId, ids);
  if (error) return { ok: false, error: 'Les photos n’ont pas été ajoutées. Réessayez.' };
  const { count: after } = await supabase.from('portfolio_photo_categories').select('photo_id', { count: 'exact', head: true }).eq('category_id', categoryId);
  revalidatePortfolio();
  return { ok: true, added: (after ?? 0) - (before ?? 0) };
}

/** Removes photos from a category (the photos stay in the library). */
export async function removePhotosFromCategory(categoryId: string, photoIds: string[]): Promise<ActionResult> {
  await requireAdmin();
  const ids = validIds(photoIds);
  if (!isUuid(categoryId) || ids.length === 0) return { ok: false, error: 'Sélection invalide.' };
  const supabase = await createClient();
  const { error } = await supabase.from('portfolio_photo_categories').delete().eq('category_id', categoryId).in('photo_id', ids);
  if (error) return { ok: false, error: 'Les photos n’ont pas été retirées. Réessayez.' };
  revalidatePortfolio();
  return { ok: true };
}

/**
 * Sets the categories of ONE photo to exactly `categoryIds` (new links go first in their category).
 */
export async function setPhotoCategories(photoId: string, categoryIds: string[]): Promise<ActionResult> {
  await requireAdmin();
  const wanted = validIds(categoryIds);
  if (!isUuid(photoId)) return { ok: false, error: 'Photo introuvable.' };
  const supabase = await createClient();
  const { data: current } = await supabase.from('portfolio_photo_categories').select('category_id').eq('photo_id', photoId);
  const have = new Set((current ?? []).map((r) => r.category_id as string));
  const toRemove = [...have].filter((c) => !wanted.includes(c));
  if (toRemove.length) {
    const { error } = await supabase.from('portfolio_photo_categories').delete().eq('photo_id', photoId).in('category_id', toRemove);
    if (error) return { ok: false, error: 'Les catégories n’ont pas été enregistrées. Réessayez.' };
  }
  for (const c of wanted.filter((c) => !have.has(c))) {
    const error = await linkPhotos(supabase, c, [photoId]);
    if (error) return { ok: false, error: 'Les catégories n’ont pas été enregistrées. Réessayez.' };
  }
  revalidatePortfolio();
  return { ok: true };
}

/** Bulk: adds all `photoIds` to every category of `addTo`, removes them from every category of `removeFrom`. */
export async function bulkAssignPhotos(photoIds: string[], addTo: string[], removeFrom: string[]): Promise<ActionResult> {
  await requireAdmin();
  const ids = validIds(photoIds);
  if (ids.length === 0) return { ok: false, error: 'Sélection invalide.' };
  const supabase = await createClient();
  for (const c of validIds(removeFrom)) {
    const { error } = await supabase.from('portfolio_photo_categories').delete().eq('category_id', c).in('photo_id', ids);
    if (error) return { ok: false, error: 'Les changements n’ont pas été enregistrés. Réessayez.' };
  }
  for (const c of validIds(addTo)) {
    const error = await linkPhotos(supabase, c, ids);
    if (error) return { ok: false, error: 'Les changements n’ont pas été enregistrés. Réessayez.' };
  }
  revalidatePortfolio();
  return { ok: true };
}

/** Persists the manual order of a category: `orderedPhotoIds` is the full list, first = shown first. */
export async function reorderCategoryPhotos(categoryId: string, orderedPhotoIds: string[]): Promise<ActionResult> {
  await requireAdmin();
  const ids = validIds(orderedPhotoIds);
  if (!isUuid(categoryId) || ids.length === 0) return { ok: false, error: 'Ordre invalide.' };
  const supabase = await createClient();
  // Only update existing links: a stale list must never re-link a photo removed meanwhile.
  const results = await Promise.all(
    ids.map((photo_id, i) =>
      supabase.from('portfolio_photo_categories').update({ sort_order: i }).eq('category_id', categoryId).eq('photo_id', photo_id),
    ),
  );
  if (results.some((r) => r.error)) return { ok: false, error: 'L’ordre n’a pas été enregistré. Les photos sont revenues à leur place.' };
  revalidatePortfolio();
  return { ok: true };
}

// ── UPLOAD ────────────────────────────────────────────────────

export async function uploadFile(bucket: string, file: File): Promise<string> {
  await requireAdmin();
  if (!isUploadBucket(bucket)) throw new Error('Bucket non autorisé');
  const ext = uploadExtension(file?.type);
  if (!ext) throw new Error('Format non pris en charge (JPEG, PNG, WebP ou AVIF)');
  const supabase = await createClient();
  const path     = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  // Each path is timestamp+random and never overwritten (upsert: false), so the
  // object is immutable — cache it for a year instead of Supabase's 1h default.
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// Album key verification moved to src/app/mon-album/actions.ts (rate limited, signed cookie).
