# Phase 12 — Design contract : portfolio public par catégorie

Source : `12-CONTEXT.md` (D-01..D-13), `11-CONTEXT.md` (C1), `V12-OPEN-QUESTIONS.md`. Maquettes : `design/` (voir `design/MOCKUPS.md`). Aucun code applicatif.
Identité conservée : thème **nuit uniquement** (le bloc `.day` disparaît), Cormorant Garamond italique pour le titre, Space Grotesk en capitales espacées pour les contrôles, accent or `#c8a97e`, grille en colonnes existante.

## 1. Anatomie de la page (de haut en bas)
1. Navbar (inchangée, propriété phase 14).
2. `section.ph-head` (dans `portfolio/layout.tsx`, persiste entre `/portfolio` et `/portfolio/[slug]`, C3) :
   - label `PHOTOGRAPHIE` (14 px, `--muted-aa`, interlettrage 0,22 em) ;
   - ligne : `<h1>` « Portfolio » (italique, `clamp(2.5rem,7vw,5.5rem)`) + filet vertical 1 px + **sélecteur** (D-04) ;
   - texte d'aide (D-06) 14 px sous la ligne.
3. Région `aria-live="polite"` (masquée visuellement) : « DJS : 7 photos ».
4. Grille `data-track-category="<slug>"` (C2) ou état vide / 404.
5. Footer (inchangé).
Padding horizontal : `clamp(1.5rem,5vw,5rem)` pour l'en-tête, `clamp(1rem,3vw,3rem)` pour la grille (valeurs actuelles).

## 2. Tokens (fichier `design/tokens.css`, copiés de `globals.css` + ajouts NEW)
| Token | Valeur | Usage |
|---|---|---|
| `--bg` `--text` `--accent` `--accent-text` | `#080808` `#E8E4DC` `#c8a97e` `#c8a97e` | existants |
| `--muted` | `#7a7a74` (4,1:1, **interdit** pour du texte < 24 px) | existant |
| `--muted-aa` NEW | `#9b9b94` (≈ 7:1 sur `--bg`) | label, texte d'aide, textes d'état |
| `--edge` NEW | `#6e6e69` (≥ 3:1) | bordures de contrôle, filet |
| `--panel` NEW | `#0f0f0f` | liste déroulante (même valeur que CartDrawer) |
| `--focus` NEW | `#c8a97e` | anneau 2 px, offset 3 px |
| `--ease-out` | `cubic-bezier(0.22,1,0.36,1)` | existant (PhotoCard) |
| `--dur-2` NEW | `200ms` | ouverture/fermeture du menu |
Échelle d'espacement 4 pt (`--s1..--s8`), `--tap: 44px`.
Plancher typographique : **14 px** pour tout texte nouveau. Le texte du Navbar/Footer (< 14 px, existant) n'est pas dans le périmètre (phase 14).

