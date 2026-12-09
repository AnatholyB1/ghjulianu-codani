# Phase 11 : Catégories de portfolio & retrait du jour/nuit, Context

**Discuss :** 2026-12-07, décisions prises par délégation (l'utilisateur a autorisé l'option recommandée sur chaque zone grise). Questions réellement ouvertes : `.planning/phases/V12-OPEN-QUESTIONS.md`.
**Vague de build :** 1 (en parallèle avec la phase 15).

## Objectif de la phase
L'admin organise le portfolio par catégories libres (EVENTS par défaut, protégée) et le jour/nuit a disparu du site public comme de l'admin. Le site public reste fonctionnel entre la phase 11 et les phases 12/13 (patchs intermédiaires minimaux).

## Exigences
DN-01, DN-02, PCAT-01, PCAT-06, PCAT-07, PCAT-08 (voir `.planning/REQUIREMENTS.md`).

## Décisions

- **D-01 Une seule table `categories`** pour le portfolio, les albums et les stats, sans drapeau « où afficher ». La visibilité est dérivée : une catégorie apparaît dans le sélecteur du portfolio si elle a au moins 1 photo, dans les roues d'albums si elle a au moins 1 album visible. Pourquoi : les albums ont déjà `category_id`, le client parle de « catégories » au singulier, et des drapeaux feraient doublon avec « vide = masqué ». [recommandé, validé par délégation]
- **D-02 Table de liaison `portfolio_photo_categories(photo_id, category_id, sort_order, created_at)`**, PK `(photo_id, category_id)`, FK `ON DELETE CASCADE` des deux côtés, index `(category_id, sort_order)`. L'ordre manuel vit sur la liaison, donc par catégorie. Pourquoi : PCAT-01 autorise plusieurs catégories par photo, et une photo peut avoir une position différente dans chaque catégorie. [recommandé, validé par délégation]
- **D-03 Mode d'ordre par catégorie : `categories.portfolio_order text NOT NULL DEFAULT 'random' CHECK (IN ('manual','random'))`.** `random` = mélange côté serveur **à chaque requête** (pas de graine quotidienne). Pourquoi : c'est le comportement actuel du site (`shuffle()` à chaque visite, `src/app/portfolio/PortfolioGrid.tsx:14-21,110`), le mélange serveur évite le décalage d'hydratation, et le volume (~60 photos) rend le rendu dynamique gratuit. Graine quotidienne rejetée : elle n'apporte que du cache, inutile ici. [recommandé, validé par délégation]
- **D-04 Valeurs initiales :** EVENTS en `random` (garde le rendu actuel), nouvelles catégories en `random` aussi ; l'admin bascule en `manual` par un interrupteur explicite. Glisser-déposer en mode `random` : autorisé, l'ordre est enregistré, avec un rappel « l'ordre manuel s'applique quand le mode Manuel est actif ». [recommandé, validé par délégation]
- **D-05 EVENTS = catégorie par défaut protégée :** colonnes `is_default boolean NOT NULL DEFAULT false` (index unique partiel `WHERE is_default`) et `position int NOT NULL DEFAULT 0`. La migration réutilise une catégorie existante de slug `events` si elle existe, sinon insère `('EVENTS','events', is_default=true, position=0)`. Un trigger `BEFORE DELETE` refuse la suppression de la catégorie par défaut, et un trigger `BEFORE UPDATE` refuse le passage de `is_default` à false ou le changement de son slug. L'action serveur vérifie aussi en amont et renvoie un message clair (« La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée »). Pourquoi : double barrière (app + base) pour le critère de succès 1. [recommandé, validé par délégation]
- **D-06 Reprise des données existantes :** toutes les lignes de `portfolio_photos` sont liées à EVENTS, avec `sort_order` = rang selon `(sort_order ASC, created_at DESC)` actuel. Les albums avec `category_id IS NULL` sont rattachés à EVENTS. Rien n'est supprimé, `is_day` reste en base (retiré en phase 14). [recommandé, validé par délégation]
- **D-07 Slug stable :** le slug est calculé à la création (normalisation NFD + suppression des accents, puis `[^a-z0-9]+` → `-`) et **n'est plus recalculé au renommage** (aujourd'hui `updateCategory` le régénère, `src/app/admin/actions.ts:35`, ce qui casserait les URL `/portfolio/<slug>`). Un champ « slug » avancé reste modifiable avec un avertissement, sauf pour EVENTS (verrouillé `events`). Slug déjà pris : message d'erreur, pas de suffixe automatique. Pourquoi : URL indexables stables (PCAT-09). [recommandé, validé par délégation]
- **D-08 Suppression d'une catégorie non par défaut :** les liaisons photos partent en cascade (les photos restent dans la bibliothèque et dans leurs autres catégories) ; les albums de cette catégorie sont réaffectés à EVENTS par l'action avant le `DELETE` ; la confirmation affiche les compteurs (« 12 photos détachées, 3 albums déplacés vers EVENTS »). [recommandé, validé par délégation]
- **D-09 Structure de l'admin portfolio :** `/admin/portfolio` devient un hub : cartes des catégories (nom, nombre de photos, vignette, mode d'ordre, ordre des catégories par flèches haut/bas = `position`, EVENTS toujours en premier), formulaire « Nouvelle catégorie » (même action `createCategory`), et une section « Bibliothèque » (toutes les photos, upload, sélection multiple → « Ajouter à… / Retirer de… » une catégorie, filtre « Sans catégorie »). `/admin/portfolio/[id]` (par **id**, pas par slug, pour rester stable) : photos de la catégorie, glisser-déposer, interrupteur Manuel/Aléatoire, upload direct dans la catégorie, « Ajouter depuis la bibliothèque », « Retirer de la catégorie » (la suppression définitive d'une photo ne se fait que depuis la bibliothèque). `/admin/categories` reste la page CRUD partagée (albums + portfolio), liée depuis le hub. [recommandé, validé par délégation]
- **D-10 Nouvelle photo uploadée depuis une page catégorie :** créée dans `portfolio_photos` puis liée à cette catégorie **en tête** (`sort_order = min - 1`) ; depuis le hub sans catégorie choisie : liée à EVENTS en tête. Pourquoi : une photo sans catégorie n'est visible nulle part, et le client veut voir le récent en premier (même logique qu'ALB-05). [recommandé, validé par délégation]
- **D-11 Retrait jour/nuit côté public (DN-01), périmètre complet :** suppression de `PortfolioThemeToggle`, `DayNightToggle`, `WelcomeModal` + `WelcomeModalLoader` (modale vidéo JOUR/NUIT de première visite), `VideoTransitionOverlay` (code mort), `ThemeProvider`, `src/lib/theme.ts`, `src/store/dayNightStore.ts`, `src/hooks/useDayNight.ts`, `dayNightBroadcastChannel`, script inline + 2 `preload` vidéo de `layout.tsx`, fichiers `public/transitions/*.mp4`, blocs `.day` de `globals.css`. Les pages newsletter et livraison perdent aussi leur bascule clair/sombre (`ThemeToggle`, `ThemeRoot` `dlp-day`, `.day .nlp`) : le site devient sombre partout. Pourquoi : le client demande « supprimer entièrement le jour/nuit », et un thème clair orphelin sur 2 pages serait incohérent. [recommandé, validé par délégation]
- **D-12 Patchs intermédiaires publics (pour que la phase 11 soit vérifiable seule) :** `PortfolioGrid` lit les photos liées à EVENTS (via la liaison), mélangées, sans filtre `is_day` ; `PortfolioHeading` n'affiche plus que le titre ; `AlbumsDragTrack` affiche **une seule rangée** de tous les albums, sans libellés JOUR/NUIT. Ces fichiers sont ensuite réécrits par les phases 12 et 13. [recommandé, validé par délégation]
- **D-13 Retrait jour/nuit côté admin (DN-02) :** suppression de `DayNightToggleBadge`, des boutons groupés JOUR/NUIT/NON TAGUÉ de `PortfolioAdminGrid`, des badges hérités/explicites de `DraggablePhotoGrid` (photos d'album), de la ligne « MODE JOUR/NUIT » du formulaire d'album, des badges de `AlbumSortableList`, des actions `updatePortfolioPhotoDay`, `bulkUpdatePortfolioPhotoDay`, `updateAlbumPhotoDay` et du champ `is_day` de `updateAlbum`. La répartition jour/nuit des stats reste jusqu'à la phase 14 (STAT-01). [recommandé, validé par délégation]
- **D-14 Nom des catégories :** un seul champ `name`, affiché en majuscules dans l'UI publique, sans traduction EN (libellés de type nom propre : EVENTS, DJS, CORPORATE). [recommandé, validé par délégation]
- **D-15 RLS de la liaison :** lecture publique (`SELECT USING (true)`, comme `portfolio_photos`), écriture `FOR ALL TO authenticated USING/WITH CHECK (public.is_portfolio_admin())`. Dépend de la migration `20261107000006_portfolio_admin_rls.sql` (fonction `is_portfolio_admin()`) : la migration v1.2 échoue proprement si la fonction est absente (vérification en tête). [recommandé, validé par délégation]
- **D-16 Module partagé `src/lib/categories.ts`** (créé ici, consommé par 12, 13, 14, 16) : types et requêtes `listCategories()`, `getDefaultCategory()`, `getCategoryBySlug()`, `getPortfolioPhotos(categoryId, order)`, `slugify()`. Contrat C1, voir plus bas. [recommandé, validé par délégation]

## Références canoniques (à lire avant de planifier)
- `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md` (phase 11), `.planning/STATE.md` (Todos : liaison photo ↔ catégorie)
- `supabase/schema.sql` (tables `categories`, `albums`, `portfolio_photos`), `supabase/migrations/20261107000006_portfolio_admin_rls.sql`
- `src/app/admin/actions.ts`, `src/app/admin/portfolio/page.tsx`, `src/app/admin/portfolio/_components/PortfolioAdminGrid.tsx`, `src/app/admin/categories/page.tsx`, `src/app/admin/_components/DraggablePhotoGrid.tsx` (motif glisser-déposer à réutiliser), `src/app/admin/albums/_components/AlbumSortableList.tsx`
- `.planning/phases/06-demande-telechargement/06-CONTEXT.md` (conventions : CSS co-localisé, copies hors `i18n.ts`)

## Contexte du code : tous les usages jour/nuit (file:line)

### Base et types
- `src/lib/db.types.ts:20` (`Album.is_day`), `:38` (`AlbumPhoto.is_day`), `:49` (`PortfolioPhoto.is_day`) : conservés jusqu'à la phase 14
- `supabase/schema.sql:25,34,46,58` (colonnes `is_day`), `:176` (`events.is_day`), `:216,220` (`events_daily.is_day` + clé unique), `:326-329` (`purge_old_events`)
- `supabase/migrations/20240626000001..07` (ajout, index, backfill `is_day`)
- `supabase/migrations/20261107000001_v11_email_downloads.sql:55,95,99,205-208` ; `20261107000002_v11_kpi_views.sql:69,74,199-200` ; `20261107000004_v11_audit_batch2.sql:77-90,115-116` (KPI `dn_day`/`dn_night`) : phase 14

### Public (phase 11 retire)
- `src/app/portfolio/PortfolioThemeToggle.tsx:1-30` (fichier entier) ; `src/app/portfolio/PortfolioHeading.tsx:4,27`
- `src/app/portfolio/PortfolioGrid.tsx:8,90,96-119` (`useDayNight`, filtre `is_day.is.null,is_day.eq.*`, fondu 300 ms)
- `src/components/DayNightToggle.tsx` (entier) ; `src/hooks/useDayNight.ts` ; `src/store/dayNightStore.ts` ; `src/lib/broadcastChannel.ts:89` ; `src/lib/theme.ts`
- `src/components/ThemeProvider.tsx` (entier) + `src/app/layout.tsx:5,110-126,129,133` (script inline `day-night-storage`, preload `/transitions/*.mp4`, wrapper)
- `src/components/WelcomeModal.tsx:4,11,72-80,88-89` + `src/components/WelcomeModalLoader.tsx` + `src/app/portfolio/page.tsx:4,9`
- `src/components/VideoTransitionOverlay.tsx` (plus importé nulle part, à supprimer) ; `public/transitions/day-to-night.mp4`, `night-to-day.mp4`
- `src/app/page.tsx:11,31,222` (dégradé du hero selon `mode` → garder la variante nuit)
- `src/app/albums/AlbumsDragTrack.tsx:47-59,325-326` (split `is_day`, libellés NUIT/JOUR) : patch intermédiaire D-12, réécrit en phase 13
- `src/app/newsletter/_components/ThemeToggle.tsx:4,8` + `Shell.tsx:3,16` + `src/app/newsletter/copy.ts:13,79` + `src/app/newsletter/newsletter.css:1,21`
- `src/app/telechargement/[token]/ThemeRoot.tsx:5-33` (+ `Shell.tsx:3,21,44`, `error.tsx:5,13,31`) + `telechargement.css:51` (`.dlp.dlp-day`)
- `src/app/globals.css:45-62` et `:222-235` (blocs `.day`)
- `src/lib/i18n.ts:223-226` (FR `toggleToNight/toggleToDay/switchToDay/switchToNight`) et `:447-450` (EN) ; `empty` (`:229` FR, `:453` EN, « dans ce mode ») à reformuler

### Admin (phase 11 retire)
- `src/app/admin/actions.ts:88-89,97` (`updateAlbum` lit `is_day`), `:230-258` (`updatePortfolioPhotoDay`, `bulkUpdatePortfolioPhotoDay`, `updateAlbumPhotoDay`)
- `src/app/admin/albums/[id]/page.tsx:102-118` (ligne « MODE JOUR/NUIT », radios `is_day`), `:144` (`albumIsDay`)
- `src/app/admin/albums/_components/AlbumSortableList.tsx:130-142` (badges)
- `src/app/admin/_components/DayNightToggleBadge.tsx` (entier) ; `src/app/admin/_components/DraggablePhotoGrid.tsx:12-20,32,81-87,188-192`
- `src/app/admin/portfolio/_components/PortfolioAdminGrid.tsx:6-7,37-48,81-91,136,193-195`

### Restent pour la phase 14 (DN-03, STAT-01)
- `src/app/api/track/route.ts:61-74,116` ; `src/lib/server/events.ts:14` ; `src/lib/server/stats.ts:20` ; `src/app/admin/stats/StatsView.tsx:159-160,270-277` ; `src/app/admin/stats/stats.css:2` (`--c-day`, `--c-night`)

### Autres points touchés
- `src/app/admin/actions.ts:21-47` (CRUD catégories : slug, protection EVENTS, réaffectation des albums), `:197-226` (photos portfolio : liaison à la création)
- `src/app/admin/portfolio/page.tsx:9-13` (requête à remplacer par le hub)
- `src/app/admin/albums/new/page.tsx:31` et `src/app/admin/albums/[id]/page.tsx:74` : `<select category_id>` sans option vide, EVENTS présélectionnée

## Modèle de données (esquisse) : `supabase/migrations/20261207000001_v12_categories_portfolio.sql`
1. Garde : `is_portfolio_admin()` doit exister, sinon `RAISE EXCEPTION`.
2. `ALTER TABLE categories ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false, position int NOT NULL DEFAULT 0, portfolio_order text NOT NULL DEFAULT 'random' CHECK (portfolio_order IN ('manual','random'))` ; `CREATE UNIQUE INDEX categories_one_default ON categories (is_default) WHERE is_default`.
3. Seed / reprise d'EVENTS (D-05), `position` des autres catégories = rang alphabétique + 1.
4. `CREATE TABLE portfolio_photo_categories (...)` (D-02) + RLS (D-15).
5. Backfill liaison depuis `portfolio_photos` (D-06) ; `UPDATE albums SET category_id = <events> WHERE category_id IS NULL`.
6. Triggers de protection (D-05).
7. Bloc ROLLBACK commenté (comme 20261107000006). Migration non appliquée automatiquement : application en prod = action humaine (`.planning/DEPLOY-CHECKLIST-v1.2.md`).

## Contrats exposés aux autres phases
- **C1 (→ 12, 13, 14, 16)** : colonnes `categories.is_default/position/portfolio_order`, table `portfolio_photo_categories`, module `src/lib/categories.ts` (D-16). Ordre canonique des catégories : `is_default DESC, position ASC, name ASC`.
- **C4 (→ 16)** : la page `/admin/portfolio/[id]` réserve une section vide « Transition » en bas de page (un composant placeholder `CategoryTransitionSlot` qui ne rend rien) que la phase 16 remplira.

## Propriété des fichiers partagés (v1.2, identique dans chaque CONTEXT)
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

## Reporté (hors phase 11)
- Traduction EN des noms de catégories (D-14).
- Redirection automatique ancien slug → nouveau slug après édition manuelle du slug.
- Description SEO personnalisée par catégorie (gabarit en phase 12).
- Suppression physique des colonnes `is_day` : phase 14.
