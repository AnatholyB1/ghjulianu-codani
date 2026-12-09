# Phase 13 : Design contract (albums par catégorie)

Statut : prototype-backed (`design/*.html`, PNG dans `design/shots/`). Les décisions D-01..D-13 de `13-CONTEXT.md` sont respectées ; les écarts ou précisions sont listés en section 9. Toutes les valeurs de données sont des EXEMPLES ; les photos sont des fichiers réels du dépôt (`public/`), réutilisés.

## 1. Tokens (source : `design/tokens.css`, copie des tokens réels de `globals.css`, thème nuit seul car `.day` est retiré en phase 11)

| Token | Valeur | Usage |
|---|---|---|
| `--bg` / `--surface` / `--text` | `#080808` / `#0e0e0e` / `#E8E4DC` | fond, cartes admin, texte |
| `--accent` / `--accent-text` | `#c8a97e` | barre de progression, bouton actif, focus admin |
| `--muted-aa` (NOUVEAU) | `#9b9b94` | texte secondaire < 18 px (`--muted #7a7a74` = 4,2:1, insuffisant) |
| `--border` / `--border-strong` (NOUVEAU) | `rgba(255,255,255,.07)` / `.18` | séparateurs de roue / contours de boutons |
| `--navbar-h` | 64 px ; 88 px à partir de 1180 px | hauteur de barre (voir contrat 14, section 5.1) |
| `--focus` (NOUVEAU) | `#E8E4DC` | anneau de focus 2 px |
| `--tap` | 44 px | cible minimale |
| Échelle d'espace | 4 / 8 / 12 / 16 / 24 / 32 / 48 | |
| Typo | Cormorant Garamond italique (noms), Space Grotesk (UI) ; plancher 14 px | |
| Mouvement | `--ease-out: cubic-bezier(0.22,1,0.36,1)` ; survol 400 ms | |

Aucun token `.day`. `albums.css` (nouveau fichier de la phase) porte tout le CSS ; `globals.css` n'est pas touché (contrat de propriété).

## 2. Anatomie `/albums` (`design/albums-2cat.html`, `albums-4cat.html`)

1. Barre du haut (phase 14), fixe, `--navbar-h`.
2. `<main class="albums">`, padding-top `--navbar-h`, `<h1 class="sr-only">Albums</h1>`.
3. N `<section class="wheel" aria-labelledby>` empilées, ordre canonique C1 (EVENTS puis `position`), une par catégorie ayant au moins 1 album visible (D-01). Séparateur 1 px `--border` entre roues.
4. Dans une roue : **tête** (56 px) avec `<h2>` nom + compteur ; **piste** (viewport) ; **pied** de 20 px avec barre de progression (affichée si > 3 albums).
5. Carte : 9:16, image zoomée, scrim bas, titre Cormorant italique 18 px (≥ 14 px).

### Dimensions
| | Mobile / tablette (< 1180) | Desktop (>= 1180) |
|---|---|---|
| Hauteur de roue | `clamp(260px, 42vh, 420px)` (= 354 px à 844) | `clamp(300px, (100vh - 88px) / 2, 520px)` (= 406 px à 900) |
| Piste | hauteur roue - 56 - 20 | idem |
| Carte au repos | 86 % de la piste (239 px haut, 134 px large à 844) | 86 % (284 x 160 à 900) |
| Carte agrandie | x1,15 (275 x 155) | x1,15 (327 x 184) |
| Gouttière | `clamp(24px, 3vw, 48px)` | idem |
| Écart entre cartes | 16 px | 16 px |

Précision par rapport à D-02 : desktop utilise `(100vh - --navbar-h) / 2` et non `46vh`. Avec la barre à 88 px, 2 x 46vh + 88 px dépasse 100vh (102 %) ; avec la formule du contrat, **2 roues + barre = 900 px exactement à 1440x900** (vérifié : 406 + 406 + 88). Au-delà de 2 catégories, la page défile verticalement.

L'agrandissement est un `transform: scale(1.15)` de la piste entière (origine = gouttière gauche, centre vertical), pas une animation de hauteur (pas d'animation de propriété de mise en page). L'écart entre cartes grandit proportionnellement : aucune carte ne chevauche sa voisine. La piste au repos commence alignée sur la gouttière (sous le nom), pas au centre de l'écran comme en v1.1 (précision de D-05, voir section 9).

## 3. Effet de défilement (ALB-03, D-05), `design/albums-effect.html`
- Image de carte : `scale(1.30)` de base, `translateX(p * -15 %)` avec `p` de -1 (début de piste) à +1 (fin) : le déplacement maximal égale exactement la marge du zoom, donc jamais de bande vide.
- Pendant le glisser : zoom 1,30 -> 1,38 proportionnel à la vitesse (`--v` 0..1, lissé).
- Piste 1,5x plus sensible au glisser ; inertie friction 0,88 (réutiliser `DragTrack.tsx:55-60`).
- Déplacement total de l'image dans sa carte : 30 % de la largeur de carte (≈ 48 px sur 160 px). Les 3 trames du prototype montrent début / milieu / fin pour : v1.1 (reconstruit du code, non capturé), v1.2, et l'option B (zoom 1,5, ±25 %). Décision de curseur à confirmer : Q1 de la critique.
- Reduced motion : zoom fixe 1,30, aucune parallaxe, aucune inertie, aucune transition d'agrandissement (instantané) ; le glisser reste possible.

