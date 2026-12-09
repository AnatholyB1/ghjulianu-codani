import { requireAdminPage } from '@/lib/server/requireAdmin';
import { createClient }      from '@/utils/supabase/server';
import { sortCategories }    from '@/lib/categories';
import type { Category, PortfolioPhoto } from '@/lib/db.types';
import PortfolioShell   from './_components/PortfolioShell';
import CategoryList     from './_components/CategoryList';
import NewCategoryForm  from './_components/NewCategoryForm';
import Library          from './_components/Library';
import EmptyPortfolio   from './_components/EmptyPortfolio';
import { photoName, type PfCategory, type PfHubCategory, type PfPhoto } from './_components/shared';

export const dynamic = 'force-dynamic';

interface Link { photo_id: string; category_id: string; sort_order: number }

/** Hub: categories (order, mode, thumbnails), "Nouvelle catégorie", and the whole library (D-09). */
export default async function AdminPortfolioPage() {
  await requireAdminPage('/admin/portfolio');
  const supabase = await createClient();

  const [{ data: cats }, { data: photos }, { data: links }] = await Promise.all([
    supabase.from('categories').select('*'),
    supabase.from('portfolio_photos').select('*').order('created_at', { ascending: false }),
    supabase.from('portfolio_photo_categories').select('photo_id, category_id, sort_order').order('sort_order', { ascending: true }),
  ]);

  const categories = sortCategories((cats ?? []) as Category[]);
  const library    = (photos ?? []) as PortfolioPhoto[];
  const byPhoto    = new Map(library.map((p) => [p.id, p]));
  const linkRows   = (links ?? []) as Link[];

  const idsByPhoto = new Map<string, string[]>();
  const photosByCat = new Map<string, Link[]>();
  for (const l of linkRows) {
    idsByPhoto.set(l.photo_id, [...(idsByPhoto.get(l.photo_id) ?? []), l.category_id]);
    photosByCat.set(l.category_id, [...(photosByCat.get(l.category_id) ?? []), l]);
  }

  const hubCats: PfHubCategory[] = categories.map((c) => {
    const rows = (photosByCat.get(c.id) ?? []).filter((l) => byPhoto.has(l.photo_id));
    return {
      id: c.id, name: c.name, slug: c.slug, is_default: c.is_default, portfolio_order: c.portfolio_order,
      count: rows.length,
      thumbs: rows.slice(0, 3).map((l) => ({ id: l.photo_id, src: (byPhoto.get(l.photo_id) as PortfolioPhoto).src })),
    };
  });
  const plainCats: PfCategory[] = hubCats.map(({ id, name, slug, is_default, portfolio_order }) => ({ id, name, slug, is_default, portfolio_order }));
  const counts: Record<string, number> = Object.fromEntries(hubCats.map((c) => [c.id, c.count]));

  const pfPhotos: PfPhoto[] = library.map((p) => ({
    id: p.id, src: p.src, width: p.width, height: p.height, name: photoName(p.src),
    categoryIds: idsByPhoto.get(p.id) ?? [],
  }));

  const empty = library.length === 0;
  const defaultName = hubCats.find((c) => c.is_default)?.name ?? 'EVENTS';

  return (
    <PortfolioShell>
      <div className="head">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h1 className="h1">Catégories du portfolio</h1>
          <p className="lede">Chaque catégorie a sa page sur le site et son propre ordre d’affichage. EVENTS est toujours la première.</p>
        </div>
      </div>

      <div className="hub">
        <div>
          <CategoryList categories={hubCats} />
          {empty && <EmptyPortfolio defaultName={defaultName} />}
        </div>
        <aside className="aside" aria-label="Nouvelle catégorie">
          <NewCategoryForm />
        </aside>
      </div>

      <Library photos={pfPhotos} categories={plainCats} counts={counts} />
    </PortfolioShell>
  );
}
