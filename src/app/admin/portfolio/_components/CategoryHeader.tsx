'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronLeft, Lock, Pencil } from 'lucide-react';
import { renameCategory } from '@/app/admin/actions';
import { useShell } from './PortfolioShell';
import type { PfCategory } from './shared';

/** Back link, title + inline rename, public address (slug is fixed after creation, D-07 / 11-Q3). */
export default function CategoryHeader({ category }: { category: PfCategory }) {
  const router = useRouter();
  const { toast } = useShell();
  const [name, setName]       = useState(category.name);
  const [prev, setPrev]       = useState(category.name);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState(category.name);
  const [error, setError]     = useState('');
  const [pending, start]      = useTransition();
  const field   = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  if (prev !== category.name) { setPrev(category.name); setName(category.name); }

  useEffect(() => {
    if (editing) { field.current?.focus(); field.current?.select(); wasEditing.current = true; }
    else if (wasEditing.current) { wasEditing.current = false; trigger.current?.focus(); }
  }, [editing]);

  function open() { setDraft(name); setError(''); setEditing(true); }
  function cancel() { setEditing(false); setError(''); }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const value = draft.trim();
    if (!value) { setError('Saisissez un nom (60 caractères maximum).'); field.current?.focus(); return; }
    if (value === name) { cancel(); return; }
    setError('');
    start(async () => {
      let r: Awaited<ReturnType<typeof renameCategory>>;
      try { r = await renameCategory(category.id, value); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setError(r.error); field.current?.focus(); return; }
      setName(value);
      setEditing(false);
      toast({ text: `Catégorie renommée en ${value.toUpperCase()}.` });
      router.refresh();
    });
  }

  return (
    <>
      <Link className="back" href="/admin/portfolio"><ChevronLeft className="i" aria-hidden="true" /> Portfolio</Link>
      <div className="head" style={{ marginTop: 'var(--s2)' }}>
        <div style={{ minWidth: 0, flex: '1 1 auto' }}>
          <p className="eyebrow">Catégorie</p>
          <div className="title-row">
            <h1 className="h1">{name}</h1>
            {!editing && (
              <button ref={trigger} className="btn ghost" type="button" onClick={open}><Pencil className="i" aria-hidden="true" /> Renommer</button>
            )}
            {category.is_default && <span className="chip lock"><Lock className="i" aria-hidden="true" /> Par défaut, protégée</span>}
          </div>
          {editing && (
            <form className="rename" onSubmit={submit} noValidate aria-busy={pending}>
              <label className="lbl" htmlFor="rn">Nouveau nom</label>
              <div className="rename-row">
                <input
                  ref={field} id="rn" className="in" value={draft} maxLength={80} autoComplete="off"
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); cancel(); } }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'rn-e' : 'rn-h'}
                />
                <button className="btn" type="submit" disabled={pending} aria-busy={pending}>{pending ? 'Enregistrement…' : 'Enregistrer'}</button>
                <button className="btn ghost" type="button" onClick={cancel} disabled={pending}>Annuler</button>
              </div>
              {error
                ? <p className="err" id="rn-e" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>
                : <p className="hint" id="rn-h">L’adresse publique ne change pas.</p>}
            </form>
          )}
          <div className="slugline">
            <span>Adresse publique</span>
            <code>/portfolio/{category.slug}</code>
            <span className="chip">Fixe après création</span>
          </div>
        </div>
      </div>
    </>
  );
}
