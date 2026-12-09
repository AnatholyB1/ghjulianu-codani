# Phase 15 : Contacts pros, Context

**Discuss :** 2026-12-07, décisions prises par délégation. Décisions verrouillées par l'utilisateur : contacts pros = téléchargements depuis un album **privé** uniquement ; table **permanente** hors purge 90 j de `download_requests` ; mise à jour de la politique de confidentialité ; effacement ; export CSV ; RLS fermée (lecture admin côté serveur uniquement) ; import unique depuis les `download_requests` existantes. Questions ouvertes (durée de conservation, base légale) : `.planning/phases/V12-OPEN-QUESTIONS.md` Q1.
**Vague de build :** 1 (en parallèle avec la phase 11). Ne dépend d'aucune autre phase v1.2.

## Objectif de la phase
L'admin dispose d'une liste permanente et conforme RGPD des pros qui demandent le téléchargement de leur prestation depuis un album privé, avec recherche, tri, export CSV et suppression.

## Exigences
PRO-01, PRO-02, PRO-03, PRO-04, PRO-05, PRO-06.

## Décisions

- **D-01 Point de capture = la demande** (`requestDownload`, server action), pas le téléchargement effectif. Après l'insert dans `download_requests` et l'envoi, si `emailStatus !== 'failed'`, une ligne par album **privé** de la demande (`albums` déjà chargés à l'étape 6, `src/app/telechargement/actions.ts:121-139`, filtre `!a.is_public`) est créée ou mise à jour. Appel encapsulé dans un `try/catch` : un échec n'altère jamais la réponse au visiteur. Pourquoi : PRO-01 parle de la demande, c'est le seul point où l'email est saisi, et un seul point d'écriture. Le téléchargement effectif est reporté. [recommandé, validé par délégation]
- **D-02 Table `public.pro_contacts`** : `id uuid PK`, `email text NOT NULL CHECK (email = lower(email))`, `album_id uuid REFERENCES albums(id) ON DELETE SET NULL`, `album_title text NOT NULL` (copie au moment de la demande, survit à la suppression de l'album), `lang text NOT NULL DEFAULT 'fr'`, `first_request_at timestamptz NOT NULL`, `last_request_at timestamptz NOT NULL`, `request_count int NOT NULL DEFAULT 1`, `created_at`, `updated_at`. `UNIQUE (email, album_id)` (NULLS DISTINCT par défaut : les lignes dont l'album a été supprimé passent à `NULL` sans collision). Index `(last_request_at DESC)`, `(album_id)`. [recommandé, validé par délégation]
- **D-03 Clé d'upsert = (email, album_id)**, via une fonction SQL `public.upsert_pro_contact(p_email text, p_album_id uuid, p_album_title text, p_lang text)` `SECURITY DEFINER`, `search_path` figé, `INSERT … ON CONFLICT (email, album_id) DO UPDATE SET last_request_at = now(), request_count = pro_contacts.request_count + 1, album_title = EXCLUDED.album_title, lang = EXCLUDED.lang, updated_at = now()`. `EXECUTE` révoqué à PUBLIC/anon/authenticated, accordé à service_role. Pourquoi : supabase-js `upsert` ne sait pas incrémenter atomiquement. [recommandé, validé par délégation]
- **D-04 RLS fermée (PRO-06)** : `ENABLE ROW LEVEL SECURITY`, aucune policy, `REVOKE ALL … FROM PUBLIC, anon, authenticated`, `GRANT ALL … TO service_role` (même schéma que `subscribers`). Lectures admin uniquement côté serveur via `getAdminClient()` après `requireAdminPage()` / `requireAdmin()`. Test de sortie : une requête anon et une requête authentifiée non admin sur `pro_contacts` renvoient 0 ligne / une erreur de droits. [recommandé, validé par délégation]
- **D-05 Import unique (backfill)** dans la même migration, depuis les `download_requests` encore présentes, `email_status <> 'failed'`, albums résolus **par les photos** (le champ `download_requests.album_id` est `NULL` dès qu'une demande mélange plusieurs albums ou du portfolio, `actions.ts:159`) :
  ```sql
  INSERT INTO public.pro_contacts (email, album_id, album_title, lang, first_request_at, last_request_at, request_count)
  SELECT dr.email, a.id, a.title,
         (array_agg(dr.lang ORDER BY dr.created_at DESC))[1],
         min(dr.created_at), max(dr.created_at), count(DISTINCT dr.id)
    FROM public.download_requests dr
    CROSS JOIN LATERAL (
      SELECT DISTINCT ap.album_id
        FROM jsonb_array_elements(dr.photos) p
        JOIN public.album_photos ap ON ap.id = (p->>'photo_id')::uuid
       WHERE p->>'source' = 'album_photos'
    ) x
    JOIN public.albums a ON a.id = x.album_id AND a.is_public = false
   WHERE dr.email_status <> 'failed'
   GROUP BY dr.email, a.id, a.title
  ON CONFLICT (email, album_id) DO NOTHING;
  ```
  La confidentialité de l'album est jugée à la date de l'import (état actuel). La migration est rejouable sans doublon. [recommandé, validé par délégation]
- **D-06 Page admin `/admin/contacts`** (entrée « CONTACTS » ajoutée au `NAV` de `src/app/admin/layout.tsx`) : tableau email, album/prestation, première demande, dernière demande, nombre ; recherche serveur par sous-chaîne sur email ou titre d'album (`?q=`, `ilike` avec échappement de `%` et `_`) ; tri par dernière demande (défaut, décroissant) ou première demande (`?sort=`) ; pagination 50 ; compteur total. Copie le motif de `src/app/admin/newsletter/` (page + `SubscriberTable` + export). [recommandé, validé par délégation]
- **D-07 Export CSV (PRO-03)** : route `src/app/admin/contacts/export/route.ts` (GET, admin vérifié, `Cache-Control: no-store`), réutilise `csvCell`/`CSV_BOM`/`CSV_SEPARATOR` de `src/lib/newsletter/csv.ts` (UTF-8 avec BOM, `;`, CRLF, neutralisation des formules). Colonnes : `email;album;premiere_demande;derniere_demande;nombre_demandes;langue`, dates au format `AAAA-MM-JJ HH:MM` heure de Paris. L'export respecte la recherche en cours. [recommandé, validé par délégation]
- **D-08 Effacement (PRO-04)** : suppression physique (pas de pierre tombale), soit d'une ligne (un album), soit de toutes les lignes d'un email (« Supprimer ce contact partout »), avec confirmation. La ligne n'apparaît plus ni dans la liste ni dans l'export. Si la même personne refait une demande plus tard, elle est réenregistrée : c'est un nouveau traitement, couvert par la mention d'information (D-10). La suppression ne touche pas `download_requests` (lien actif, purge 90 j), ce que la politique précise. [recommandé, validé par délégation]
- **D-09 Politique de confidentialité (PRO-05)**, `src/app/politique-de-confidentialite/PrivacyContent.tsx`, FR et EN : section 2 (données : email, album concerné, dates, nombre de demandes) ; section 3 (finalité : suivi de la relation avec les clients professionnels et des prestations livrées ; base légale : **intérêt légitime**, art. 6.1.f, sous réserve de Q1) ; section 4 (durée : **3 ans après la dernière demande**, sous réserve de Q1, puis suppression automatique) ; droits (effacement et opposition sur simple demande à l'adresse de contact) ; mention qu'aucun email marketing n'est envoyé à ces contacts sans consentement. Relecture par l'utilisateur : déjà dans `DEPLOY-CHECKLIST-v1.2.md`. [recommandé, validé par délégation]
- **D-10 Information au moment de la collecte (art. 13 RGPD)** : la phrase actuelle du formulaire « Votre email sert uniquement à vous envoyer ce lien » (`src/lib/requestCopy.ts:30`, EN `:93`) devient fausse pour les albums privés. Quand le panier contient au moins une photo d'album privé, `RequestStep` affiche : « Votre email sert à vous envoyer ce lien et à garder une trace de votre prestation (3 ans). En savoir plus dans la politique de confidentialité. » (EN équivalent) ; sinon le texte actuel reste. Le caractère privé est connu côté client par les albums déverrouillés (cookie d'accès / page d'album privé) ; à défaut, afficher la version longue. [recommandé, validé par délégation]
- **D-11 Purge automatique à l'échéance** : le cron existant (`src/app/api/cron/purge-events/route.ts` + `src/lib/server/retention.ts`) supprime les `pro_contacts` dont `last_request_at < now() - 3 ans` (constante `PRO_CONTACT_RETENTION_YEARS`, valeur finale = réponse à Q1). [recommandé, validé par délégation]
- **D-12 Pas de prospection** : aucun lien entre `pro_contacts` et `subscribers` ; aucune action d'envoi depuis la page (rappel REQUIREMENTS, Out of Scope). [verrouillé]

## Références canoniques
- `src/app/telechargement/actions.ts` (flux complet de demande), `src/lib/server/supabaseAdmin.ts`, `src/lib/server/requireAdmin.ts`
- `src/app/admin/newsletter/page.tsx`, `SubscriberTable.tsx`, `export/route.ts`, `src/lib/newsletter/csv.ts`
- `src/app/politique-de-confidentialite/PrivacyContent.tsx` (sections 2, 3, 4 FR `:26-95`, EN `:112-…`)
- `src/lib/requestCopy.ts`, `src/components/cart/RequestStep.tsx`, `src/contexts/CartContext.tsx:5-19` (items : `albumId`, `source`)
- `src/lib/server/retention.ts` (motif de purge), `supabase/migrations/20261107000001_v11_email_downloads.sql:120-150` (motif RLS fermée + REVOKE/GRANT)

## Contexte du code
- `src/app/telechargement/actions.ts:121-139` (albums de la demande et `is_public`), `:159` (`requestAlbumId`), `:213-220` (`emailStatus`) : insertion de l'appel `upsertProContacts()` entre l'étape 9 et l'étape 10
- `src/app/admin/layout.tsx:8-15` : ajout `{ label: 'CONTACTS', href: '/admin/contacts' }` (seule modif de ce fichier en vague 1)
- `src/lib/requestCopy.ts:30-32` (FR), `:93-95` (EN) : nouvelles clés `privacyProBefore`…
- `src/app/politique-de-confidentialite/PrivacyContent.tsx:40,48,57-61` (FR) et `:128,146` (EN)
- `src/lib/server/retention.ts:6-11,60-75` : nouvelle étape `pro_contacts`
- Nouveaux fichiers : `src/lib/server/proContacts.ts` (types + `upsertProContacts`, `listProContacts`, `deleteProContact`), `src/app/admin/contacts/page.tsx`, `src/app/admin/contacts/actions.ts`, `src/app/admin/contacts/ContactsTable.tsx`, `src/app/admin/contacts/export/route.ts`, `src/app/admin/contacts/contacts.css`

## Modèle de données
`supabase/migrations/20261207000002_v12_pro_contacts.sql` : table D-02, index, RLS/REVOKE/GRANT D-04, fonction D-03, backfill D-05, rollback commenté (`DROP FUNCTION`, `DROP TABLE`). Application en prod : action humaine.

## Contrats
Aucun avec les autres phases. N'écrit ni `db.types.ts` (types dans `src/lib/server/proContacts.ts`), ni `globals.css`, ni `src/app/admin/actions.ts`.

## Propriété des fichiers partagés
Tableau commun à toutes les phases v1.2 (source : 11-CONTEXT.md).

| Fichier / structure | Propriétaire | Règle pour les autres |
|---|---|---|
| `src/components/Navbar.tsx` | 14 | personne d'autre |
| `src/lib/i18n.ts` | par namespace : `portfolio` = 11 (retire les clés jour/nuit) puis 12 ; `albums` = 13 ; `nav` = 14 ; `home` = 16 | n'ajouter/retirer que dans son namespace, FR **et** EN dans le même commit |
| `src/lib/db.types.ts` | 11 (ajouts Category, PortfolioPhotoCategory) ; 14 (retrait `is_day`) | 15 met ses types dans `src/lib/server/proContacts.ts`, 16 dans `src/lib/siteSettings.ts` |
| `src/app/admin/layout.tsx` (tableau `NAV`) | 15 ajoute CONTACTS (vague 1), 16 ajoute ACCUEIL (vague 3) | 11, 12, 13, 14 n'y touchent pas |
| `src/app/admin/actions.ts` | 11 (catégories, portfolio, retrait jour/nuit) ; 13 (`createAlbum`, tri) | 15 → `src/app/admin/contacts/actions.ts` ; 16 → `src/app/admin/accueil/actions.ts` |
| `src/app/globals.css` | 11 (retrait `.day`) ; 14 (`--navbar-h` desktop) | les autres : CSS co-localisé (`portfolio.css`, `albums.css`, `home.css`, `contacts.css`) |
| `src/app/portfolio/**` | 11 (patch D-12) puis 12 ; 16 se branche sur le point d'accroche C3 | |
| `src/app/albums/AlbumsDragTrack.tsx` | 11 (patch D-12) puis 13 | |
| `src/app/page.tsx`, `src/components/IntroAnimation.tsx` | 11 (retrait `useDayNight`) puis 16 | |
| `src/app/admin/portfolio/**` | 11 ; 16 remplit le slot C4 | |
| `src/app/api/track/route.ts`, `src/lib/server/events.ts`, `src/components/ViewBeacon.tsx`, `src/app/admin/stats/**`, `src/lib/server/stats.ts` | 14 | |
| `src/app/telechargement/actions.ts`, `PrivacyContent.tsx`, `src/lib/requestCopy.ts`, `src/components/cart/RequestStep.tsx` | 15 | |
| `src/app/sitemap.ts` | 12 | |
| `supabase/schema.sql` | orchestrateur, une fois en fin de milestone | aucune phase n'y touche |
| Migrations | numéros réservés : `…000001` (11), `…000002` (15), `…000003` + `…000004` (14), `…000005` (16), `…000006` (réserve 12/13 si besoin) | préfixe `20261207` |

## Reporté
- Suivi du téléchargement effectif (date du dernier téléchargement réel, via les routes `/api/download`).
- Champs « société / téléphone » (non collectés aujourd'hui).
- Lien vers la fiche album depuis la ligne de contact (simple, à ajouter si le client le demande).
