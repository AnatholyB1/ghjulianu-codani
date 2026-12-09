'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Plus, Tag, Trash2, Upload, AlertTriangle } from 'lucide-react';
import { deletePortfolioPhotoChecked } from '@/app/admin/actions';
import { useShell } from './PortfolioShell';
import AssignDialog from './AssignDialog';
import PhotoCategoriesDialog from './PhotoCategoriesDialog';
import ImportDialog from './ImportDialog';
import Dialog from './Dialog';
import { catNames, plural, type PfCategory, type PfPhoto } from './shared';

type Modal =
  | { kind: 'assign'; mode: 'add' | 'remove' }
  | { kind: 'photo'; photo: PfPhoto }
  | { kind: 'delete'; photo: PfPhoto }
  | { kind: 'import' }
  | null;

/** Whole library: filter, multi-selection with a sticky bulk bar, per-photo categories, import, permanent delete. */
export default function Library({ photos, categories, counts }: { photos: PfPhoto[]; categories: PfCategory[]; counts: Record<string, number> }) {
  const router = useRouter();
  const { toast } = useShell();
  const [list, setList]       = useState(photos);
  const [prev, setPrev]       = useState(photos);
  const [filter, setFilter]   = useState<'all' | 'none'>('all');
  const [selected, setSel]    = useState<Set<string>>(new Set());
  const [modal, setModal]     = useState<Modal>(null);
  const [delError, setDelError] = useState('');
  const [delPending, startDel]  = useTransition();

  if (prev !== photos) {
    setPrev(photos);
    setList(photos);
    const ids = new Set(photos.map((p) => p.id));
    setSel((s) => new Set([...s].filter((id) => ids.has(id))));
  }

  const none = useMemo(() => list.filter((p) => p.categoryIds.length === 0), [list]);
  const shown = filter === 'none' ? none : list;
  const chosen = list.filter((p) => selected.has(p.id));
  const defaultCat = categories.find((c) => c.is_default) ?? categories[0];

  // Escape clears the selection when no dialog is open.
  useEffect(() => {
    if (selected.size === 0 || modal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(new Set()); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [selected.size, modal]);

  function toggle(id: string) {
    setSel((prevSel) => {
      const next = new Set(prevSel);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function assignDone(message: string) {
    setModal(null);
    setSel(new Set());
    toast({ text: message });
    router.refresh();
  }

  function confirmDelete(photo: PfPhoto) {
    setDelError('');
    startDel(async () => {
      let r: Awaited<ReturnType<typeof deletePortfolioPhotoChecked>>;
      try { r = await deletePortfolioPhotoChecked(photo.id); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setDelError(r.error); return; }
      setModal(null);
      setSel((s) => { const n = new Set(s); n.delete(photo.id); return n; });
      toast({ text: `${photo.name} supprimée définitivement.` });
      router.refresh();
    });
  }

  return (
    <section aria-labelledby="lib">
      <div className="lib-head">
        <div>
          <h2 className="h2" id="lib">Bibliothèque</h2>
          <p className="hint" style={{ marginTop: 'var(--s1)' }}>
            {plural(list.length, 'photo')}. La suppression définitive se fait ici uniquement.
          </p>
        </div>
        <div className="lib-tools">
          <div className="seg" role="group" aria-label="Filtre de la bibliothèque">
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Toutes {list.length}</button>
            <button type="button" aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>Sans catégorie {none.length}</button>
          </div>
          <button className="btn ghost" type="button" onClick={() => setModal({ kind: 'import' })}>
            <Upload className="i" aria-hidden="true" /> Importer
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="muted">{list.length === 0 ? 'Aucune photo pour l’instant.' : 'Toutes les photos sont dans au moins une catégorie.'}</p>
      ) : (
        <ul className="lib" style={{ margin: 0, padding: 0 }} aria-label="Photos de la bibliothèque">
          {shown.map((p) => {
            const sel = selected.has(p.id);
            const names = catNames(p.categoryIds, categories);
            return (
              <li key={p.id} className={`tile ${sel ? 'sel' : ''}`} style={{ listStyle: 'none' }}>
                <button
                  type="button" className="pick" role="checkbox" aria-checked={sel}
                  aria-label={`Sélectionner ${p.name}`} onClick={() => toggle(p.id)}
                >
                  <i>{sel && <Check className="i" aria-hidden="true" />}</i>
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
                  <div className="tile-act">
                    <button className="ibtn" type="button" aria-label={`Catégories de ${p.name}`} onClick={() => setModal({ kind: 'photo', photo: p })}>
                      <Tag className="i" aria-hidden="true" />
                    </button>
                    <button className="ibtn danger" type="button" aria-label={`Supprimer ${p.name} définitivement`} onClick={() => { setDelError(''); setModal({ kind: 'delete', photo: p }); }}>
                      <Trash2 className="i" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {selected.size > 0 && (
        <div className="bulk" role="region" aria-label="Actions sur la sélection">
          <span className="cnt" role="status">{plural(selected.size, 'photo')} sélectionnée{selected.size > 1 ? 's' : ''}</span>
          <button className="btn" type="button" onClick={() => setModal({ kind: 'assign', mode: 'add' })}><Plus className="i" aria-hidden="true" /> Ajouter à…</button>
          <button className="btn ghost" type="button" onClick={() => setModal({ kind: 'assign', mode: 'remove' })}>Retirer de…</button>
          <button className="btn ghost" type="button" onClick={() => setSel(new Set())}>Annuler</button>
        </div>
      )}

      {modal?.kind === 'assign' && (
        <AssignDialog mode={modal.mode} photos={chosen} categories={categories} onClose={() => setModal(null)} onDone={assignDone} />
      )}
      {modal?.kind === 'photo' && (
        <PhotoCategoriesDialog
          photo={modal.photo} categories={categories} counts={counts}
          onClose={() => setModal(null)}
          onSaved={(m) => { setModal(null); toast({ text: m }); router.refresh(); }}
        />
      )}
      {modal?.kind === 'import' && defaultCat && (
        <ImportDialog
          categoryName={defaultCat.name}
          onClose={() => setModal(null)}
          onComplete={() => toast({ text: 'Import terminé.' })}
        />
      )}
      {modal?.kind === 'delete' && (
        <Dialog
          open onClose={() => setModal(null)} titleId="del-t" role="alertdialog" busy={delPending}
          title="Supprimer cette photo définitivement ?"
          hint={`${modal.photo.name} disparaît de la bibliothèque${modal.photo.categoryIds.length ? ` et de ${catNames(modal.photo.categoryIds, categories).join(', ')}` : ''}. Action irréversible.`}
        >
          {delError && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {delError}</p>}
          <div className="btns">
            <button className="btn ghost" type="button" onClick={() => setModal(null)} disabled={delPending}>Annuler</button>
            <button className="btn danger" type="button" onClick={() => confirmDelete(modal.photo)} disabled={delPending} aria-busy={delPending}>
              {delPending ? 'Suppression…' : 'Supprimer'}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
