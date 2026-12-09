'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { createCategoryChecked } from '@/app/admin/actions';
import { useShell } from './PortfolioShell';

/** "Nouvelle catégorie" panel + the "Bon à savoir" note. */
export default function NewCategoryForm() {
  const router = useRouter();
  const { toast, setFocusRow } = useShell();
  const [name, setName]   = useState('');
  const [error, setError] = useState('');
  const [pending, start]  = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const value = name.trim();
    if (!value) {
      setError('Saisissez un nom (60 caractères maximum).');
      input.current?.focus();
      return;
    }
    setError('');
    start(async () => {
      let r: Awaited<ReturnType<typeof createCategoryChecked>>;
      try {
        r = await createCategoryChecked(value);
      } catch {
        r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' };
      }
      if (!r.ok) {
        setError(r.error);
        input.current?.focus();
        return;
      }
      setName('');
      setFocusRow(r.id);
      toast({ text: `Catégorie ${value.toUpperCase()} créée.` });
      router.refresh();
    });
  }

  return (
    <>
      <section className="panel" aria-labelledby="nc">
        <p className="panel-t" id="nc">Nouvelle catégorie</p>
        <form onSubmit={submit} noValidate aria-busy={pending}>
          <label className="lbl" htmlFor="cn">Nom</label>
          <input
            ref={input}
            className="in" id="cn" name="name" placeholder="ex : Mariage" autoComplete="off" maxLength={80}
            value={name} onChange={(e) => setName(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'cn-e' : 'cn-h'}
          />
          {error
            ? <p className="err" id="cn-e" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>
            : <p className="hint" id="cn-h">Le nom devient l’adresse publique (/portfolio/mariage). Elle ne change plus ensuite.</p>}
          <div style={{ marginTop: 'var(--s4)' }}>
            <button className="btn" type="submit" aria-busy={pending} disabled={pending}>
              {pending ? 'Création…' : 'Créer la catégorie'}
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <p className="panel-t">Bon à savoir</p>
        <p className="hint" style={{ margin: 0 }}>
          Une catégorie sans photo n’apparaît pas sur le site. Les catégories des albums se gèrent dans{' '}
          <Link href="/admin/categories" className="inline" style={{ color: 'var(--accent)' }}>Catégories des albums</Link>.
        </p>
      </section>
    </>
  );
}
