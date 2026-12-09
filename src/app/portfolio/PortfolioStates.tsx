'use client';

import Link from 'next/link';
import { useT } from '@/hooks/useT';

/** S4: category exists but has no photo (D-07). `target` = first category that has photos. */
export function EmptyCategoryState({ target }: { target: { name: string; href: string } | null }) {
  const t = useT();
  if (!target) return <EmptyAllState />;
  return (
    <section className="ph-state" role="status">
      <h2>{t.portfolio.emptyCategory}</h2>
      <p>{t.portfolio.emptyHint}</p>
      <Link className="ph-go" href={target.href}>
        {t.portfolio.backTo.replace('{NAME}', target.name.toLocaleUpperCase('fr'))}
      </Link>
    </section>
  );
}

/** S7: no photo anywhere. */
export function EmptyAllState() {
  const t = useT();
  return (
    <section className="ph-state" role="status">
      <h2>{t.portfolio.emptyAll}</h2>
      <p>{t.portfolio.emptyAllHint}</p>
    </section>
  );
}

/** S5: unknown slug (rendered by portfolio/not-found.tsx inside the persistent layout, HTTP 404). */
export function NotFoundState() {
  const t = useT();
  return (
    <section className="ph-nf">
      <p className="ph-code">404</p>
      <h2>{t.portfolio.notFoundTitle}</h2>
      <p>{t.portfolio.notFoundText}</p>
      <Link className="ph-go" href="/portfolio">
        {t.portfolio.notFoundBack}
      </Link>
    </section>
  );
}

/** Read failure (Supabase down or unmigrated): an error boundary renders this with a 500, never a 404 or a fake empty page. */
export function UnavailableState({ onRetry }: { onRetry?: () => void }) {
  const t = useT();
  return (
    <section className="ph-state" role="alert">
      <h2>{t.portfolio.unavailable}</h2>
      <p>{t.portfolio.unavailableHint}</p>
      {onRetry && (
        <button type="button" className="ph-go" onClick={onRetry}>
          {t.portfolio.retry}
        </button>
      )}
    </section>
  );
}
