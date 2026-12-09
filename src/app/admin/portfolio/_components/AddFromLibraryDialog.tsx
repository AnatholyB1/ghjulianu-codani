'use client';

import { useState, useTransition } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { addPhotosToCategory } from '@/app/admin/actions';
import Dialog from './Dialog';
import { catNames, plural, type PfCategory, type PfPhoto } from './shared';

interface Props {
  category:   { id: string; name: string };
  /** Library photos that are not yet in the category. */
  candidates: PfPhoto[];
  categories: PfCategory[];
  onClose:    () => void;
  onAdded:    (ids: string[]) => void;
}

/** 04: pick photos from the library and add them (first in the category). */
export default function AddFromLibraryDialog({ category, candidates, categories, onClose, onAdded }: Props) {
  const [sel, setSel]     = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [pending, start]  = useTransition();

  function toggle(id: string) {
    setSel((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function add() {
    const ids = [...sel];
    if (!ids.length) return;
    setError('');
    start(async () => {
      let r: Awaited<ReturnType<typeof addPhotosToCategory>>;
      try { r = await addPhotosToCategory(category.id, ids); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setError(r.error); return; }
      onAdded(ids);
    });
  }

  return (
    <Dialog
      open onClose={onClose} titleId="al-t" maxWidth={760} busy={pending}
      title={`Ajouter à ${category.name}`}
      hint={`Photos de la bibliothèque qui ne sont pas encore dans ${category.name}.`}
    >
      {candidates.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>Toutes les photos de la bibliothèque sont déjà dans {category.name}.</p>
      ) : (
        <ul className="lib lib-pick" style={{ margin: 0, padding: 0 }} aria-label="Photos à ajouter">
          {candidates.map((p) => {
            const on = sel.has(p.id);
            const names = catNames(p.categoryIds, categories);
            return (
              <li key={p.id} className={`tile ${on ? 'sel' : ''}`} style={{ listStyle: 'none' }}>
                <button type="button" className="pick" role="checkbox" aria-checked={on} aria-label={`Ajouter ${p.name}`} onClick={() => toggle(p.id)}>
                  <i>{on && <Check className="i" aria-hidden="true" />}</i>
                </button>
                <div className="ph r43">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" loading="lazy" decoding="async" />
                </div>
                <div className="tile-body">
                  <span className="t">{p.name}</span>
                  <div className="chips">
                    {names.length
                      ? names.map((n) => <span className="chip" key={n}>{n}</span>)
                      : <span className="chip" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}>Sans catégorie</span>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>}
      <div className="btns">
        <button className="btn ghost" type="button" onClick={onClose} disabled={pending}>Annuler</button>
        <button className="btn" type="button" onClick={add} disabled={sel.size === 0 || pending} aria-busy={pending}>
          {pending ? 'Ajout…' : sel.size ? `Ajouter ${plural(sel.size, 'photo')}` : 'Ajouter'}
        </button>
      </div>
    </Dialog>
  );
}
