'use client';

import { useState, useRef, useTransition, useMemo } from 'react';
import Link from 'next/link';
import type { Album, Category } from '@/lib/db.types';
import { reorderAlbums, deleteAlbum, sortAlbumsByDate } from '../../actions';
import ConfirmButton from '../../_components/ConfirmButton';
import './albums-admin.css';

type AlbumRow = Album & { category?: Category | null };

const ALL = 'all';

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AlbumSortableList({ initialAlbums }: { initialAlbums: AlbumRow[] }) {
  const [albums,   setAlbums]   = useState<AlbumRow[]>(initialAlbums);
  const [filter,   setFilter]   = useState<string>(ALL);
  const [status,   setStatus]   = useState<{ kind: 'saving' | 'saved' | 'error' | 'sorted'; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [, startTransition] = useTransition();

  const dragIdx = useRef<number | null>(null);
  const confirmCancel = useRef<HTMLButtonElement>(null);
  const handles = useRef(new Map<string, HTMLButtonElement>());

  /* Category chips, in the order the categories first appear (albums are the only source on this page). */
  const chips = useMemo(() => {
    const map = new Map<string, { name: string; n: number }>();
    for (const a of albums) {
      const key = a.category?.id ?? 'none';
      const cur = map.get(key);
      if (cur) cur.n++; else map.set(key, { name: a.category?.name ?? 'Sans catégorie', n: 1 });
    }
    return [...map.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr'));
  }, [albums]);

  const filtering = filter !== ALL;
  const shown = filtering ? albums.filter((a) => (a.category?.id ?? 'none') === filter) : albums;
  const newestId = useMemo(
    () => albums.reduce<AlbumRow | null>((best, a) => (!best || a.created_at > best.created_at ? a : best), null)?.id,
    [albums],
  );

  function persist(next: AlbumRow[]) {
    setStatus({ kind: 'saving', text: 'Enregistrement…' });
    startTransition(async () => {
      try {
        await reorderAlbums(next.map((a) => a.id));
        setStatus({ kind: 'saved', text: 'Ordre sauvegardé' });
        setTimeout(() => setStatus((s) => (s?.kind === 'saved' ? null : s)), 2500);
      } catch {
        setStatus({ kind: 'error', text: 'L’ordre n’a pas été enregistré. Réessayez.' });
      }
    });
  }

  /* ── native drag and drop (whole list view only) ─────────────── */
  function onDragStart(i: number) { dragIdx.current = i; }
  function onDragEnter(i: number) {
    if (dragIdx.current === null || dragIdx.current === i) return;
    const reordered = [...albums];
    const [moved] = reordered.splice(dragIdx.current, 1);
    reordered.splice(i, 0, moved);
    dragIdx.current = i;
    setAlbums(reordered);
  }
  function onDragEnd() {
    dragIdx.current = null;
    persist(albums);
  }

  /* ── keyboard alternative to dragging (WCAG 2.5.7): Up / Down on the handle ── */
  function onHandleKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const j = e.key === 'ArrowUp' ? i - 1 : i + 1;
    if (j < 0 || j >= albums.length) return;
    const next = [...albums];
    [next[i], next[j]] = [next[j], next[i]];
    setAlbums(next);
    setAnnounce(`Position ${j + 1} sur ${albums.length}`);
    persist(next);
    const id = next[j].id;
    requestAnimationFrame(() => handles.current.get(id)?.focus());
  }

  function runSortByDate() {
    setConfirming(false);
    setStatus({ kind: 'saving', text: 'Tri en cours…' });
    startTransition(async () => {
      const r = await sortAlbumsByDate();
      if (!r.ok) { setStatus({ kind: 'error', text: r.error }); return; }
      setAlbums((prev) => [...prev].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0)));
      setStatus({ kind: 'sorted', text: 'Albums triés par date : les plus récents sont en haut.' });
    });
  }

  if (albums.length === 0) {
    return (
      <div className="aa-empty">
        <h2>Aucun album pour le moment</h2>
        <p>Créez votre premier album pour le voir apparaître ici et sur le site.</p>
        <Link href="/admin/albums/new" className="aa-btn primary">+ Créer le premier album</Link>
      </div>
    );
  }

  return (
    <div className="aa">
      <div className="aa-bar">
        <ul className="aa-filters" aria-label="Filtrer par catégorie">
          <li>
            <button type="button" className="aa-chip" aria-pressed={!filtering} onClick={() => setFilter(ALL)}>
              Toutes <small>{albums.length}</small>
            </button>
          </li>
          {chips.map(([key, c]) => (
            <li key={key}>
              <button type="button" className="aa-chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {c.name} <small>{c.n}</small>
              </button>
            </li>
          ))}
        </ul>
        {!filtering && albums.length > 1 && (
          <button type="button" className="aa-btn" onClick={() => setConfirming(true)} disabled={confirming}>
            Trier par date (récents en haut)
          </button>
        )}
      </div>

      {confirming && (
        <div
          className="aa-confirm" role="alertdialog" aria-labelledby="aa-confirm-t" aria-describedby="aa-confirm-d"
          onKeyDown={(e) => { if (e.key === 'Escape') setConfirming(false); }}
          ref={(el) => { if (el && !el.dataset.focused) { el.dataset.focused = '1'; confirmCancel.current?.focus(); } }}
        >
          <p id="aa-confirm-d">
            <b id="aa-confirm-t">Trier par date de création ?</b>
            Les récents passent en haut. L’ordre manuel actuel de {albums.length} albums sera remplacé et ne pourra pas être rétabli.
          </p>
          <div className="aa-actions">
            <button type="button" ref={confirmCancel} className="aa-btn" onClick={() => setConfirming(false)}>Annuler</button>
            <button type="button" className="aa-btn accent" onClick={runSortByDate}>Trier par date</button>
          </div>
        </div>
      )}

      <div className="aa-status" role="status" aria-live="polite">
        {status && <span className={`aa-st-${status.kind}`}>{status.text}</span>}
      </div>
      <p className="sr-only-aa" aria-live="polite">{announce}</p>

      {filtering && (
        <p className="aa-hint">Réorganisation disponible uniquement dans la vue « Toutes » : l’ordre est global.</p>
      )}

      <ul className="aa-rows" onDragOver={(e) => e.preventDefault()}>
        {shown.map((album) => {
          const i = albums.indexOf(album);
          return (
            <li
              key={album.id}
              className={`aa-row${filtering ? ' no-handle' : ''}${album.id === newestId && !filtering ? ' new' : ''}`}
              draggable={!filtering}
              onDragStart={filtering ? undefined : () => onDragStart(i)}
              onDragEnter={filtering ? undefined : () => onDragEnter(i)}
              onDragEnd={filtering ? undefined : onDragEnd}
            >
              {!filtering && (
                <button
                  type="button"
                  className="aa-handle"
                  aria-label={`Déplacer « ${album.title} » (flèches haut et bas)`}
                  ref={(el) => { if (el) handles.current.set(album.id, el); else handles.current.delete(album.id); }}
                  onKeyDown={(e) => onHandleKey(e, i)}
                >
                  ⠿
                </button>
              )}
              {album.cover_url
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className="aa-thumb" src={album.cover_url} alt="" draggable={false} />
                : <div className="aa-thumb" />}
              <div className="aa-info">
                <span className="aa-t">{album.title}</span>
                <div className="aa-meta">
                  <span className="aa-pill">{album.category?.name ?? 'Sans catégorie'}</span>
                  {album.year && <span>{album.year}</span>}
                  <span className={album.is_public ? 'aa-pub' : 'aa-priv'}>{album.is_public ? 'Public' : 'Privé'}</span>
                  <span>Créé le {fmtDate(album.created_at)}</span>
                  <span>Ordre #{album.sort_order}</span>
                </div>
              </div>
              <div className="aa-ops" draggable={false}>
                <Link href={`/admin/albums/${album.id}`} draggable={false} className="aa-btn">Modifier</Link>
                <ConfirmButton
                  formAction={deleteAlbum.bind(null, album.id)}
                  message={`Supprimer "${album.title}" ?`}
                >
                  Supprimer
                </ConfirmButton>
              </div>
            </li>
          );
        })}
      </ul>

      {!filtering && (
        <p className="aa-hint">Glissez les lignes, ou utilisez les flèches haut et bas sur la poignée, pour changer l’ordre. Sauvegarde automatique.</p>
      )}
    </div>
  );
}
