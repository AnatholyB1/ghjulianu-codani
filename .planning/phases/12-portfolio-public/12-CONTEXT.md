# Phase 12 : Portfolio public par catégorie, Context

**Discuss :** 2026-12-07, décisions prises par délégation. Questions ouvertes : `.planning/phases/V12-OPEN-QUESTIONS.md`.
**Vague de build :** 2 (en parallèle avec la phase 13). Dépend de la phase 11 (contrat C1).

## Objectif de la phase
Le visiteur parcourt le portfolio catégorie par catégorie, EVENTS par défaut sur `/portfolio`, avec des URL propres et indexables, un sélecteur « PORTFOLIO | [ EVENTS ▾ ] » et sans l'ancienne animation.

## Exigences
PCAT-02, PCAT-03, PCAT-04, PCAT-05, PCAT-09.

## Décisions

- **D-01 Routage :** `src/app/portfolio/page.tsx` = catégorie par défaut (EVENTS) ; `src/app/portfolio/[slug]/page.tsx` = autres catégories. `/portfolio/events` (slug de la catégorie par défaut) → `permanentRedirect('/portfolio')` (308). Slug inconnu → `notFound()` (404). Pourquoi : une seule URL canonique par contenu ; le client garde `ghjulianu-codani.com/portfolio`. [recommandé, validé par délégation]
- **D-02 Rendu serveur :** les deux pages sont des Server Components qui lisent catégories + photos via `src/lib/categories.ts` (C1) et passent les photos à un composant client (grille + lightbox). Mode `random` : mélange côté serveur à chaque requête (rendu dynamique) ; mode `manual` : `sort_order ASC`. Pourquoi : SEO (HTML complet au premier octet), pas de décalage d'hydratation, fin du fetch client + fondu actuel (`PortfolioGrid.tsx:96-119`). [recommandé, validé par délégation]
- **D-03 Layout partagé `src/app/portfolio/layout.tsx`** (client wrapper léger) qui persiste entre `/portfolio` et `/portfolio/[slug]` : contient le titre et le sélecteur, pour que la phase 16 puisse y jouer la transition sans démontage (contrat C3). [recommandé, validé par délégation]
- **D-04 Sélecteur = bouton de divulgation + liste de liens** (pas de `<select>` natif, pas de `role="listbox"`). Rendu : `PORTFOLIO | [ EVENTS ▾ ]` où la boîte est un `<button aria-expanded aria-controls>` qui ouvre une liste de `<a href="/portfolio/<slug>">` (catégorie courante marquée `aria-current="page"`). Clavier : Entrée/Espace ouvre, Échap ferme et rend le focus au bouton, flèches haut/bas entre les liens, Tab sort et ferme ; clic extérieur ferme. Les liens sont présents dans le DOM même fermés (masqués), donc crawlables et fonctionnels sans JS via un `<noscript>` de repli qui affiche la liste. Pourquoi : chaque option est une vraie navigation (URL distinctes), le `<select>` natif ne se stylise pas en « boîte » et naviguer sur `change` est un anti-pattern d'accessibilité ; le listbox ARIA est inadapté à de la navigation. [recommandé, validé par délégation]
- **D-05 Contenu du sélecteur :** catégories ayant au moins 1 photo, dans l'ordre canonique C1 (EVENTS d'abord). Une seule catégorie avec photos : la boîte s'affiche quand même mais sans flèche ni menu (pas de faux contrôle). Noms en majuscules. [recommandé, validé par délégation]
- **D-06 Texte d'aide (FR/EN, namespace `portfolio` de `i18n.ts`) :** FR « Cliquez sur la catégorie pour changer de portfolio. » / EN « Click the category to switch portfolio. », placé sous la ligne du sélecteur, taille lisible (≥ 0,8 rem, contraste AA). Formulation finale ajustable au mockup (vague 0b). [recommandé, validé par délégation]
- **D-07 Catégorie existante mais vide en accès direct :** page rendue avec un état vide (« Aucune photo dans cette catégorie pour l'instant »), `robots: { index: false }`, absente du sélecteur et du sitemap. Pas de 404, pour que l'admin puisse prévisualiser. [recommandé, validé par délégation]
- **D-08 « L'animation actuelle » (PCAT-05)** = la modale vidéo JOUR/NUIT de première visite et les vidéos de transition jour/nuit (retirées en phase 11, D-11) + le fondu de 300 ms au changement de mode (`PortfolioGrid.tsx:94-132`), supprimé ici avec la réécriture. L'apparition discrète des photos au défilement (`PhotoCard`, `:33-58`) est **conservée** mais respecte `prefers-reduced-motion` ; elle est montrée au mockup et retirable sans coût si le client la considère comme « l'animation ». [recommandé, validé par délégation]
- **D-09 Métadonnées SEO (`generateMetadata`)** : `/portfolio` : titre « Portfolio », description existante du site ; `/portfolio/<slug>` : titre « Portfolio <Nom> », description « Portfolio <Nom> de Ghjulianu Codani, photographe à Paris. » ; `alternates.canonical` = URL propre (jamais `/portfolio/events`) ; Open Graph avec la première photo de la catégorie. Pas de hreflang (la langue est un choix client en localStorage, pas d'URL par langue). [recommandé, validé par délégation]
- **D-10 Sitemap :** `src/app/sitemap.ts` devient async et ajoute `/portfolio/<slug>` pour chaque catégorie non par défaut ayant au moins 1 photo (client Supabase anon côté serveur). En cas d'erreur de lecture : sitemap statique actuel, sans planter. [recommandé, validé par délégation]
- **D-11 Mesure d'audience :** le conteneur de la grille porte `data-track-category="<slug>"` (contrat C2), consommé par la phase 14. La phase 12 ne modifie ni `ViewBeacon` ni `/api/track`. [recommandé, validé par délégation]
- **D-12 Navigation entre catégories :** passe par une fonction unique `navigateToCategory(slug)` dans `src/app/portfolio/categoryNav.ts` (aujourd'hui `router.push` + gestion du focus vers le titre) ; le sélecteur l'appelle sur clic (les liens gardent leur `href` pour le clic milieu / sans JS). Contrat C3 : la phase 16 enveloppe cette fonction pour jouer la transition. [recommandé, validé par délégation]
- **D-13 Annonce accessible :** au changement de catégorie, le focus va au `<h1>` et une région `aria-live="polite"` annonce « <Nom> : N photos ». [recommandé, validé par délégation]

## Références canoniques
- `.planning/phases/11-categories-portfolio/11-CONTEXT.md` (C1, D-03, D-11, D-12)
- `src/app/portfolio/page.tsx`, `PortfolioGrid.tsx`, `PortfolioHeading.tsx`
- `src/components/Lightbox.tsx` (props `photos`, `showCart={false}`)
- `src/app/sitemap.ts`, `src/app/layout.tsx:32-102` (métadonnées globales, `metadataBase`)
- `src/lib/i18n.ts:220-230` (FR) et `:444-454` (EN) : namespace `portfolio`

## Contexte du code
- `src/app/portfolio/page.tsx:1-19` : réécrit (Server Component, plus de `WelcomeModalLoader`, plus de `ScrollReveal` autour d'un titre client)
- `src/app/portfolio/PortfolioGrid.tsx:89-183` : devient un composant client « présentation seule » (props `photos`), suppression du fetch Supabase client et du fondu `fading`
- `src/app/portfolio/PortfolioHeading.tsx:6-31` : remplacé par titre + sélecteur dans `layout.tsx`
- `src/app/sitemap.ts:8-26` : ajout des routes catégories (D-10)
- Nouveaux fichiers : `src/app/portfolio/layout.tsx`, `src/app/portfolio/[slug]/page.tsx`, `src/app/portfolio/CategorySelector.tsx`, `src/app/portfolio/categoryNav.ts`, `src/app/portfolio/portfolio.css`

## Modèle de données
Aucune migration (lecture seule de C1). Numéro de réserve `20261207000006` si un index s'avère nécessaire (partagé avec la phase 13, premier qui l'utilise le prend, le second passe à `…000007`).

## Contrats
- Consomme **C1** (phase 11).
- Expose **C2** (`data-track-category`, → 14) et **C3** (`layout.tsx` persistant + `navigateToCategory`, → 16).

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
- Description SEO saisie par catégorie (gabarit pour l'instant).
- URL par langue / hreflang (le site n'a pas d'URL localisées).
- Pagination ou chargement progressif (inutile à ~60 photos).
