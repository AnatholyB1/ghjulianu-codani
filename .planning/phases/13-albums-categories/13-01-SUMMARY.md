# Phase 13 / Plan 01 : Summary (albums par catégorie)

Branche `phase/13-albums-categories`. Exigences ALB-01..05 implémentées selon `13-CONTEXT.md` et `design/13-DESIGN-CONTRACT.md`. Aucune migration.

## Livré
- `/albums` : Server Component (`page.tsx`) -> `AlbumsWheels` (client, observer mobile) -> `CategoryWheel` x N. Ordre catégories = C1 (`listCategories`), albums `sort_order DESC, created_at DESC`. Catégorie sans album visible : pas de roue ; aucun album : état vide centré (FR/EN). Album sans catégorie ou catégorie inconnue : rangé dans EVENTS. Erreur Supabase sur les albums : l'erreur remonte (500 / error boundary), jamais une page vide silencieuse.
- Effet (ALB-03) : constantes dans `src/app/albums/effect.ts` (zoom 1,30, ±15 %, boost 0,08, roue x1,15, gain glisser 1,5, friction 0,88) ; pour monter à 1,5 / ±25 % : `IMAGE_ZOOM` et `IMAGE_SHIFT_PCT`. Début de piste aligné sur la gouttière.
- Entrées (D-06) : pointer events par roue, molette horizontale / Shift+molette, flèches (focus dans la roue), `touch-action: pan-y`. Plus aucun handler global `window.on*`.
- Agrandissement (ALB-04) : `scale` CSS de la piste (propriété `scale` individuelle : seul l'agrandissement est transitionné, jamais le déplacement) ; hover/focus-within en pointeur fin ; sur écran tactile un seul `.is-active` (IntersectionObserver `-40% 0 -40% 0`, plus proche du centre).
- Admin (ALB-05) : `createAlbum` -> `sort_order = max + 1` ; `createAlbum` et `updateAlbum` retombent sur EVENTS si catégorie vide/inconnue (D-11) ; `sortAlbumsByDate` (confirmation inline `alertdialog`, focus sur Annuler) ; puce catégorie à la place des badges jour/nuit ; filtre par catégorie (glisser désactivé hors vue « Toutes ») ; états vide / succès / erreur ; texte >= 14 px, cibles 44 px.
- i18n `albums` FR+EN (clés h1, countOne/Many, region, help, empty, emptySub, emptyCta, private) ; clés `all`, `drag` supprimées.

## Décisions de conception appliquées (V12-OPEN-QUESTIONS)
- Zoom 1,30 / ±15 % en constantes ; début de piste = gouttière.
- Glisser-déposer clavier admin : il n'y a pas de bibliothèque (HTML5 DnD natif). Ajout minimal sans refonte : poignée `<button>` avec flèches haut/bas + annonce `aria-live`. Si on juge que cela dépasse « la lib le supporte », c'est un ajout isolé dans `AlbumSortableList.tsx` (`onHandleKey`) à retirer.

## Écarts vs contrat
1. Le bouton « Trier par date » est dans la barre sous l'en-tête (avec les filtres), pas dans l'en-tête de page à côté de « + Nouvel album » : il dépend de l'état client de la liste.
2. Pas de `error.tsx` global dans le dépôt (le contrat le supposait) : on laisse la page d'erreur par défaut de Next.
3. `--navbar-h` vaut 64 px dans cette branche (phase 14 pas encore mergée) : A5 mesuré 64 + 418 + 418 = 900 ; la formule suit `--navbar-h`, donc 88 px sera pris en compte tel quel.
4. Les tokens `--muted-aa`, `--focus`, `--ease-out`, `--dur-hover` sont définis dans `.albums` (`albums.css`) : `globals.css` non touché, et `--focus` y vaut `#E8E4DC` comme au contrat.

## Vérification (reproductible, navigateur réel)
`.planning/phases/13-albums-categories/verify/` : `mock-supabase.mjs` (PostgREST + GoTrue en mémoire, aucune base réelle) + `verify.mjs` (Playwright chromium headless, 1440x900 et 390x844). Commandes en tête de `verify.mjs`. Résultat sur build de production (`next build` + `next start -p 3106`) : **75/75**. Captures dans `verify/shots/`, comparées à `design/shots/`.
Contrôles du contrat couverts : A1, A2, A3 (admin), A5, A6, A7, A8, A9, A10, A11, A12, A13 (A4 contraste non rejoué ; voir ci-dessous). Chemins d'échec : catégorie vide, album sans catégorie / catégorie inconnue, aucun album (FR+EN), erreur Supabase (500), prefers-reduced-motion (transition ~0, agrandissement instantané, pas de parallaxe, pas d'inertie, glisser conservé), inertie en mouvement normal, annulation du tri sans écriture.

## Non prouvé
- Contraste du titre de carte sur photos claires réelles (non mesuré) ; contraste AA du texte (A4) non rejoué par script.
- Rendu avec les vraies données/photos Supabase (le mock réutilise 6 photos du dépôt) ; RLS (albums privés masqués pour anon, D-12) non exercée : seule l'icône cadenas + `aria-label` est vérifiée.
- Geste tactile réel (le mobile est émulé par Playwright : pointer events, pas un doigt) ; Safari/Firefox.
- Server actions admin testées contre le mock (corps des requêtes d'écriture vérifiés), pas contre Postgres : `sortAlbumsByDate` fait N `UPDATE` parallèles comme `reorderAlbums` (pas transactionnel).