## 3. Composants et comportement
### 3.1 Sélecteur `PORTFOLIO | [ EVENTS ▾ ]` (D-04, D-05)
- Rendu : `<button class="cs-btn" aria-expanded aria-controls="cs-list" aria-describedby="cs-help">` ; nom accessible = « Catégorie : EVENTS » (préfixe `sr-only`, le texte visible est contenu dans le nom). Hauteur 52 px, largeur min 12 rem, bordure 1 px `--accent`, texte `--accent-text` 16 px/500, majuscules, interlettrage 0,16 em, chevron SVG 14 px.
- Liste : `<ul id="cs-list" aria-label="Catégories du portfolio">` de `<a href="/portfolio/<slug>">` (EVENTS → `/portfolio`), items 48 px, `aria-current="page"` sur la catégorie courante (barre or 3 px à gauche + fond `rgba(200,169,126,.08)`). Pas de `role="listbox"`.
- Fermé : la liste reste dans le DOM en `visibility:hidden` (crawlable, hors ordre de tabulation et hors arbre d'accessibilité). Ouvert : `visibility:visible`.
- Clavier : Entrée / Espace ouvre ; ↑ ↓ déplacent le focus entre les liens ; Échap ferme et rend le focus au bouton ; Tab sort et ferme ; clic extérieur ferme. Entrée sur un lien = navigation (via `navigateToCategory(slug)`, D-12 ; clic milieu / sans JS : `href`).
- Une seule catégorie avec photos (D-05) : boîte affichée en `<p>` (pas de bouton, pas de chevron, bordure `--edge`), pas de texte d'aide.
- Sans JavaScript (`<noscript>`) : la liste s'affiche en ligne sous le titre, chaque lien 44 px, la catégorie courante en `--accent`.
- Desktop (≥ 561 px) : boîte à droite du titre, liste en dessous alignée à gauche, `width:max-content`. Mobile (≤ 560 px) : titre puis boîte pleine largeur, liste pleine largeur, filet vertical masqué.
- Indice : au premier affichage, le chevron descend de 4 px une fois (600 ms, délai 900 ms). Aucun effet sous `prefers-reduced-motion`.
### 3.2 Texte d'aide (D-06)
Permanent (non masquable), 14 px, `--muted-aa`, largeur max 36 rem, sous la ligne du sélecteur. Pas de texte d'aide quand le sélecteur est inerte (une seule catégorie).
### 3.3 Grille
Colonnes CSS : `columns: 4 180px`, gouttière `clamp(10px,1.4vmin,20px)` (existant) ; **≤ 560 px : 2 colonnes**, gouttière 10 px, marges 16 px (écart assumé : l'existant donne 1 colonne à 390 px). Tuile = `<button>` plein cadre (cible ≥ 44 px), `aria-label` « Ouvrir la photo i sur N », image `alt` (de la base, sinon « <CATÉGORIE>, photo i »), survol : zoom 1,025 en 500 ms. Lightbox inchangée (`showCart={false}`).
### 3.4 Apparition au défilement (D-08)
Conservée à la demande : translateY 32 px + scale .97 → 0 / 1, 700 ms `--ease-out`, décalage `(i % 4) × 60 ms`. **Supprimée sous `prefers-reduced-motion`**. Retirable sans coût si le client la juge « animation ».

## 4. États (TOUS)
| # | Écran | Contenu | Maquette |
|---|---|---|---|
| S1 | Catégorie par défaut, sélecteur fermé | EVENTS + grille | `01-selector-closed` |
| S2 | Sélecteur ouvert + focus clavier sur un lien | 4 liens, courant marqué, 2e lien focalisé | `02-selector-open` |
| S3 | Autre catégorie | DJS + grille de 7 photos | `03-category-grid` |
| S4 | Catégorie existante mais vide (accès direct, D-07) | titre + sélecteur + « Aucune photo… » + lien `VOIR EVENTS` ; `noindex` | `04-category-empty` |
| S5 | Slug inconnu (404) | layout persistant, boîte « AUCUNE », 404 + lien `VOIR LE PORTFOLIO` | `05-not-found` |
| S6 | Une seule catégorie avec photos | boîte inerte sans chevron ni aide | `06-single-category` |
| S7 | Aucune photo nulle part | boîte inerte + « Le portfolio est en cours de préparation » | `07-portfolio-empty` |
| S8 | Sans JS | liste de liens en ligne | `08-no-js` |
Chaque écran existe en FR et EN (suffixe `-en`) et en 390 × 844 @2x et 1440 × 900. États de contrôle (spécifiés, non maquettés séparément) : survol bouton (fond `--accent`, texte `#080808`, 200 ms), survol item (fond `rgba(255,255,255,.06)`), `:focus-visible` (anneau 2 px `--focus`), chargement : aucun squelette (rendu serveur, D-02).
Le sélecteur de S4 liste les catégories avec photos : la catégorie vide n'y figure pas (le titre de la boîte affiche son nom).

## 5. Microcopy (namespace `portfolio` de `i18n.ts`, FR **et** EN dans le même commit)
| Clé | FR | EN |
|---|---|---|
| `label` | PHOTOGRAPHIE | PHOTOGRAPHY |
| `title` | Portfolio | Portfolio |
| `help` | Cliquez sur la catégorie pour changer de portfolio. | Click the category to switch portfolio. |
| `categoryLabel` (sr-only) | Catégorie : | Category: |
| `listLabel` | Catégories du portfolio | Portfolio categories |
| `loaded` (live) | `{NOM} : {n} photos` | `{NAME}: {n} photos` |
| `openPhoto` | Ouvrir la photo {i} sur {n} | Open photo {i} of {n} |
| `emptyCategory` | Aucune photo dans cette catégorie pour l'instant | No photos in this category yet |
| `emptyHint` | Revenez bientôt : de nouvelles photos arrivent régulièrement. | Check back soon: new photos are added regularly. |
| `backTo` | VOIR {NOM} | VIEW {NAME} |
| `notFoundTitle` | Catégorie introuvable | Category not found |
| `notFoundText` | Cette catégorie n'existe pas ou n'existe plus. Choisissez-en une dans la liste ci-dessus. | This category does not exist (any more). Pick one from the list above. |
| `notFoundBack` | VOIR LE PORTFOLIO | VIEW PORTFOLIO |
| `emptyAll` / `emptyAllHint` | Le portfolio est en cours de préparation / Les premières photos arrivent bientôt. | The portfolio is being prepared / The first photos are coming soon. |
Clés à retirer (déjà prévu phase 11) : `toggleToNight`, `toggleToDay`, `switchToDay`, `switchToNight`, `loading`, ancien `empty` (« dans ce mode »). Les noms de catégories ne sont pas traduits (D-14).

## 6. Points de rupture
| Largeur | Comportement |
|---|---|
| ≤ 560 px | titre au-dessus d'une boîte pleine largeur ; liste pleine largeur ; grille 2 colonnes |
| 561–1099 px | boîte à droite du titre (retour à la ligne si besoin) ; grille `4 / 180px` donc 2–4 colonnes selon la largeur |
| ≥ 1100 px | idem, 4 colonnes, apparition au défilement active |
Vérifiés : 390 et 1440 (script). Intermédiaires : voir check P12-A07.

## 7. Mouvement
| Élément | Durée | Courbe | Mouvement réduit |
|---|---|---|---|
| Ouverture/fermeture du menu | 200 ms (opacité + translateY −6 → 0 px) | `--ease-out` | instantané |
| Chevron (rotation 180°) | 200 ms | `--ease-out` | instantané |
| Survol bouton | 200 ms | `--ease-out` | instantané |
| Indice chevron (une fois) | 600 ms, délai 900 ms | `--ease-out` | supprimé |
| Apparition des tuiles | 700 ms + `(i%4)×60` ms | `--ease-out` | supprimée (opacité 1) |
| Zoom de survol | 500 ms | `--ease-out` | supprimé |
Plus aucun fondu à 300 ms au changement de catégorie, plus de modale vidéo, plus de bascule jour/nuit (PCAT-05, D-08). La transition à 3 photos est la phase 16 (branchée sur `navigateToCategory`).

## 8. Accessibilité
- `<h1>` unique « Portfolio » avec `tabindex="-1"` : reçoit le focus après navigation (D-13), anneau visible.
- Région `role="status" aria-live="polite" aria-atomic` annonce « DJS : 7 photos » après le changement.
- Bouton : `aria-expanded`, `aria-controls`, `aria-describedby` vers le texte d'aide.
- Contrastes : texte courant `#E8E4DC` / `--accent-text` / `--muted-aa` sur `#080808` ≥ 4,5:1 (mesuré par script). Bordures de contrôle ≥ 3:1.
- Cibles tactiles ≥ 44 × 44 px (boîte 52, items 48, tuiles, liens d'état 44).
- Ordre de tabulation : lien d'évitement, nav, bouton du sélecteur, (liens quand ouvert), tuiles.
- Les liens fermés ne sont pas tabulables (`visibility:hidden`) mais présents dans le HTML initial (SEO).

## 9. Contrôles d'acceptation mesurables
| ID | Contrôle | Méthode | Seuil |
|---|---|---|---|
| P12-A01 | Pas de défilement horizontal | `scrollWidth <= innerWidth` à 390 et 1440 | vrai pour les 8 écrans × 2 langues |
| P12-A02 | Texte nouveau ≥ 14 px | script `shoot.mjs` (hors Navbar/Footer) | 0 violation |
| P12-A03 | Cibles ≥ 44 px | idem, `a,button` visibles | 0 violation |
| P12-A04 | Contraste AA | idem (4,5 ; 3 pour ≥ 24 px) | 0 violation |
| P12-A05 | `/portfolio/events` | `curl -I` | 308 vers `/portfolio` |
| P12-A06 | Slug inconnu | `curl -I /portfolio/zzz` | 404 |
| P12-A07 | Largeurs 560, 561, 768, 1099, 1100 | captures | pas de chevauchement titre/boîte, pas de débordement |
| P12-A08 | Liste dans le HTML initial | `curl /portfolio` | N liens `a[href^="/portfolio"]` dans `#cs-list` |
| P12-A09 | Clavier | test Playwright : Entrée ouvre, ↓ déplace, Échap ferme + focus bouton | conforme |
| P12-A10 | Focus après navigation | `document.activeElement.tagName === 'H1'` | vrai |
| P12-A11 | Annonce | texte de `[role=status]` = « {NOM} : {n} photos » | vrai |
| P12-A12 | Mouvement réduit | `matchMedia('(prefers-reduced-motion)')` : `getAnimations().length === 0` sur la page | 0 |
| P12-A13 | Plus de jour/nuit | `grep -R "useDayNight\|PortfolioThemeToggle\|WelcomeModal\|day-night" src/app/portfolio` | 0 résultat |
| P12-A14 | Catégorie vide | `curl /portfolio/<vide>` | 200, `<meta name="robots" content="noindex">`, absente du sitemap |
| P12-A15 | SEO | `<link rel="canonical">` = URL propre ; sitemap contient `/portfolio/<slug>` des catégories non par défaut avec photos | vrai |
| P12-A16 | Mesure | `[data-track-category]` présent sur la grille | = slug |
| P12-A17 | Colonnes | `getComputedStyle(grid).columnCount` | 2 à 390 px, 4 à 1440 px |
| P12-A18 | i18n | clés `portfolio.*` listées § 5 présentes en FR et EN | 100 % |

## 10. Exigence → écran → contrôle
| Exigence | Écrans | Contrôles |
|---|---|---|
| PCAT-02 `/portfolio` = EVENTS | S1, S2 | P12-A05, P12-A17 |
| PCAT-03 `/portfolio/<slug>`, 404 | S3, S4, S5 | P12-A06, P12-A14 |
| PCAT-04 sélecteur + texte d'aide FR/EN | S1, S2, S6, S8 + versions `-en` | P12-A08, A09, A10, A11, A18 |
| PCAT-05 animation supprimée | S1..S8 (aucun jour/nuit, aucun fondu) | P12-A12, P12-A13 |
| PCAT-09 SEO + sitemap | S3, S4 | P12-A14, P12-A15 |

## 11. Hors périmètre
Pagination, description SEO par catégorie, hreflang, transition à 3 photos (phase 16), Navbar (phase 14).

## 12. Fichiers de maquette
`design/tokens.css` (partagé avec 16), `design.css`, `lib.mjs`, `build.mjs`, `shoot.mjs` (mesure), `prep-assets.mjs`, `assets/` (10 photos réelles du dépôt réduites à 900 px), `shots/*.png`, `measure-report.json`.
Les noms de catégories (DJS, CORPORATE, PORTRAITS, MARIAGES) et l'attribution des photos aux catégories sont **illustratifs** ; seules les photos sont réelles (fichiers de `public/`).
