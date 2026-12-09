'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ChevronLeft, Lock, Trash2, X } from 'lucide-react';
import { deleteCategoryChecked, getCategoryDeleteImpact } from '@/app/admin/actions';
import { plural, type PfCategory } from './shared';

interface Impact { photos: number; albums: number; slug: string }

/** "Supprimer cette catégorie": inline confirmation with the real counts (D-08), EVENTS refused by the server (D-05). */
export default function DangerZone({ category, initialImpact = null }: { category: PfCategory; /** Preview-only: opens the confirmation with these counts (used by the visual harness). */ initialImpact?: Impact | null }) {
  const router = useRouter();
  const [impact, setImpact] = useState<Impact | null>(initialImpact);
  const [error, setError]   = useState('');
  const [loading, startLoad] = useTransition();
  const [deleting, startDel] = useTransition();
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const protectedCat = category.is_default;

  function ask() {
    setError('');
    startLoad(async () => {
      let r: Awaited<ReturnType<typeof getCategoryDeleteImpact>>;
      try { r = await getCategoryDeleteImpact(category.id); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setError(r.error); return; }
      if (r.isDefault) { setError('La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée.'); return; }
      setImpact({ photos: r.photos, albums: r.albums, slug: r.slug });
      setTimeout(() => confirmRef.current?.querySelector<HTMLElement>('button')?.focus(), 0);
    });
  }

  function refuse() {
    // Goes through the server on purpose: it owns the refusal text (D-05).
    setError('');
    startLoad(async () => {
      let r: Awaited<ReturnType<typeof deleteCategoryChecked>>;
      try { r = await deleteCategoryChecked(category.id); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      setError(r.ok ? 'Cette catégorie n’aurait pas dû pouvoir être supprimée.' : r.error);
    });
  }

  function cancel() {
    setImpact(null);
    setError('');
    setTimeout(() => trigger.current?.focus(), 0);
  }

  function confirmDelete() {
    setError('');
    startDel(async () => {
      let r: Awaited<ReturnType<typeof deleteCategoryChecked>>;
      try { r = await deleteCategoryChecked(category.id); } catch { r = { ok: false, error: 'Session expirée ou connexion perdue. Reconnectez-vous puis réessayez.' }; }
      if (!r.ok) { setError(r.error); return; }
      router.push('/admin/portfolio');
      router.refresh();
    });
  }

  const empty = impact && impact.photos === 0 && impact.albums === 0;

  return (
    <>
      {impact ? (
        <div style={{ marginTop: 'var(--s6)' }}>
          <div
            ref={confirmRef} className="confirm-inline" role="alertdialog"
            aria-labelledby="cd" aria-describedby="cdd"
            onKeyDown={(e) => { if (e.key === 'Escape' && !deleting) { e.preventDefault(); cancel(); } }}
          >
            <h2 className="h2" id="cd">Supprimer la catégorie {category.name} ?</h2>
            <div id="cdd">
              {empty ? (
                <p style={{ margin: 0 }}>Elle est vide : aucune photo ni album concernés. Action irréversible.</p>
              ) : (
                <ul className="counts-list">
                  <li><X className="i" aria-hidden="true" /><span><b>{plural(impact.photos, 'photo')}</b> {impact.photos > 1 ? 'sont détachées' : 'est détachée'} de {category.name}. Elles restent dans la bibliothèque et dans leurs autres catégories.</span></li>
                  <li><ChevronLeft className="i" aria-hidden="true" /><span><b>{plural(impact.albums, 'album')}</b> {impact.albums > 1 ? 'sont déplacés' : 'est déplacé'} vers EVENTS.</span></li>
                  <li><AlertTriangle className="i" aria-hidden="true" /><span>L’adresse <b>/portfolio/{impact.slug}</b> ne répond plus. Action irréversible.</span></li>
                </ul>
              )}
            </div>
            {error && <p className="err" role="alert"><AlertTriangle className="i" aria-hidden="true" /> {error}</p>}
            <div style={{ display: 'flex', gap: 'var(--s3)', flexWrap: 'wrap' }}>
              <button className="btn ghost" type="button" onClick={cancel} disabled={deleting}>Annuler</button>
              <button className="btn danger" type="button" onClick={confirmDelete} disabled={deleting} aria-busy={deleting}>
                {deleting ? 'Suppression…' : `Supprimer ${category.name}`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <section className="danger-zone" aria-labelledby="dz">
          <h2 className="h2" id="dz">Supprimer cette catégorie</h2>
          {protectedCat ? (
            <>
              <p className="muted" style={{ margin: 0, maxWidth: '62ch' }}>EVENTS est la catégorie par défaut : elle reçoit les albums des catégories supprimées et ne peut pas être supprimée ni renommée en slug.</p>
              <div>
                <button className="btn danger" type="button" aria-disabled="true" onClick={refuse}>
                  <Lock className="i" aria-hidden="true" /> Suppression impossible
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted" style={{ margin: 0, maxWidth: '62ch' }}>Les photos restent dans la bibliothèque et dans leurs autres catégories. Les albums de cette catégorie passent dans EVENTS.</p>
              <div>
                <button ref={trigger} className="btn danger" type="button" onClick={ask} disabled={loading} aria-busy={loading}>
                  <Trash2 className="i" aria-hidden="true" /> {loading ? 'Vérification…' : 'Supprimer la catégorie'}
                </button>
              </div>
            </>
          )}
        </section>
      )}
      {!impact && error && (
        <div className="callout bad" style={{ marginTop: 'var(--s4)' }} role="alert"><AlertTriangle className="i" aria-hidden="true" /><p>{error}</p></div>
      )}
    </>
  );
}
