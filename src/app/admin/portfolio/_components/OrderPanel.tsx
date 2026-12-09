'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { AlertTriangle, Check, GripVertical, Info, Shuffle } from 'lucide-react';
import { setCategoryOrderMode } from '@/app/admin/actions';
import type { PortfolioOrder } from '@/lib/db.types';

interface Props {
  categoryId: string;
  initial:    PortfolioOrder;
  photoCount: number;
}

const MODES: { value: PortfolioOrder; label: string; Icon: typeof GripVertical }[] = [
  { value: 'manual', label: 'Manuel',    Icon: GripVertical },
  { value: 'random', label: 'Aléatoire', Icon: Shuffle },
];

/** "Ordre d'affichage sur le site": radiogroup Manuel / Aléatoire, optimistic save with rollback (D-03, D-04). */
export default function OrderPanel({ categoryId, initial, photoCount }: Props) {
  const [mode, setMode]   = useState<PortfolioOrder>(initial);
  const [prev, setPrev]   = useState<PortfolioOrder>(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [, start]         = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refs  = useRef<Record<string, HTMLButtonElement | null>>({});

  if (prev !== initial) { setPrev(initial); setMode(initial); }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function choose(next: PortfolioOrder) {
    if (next === mode) return;
    const before = mode;
    setMode(next);
    setError('');
    setSaved(false);
    start(async () => {
      let r: Awaited<ReturnType<typeof setCategoryOrderMode>>;
      try { r = await setCategoryOrderMode(categoryId, next); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setMode(before); setError(r.error); return; }
      setSaved(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaved(false), 4000);
    });
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    let j = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % MODES.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + MODES.length) % MODES.length;
    if (j < 0) return;
    e.preventDefault();
    refs.current[MODES[j].value]?.focus();
    choose(MODES[j].value);
  }

  return (
    <>
      <section className="panel" aria-labelledby="ord">
        <p className="panel-t" id="ord">Ordre d’affichage sur le site</p>
        <div className="order">
          <div role="radiogroup" aria-labelledby="ord" className="seg">
            {MODES.map(({ value, label, Icon }, i) => (
              <button
                key={value} ref={(el) => { refs.current[value] = el; }}
                type="button" role="radio" aria-checked={mode === value} tabIndex={mode === value ? 0 : -1}
                onClick={() => choose(value)} onKeyDown={(e) => onKey(e, i)}
              >
                <Icon className="i" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div>
            <p className="why">
              {mode === 'manual'
                ? <><b>Manuel.</b> Les visiteurs voient les photos dans l’ordre ci-dessous, de la première à la dernière. Glissez une photo, ou utilisez les flèches, pour la déplacer.</>
                : <><b>Aléatoire.</b> L’ordre change à chaque visite : chaque visiteur voit un mélange différent. Vous pouvez quand même ranger les photos ici ; cet ordre est gardé et s’appliquera si vous repassez en Manuel.</>}
            </p>
            <p className="saved" role="status" style={{ margin: 'var(--s3) 0 0' }}>
              {saved && <><Check className="i" aria-hidden="true" /> Enregistré</>}
            </p>
            {error && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>}
          </div>
        </div>
      </section>
      {mode === 'random' && photoCount > 0 && (
        <div className="callout warn" style={{ marginTop: 'var(--s4)' }} role="note">
          <Info className="i" aria-hidden="true" />
          <p>Mode aléatoire actif : vous pouvez ranger les photos, mais les visiteurs voient un ordre mélangé. Passez en Manuel pour appliquer cet ordre.</p>
        </div>
      )}
    </>
  );
}
