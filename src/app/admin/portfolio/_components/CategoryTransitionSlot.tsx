import { createClient } from '@/utils/supabase/server';
import { isAllowedImageSrc } from '@/lib/siteSettings';
import TransitionPicker, { type PickerPhoto } from '../../accueil/TransitionPicker';

/**
 * Contract C4 (phase 11 -> 16), filled by phase 16 (HOME-02, D-04): "Transition" section at the bottom of
 * /admin/portfolio/[id]. The admin picks up to 3 photos of this category; the missing ones are completed
 * automatically from the first photos of the category.
 */
export default async function CategoryTransitionSlot({ categoryId, categoryName }: { categoryId: string; categoryName: string }) {
  const supabase = await createClient();
  const [links, cat, settings] = await Promise.all([
    supabase.from('portfolio_photo_categories').select('photo_id, sort_order').eq('category_id', categoryId).order('sort_order', { ascending: true }),
    supabase.from('categories').select('transition_photo_ids').eq('id', categoryId).maybeSingle(),
    supabase.from('site_settings').select('category_transition_enabled').eq('id', 1).maybeSingle(),
  ]);

  const ids = ((links.data ?? []) as { photo_id: string }[]).map((l) => l.photo_id);
  let photos: PickerPhoto[] = [];
  if (!links.error && ids.length) {
    const { data } = await supabase.from('portfolio_photos').select('id, src').in('id', ids);
    const byId = new Map(((data ?? []) as { id: string; src: string }[]).map((p) => [p.id, p.src]));
    photos = ids
      .filter((id) => isAllowedImageSrc(byId.get(id)))
      .map((id, i) => ({ id, src: byId.get(id) as string, n: i + 1 }));
  }
  const chosen = Array.isArray(cat.data?.transition_photo_ids)
    ? (cat.data?.transition_photo_ids as string[]).filter((id) => photos.some((p) => p.id === id))
    : [];

  return (
    <TransitionPicker
      categoryId={categoryId}
      categoryName={categoryName}
      photos={photos}
      initial={chosen}
      // The column (migration 20261207000008) may be missing: say so instead of pretending the choice can be saved.
      unavailable={!!cat.error || !!links.error}
      globalEnabled={settings.data?.category_transition_enabled === true}
    />
  );
}
