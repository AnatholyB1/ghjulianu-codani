import './portfolio.css';
import PortfolioShell, { type ShellCategory } from './PortfolioShell';
import { loadPortfolioIndex } from './data';
import { categoryHref } from '@/lib/portfolioIndex';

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
  return <PortfolioShell categories={categories}>{children}</PortfolioShell>;
}
