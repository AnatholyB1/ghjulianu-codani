import type { Metadata } from 'next';
import CategoryView, { categoryMetadata } from './CategoryView';
import { loadPortfolioIndex } from './data';

// PCAT-02: /portfolio is the default category (EVENTS).
export async function generateMetadata(): Promise<Metadata> {
  const index = await loadPortfolioIndex();
  const def = index.categories.find((c) => c.is_default);
  return def ? categoryMetadata(def) : { title: 'Portfolio' };
}

export default async function PortfolioPage() {
  const index = await loadPortfolioIndex();
  const def = index.categories.find((c) => c.is_default);
  // Unreadable index (Supabase down, migration missing): error boundary with a 500, not a fake empty portfolio.
  if (!index.ok || !def) throw new Error('portfolio: categories could not be read');
  return <CategoryView category={def} categories={index.categories} />;
}
