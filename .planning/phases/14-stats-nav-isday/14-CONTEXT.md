# Phase 14 : Stats par catégorie, retrait de `is_day` & barre du haut, Context

**Discuss :** 2026-12-07, décisions prises par délégation. Questions ouvertes : `.planning/phases/V12-OPEN-QUESTIONS.md`.
**Vague de build :** 3 (en parallèle avec la phase 16). Dépend des phases 12 (C2) et 13.

## Objectif de la phase
L'admin lit ses KPIs ventilés par catégorie, la base n'a plus de dépendance au jour/nuit, la barre du haut desktop est plus haute et le sélecteur de langue affiche « Français » / « English » en évidence.

## Exigences
STAT-01, DN-03, NAV-01, NAV-02.

## Décisions

### Stats
- **D-01 Catégorie figée au moment de l'événement :** nouvelle colonne `category_id uuid` (sans FK, comme `album_id` : la table est en ajout seul) sur `events` et `events_daily`. Pourquoi : une photo de portfolio peut appartenir à plusieurs catégories, seule la page vue sait laquelle compte ; une jointure à la lecture réattribuerait l'historique à chaque changement de catégorie. [recommandé, validé par délégation]
- **D-02 Attribution à l'écriture :** vue d'une photo d'album → `albums.category_id` de l'album ; vue d'une photo de portfolio → slug lu par `ViewBeacon` sur `img.closest('[data-track-category]')` (contrat C2), envoyé dans le corps, **validé côté serveur** (la photo doit être liée à cette catégorie), sinon repli sur la catégorie par défaut si la photo y est liée, sinon `NULL` ; événements `select_add`/`request`/`link_open`/`download` → catégorie de l'album quand `album_id` est connu, sinon `NULL`. [recommandé, validé par délégation]
- **D-03 Reprise de l'historique (backfill) :** événements avec `album_id` → `albums.category_id` actuel ; vues de photos de portfolio (`photo_id` présent dans `portfolio_photos`, `album_id` nul) → EVENTS (avant v1.2 il n'existait qu'un portfolio, devenu EVENTS) ; le reste `NULL`. Même traitement sur `events_daily`. [recommandé, validé par délégation]
- **D-04 Sortie de `kpi_dashboard` :** la clé `day_night` est remplacée par `categories: [{ category_id, name, views, downloads }]` (période courante, triée par vues décroissantes), nom joint à la lecture (un renommage se reflète), `NULL` → « Sans catégorie », catégorie supprimée → « Catégorie supprimée ». Le panneau « Jour / Nuit » de `StatsView` devient un panneau « Par catégorie » (barres horizontales vues + téléchargements, tableau accessible en repli), les tokens `--c-day/--c-night` sont retirés. [recommandé, validé par délégation]

### Retrait de `is_day` (DN-03)
- **D-05 Deux migrations, retrait réel (pas une simple dépréciation) :** `…000003` ajoute `category_id`, fait le backfill, remplace `purge_old_events` et `kpi_dashboard` (plus aucune lecture de `is_day`) ; elle est appliquée **avant** le déploiement de l'app v1.2. `…000004` (appliquée **après** déploiement et vérification) archive puis supprime les colonnes. Pourquoi : aucune fenêtre où l'app lit une colonne absente, et la base ne garde pas de colonne morte que du code futur pourrait relire. [recommandé, validé par délégation]
- **D-06 Sans perte de données historiques :** avant le `DROP`, `…000004` copie les valeurs dans `public._archive_is_day_v11 (table_name text, row_id uuid, is_day boolean, archived_at timestamptz)` (RLS activé, aucune policy, aucun droit anon/authenticated) pour `albums`, `album_photos`, `portfolio_photos` (et `photos` si la table existe). Pour `events_daily`, les lignes qui ne diffèrent que par `is_day` sont **fusionnées** (sommes de `count` et `bytes`) avant le changement de clé unique : `UNIQUE NULLS NOT DISTINCT (day, type, album_id, photo_id, category_id, device)`. `events.is_day` est simplement supprimée (les rollups en gardent les totaux). Index retirés : ceux de `20240626000003`, `…000006` et tout index sur `is_day`. [recommandé, validé par délégation]
- **D-07 Code applicatif :** retrait de `is_day` dans `src/lib/db.types.ts:20,38,49`, `src/app/api/track/route.ts:61-74,116` (et le commentaire `:9-12`), `src/lib/server/events.ts:14`, `src/lib/server/stats.ts:20`. Vérification de sortie : `grep -rn "is_day" src supabase/migrations/20261207*` ne renvoie que les migrations de retrait. [recommandé, validé par délégation]

