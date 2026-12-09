import 'server-only';
import { getAdminClient } from './supabaseAdmin';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * D-02: category of a portfolio-photo view. The claimed slug counts only when the category exists AND the
 * photo is linked to it; otherwise fall back to the default category when the photo is linked to it,
 * otherwise null ("Sans catégorie"). An unknown or forged slug never rejects the event. Never throws.
 */
export async function portfolioViewCategory(photoId: string, claimed: unknown): Promise<string | null> {
  try {
    const db = getAdminClient();
    const linked = async (categoryId: string) => {
      const { data } = await db
        .from('portfolio_photo_categories')
        .select('photo_id')
        .eq('photo_id', photoId)
        .eq('category_id', categoryId)
        .limit(1)
        .maybeSingle();
      return !!data;
    };
    if (typeof claimed === 'string' && claimed.length <= 80 && SLUG_RE.test(claimed)) {
      const { data: cat } = await db.from('categories').select('id').eq('slug', claimed).maybeSingle<{ id: string }>();
      if (cat && (await linked(cat.id))) return cat.id;
    }
    const { data: def } = await db.from('categories').select('id').eq('is_default', true).maybeSingle<{ id: string }>();
    if (def && (await linked(def.id))) return def.id;
  } catch {
    /* tables of phase 11 missing: no category */
  }
  return null;
}