## 4. Agrandissement (ALB-04, D-07)
- Desktop (`hover:hover and pointer:fine`) : `.wheel:hover` et `.wheel:focus-within` => `--zoom:1.15`. Transition `transform 400 ms var(--ease-out)`. Les autres roues ne bougent pas.
- Mobile (pointeur grossier) : `IntersectionObserver` `rootMargin: -40% 0 -40% 0` ; **exactement une** roue porte `.is-active` à la fois (la plus proche du centre en cas d'égalité). Même état visuel. Prototype : `.is-active` (mesuré : `activeWheels = 1` sur toutes les pages à roues).
- Clavier : focus dans une roue = même état (`albums-2cat-focus.html`).

## 5. États (tous)

| Écran | Prototype | Notes |
|---|---|---|
| 2 catégories, desktop = les 2 roues visibles sans défiler | `albums-2cat.html` | roue 1 agrandie (survol) |
| 4 catégories | `albums-4cat.html` | roue 2 agrandie (centre mobile) ; défilement vertical |
| Catégorie vide | pas de roue (ALB-01) | exemple : 3 catégories en admin, 1 sans album visible => 2 roues |
| 1 seul album dans une roue | roue 4 de `albums-4cat.html` | pas de barre de progression, piste non glissable |
| Aucun album du tout | `albums-empty.html` / `-en` | état vide centré, lien « Voir le portfolio » |
| Focus clavier | `albums-2cat-focus.html` | anneau 2 px `--focus` interne + liseré `--bg` (visible sur photo claire ou sombre) |
| Chargement | aucun (Server Component, D-13) | plus de « CHARGEMENT… » |
| Album privé | inchangé (D-12) | cadenas + `aria-label="Album privé"` uniquement en session admin ; non maquetté |
| Erreur de lecture | page Next `error.tsx` existante | hors périmètre |
| Reduced motion | voir sections 3 et 4 | |
| Drag en cours | curseur `grabbing`, pas de navigation si déplacement > 4 px (existant) | |

## 6. Microcopy (namespace `albums` de `i18n.ts`, FR et EN dans le même commit)

| Clé | FR | EN |
|---|---|---|
| `h1` (masqué) | Albums | Albums |
| `count` (1 / n) | 1 album / 12 albums | 1 album / 12 albums |
| `region` | Albums {catégorie}, défilement horizontal | {category} albums, horizontal scroll |
| `help` (sr-only) | Faites glisser, ou utilisez les flèches gauche et droite, pour parcourir ces albums. | Drag, or use the left and right arrow keys, to browse these albums. |
| `empty` | Aucun album pour le moment. | No albums yet. |
| `emptySub` | De nouveaux albums arrivent bientôt. En attendant, le portfolio rassemble une sélection récente. | New albums are on their way. In the meantime, the portfolio holds a recent selection. |
| `emptyCta` | Voir le portfolio | View portfolio |
| `private` | Album privé | Private album |
Les noms de catégorie viennent de la base (non traduits). Supprime les clés `all`, `'NUIT'`, `'JOUR'`.

## 7. Admin (ALB-05, D-09/D-10), `design/admin-albums-*.html`
- Tête : eyebrow, H1 « Gérer les albums », boutons « Trier par date (récents en haut) » (secondaire) et « + Nouvel album » (primaire). Filtres par catégorie en puces (`aria-pressed`, compteur), actif = fond accent + texte sombre.
- Ligne : poignée (44x44), vignette 56 px, titre, puce catégorie (remplace les badges jour/nuit), année, Public/Privé, « Créé le {date} », « Ordre #n », boutons Modifier / Supprimer 44 px. Texte >= 14 px (la liste actuelle est à 9 px : corrigé).
- Récents en haut : nouveau `sort_order = max + 1` ; première ligne repérée par liseré accent tant qu'elle est la plus récente (décoratif, `aria-hidden`).
- Confirmation du tri **inline** (pas de modale) : titre « Trier par date de création ? », texte « Les récents passent en haut. L'ordre manuel actuel de {n} albums sera remplacé et ne pourra pas être rétabli. », boutons Annuler / Trier par date ; `role="alertdialog"`, focus sur Annuler. Succès : « Albums triés par date : les plus récents sont en haut. » (`role="status"`).
- Vue filtrée : poignées retirées, note « Réorganisation disponible uniquement dans la vue « Toutes » : l'ordre est global. » ; le bouton de tri est masqué.
- Vide : « Aucun album pour le moment », « + Créer le premier album ».
- Accessibilité du glisser-déposer : chaque poignée est un `<button>` avec `aria-label="Déplacer « titre »"` ; alternative clavier : flèches haut/bas déplacent la ligne, annonce `aria-live` « Position 3 sur 12 » (alternative au drag, WCAG 2.5.7).

## 8. Breakpoints, accessibilité, mouvement
- Breakpoints : 1180 px (barre + hauteur de roue desktop), 760 px (admin : actions sur la ligne), rien d'autre. Largeurs testées : 320, 360, 390, 1024, 1180, 1440.
- Clavier : chaque carte est un lien focalisable ; flèches gauche/droite déplacent la piste quand une carte a le focus (D-06) ; Tab sort de la roue.
- Pointeur : `touch-action: pan-y` sur la piste, pointer events par roue ; molette verticale = défilement de page ; `deltaX` / Shift+molette = piste.
- Titres : `h1` masqué + `h2` par roue ; `<ul>` pour les cartes ; texte alternatif d'image = titre d'album.
- Masque de bord (fondu 24 px gauche, 40 px droite) signale la suite des cartes (affordance de défilement sans texte).
- Mouvement : survol 400 ms ease-out-expo ; inertie ; tout coupé en `prefers-reduced-motion`.
- Contraste : texte sur `--bg` >= 4,5:1 (mesuré 0 échec). Titres sur photo : scrim `rgba(8,8,8,.82)` -> 0 sur 58 % de hauteur ; le titre est dans la zone >= .5 de scrim ; **à revérifier à l'implémentation sur les vraies photos claires** (non mesuré par script, texte sur image exclu).

## 9. Écarts / précisions vs `13-CONTEXT.md`
1. D-02 : hauteur desktop `(100vh - navbar) / 2` (clamp 300-520) au lieu de `46vh` (cause : barre 88 px).
2. D-05 : position de repos de la piste alignée sur la gouttière (sous le nom), bornes de glisser = largeur de piste - largeur de viewport (au lieu d'un pourcentage 0..-100 depuis le centre).
3. D-07 : agrandissement par `scale` de la piste (équivalent visuel de « 115 % »), pas de hauteur animée.
4. D-10 : texte d'admin remonté à 14 px minimum et cibles 44 px (non demandé, cohérent avec la phase 10).

## 10. Contrôles d'acceptation mesurables

| # | Contrôle | Méthode | Résultat prototype |
|---|---|---|---|
| A1 | Aucun débordement horizontal à 390 et 1440 | script `measure.mjs` (scrollWidth - innerWidth = 0) | 0 sur 22 rendus |
| A2 | Aucun texte < 14 px | calcul du `font-size` de chaque nœud texte visible | 0 |
| A3 | Cibles interactives >= 44x44 | bounding box des a/button | 0 échec |
| A4 | Contraste AA texte (4,5:1 ; 3:1 grand) hors texte sur photo | luminance calculée | 0 échec |
| A5 | À 1440x900 : 2 roues + barre = 900 px | `wheels = [406,406]`, `--navbar-h 88` | OK |
| A6 | Exactement 1 roue `.is-active` (mobile) | compte DOM | 1 |
| A7 | Catégorie sans album visible : 0 `<section class="wheel">` pour elle | test d'intégration (build) | à tester au build |
| A8 | Roue agrandie : hauteur de carte rendue / repos = 1,15 +/- 0,01 | `getBoundingClientRect` hover vs repos (Playwright) | à tester au build |
| A9 | Transition d'agrandissement = 400 ms (computed style) ; 0 ms en reduced motion | `getComputedStyle(...).transitionDuration` | CSS conforme |
| A10 | Déplacement de l'image entre début et fin de piste >= 40 px sur carte de 160 px | mesure du `transform` à p=-1 et p=+1 | 48 px calculé |
| A11 | Premier album du tri = `created_at` le plus récent après « Trier par date » | test e2e admin | à tester au build |
| A12 | Nouvel album créé apparaît en 1re ligne (sort_order = max+1) | test e2e admin | à tester au build |
| A13 | Aucune occurrence `NUIT`, `JOUR`, `is_day`, `CHARGEMENT` dans `src/app/albums` | grep | à tester au build |

## 11. Exigence -> écran -> contrôle

| Exigence | Écran | Contrôles |
|---|---|---|
| ALB-01 une roue par catégorie, vides masquées | albums-2cat, albums-4cat | A5, A7 |
| ALB-02 nom en haut à gauche | tête de chaque roue (h2 24-38 px, compteur 14 px) | A2, A4 |
| ALB-03 effet visible | albums-effect (avant / après / option B) | A9, A10 |
| ALB-04 agrandie au survol / au centre | albums-2cat (survol), albums-4cat (centre) | A6, A8, A9 |
| ALB-05 récents en haut + tri par date | admin-albums-list / sort-confirm / sorted / filtered / empty | A11, A12 |