### Barre du haut (NAV-01, NAV-02)
- **D-08 Hauteur :** `--navbar-h` passe à **88px** au-dessus de 900 px (media query dans `globals.css`, la seule modif de ce fichier en phase 14), reste 64px sur mobile. Logo « GHJULIANU C. » `1.35rem` → `1.8rem` ; liens `0.68rem` → `0.8rem`, opacité au repos `0.7` → `0.85` ; bouton « MON ALBUM » agrandi en proportion. Les mises en page qui utilisent `var(--navbar-h)` (hero, roues d'albums) suivent automatiquement. Valeurs finales ajustables au mockup (vague 0b). [recommandé, validé par délégation]
- **D-09 Sélecteur de langue :** contrôle segmenté « Français | English » en toutes lettres, `0.8rem`, bordure visible, langue active pleine (fond accent, texte sombre), placé tout à droite de la barre, `aria-pressed` + `lang="fr"`/`lang="en"` sur chaque libellé, cible tactile ≥ 44 px de haut. Mobile : un bouton bien visible dans l'en-tête à gauche du hamburger affichant **l'autre langue** en toutes lettres (« English » quand le site est en français), un tap bascule ; dans le menu ouvert, le même contrôle segmenté en grand. Pourquoi : le client veut le sélecteur « vraiment en évidence » sur tous les écrans ; mettre les deux mots complets dans un en-tête mobile de 64 px ne tient pas à côté du logo. [recommandé, validé par délégation]
- **D-10 Constat NAV-02 :** le commit `1d39295` n'a **pas** livré le sélecteur de langue en toutes lettres (il a agrandi la bascule jour/nuit et ajouté des traductions du portfolio). Aujourd'hui `Navbar.tsx:141-164` (desktop) et `:258-278` (mobile) affichent « FR »/« EN » en `0.62rem`. NAV-02 est donc entièrement à faire ici. [constat]
- **D-11 `<html lang>` :** `setLang` met aussi à jour `document.documentElement.lang` (aujourd'hui figé à `fr`, `layout.tsx:108`). [recommandé, validé par délégation]

## Références canoniques
- `supabase/migrations/20261107000001_v11_email_downloads.sql` (tables events, events_daily, purge), `20261107000004_v11_audit_batch2.sql` (version courante de `kpi_dashboard`, `:33-240`)
- `src/lib/server/stats.ts`, `src/app/admin/stats/StatsView.tsx`, `src/app/admin/stats/stats.css`
- `src/app/api/track/route.ts`, `src/components/ViewBeacon.tsx`, `src/lib/server/events.ts`
- `src/components/Navbar.tsx`, `src/contexts/LanguageContext.tsx`, `src/app/globals.css:42,61`
- `.planning/phases/12-portfolio-public/12-CONTEXT.md` (C2)

## Contexte du code : usages `is_day` / jour-nuit restants à l'entrée de la phase 14
- `src/lib/db.types.ts:20,38,49`
- `src/app/api/track/route.ts:9-12` (commentaire), `:58-75` (`PhotoRow.is_day`, `select 'id, album_id, is_day'`), `:116`
- `src/lib/server/events.ts:14` (`is_day?: boolean | null`)
- `src/lib/server/stats.ts:20` (`day_night`)
- `src/app/admin/stats/StatsView.tsx:159-160,270-277` ; `src/app/admin/stats/stats.css:2` (`--c-day`, `--c-night`)
- SQL : `events.is_day` (`schema.sql:176`), `events_daily.is_day` + clé (`:216,220`), `purge_old_events` (`:326-329`), `kpi_dashboard` (`20261107000004:77-90,115-116`), colonnes `albums/album_photos/portfolio_photos/photos.is_day` (`schema.sql:25,34,46,58`), index des migrations `20240626000003`, `…000006`, `…000007`
- Navigation : `src/components/Navbar.tsx:42` (hauteur), `:54-67` (logo), `:110-138` (liens), `:141-164` et `:258-278` (langue) ; `src/app/globals.css:42` (`--navbar-h: 64px`, le doublon `:61` est supprimé par la phase 11 avec le bloc `.day`)

## Modèle de données (esquisse)
- `supabase/migrations/20261207000003_v12_events_category.sql` : `ALTER TABLE events, events_daily ADD COLUMN category_id uuid` ; index `events (category_id, created_at)` ; backfill D-03 ; `CREATE OR REPLACE purge_old_events` (agrège par `category_id`, plus `is_day`) ; `CREATE OR REPLACE kpi_dashboard` (D-04) ; droits identiques (service_role seul).
- `supabase/migrations/20261207000004_v12_drop_is_day.sql` : archive D-06, fusion `events_daily`, nouvelle contrainte unique, `DROP INDEX IF EXISTS …`, `ALTER TABLE … DROP COLUMN IF EXISTS is_day` sur 6 tables. Rollback commenté (re-créer les colonnes, restaurer depuis l'archive).
- Ordre de déploiement noté dans `.planning/DEPLOY-CHECKLIST-v1.2.md` (à ajouter au build) : 000001 → 000002 → 000003 → déploiement app → contrôle → 000004 → 000005.

## Contrats
- Consomme **C1** (catégories) et **C2** (`data-track-category`).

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
- Stats par catégorie sur une période personnalisée (on garde 7/30/90 j).
- Évolution journalière par catégorie (seule la répartition de la période est demandée).
