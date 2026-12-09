'use client';

import { useMemo, useState, useTransition } from 'react';
import { AlertTriangle } from 'lucide-react';
import { bulkAssignPhotos } from '@/app/admin/actions';
import Dialog from './Dialog';
import CheckList, { type CheckItem, type CheckState } from './CheckList';
import { plural, type PfCategory, type PfPhoto } from './shared';

interface Props {
  mode:       'add' | 'remove';
  photos:     PfPhoto[];
  categories: PfCategory[];
  onClose:    () => void;
  onDone:     (message: string) => void;
}

/** Bulk dialog (03-assign): add the selected photos to categories, or remove them from categories. */
export default function AssignDialog({ mode, photos, categories, onClose, onDone }: Props) {
  const total = photos.length;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError]   = useState('');
  const [pending, start]    = useTransition();

  const inCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of photos) for (const c of p.categoryIds) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  }, [photos]);

  const list = mode === 'remove' ? categories.filter((c) => (inCount.get(c.id) ?? 0) > 0) : categories;

  const items: CheckItem[] = list.map((c) => {
    const n = inCount.get(c.id) ?? 0;
    const base: CheckState = n === 0 ? 'off' : n === total ? 'on' : 'mix';
    if (mode === 'remove') {
      return { id: c.id, label: c.name, count: plural(n, 'photo'), state: picked.has(c.id) ? 'on' : 'off' };
    }
    return {
      id: c.id, label: c.name, count: plural(n, 'photo'),
      state: picked.has(c.id) ? 'on' : base,
      locked: base === 'on',
    };
  });

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const chosen = list.filter((c) => picked.has(c.id));
  const summaryParts = chosen.map((c) => {
    const n = inCount.get(c.id) ?? 0;
    return `${c.name} (${plural(mode === 'add' ? total - n : n, 'photo')})`;
  });
  const hidden = mode === 'remove'
    ? photos.filter((p) => p.categoryIds.length > 0 && p.categoryIds.every((c) => picked.has(c))).length
    : 0;

  function apply() {
    if (!chosen.length) return;
    setError('');
    start(async () => {
      const ids = photos.map((p) => p.id);
      const r = mode === 'add'
        ? await bulkAssignPhotos(ids, chosen.map((c) => c.id), [])
        : await bulkAssignPhotos(ids, [], chosen.map((c) => c.id));
      if (!r.ok) { setError(r.error); return; }
      onDone(mode === 'add'
        ? `${plural(total, 'photo')} ajoutée${total > 1 ? 's' : ''} : ${chosen.map((c) => c.name).join(', ')}.`
        : `${plural(total, 'photo')} retirée${total > 1 ? 's' : ''} de : ${chosen.map((c) => c.name).join(', ')}.`);
    });
  }

  const title = mode === 'add' ? `Ajouter ${plural(total, 'photo')} à…` : `Retirer ${plural(total, 'photo')} de…`;
  const hint = mode === 'add'
    ? 'Une photo peut être dans plusieurs catégories. « Partiel » : seules certaines des photos y sont déjà.'
    : 'Cochez les catégories dont il faut retirer la sélection. Les photos restent dans la bibliothèque.';

  return (
    <Dialog open onClose={onClose} titleId="assign-t" title={title} hint={hint} busy={pending}>
      {list.length === 0
        ? <p className="muted" style={{ margin: 0 }}>Aucune des photos sélectionnées n’est dans une catégorie.</p>
        : <CheckList items={items} label="Catégories" onToggle={toggle} />}
      <p className="hint" role="status" style={{ margin: 0 }}>
        {chosen.length === 0
          ? (mode === 'add' ? 'Cochez au moins une catégorie.' : 'Aucun changement pour l’instant.')
          : mode === 'add'
            ? `Sera ajouté : ${summaryParts.join(', ')}. Ajoutées en tête de catégorie.`
            : `Sera retiré : ${summaryParts.join(', ')}.`}
      </p>
      {hidden > 0 && (
        <div className="callout warn" role="note">
          <AlertTriangle className="i" aria-hidden="true" />
          <p>{plural(hidden, 'photo')} ne {hidden > 1 ? 'seront' : 'sera'} plus visible{hidden > 1 ? 's' : ''} sur le site.</p>
        </div>
      )}
      {error && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>}
      <div className="btns">
        <button className="btn ghost" type="button" onClick={onClose} disabled={pending}>Annuler</button>
        <button className="btn" type="button" onClick={apply} disabled={chosen.length === 0 || pending} aria-busy={pending}>
          {pending ? 'Enregistrement…' : mode === 'add' ? 'Appliquer' : 'Retirer'}
        </button>
      </div>
    </Dialog>
  );
}
