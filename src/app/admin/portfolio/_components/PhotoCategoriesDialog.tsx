'use client';

import { useState, useTransition } from 'react';
import { AlertTriangle } from 'lucide-react';
import { setPhotoCategories } from '@/app/admin/actions';
import Dialog from './Dialog';
import CheckList, { type CheckItem } from './CheckList';
import type { PfCategory, PfPhoto } from './shared';

interface Props {
  photo:      PfPhoto;
  categories: PfCategory[];
  /** Photo counts per category, for the right-hand label. */
  counts:     Record<string, number>;
  onClose:    () => void;
  onSaved:    (message: string, ids: string[]) => void;
}

/** One photo, several categories (03-assign-photo). */
export default function PhotoCategoriesDialog({ photo, categories, counts, onClose, onSaved }: Props) {
  const [ids, setIds]     = useState<Set<string>>(new Set(photo.categoryIds));
  const [error, setError] = useState('');
  const [pending, start]  = useTransition();

  const items: CheckItem[] = categories.map((c) => ({
    id: c.id, label: c.name, count: `${counts[c.id] ?? 0} photo${(counts[c.id] ?? 0) > 1 ? 's' : ''}`,
    state: ids.has(c.id) ? 'on' : 'off',
  }));

  function toggle(id: string) {
    setIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function save() {
    setError('');
    start(async () => {
      const list = [...ids];
      const r = await setPhotoCategories(photo.id, list);
      if (!r.ok) { setError(r.error); return; }
      onSaved(`Catégories de ${photo.name} enregistrées.`, list);
    });
  }

  return (
    <Dialog
      open onClose={onClose} titleId="pc-t" busy={pending}
      title={`Catégories de ${photo.name}`}
      hint="Cochez toutes les catégories où cette photo doit apparaître."
    >
      <CheckList items={items} label="Catégories de la photo" onToggle={toggle} />
      {ids.size === 0 && (
        <div className="callout warn" role="note">
          <AlertTriangle className="i" aria-hidden="true" />
          <p>Cette photo ne sera plus visible sur le site.</p>
        </div>
      )}
      {error && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>}
      <div className="btns">
        <button className="btn ghost" type="button" onClick={onClose} disabled={pending}>Annuler</button>
        <button className="btn" type="button" onClick={save} disabled={pending} aria-busy={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </Dialog>
  );
}
