import { createClient } from '@/utils/supabase/server';
import { isAdminUser } from '@/lib/server/requireAdmin';
import { listCategories } from '@/lib/categories';
import type { Album } from '@/lib/db.types';
import AlbumsWheels, { type WheelGroup } from './AlbumsWheels';

// Albums + categories are read per request (admin sees private albums too).
export const dynamic = 'force-dynamic';

type Row = Pick<Album, 'id' | 'title' | 'slug' | 'cover_url' | 'is_public' | 'category_id'>;

export default async function AlbumsPage() {
  const supabase = await createClient();
  // Defence in depth: visitors only get public albums here even if RLS were looser than expected;
  // the admin keeps seeing private albums (lock badge) as before.
  const { data: { user } } = await supabase.auth.getUser();
  let query = supabase
    .from('albums')
    .select('id, title, slug, cover_url, is_public, category_id')
    .order('sort_order', { ascending: false })       // D-04: admin order, newest first
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });                // deterministic tiebreak
  if (!isAdminUser(user)) query = query.eq('is_public', true);
  const { data, error } = await query;
  if (error) throw new Error(`albums: ${error.message}`);   // Next error boundary: never a silent empty page

  const albums = (data ?? []) as Row[];
  const categories = await listCategories(supabase);          // C1 canonical order: EVENTS, then position

  // Albums whose category is missing or unknown fall back to the default category (EVENTS).
  const known = new Set(categories.map((c) => c.id));
  const fallback = categories.find((c) => c.is_default) ?? categories[0];

  const groups: WheelGroup[] = categories
    .map((c) => ({
      id: c.id,
      name: c.name,
      albums: albums.filter((a) =>
        a.category_id === c.id || (c.id === fallback?.id && (!a.category_id || !known.has(a.category_id)))),
    }))
    .filter((g) => g.albums.length > 0);                    // ALB-01: empty category = no wheel

  // Categories unreadable but albums exist: keep them reachable in one untitled-by-category wheel.
  if (categories.length === 0 && albums.length > 0) {
    groups.push({ id: 'all', name: 'Albums', albums });
  }

  return <AlbumsWheels groups={groups} />;
}
