'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useT } from '@/hooks/useT';
import CategorySelector, { type SelectorItem } from './CategorySelector';
import { PORTFOLIO_TITLE_ID } from './categoryNav';

export interface ShellCategory {
  slug: string;
  name: string;
  isDefault: boolean;
  href: string;
  photoCount: number;
}

/**
 * Persistent portfolio chrome (D-03, contract C3): title + category selector + help + live region.
 * It lives in `portfolio/layout.tsx`, so it is NOT unmounted when switching between /portfolio and
 * /portfolio/<slug>; phase 16 plays its transition on top of it without a remount.
 */
export default function PortfolioShell({
  categories,
  children,
}: {
  categories: ShellCategory[];
  children: React.ReactNode;
}) {
  const t = useT();
  const params = useParams<{ slug?: string }>();
  const rawSlug = params?.slug;
  const slug = rawSlug ? safeDecode(rawSlug) : null;

  const def = categories.find((c) => c.isDefault) ?? null;
  const current = slug ? categories.find((c) => c.slug === slug) ?? null : def;

  const items: SelectorItem[] = categories.filter((c) => c.photoCount > 0);
  const interactive = items.some((c) => c.slug !== current?.slug);
  const currentName = current ? current.name.toLocaleUpperCase('fr') : t.portfolio.none;

  const live =
    current && current.photoCount > 0
      ? (current.photoCount === 1 ? t.portfolio.loadedOne : t.portfolio.loaded)
          .replace('{NAME}', current.name.toLocaleUpperCase('fr'))
          .replace('{n}', String(current.photoCount))
      : '';

  return (
    <div className="ph">
      <section className="ph-head" aria-labelledby={PORTFOLIO_TITLE_ID}>
        <p className="ph-label">{t.portfolio.label}</p>
        <div className="ph-row">
          <h1 id={PORTFOLIO_TITLE_ID} className="ph-title" tabIndex={-1}>
            {t.portfolio.title}
          </h1>
          {categories.length > 0 && (
            <>
              <span className="ph-sep" aria-hidden="true" />
              <CategorySelector
                currentName={currentName}
                currentSlug={current?.slug ?? null}
                items={items.map((c) => ({ slug: c.slug, name: c.name.toLocaleUpperCase('fr'), isDefault: c.isDefault, href: c.href }))}
                interactive={interactive}
              />
            </>
          )}
        </div>
        {/* Without JavaScript the disclosure button cannot open: show the same links inline (D-04). */}
        {interactive && (
          <noscript>
            <style>{'.cs,.ph-sep{display:none}'}</style>
            <ul className="nojs" aria-label={t.portfolio.listLabel}>
              {items.map((c) => (
                <li key={c.slug}>
                  <Link href={c.href} aria-current={c.slug === current?.slug ? 'page' : undefined}>
                    {c.name.toLocaleUpperCase('fr')}
                  </Link>
                </li>
              ))}
            </ul>
          </noscript>
        )}
        {interactive && (
          <p id="cs-help" className="ph-help">
            {t.portfolio.help}
          </p>
        )}
      </section>
      <div className="sr" role="status" aria-live="polite" aria-atomic="true">
        {live}
      </div>
      {children}
    </div>
  );
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
