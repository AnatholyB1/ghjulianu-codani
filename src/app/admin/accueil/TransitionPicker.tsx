'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useShell } from '../portfolio/_components/PortfolioShell';
import { saveCategoryTransition } from './actions';
import './accueil.css';

export interface PickerPhoto { id: string; src: string; n: number }

/** Slot C4 of /admin/portfolio/[id]: up to 3 photos, in selection order = order of the strips (D-04, contract 3.2). */
export default function TransitionPicker({
  categoryId,
  categoryName,
  photos,
  initial,
  unavailable,
  globalEnabled,
}: {
  categoryId: string;
  categoryName: string;
  photos: PickerPhoto[];
  initial: string[];
  unavailable: boolean;
  globalEnabled: boolean;
}) {
  const router = useRouter();
  const { toast } = useShell();
  const [saved, setSaved] = useState(initial);
  const [sel, setSel] = useState(initial);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [pending, start] = useTransition();

  const dirty = sel.join() !== saved.join();
  const byId = new Map(photos.map((p) => [p.id, p]));

  function toggle(id: string) {
    setMsg(null);
    if (sel.includes(id)) { setSel(sel.filter((x) => x !== id)); return; }
    if (sel.length >= 3) { setMsg({ text: '3 photos maximum', bad: true }); return; }
    setSel([...sel, id]);
  }

  function persist(next: string[]) {
    setMsg(null);
    start(async () => {
      let r: Awaited<ReturnType<typeof saveCategoryTransition>>;
      try { r = await saveCategoryTransition(categoryId, next); } catch { r = { ok: false, error: 'Enregistrement impossible, réessayez' }; }
      if (!r.ok) { setMsg({ text: r.error, bad: true }); return; }
      setSaved(next);
      setSel(next);
      toast({ text: 'Transition enregistrée' });
      router.refresh();
    });
  }

  // Preview strips: chosen first, then the first photos of the category (AUTO), then cyclic repetition.
  const strips: { src: string; auto: boolean }[] = [];
  for (const id of sel) { const p = byId.get(id); if (p && strips.length < 3) strips.push({ src: p.src, auto: false }); }
  for (const p of photos) { if (strips.length >= 3) break; if (!sel.includes(p.id)) strips.push({ src: p.src, auto: true }); }
  for (let k = 0, base = strips.length; base > 0 && strips.length < 3; k++) strips.push({ src: strips[k % base].src, auto: true });

  return (
    <section className="panel tr-slot" id="transition" aria-labelledby="tr-t">
      <p className="panel-t" id="tr-t">Transition</p>
      <p className="hint">
        Choisissez jusqu’à 3 photos de {categoryName.toUpperCase()} : elles s’affichent quand un visiteur arrive sur cette catégorie.
        Les emplacements non choisis sont complétés automatiquement par les premières photos de la catégorie.
      </p>

      {unavailable ? (
        <p className="msg bad" role="status">La transition n’est pas disponible pour le moment (la mise à jour de la base n’est peut-être pas appliquée).</p>
      ) : photos.length === 0 ? (
        <p className="msg">Cette catégorie n’a pas encore de photo : il n’y aura pas de transition vers elle.</p>
      ) : (
        <>
          <ul className="picker">
            {photos.map((p) => {
              const pos = sel.indexOf(p.id) + 1;
              return (
                <li key={p.id}>
                  <button
                    type="button" className="pk" aria-pressed={pos > 0} onClick={() => toggle(p.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.src} alt="" loading="lazy" />
                    {pos > 0 && <span className="no" aria-hidden="true">{pos}</span>}
                    <span className="sr-only">{pos > 0 ? `Photo ${p.n}, choisie en position ${pos}` : `Photo ${p.n}`}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="order">
            <p className="hint" style={{ marginTop: 0 }}>Aperçu des 3 bandes :</p>
            <div className="trio" aria-hidden="true">
              {strips.map((s, i) => (
                <span key={i} className={s.auto ? 'auto' : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.src} alt="" />
                </span>
              ))}
            </div>
          </div>

          <div className="row">
            <button className="btn" type="button" disabled={!dirty || pending} aria-busy={pending} onClick={() => persist(sel)}>
              {pending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button className="btn ghost" type="button" disabled={sel.length === 0 || pending} onClick={() => { setSel([]); setMsg(null); }}>
              Tout remettre en automatique
            </button>
            <p className={msg?.bad ? 'msg bad' : 'msg'} role="status">
              {msg ? msg.text : dirty ? 'Modifications non enregistrées' : sel.length === 0 ? 'Automatique' : `${sel.length} photo${sel.length > 1 ? 's' : ''} choisie${sel.length > 1 ? 's' : ''}`}
            </p>
          </div>
        </>
      )}

      <p className="hint">
        {globalEnabled ? 'La transition est activée pour tout le site. ' : 'La transition est désactivée pour tout le site : ces photos ne sont pas affichées. '}
        <Link href="/admin/accueil" className="gl">Réglage global</Link>
      </p>
    </section>
  );
}
