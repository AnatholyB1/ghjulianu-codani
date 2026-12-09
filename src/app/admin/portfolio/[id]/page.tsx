import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/server/requireAdmin';
import { createClient }      from '@/utils/supabase/server';
import { sortCategories }    from '@/lib/categories';
import type { Category, PortfolioPhoto } from '@/lib/db.types';
import PortfolioShell          from '../_components/PortfolioShell';
import CategoryHeader          from '../_components/CategoryHeader';
import OrderPanel              from '../_components/OrderPanel';
import CategoryPhotos          from '../_components/CategoryPhotos';
import CategoryTransitionSlot  from '../_components/CategoryTransitionSlot';
import DangerZone              from '../_components/DangerZone';
import { photoName, type PfCategory, type PfPhoto } from '../_components/shared';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LinkRow { photo_id: string; category_id: string; sort_order: number }

/** One category (by id, D-09): rename, order mode, photos with drag and drop, deletion. */
export default async function AdminCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminPage(`/admin/portfolio/${id}`);
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createClient();
  const [{ data: cats }, { data: photos }, { data: links }] = await Promise.all([
    supabase.from('categories').select('*'),
    supabase.from('portfolio_photos').select('*').order('created_at', { ascending: false }),
    supabase.from('portfolio_photo_categories').select('photo_id, category_id, sort_order').order('sort_order', { ascending: true }),
  ]);

  const categories = sortCategories((cats ?? []) as Category[]);
  const current = categories.find((c) => c.id === id);
  if (!current) notFound();

  const library  = (photos ?? []) as PortfolioPhoto[];
  const byId     = new Map(library.map((p) => [p.id, p]));
  const linkRows = (links ?? []) as LinkRow[];

  const idsByPhoto = new Map<string, string[]>();
  const counts: Record<string, number> = {};
  for (const l of linkRows) {
    idsByPhoto.set(l.photo_id, [...(idsByPhoto.get(l.photo_id) ?? []), l.category_id]);
    if (byId.has(l.photo_id)) counts[l.category_id] = (counts[l.category_id] ?? 0) + 1;
  }
  const toPf = (p: PortfolioPhoto): PfPhoto => ({
    id: p.id, src: p.src, width: p.width, height: p.height, name: photoName(p.src), categoryIds: idsByPhoto.get(p.id) ?? [],
  });

  const inCategory = linkRows
    .filter((l) => l.category_id === id && byId.has(l.photo_id))
    .map((l) => toPf(byId.get(l.photo_id) as PortfolioPhoto));

  const plain: PfCategory[] = categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, is_default: c.is_default, portfolio_order: c.portfolio_order }));
  const pfCurrent = plain.find((c) => c.id === id) as PfCategory;

  return (
    <PortfolioShell>
      <CategoryHeader category={pfCurrent} />
      <OrderPanel categoryId={id} initial={current.portfolio_order} photoCount={inCategory.length} />
      <CategoryPhotos category={pfCurrent} photos={inCategory} library={library.map(toPf)} categories={plain} counts={counts} />
      <CategoryTransitionSlot categoryId={id} categoryName={current.name} />
      <DangerZone category={pfCurrent} />
    </PortfolioShell>
  );
}
