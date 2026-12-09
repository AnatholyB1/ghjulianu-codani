import './portfolio.css';
import PortfolioShell, { type ShellCategory } from './PortfolioShell';
import { loadPortfolioIndex } from './data';
import { categoryHref } from '@/lib/portfolioIndex';
import { createClient } from '@/utils/supabase/server';
import { fetchTransitionConfig, EMPTY_TRANSITION } from '@/lib/siteSettings';
import CategoryTransitionProvider from '@/components/CategoryTransition';

// Random order is reshuffled on every request (C1, D-02): never statically cached.
export const dynamic = 'force-dynamic';

export default async function PortfolioLayout({ children }: { children: React.ReactNode }) {
  const index = await loadPortfolioIndex();
  const categories: ShellCategory[] = index.categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    isDefault: c.is_default,
    href: categoryHref(c),
    photoCount: c.photoCount,
  }));
  // Phase 16 (HOME-01): 3-photo transition between categories. Fail-soft: any read error means plain navigation.
  const transition = index.ok
    ? await fetchTransitionConfig(
        await createClient(),
        index.categories.map((c) => ({ id: c.id, slug: c.slug, name: c.name, href: categoryHref(c) })),
      ).catch(() => EMPTY_TRANSITION)
    : EMPTY_TRANSITION;
  return (
    <CategoryTransitionProvider config={transition}>
      <PortfolioShell categories={categories}>{children}</PortfolioShell>
    </CategoryTransitionProvider>
  );
}
