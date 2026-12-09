'use client';

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronUp, ChevronDown, GripVertical, Lock, Shuffle, AlertTriangle } from 'lucide-react';
import { moveCategory } from '@/app/admin/actions';
import { useShell } from './PortfolioShell';
import { plural, type PfHubCategory } from './shared';

/** Hub rows (01-hub). Order by arrows = `position`; EVENTS is pinned first and the 2nd row cannot go above it. */
export default function CategoryList({ categories }: { categories: PfHubCategory[] }) {
  const router = useRouter();
  const { toast, focusRow, setFocusRow } = useShell();
  const [list, setList]   = useState(categories);
  const [prev, setPrev]   = useState(categories);
  const [error, setError] = useState('');
  const [, start]         = useTransition();
  const refocus = useRef<string | null>(null);

  if (prev !== categories) { setPrev(categories); setList(categories); }

  useLayoutEffect(() => {
    if (!refocus.current) return;
    const el = document.querySelector<HTMLElement>(`[data-fk="${refocus.current}"]`);
    refocus.current = null;
    el?.focus();
  });

  // Focus the row of a category that was just created.
  useEffect(() => {
    if (!focusRow) return;
    const el = document.getElementById(`cat-${focusRow}`);
    if (el) { el.focus(); setFocusRow(null); }
  }, [focusRow, list, setFocusRow]);

  function move(id: string, dir: 'up' | 'down') {
    const i = list.findIndex((c) => c.id === id);
    const j = dir === 'up' ? i - 1 : i + 1;
    if (i < 0 || j < 1 || j >= list.length) return;
    const before = list;
    const next = list.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
    setError('');
    refocus.current = `${id}:${dir}`;
    const name = list[i].name;
    start(async () => {
      let r: Awaited<ReturnType<typeof moveCategory>>;
      try { r = await moveCategory(id, dir); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Réessayez.' }; }
      if (!r.ok) {
        setList(before);
        setError(r.error);
        toast({ text: `${name} n’a pas été déplacée.`, tone: 'bad' });
        return;
      }
      router.refresh();
    });
  }

  return (
    <>
      {error && <div className="callout bad" role="alert" style={{ marginBottom: 'var(--s3)' }}><AlertTriangle className="i" aria-hidden="true" /><p>{error}</p></div>}
      <ul className="cats">
        {list.map((c, i) => (
          <li key={c.id} className={`cat ${c.is_default ? 'default' : ''}`}>
            {c.count > 0 ? (
              <div className="thumbs" aria-hidden="true">
                {c.thumbs.map((t) => (
                  <div className="th" key={t.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.src} alt="" loading="lazy" decoding="async" />
                  </div>
                ))}
              </div>
            ) : <div className="thumbs none">Aucune photo</div>}
            <div className="cat-body">
              <h3 className="cat-name"><Link id={`cat-${c.id}`} href={`/admin/portfolio/${c.id}`}>{c.name}</Link></h3>
              <div className="cat-meta">
                <span>{plural(c.count, 'photo')}</span>
                {c.portfolio_order === 'manual'
                  ? <span className="chip"><GripVertical className="i" aria-hidden="true" /> Ordre manuel</span>
                  : <span className="chip rand"><Shuffle className="i" aria-hidden="true" /> Aléatoire</span>}
                {c.is_default && <span className="chip lock"><Lock className="i" aria-hidden="true" /> Par défaut, protégée</span>}
                {c.count === 0 && <span className="chip">Masquée sur le site</span>}
              </div>
            </div>
            <div className="cat-act">
              <button className="ibtn" type="button" data-fk={`${c.id}:up`} aria-label={`Monter ${c.name}`} disabled={i <= 1} onClick={() => move(c.id, 'up')}>
                <ChevronUp className="i" aria-hidden="true" />
              </button>
              <button className="ibtn" type="button" data-fk={`${c.id}:down`} aria-label={`Descendre ${c.name}`} disabled={c.is_default || i === list.length - 1} onClick={() => move(c.id, 'down')}>
                <ChevronDown className="i" aria-hidden="true" />
              </button>
              <Link className="btn ghost" href={`/admin/portfolio/${c.id}`} aria-label={`Ouvrir ${c.name}`}>Ouvrir</Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
