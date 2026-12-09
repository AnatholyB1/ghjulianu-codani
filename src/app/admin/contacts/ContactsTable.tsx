'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Check, Info, Trash2 } from 'lucide-react';
import { deleteContact, deleteContactEverywhere } from './actions';

export interface ContactRow {
  id: string;
  email: string;
  albumTitle: string;
  albumDeleted: boolean;
  first: string;
  last: string;
  count: number;
  lang: string;
  /** number of rows (albums) this address has in the whole table */
  albumsForEmail: number;
}

const ERRORS: Record<string, string> = {
  unauthorized: 'Session expirée. Reconnectez-vous pour continuer.',
  invalid: 'Identifiant invalide. Rien n’a été effacé.',
  server: 'La suppression a échoué. Rien n’a été effacé : réessayez.',
};

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let i = 0;
  let k = 0;
  for (;;) {
    const at = lower.indexOf(needle, i);
    if (at < 0) break;
    if (at > i) parts.push(text.slice(i, at));
    parts.push(<mark key={k++}>{text.slice(at, at + needle.length)}</mark>);
    i = at + needle.length;
  }
  parts.push(text.slice(i));
  return <>{parts}</>;
}

export default function ContactsTable({ rows, q }: { rows: ContactRow[]; q: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [pending, start] = useTransition();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const delRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);
  // Escape cancels even when focus was lost (the clicked button is disabled while the request runs)
  useEffect(() => {
    if (!confirming || pending) return;
    const id = confirming;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  function cancel(id: string) {
    setConfirming(null);
    setError(null);
    requestAnimationFrame(() => delRefs.current[id]?.focus());
  }

  function run(row: ContactRow, everywhere: boolean) {
    setError(null);
    start(async () => {
      const res = everywhere ? await deleteContactEverywhere(row.email) : await deleteContact(row.id);
      if (!res.ok) {
        setError(ERRORS[res.error ?? 'server'] ?? ERRORS.server);
        requestAnimationFrame(() => cancelRef.current?.focus());
        return;
      }
      if (res.deleted === 0) setGone(true);
      setRemoved((s) => {
        const n = new Set(s);
        n.add(row.id);
        if (everywhere) for (const r of rows) if (r.email === row.email) n.add(r.id);
        return n;
      });
      setConfirming(null);
      setToast(`Contact supprimé : ${row.email}`);
      router.refresh();
    });
  }

  const visible = rows.filter((r) => !removed.has(r.id));

  return (
    <>
      {gone ? (
        <div className="pc-callout warn" role="status">
          <Info aria-hidden="true" strokeWidth={1.5} />
          <p>Ce contact n’existe plus. La liste a été mise à jour.</p>
        </div>
      ) : null}
      <table className="pc-table">
        <caption className="sr-only">Contacts pros</caption>
        <thead>
          <tr>
            <th scope="col">Email</th>
            <th scope="col">Album</th>
            <th scope="col">Premier téléchargement</th>
            <th scope="col">Dernier téléchargement</th>
            <th scope="col" className="num">Demandes</th>
            <th scope="col" className="lang">Langue</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const others = r.albumsForEmail - 1;
            const label = `Supprimer ${r.email}, ${r.albumTitle}`;
            return (
              <FragmentRows key={r.id}>
                <tr>
                  <td className="email"><Highlight text={r.email} q={q} /></td>
                  <td className="alb">
                    <span className="album">
                      <span><Highlight text={r.albumTitle} q={q} /></span>
                      {r.albumDeleted ? <small>Album supprimé (titre conservé)</small> : null}
                    </span>
                  </td>
                  <td className="muted"><span className="ml">Premier : </span>{r.first}</td>
                  <td className="muted"><span className="ml">Dernier : </span>{r.last}</td>
                  <td className="num"><span className="ml">Demandes : </span><span className="pill" title="Nombre de demandes">{r.count}</span></td>
                  <td className="lang muted">{r.lang}</td>
                  <td className="act">
                    <button
                      type="button"
                      className="pc-del"
                      aria-label={label}
                      aria-expanded={confirming === r.id}
                      ref={(el) => { delRefs.current[r.id] = el; }}
                      onClick={() => { setError(null); setConfirming(r.id); }}
                    >
                      <Trash2 aria-hidden="true" strokeWidth={1.25} />
                      <span>Supprimer</span>
                    </button>
                  </td>
                </tr>
                {confirming === r.id ? (
                  <tr className="confirm">
                    <td colSpan={7}>
                      <div
                        className="cbox"
                        role="alertdialog"
                        aria-labelledby={`pc-t-${r.id}`}
                        aria-describedby={`pc-d-${r.id}`}
                        onKeyDown={(e) => { if (e.key === 'Escape') cancel(r.id); }}
                      >
                        <p id={`pc-t-${r.id}`} className="ct">Supprimer ce contact ?</p>
                        <p id={`pc-d-${r.id}`}>
                          <strong>{r.email}</strong>, album « {r.albumTitle} » : la ligne est effacée définitivement (droit à l’effacement).{' '}
                          {others > 0 ? `Cette adresse reste dans la liste pour ${others} autre${others > 1 ? 's' : ''} album${others > 1 ? 's' : ''}. ` : ''}
                          Les liens de téléchargement déjà envoyés restent actifs jusqu’à leur expiration.
                        </p>
                        {error ? (
                          <p className="pc-inline-err" role="alert"><AlertCircle aria-hidden="true" strokeWidth={1.5} /> {error}</p>
                        ) : null}
                        <div className="opts">
                          <button ref={cancelRef} type="button" className="pc-btn ghost" onClick={() => cancel(r.id)} disabled={pending}>Annuler</button>
                          <button type="button" className="pc-btn danger" onClick={() => run(r, false)} disabled={pending} aria-busy={pending}>
                            {pending ? 'Suppression…' : others > 0 ? 'Supprimer cette ligne' : 'Supprimer'}
                          </button>
                          {others > 0 ? (
                            <button type="button" className="pc-btn danger" onClick={() => run(r, true)} disabled={pending} aria-busy={pending}>
                              Supprimer {r.email} partout ({r.albumsForEmail} albums)
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </FragmentRows>
            );
          })}
        </tbody>
      </table>
      {toast ? (
        <div className="pc-toast" role="status">
          <span className="t"><Check aria-hidden="true" strokeWidth={1.5} />{toast}</span>
          <button type="button" onClick={() => setToast(null)}>Fermer</button>
        </div>
      ) : null}
    </>
  );
}

function FragmentRows({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
