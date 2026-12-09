'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, ChevronDown, ChevronUp, GripVertical, Plus, Tag, Upload, X } from 'lucide-react';
import { removePhotosFromCategory, reorderCategoryPhotos } from '@/app/admin/actions';
import { useShell } from './PortfolioShell';
import Dialog from './Dialog';
import ImportDialog from './ImportDialog';
import AddFromLibraryDialog from './AddFromLibraryDialog';
import PhotoCategoriesDialog from './PhotoCategoriesDialog';
import PhotoMenu from './PhotoMenu';
import { catNames, plural, type PfCategory, type PfPhoto } from './shared';

interface Props {
  category:   PfCategory;
  /** Photos of the category in manual order. */
  photos:     PfPhoto[];
  /** The whole library (for "Ajouter depuis la bibliothèque"). */
  library:    PfPhoto[];
  categories: PfCategory[];
  counts:     Record<string, number>;
}

type Modal =
  | { kind: 'import' }
  | { kind: 'library' }
  | { kind: 'photo'; photo: PfPhoto }
  | { kind: 'remove'; photo: PfPhoto }
  | null;

interface SaveError { order: PfPhoto[]; session: boolean; message: string }

const SESSION = 'Session expirée ou connexion perdue.';

function move<T>(arr: T[], from: number, to: number): T[] {
  const next = arr.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/** Tools row + photo grid with drag and drop, keyboard reordering, mobile menu and optimistic save. */
export default function CategoryPhotos({ category, photos: serverPhotos, library, categories, counts }: Props) {
  const router = useRouter();
  const { toast } = useShell();
  const [photos, setPhotos]   = useState(serverPhotos);
  const [prevSrv, setPrevSrv] = useState(serverPhotos);
  const [modal, setModal]     = useState<Modal>(null);
  const [grabbed, setGrabbed] = useState<string | null>(null);
  const [dragId, setDragId]   = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [saving, setSaving]   = useState(false);
  const [rmError, setRmError] = useState('');
  const [rmPending, startRm]  = useTransition();
  const [, startSave]         = useTransition();

  const saved    = useRef<PfPhoto[]>(serverPhotos);
  const origin   = useRef<PfPhoto[] | null>(null);
  const seq      = useRef(0);
  const refocus  = useRef<string | null>(null);
  const photosRef = useRef(photos);
  useEffect(() => { photosRef.current = photos; });

  if (prevSrv !== serverPhotos) {
    setPrevSrv(serverPhotos);
    setPhotos(serverPhotos);
  }
  useEffect(() => { saved.current = serverPhotos; }, [serverPhotos]);

  useLayoutEffect(() => {
    if (!refocus.current) return;
    const key = refocus.current;
    refocus.current = null;
    const el = document.querySelector<HTMLElement>(`[data-fk="${key}"]:not([disabled])`)
      ?? document.querySelector<HTMLElement>(`[data-fk="${key.split(':')[0]}:grip"]`);
    el?.focus();
  });

  const persist = useCallback((order: PfPhoto[]) => {
    const mine = ++seq.current;
    setSaving(true);
    setSaveError(null);
    startSave(async () => {
      let session = false;
      let r: Awaited<ReturnType<typeof reorderCategoryPhotos>>;
      try {
        r = await reorderCategoryPhotos(category.id, order.map((p) => p.id));
      } catch {
        session = true;
        r = { ok: false, error: 'L’ordre n’a pas été enregistré. Les photos sont revenues à leur place.' };
      }
      if (mine !== seq.current) return;
      setSaving(false);
      if (r.ok) { saved.current = order; return; }
      setPhotos(saved.current);
      setSaveError({ order, session, message: r.error });
    });
  }, [category.id]);

  // Retry automatically when the network comes back after a failed save.
  const errRef = useRef(saveError);
  useEffect(() => { errRef.current = saveError; });
  useEffect(() => {
    function back() {
      const e = errRef.current;
      if (e) { setPhotos(e.order); persist(e.order); }
    }
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, [persist]);

  const n = photos.length;

  function moveTo(id: string, to: number, how: 'save' | 'hold', focusKind: string | null) {
    const list = photosRef.current;
    const from = list.findIndex((p) => p.id === id);
    const target = Math.max(0, Math.min(list.length - 1, to));
    if (from < 0 || from === target) return;
    const next = move(list, from, target);
    photosRef.current = next;
    setPhotos(next);
    setAnnounce(`Photo ${from + 1} déplacée vers la position ${target + 1} sur ${list.length}.`);
    if (focusKind) refocus.current = `${id}:${focusKind}`;
    if (how === 'save') persist(next);
  }

  function dropHeld() {
    if (!grabbed) return;
    const list = photosRef.current;
    const changed = origin.current?.some((p, i) => p.id !== list[i]?.id);
    setGrabbed(null);
    origin.current = null;
    if (changed) { setAnnounce('Photo déposée. Enregistrement de l’ordre.'); persist(list); }
    else setAnnounce('Photo déposée, position inchangée.');
  }

  function cancelHeld() {
    if (!grabbed) return;
    const id = grabbed;
    if (origin.current) { photosRef.current = origin.current; setPhotos(origin.current); }
    setGrabbed(null);
    origin.current = null;
    refocus.current = `${id}:grip`;
    setAnnounce('Déplacement annulé. La photo est revenue à sa place.');
  }

  function onGripKey(e: React.KeyboardEvent, p: PfPhoto) {
    const idx = photosRef.current.findIndex((x) => x.id === p.id);
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (grabbed === p.id) dropHeld();
      else {
        origin.current = photosRef.current;
        setGrabbed(p.id);
        setAnnounce(`Photo ${idx + 1} saisie, position ${idx + 1} sur ${photosRef.current.length}. Flèches pour déplacer, Espace pour déposer, Échap pour annuler.`);
      }
    } else if (grabbed === p.id) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelHeld(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); moveTo(p.id, idx - 1, 'hold', 'grip'); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); moveTo(p.id, idx + 1, 'hold', 'grip'); }
      else if (e.key === 'Home') { e.preventDefault(); moveTo(p.id, 0, 'hold', 'grip'); }
      else if (e.key === 'End') { e.preventDefault(); moveTo(p.id, photosRef.current.length - 1, 'hold', 'grip'); }
    }
  }

  // Pointer drag and drop (HTML5, same pattern as the album grid).
  function onDragOver(e: React.DragEvent, overId: string) {
    if (!dragId) return;
    e.preventDefault();
    if (overId === dragId) return;
    const list = photosRef.current;
    const to = list.findIndex((p) => p.id === overId);
    moveTo(dragId, to, 'hold', null);
  }
  function endDrag() {
    if (!dragId) return;
    const before = origin.current;
    const list = photosRef.current;
    setDragId(null);
    origin.current = null;
    if (before?.some((p, i) => p.id !== list[i]?.id)) persist(list);
  }

  // ---- remove from category
  function removeNow(p: PfPhoto) {
    setRmError('');
    const before = photosRef.current;
    const next = before.filter((x) => x.id !== p.id);
    photosRef.current = next;
    setPhotos(next);
    startRm(async () => {
      let r: Awaited<ReturnType<typeof removePhotosFromCategory>>;
      try { r = await removePhotosFromCategory(category.id, [p.id]); } catch { r = { ok: false, error: `${SESSION} Réessayez.` }; }
      if (!r.ok) {
        photosRef.current = before;
        setPhotos(before);
        setRmError(r.error);
        setModal(null);
        toast({ text: `${p.name} n’a pas été retirée.`, tone: 'bad' });
        return;
      }
      setModal(null);
      toast({ text: `${p.name} retirée de ${category.name}.` });
      router.refresh();
    });
  }
  function askRemove(p: PfPhoto) {
    if (p.categoryIds.length <= 1) { setRmError(''); setModal({ kind: 'remove', photo: p }); }
    else removeNow(p);
  }

  const candidates = library.filter((p) => !p.categoryIds.includes(category.id));

  const tools = (
    <div className="tools">
      <h2 className="h2 grow">Photos <span className="muted" style={{ fontSize: 'var(--t-body)', fontStyle: 'normal', fontFamily: 'var(--font-ui)' }}>({n})</span></h2>
      <button className="btn" type="button" onClick={() => setModal({ kind: 'import' })}><Upload className="i" aria-hidden="true" /> Importer ici</button>
      <button className="btn ghost" type="button" onClick={() => setModal({ kind: 'library' })}><Plus className="i" aria-hidden="true" /> Ajouter depuis la bibliothèque</button>
    </div>
  );

  return (
    <>
      {saveError && (
        <div className={`callout bad`} role="alert" style={{ marginTop: 'var(--s4)' }}>
          <AlertTriangle className="i" aria-hidden="true" />
          <p>
            {saveError.session
              ? <>{SESSION} <Link href="/admin/login" className="inline" style={{ color: 'var(--accent)' }}>Reconnectez-vous</Link> si le problème continue. </>
              : null}
            {saveError.message}{' '}
            <button className="btn ghost" type="button" style={{ marginLeft: 'var(--s3)' }}
              onClick={() => { setPhotos(saveError.order); photosRef.current = saveError.order; persist(saveError.order); }}>
              Réessayer
            </button>
          </p>
        </div>
      )}
      {rmError && <div className="callout bad" role="alert" style={{ marginTop: 'var(--s4)' }}><AlertTriangle className="i" aria-hidden="true" /><p>{rmError}</p></div>}

      {n === 0 ? (
        <div className="empty" style={{ marginTop: 'var(--s6)' }}>
          <h2 className="h2">Aucune photo dans {category.name}</h2>
          <p>Tant qu’elle est vide, cette catégorie n’apparaît pas sur le site. Importez des photos directement ici, ou ajoutez-en depuis la bibliothèque.</p>
          <div style={{ display: 'flex', gap: 'var(--s3)', flexWrap: 'wrap' }}>
            <button className="btn" type="button" onClick={() => setModal({ kind: 'import' })}><Upload className="i" aria-hidden="true" /> Importer ici</button>
            <button className="btn ghost" type="button" onClick={() => setModal({ kind: 'library' })}><Plus className="i" aria-hidden="true" /> Ajouter depuis la bibliothèque</button>
          </div>
        </div>
      ) : (
        <>
          {tools}
          <ul className="grid" aria-label="Photos de la catégorie, dans l’ordre d’affichage" aria-busy={saving}>
            {photos.map((p, i) => {
              const others = catNames(p.categoryIds.filter((c) => c !== category.id), categories);
              const isHeld = grabbed === p.id;
              const isDrag = dragId === p.id;
              return (
                <li
                  key={p.id}
                  className={`card ${isHeld ? 'drag' : ''} ${isDrag ? 'gap' : ''}`}
                  draggable
                  onDragStart={(e) => { origin.current = photosRef.current; setDragId(p.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.id); }}
                  onDragOver={(e) => onDragOver(e, p.id)}
                  onDrop={(e) => { e.preventDefault(); endDrag(); }}
                  onDragEnd={endDrag}
                >
                  <button
                    className="ibtn grip" type="button" data-fk={`${p.id}:grip`}
                    aria-label={`Déplacer la photo ${i + 1}, position ${i + 1} sur ${n}. Espace pour saisir, flèches pour déplacer`}
                    aria-roledescription="élément déplaçable" aria-pressed={isHeld}
                    onKeyDown={(e) => onGripKey(e, p)}
                    onBlur={(e) => { if (isHeld && e.relatedTarget) dropHeld(); }}
                  >
                    <GripVertical className="i" aria-hidden="true" />
                  </button>
                  <div className="ph r32">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.src} alt={p.name} loading="lazy" decoding="async" draggable={false} />
                  </div>
                  <span className="n" aria-hidden="true">{i + 1}</span>
                  <div className="foot">
                    <span className="t">{p.name}{others.length ? ` · aussi ${others.join(', ')}` : ''}</span>
                    <span className="ctl">
                      <button className="ibtn desk" type="button" data-fk={`${p.id}:up`} aria-label={`Monter ${p.name}`} disabled={i === 0} onClick={() => moveTo(p.id, i - 1, 'save', 'up')}>
                        <ChevronUp className="i" aria-hidden="true" />
                      </button>
                      <button className="ibtn desk" type="button" data-fk={`${p.id}:down`} aria-label={`Descendre ${p.name}`} disabled={i === n - 1} onClick={() => moveTo(p.id, i + 1, 'save', 'down')}>
                        <ChevronDown className="i" aria-hidden="true" />
                      </button>
                      <button className="ibtn desk" type="button" aria-label={`Catégories de ${p.name}`} onClick={() => setModal({ kind: 'photo', photo: p })}>
                        <Tag className="i" aria-hidden="true" />
                      </button>
                      <button className="ibtn desk danger" type="button" aria-label={`Retirer ${p.name} de la catégorie`} onClick={() => askRemove(p)}>
                        <X className="i" aria-hidden="true" />
                      </button>
                      <PhotoMenu
                        label={`Actions de la photo ${i + 1}`}
                        items={[
                          { key: 'up',    label: 'Monter',                    disabled: i === 0,     run: () => moveTo(p.id, i - 1, 'save', 'grip') },
                          { key: 'down',  label: 'Descendre',                 disabled: i === n - 1, run: () => moveTo(p.id, i + 1, 'save', 'grip') },
                          { key: 'first', label: 'Mettre en premier',         disabled: i === 0,     run: () => moveTo(p.id, 0, 'save', 'grip') },
                          { key: 'last',  label: 'Mettre en dernier',         disabled: i === n - 1, run: () => moveTo(p.id, n - 1, 'save', 'grip') },
                          { key: 'cats',  label: 'Catégories…',               run: () => setModal({ kind: 'photo', photo: p }) },
                          { key: 'rm',    label: 'Retirer de la catégorie',   danger: true, run: () => askRemove(p) },
                        ]}
                      />
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="muted live" role="status" aria-live="polite" style={{ marginTop: 'var(--s3)' }}>
            {announce}{grabbed ? ' Espace pour déposer, Échap pour annuler.' : dragId ? ' Relâchez pour enregistrer.' : ''}
          </p>
        </>
      )}

      {modal?.kind === 'import' && (
        <ImportDialog
          categoryId={category.id} categoryName={category.name}
          onClose={() => setModal(null)}
          onComplete={() => toast({ text: `Import terminé dans ${category.name}.` })}
        />
      )}
      {modal?.kind === 'library' && (
        <AddFromLibraryDialog
          category={category} candidates={candidates} categories={categories}
          onClose={() => setModal(null)}
          onAdded={(ids) => {
            setModal(null);
            toast({
              text: `${plural(ids.length, 'photo')} ajoutée${ids.length > 1 ? 's' : ''} à ${category.name}.`,
              action: { label: 'Annuler', run: () => { removePhotosFromCategory(category.id, ids).then(() => router.refresh()).catch(() => {}); } },
            });
            router.refresh();
          }}
        />
      )}
      {modal?.kind === 'photo' && (
        <PhotoCategoriesDialog
          photo={modal.photo} categories={categories} counts={counts}
          onClose={() => setModal(null)}
          onSaved={(m) => { setModal(null); toast({ text: m }); router.refresh(); }}
        />
      )}
      {modal?.kind === 'remove' && (
        <Dialog
          open onClose={() => setModal(null)} titleId="rm-t" role="alertdialog" busy={rmPending}
          title="Retirer cette photo ?"
          hint={`${modal.photo.name} n’est que dans ${category.name}.`}
        >
          <div className="callout warn" role="note">
            <AlertTriangle className="i" aria-hidden="true" />
            <p>Cette photo ne sera plus visible sur le site. Elle reste dans la bibliothèque, filtre « Sans catégorie ».</p>
          </div>
          <div className="btns">
            <button className="btn ghost" type="button" onClick={() => setModal(null)} disabled={rmPending}>Annuler</button>
            <button className="btn danger" type="button" onClick={() => removeNow(modal.photo)} disabled={rmPending} aria-busy={rmPending}>
              {rmPending ? 'Retrait…' : 'Retirer de la catégorie'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
