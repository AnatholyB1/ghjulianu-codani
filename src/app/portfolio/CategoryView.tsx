import type { Metadata } from 'next';
import { loadCategoryCover, loadCategoryPhotos } from './data';
import PortfolioGrid from './PortfolioGrid';
import { EmptyCategoryState } from './PortfolioStates';
import { categoryHref, type IndexedCategory } from '@/lib/portfolioIndex';

const SITE_DESCRIPTION =
  'Portfolio de Ghjulianu Codani – Photographe basé à Paris. Shooting personnel, communication de marques & événementiel nightlife.';

/** Server-rendered category page (D-02): ordered photos from C1, handed to the client grid. */
export default async function CategoryView({
  category,
  categories,
}: {
  category: IndexedCategory;
  categories: IndexedCategory[];
}) {
  if (category.photoCount === 0) {
    // D-07: existing but empty category, shown (admin preview), noindex, pointing to the first one that has photos.
    const target = categories.find((c) => c.photoCount > 0 && c.id !== category.id) ?? null;
    return <EmptyCategoryState target={target ? { name: target.name, href: categoryHref(target) } : null} />;
  }
  const photos = await loadCategoryPhotos(category.id, category.portfolio_order);
  // The link table says there are photos but none came back: the read failed. Never show a fake empty page.
  if (photos.length === 0) throw new Error(`portfolio: photos of category ${category.slug} could not be read`);
  return (
    <PortfolioGrid
      slug={category.slug}
      name={category.name}
      photos={photos.map((p) => ({ id: p.id, src: p.src, width: p.width, height: p.height, alt: p.alt }))}
    />
  );
}

/** D-09: titles, descriptions, clean canonical, Open Graph image = deterministic cover (lowest sort_order),
 * read apart from the shuffled grid so it is identical on every request. */
export async function categoryMetadata(category: IndexedCategory): Promise<Metadata> {
  const isDefault = category.is_default;
  const path = categoryHref(category);
  const title = isDefault ? 'Portfolio' : `Portfolio ${category.name}`;
  const description = isDefault
    ? SITE_DESCRIPTION
    : `Portfolio ${category.name} de Ghjulianu Codani, photographe à Paris.`;

  let image: { url: string; width: number; height: number; alt: string } | null = null;
  if (category.photoCount > 0) {
    const first = await loadCategoryCover(category.id);
    if (first) image = { url: first.src, width: first.width, height: first.height, alt: first.alt?.trim() || title };
  }

  return {
    title,
    description,
    alternates: { canonical: path },
    // Empty category: reachable (preview), but never indexed (D-07).
    ...(category.photoCount === 0 ? { robots: { index: false } } : {}),
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      url: path,
      siteName: 'Ghjulianu Codani — Photographe',
      title,
      description,
      ...(image ? { images: [image] } : { images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Ghjulianu Codani — Photographe' }] }),
    },
  };
}
