import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import CategoryView, { categoryMetadata } from '../CategoryView';
import { loadPortfolioIndex } from '../data';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const index = await loadPortfolioIndex();
  const category = index.categories.find((c) => c.slug === slug);
  if (!category) return { title: 'Portfolio' };
  return categoryMetadata(category);
}

// PCAT-03: /portfolio/<slug>. The default category redirects to /portfolio (308), an unknown slug is a 404.
export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const index = await loadPortfolioIndex();
  if (!index.ok) throw new Error('portfolio: categories could not be read');
  const category = index.categories.find((c) => c.slug === slug);
  if (!category) notFound();
  if (category.is_default) permanentRedirect('/portfolio');
  return <CategoryView category={category} categories={index.categories} />;
}
