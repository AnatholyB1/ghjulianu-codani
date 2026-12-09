import { requireAdminPage } from '@/lib/server/requireAdmin';
import { createClient } from '@/utils/supabase/server';
import { sortCategories } from '@/lib/categories';
import { fetchHomeData, fetchTransitionPreview } from '@/lib/siteSettings';
import type { Category } from '@/lib/db.types';
import PortfolioShell from '../portfolio/_components/PortfolioShell';
import AccueilEditor from './AccueilEditor';

export const dynamic = 'force-dynamic';

/** HOME-02/03/04: category transition switch, the 8 home images, the cube composition. */
export default async function AdminAccueilPage() {
  await requireAdminPage('/admin/accueil');
  const supabase = await createClient();
  const [home, catsRes] = await Promise.all([fetchHomeData(supabase), supabase.from('categories').select('*')]);
  const categories = sortCategories(((catsRes.data ?? []) as Category[]));
  const preview = await fetchTransitionPreview(supabase, categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name })));

  return (
    <PortfolioShell>
      <AccueilEditor
        settings={home.settings}
        images={home.images}
        categories={preview}
        readFailed={!home.ok}
      />
    </PortfolioShell>
  );
}
