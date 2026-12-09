import Link from 'next/link';
import { AlertCircle, ArrowDownUp } from 'lucide-react';
import { PRO_CONTACT_RETENTION_YEARS, PRO_CONTACTS_PAGE_SIZE, type ProContactDir, type ProContactSort } from '@/lib/server/proContacts';
import ContactsTable, { type ContactRow } from './ContactsTable';
import ContactsSearch from './ContactsSearch';
import ExportButton from './ExportButton';
import { contactsQs } from './params';
import './contacts.css';

export interface ContactsViewProps {
  rows: ContactRow[];
  total: number;
  uniqueEmails: number;
  allLines: number;
  loadError: boolean;
  q: string;
  sort: ProContactSort;
  dir: ProContactDir;
  page: number;
}

/** Presentational body of /admin/contacts (data is fetched by page.tsx). */
export default function ContactsView({ rows, total, uniqueEmails, allLines, loadError, q, sort, dir, page }: ContactsViewProps) {
  const pages = Math.max(1, Math.ceil(total / PRO_CONTACTS_PAGE_SIZE));
  const noneAtAll = !loadError && allLines === 0;
  const exportHref = `/admin/contacts/export${contactsQs({ q, sort, dir })}`;
  const from = (page - 1) * PRO_CONTACTS_PAGE_SIZE + 1;
  const to = Math.min(total, page * PRO_CONTACTS_PAGE_SIZE);
  const flip = dir === 'asc' ? 'desc' : 'asc';

  return (
    <div className="pc-admin">
      <div className="pc-head">
        <div>
          <p className="pc-eyebrow">Contacts</p>
          <h1 className="pc-h1">Contacts pros</h1>
          <p className="pc-lede">
            Personnes qui ont demandé le téléchargement d’un album privé. Conservés {PRO_CONTACT_RETENTION_YEARS} ans après la dernière demande, puis supprimés automatiquement.
          </p>
        </div>
        <div>
          <ExportButton href={exportHref} disabled={loadError || allLines === 0} />
        </div>
      </div>

      {loadError ? (
        <div className="pc-callout bad" role="alert">
          <AlertCircle aria-hidden="true" strokeWidth={1.5} />
          <p>
            Impossible de charger les contacts. Vos données ne sont pas touchées.{' '}
            <Link className="pc-btn ghost" href={`/admin/contacts${contactsQs({ q, sort, dir, page })}`}>Réessayer</Link>
          </p>
        </div>
      ) : noneAtAll ? (
        <div className="pc-empty">
          <h2>Aucun contact pro pour l’instant</h2>
          <p>Un contact apparaît ici quand quelqu’un demande le téléchargement d’une photo d’un album privé.</p>
          <ol>
            <li>Vous créez un album privé et envoyez sa clé à votre client.</li>
            <li>Il sélectionne des photos et demande le lien de téléchargement par email.</li>
            <li>Son adresse et l’album concerné sont enregistrés ici.</li>
          </ol>
          <Link className="pc-btn ghost" href="/admin/albums">Voir les albums</Link>
        </div>
      ) : (
        <>
          <div className="pc-kpis" role="group" aria-label="Chiffres">
            <div><span className="n">{uniqueEmails}</span><br /><span className="pc-count">contacts (adresses)</span></div>
            <div><span className="n">{allLines}</span><br /><span className="pc-count">lignes (adresse + album)</span></div>
          </div>

          <div className="pc-toolbar">
            <ContactsSearch q={q} sort={sort} dir={dir} />
            <div className="pc-seg" role="group" aria-label="Trier par">
              <Link href={`/admin/contacts${contactsQs({ q, sort: 'last', dir })}`} aria-current={sort === 'last' ? 'true' : undefined}>Dernier téléchargement</Link>
              <Link href={`/admin/contacts${contactsQs({ q, sort: 'first', dir })}`} aria-current={sort === 'first' ? 'true' : undefined}>Premier téléchargement</Link>
            </div>
            <Link
              className="pc-btn ghost"
              href={`/admin/contacts${contactsQs({ q, sort, dir: flip })}`}
              aria-label={dir === 'asc' ? 'Inverser l’ordre : afficher les plus récents d’abord' : 'Inverser l’ordre : afficher les plus anciens d’abord'}
            >
              <ArrowDownUp aria-hidden="true" strokeWidth={1.5} />
              {dir === 'asc' ? 'Plus ancien d’abord' : 'Plus récent d’abord'}
            </Link>
          </div>

          <p className="pc-count" role="status" aria-live="polite">
            {q ? `${total} résultat${total > 1 ? 's' : ''} pour « ${q} »` : ''}
          </p>

          {rows.length === 0 ? (
            <div className="pc-empty">
              <h2>Aucun résultat</h2>
              <p>Aucun contact ne correspond{q ? ` à « ${q} »` : ''}. Vérifiez l’orthographe ou cherchez une partie de l’adresse ou du titre de l’album.</p>
              <Link className="pc-btn ghost" href={`/admin/contacts${contactsQs({ sort, dir })}`}>Effacer la recherche</Link>
            </div>
          ) : (
            <ContactsTable rows={rows} q={q} />
          )}

          {rows.length > 0 ? (
            <nav className="pc-pager" aria-label="Pagination">
              <span className="pc-count">{from} à {to} sur {total}</span>
              {pages > 1 ? (
                <div className="btns">
                  {page > 1 ? <Link className="pc-btn ghost" href={`/admin/contacts${contactsQs({ q, sort, dir, page: page - 1 })}`}>Précédent</Link> : null}
                  {page < pages ? <Link className="pc-btn ghost" href={`/admin/contacts${contactsQs({ q, sort, dir, page: page + 1 })}`}>Suivant</Link> : null}
                </div>
              ) : null}
            </nav>
          ) : null}

          <p className="pc-hint pc-rgpd">
            Aucun envoi n’est possible depuis cette page : ces contacts ne reçoivent pas d’email marketing sans consentement.
          </p>
        </>
      )}
    </div>
  );
}
