# Phase 13 : Albums par catégorie, Context

**Discuss :** 2026-12-07, décisions prises par délégation. Questions ouvertes : `.planning/phases/V12-OPEN-QUESTIONS.md`.
**Vague de build :** 2 (en parallèle avec la phase 12). Dépend de la phase 11 (C1, albums sans catégorie déjà rattachés à EVENTS).

## Objectif de la phase
Le visiteur découvre les albums rangés par catégorie dans des roues plus vivantes (une roue par catégorie, nom en haut à gauche, effet de défilement visible, roue agrandie au survol ou au centre de l'écran sur mobile) ; l'admin retrouve ses albums récents en haut de la liste.

## Exigences
ALB-01, ALB-02, ALB-03, ALB-04, ALB-05.

## Décisions

- **D-01 Une roue par catégorie ayant au moins 1 album visible**, empilées verticalement dans l'ordre canonique C1 (EVENTS d'abord, puis `position`). Catégorie sans album visible : pas de roue (ALB-01). Aucun album du tout : état vide centré. Les filtres de catégorie internes aux rangées (`AlbumsDragTrack.tsx:209-245`) disparaissent : la roue *est* la catégorie. [recommandé, validé par délégation]
- **D-02 Mise en page :** la page n'est plus verrouillée à `100vh` (`AlbumsDragTrack.tsx:324`) : elle défile verticalement. Hauteur d'une roue : `clamp(300px, 46vh, 520px)` sur desktop, `clamp(260px, 42vh, 420px)` sur mobile ; avec 2 catégories, l'écran desktop montre les 2 roues comme aujourd'hui. [recommandé, validé par délégation]
- **D-03 Nom de catégorie en haut à gauche** de chaque roue, bien visible : Cormorant italique, `clamp(1.4rem, 3vw, 2.4rem)`, majuscules, couleur `var(--text)`, + compteur discret « 12 albums ». C'est un `<h2>` (structure de titres correcte), la page garde un `<h1>` masqué visuellement « Albums ». [recommandé, validé par délégation]
- **D-04 Ordre des albums dans une roue :** `sort_order DESC, created_at DESC` (ordre réglé en admin, nouveaux en tête grâce à D-09). [recommandé, validé par délégation]
- **D-05 Effet de défilement visible (ALB-03) :** image zoomée de base (`scale(1.3)`, donc 15 % de marge de chaque côté), parallaxe horizontale de ±15 % liée à la position de la piste (au lieu de `nextPercentage * 0.25` sur une image non zoomée, invisible aujourd'hui : `:100-105`, `:124-131`), léger zoom supplémentaire (jusqu'à 1,38) pendant le mouvement, piste 1,5× plus réactive au glisser (`:86-90`), inertie après relâchement (reprendre la physique de `src/components/DragTrack.tsx` : friction 0,88). [recommandé, validé par délégation]
- **D-06 Entrées :** pointer events attachés à chaque roue (fin des handlers globaux `window.onmousedown/ontouchstart/...`, `:108-113`, qui écrasent ceux des autres pages), molette/trackpad **horizontaux** (`deltaX`, et `Shift`+molette) déplacent la roue ; la molette verticale fait défiler la page (sinon la page à plusieurs roues serait piégée) ; `touch-action: pan-y` pour laisser le défilement vertical natif sur mobile ; flèches gauche/droite quand une carte de la roue a le focus. [recommandé, validé par délégation]
- **D-07 Agrandissement (ALB-04) :** desktop : survol d'une roue → la hauteur des cartes passe de 100 % à 115 % (transition 400 ms, `cubic-bezier(0.22,1,0.36,1)`), les autres roues ne bougent pas ; mobile (pointeur grossier) : un `IntersectionObserver` avec `rootMargin: '-40% 0px -40% 0px'` marque **une seule** roue « active » (celle au centre) qui reçoit le même agrandissement. Focus clavier dans une roue = même état. [recommandé, validé par délégation]
- **D-08 `prefers-reduced-motion` :** pas de parallaxe, pas de zoom animé, pas d'inertie ; agrandissement instantané ; le glisser reste possible. [recommandé, validé par délégation]
- **D-09 Admin, albums récents en haut (ALB-05) :** `createAlbum` donne `sort_order = max(sort_order) + 1` (aujourd'hui `DEFAULT 0` ⇒ le nouvel album tombe en bas, `src/app/admin/actions.ts:51-75` + liste triée `sort_order DESC` `src/app/admin/albums/page.tsx:13-14`). Le glisser-déposer manuel reste. Ajout d'un bouton « Trier par date (récents en haut) » qui réécrit `sort_order` selon `created_at DESC`, avec confirmation. L'ordre manuel existant n'est pas modifié par la migration. Pourquoi : satisfait la demande sans détruire un ordre peut-être déjà soigné. [recommandé, validé par délégation]
- **D-10 Liste admin :** l'étiquette de catégorie remplace les badges jour/nuit retirés en phase 11 (`AlbumSortableList.tsx:130-142`) ; filtre par catégorie au-dessus de la liste (le glisser-déposer n'est actif qu'en vue « Toutes », pour garder un `sort_order` global cohérent). [recommandé, validé par délégation]
- **D-11 Catégorie obligatoire pour un album :** les formulaires `new` et `[id]` n'ont plus d'option vide, EVENTS présélectionnée (fait en phase 11) ; `createAlbum`/`updateAlbum` retombent sur EVENTS si la valeur est vide ou inconnue. [recommandé, validé par délégation]
- **D-12 Albums privés :** comportement inchangé : la lecture anon (RLS `albums_public_read`) ne renvoie que les albums publics ; le cadenas ne s'affiche que pour une session admin. [recommandé, validé par délégation]
- **D-13 Chargement :** la page `/albums` devient un Server Component qui lit les albums + catégories et passe les données aux roues (fin du « CHARGEMENT… » client, `:315-321`). [recommandé, validé par délégation]

## Références canoniques
- `.planning/phases/11-categories-portfolio/11-CONTEXT.md` (C1, D-06, D-12)
- `src/app/albums/AlbumsDragTrack.tsx` (entier), `src/app/albums/page.tsx`
- `src/components/DragTrack.tsx:55-60` (constantes d'inertie à réutiliser)
- `src/app/admin/albums/page.tsx`, `src/app/admin/albums/_components/AlbumSortableList.tsx`, `src/app/admin/actions.ts:51-135`

## Contexte du code
- `src/app/albums/AlbumsDragTrack.tsx:12-329` : réécrit (roue générique `CategoryWheel` × N) ; supprime `nightTrackRef/dayTrackRef`, `nightCat/dayCat`, `is_day` (`:47-49`), libellés `'NUIT'/'JOUR'` (`:325-326`), texte en dur « Aucun album disponible » / « CHARGEMENT… » (à mettre dans `i18n.ts` namespace `albums`)
- `src/app/albums/page.tsx:1-4` : Server Component (D-13)
- `src/app/admin/actions.ts:51-75` (`createAlbum` : `sort_order`), `:122-135` (`reorderAlbums`, inchangé), nouvelle action `sortAlbumsByDate`
- `src/app/admin/albums/_components/AlbumSortableList.tsx:130-143` (étiquette catégorie, filtre)
- Nouveaux fichiers : `src/app/albums/CategoryWheel.tsx`, `src/app/albums/albums.css`

## Modèle de données
Aucune migration requise (catégorie des albums déjà en place, rattachement des albums orphelins fait par `20261207000001`). Réserve partagée avec 12 : `20261207000006`.

## Contrats
- Consomme **C1**.
- N'expose rien aux phases suivantes. Ne touche pas `globals.css` (CSS dans `albums.css`).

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
- Défilement infini en boucle dans une roue (pas demandé).
- Ordre des albums propre à chaque catégorie (le `sort_order` reste global, la vue filtrée l'utilise).
