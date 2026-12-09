# Phase 16 — Design contract : transition entre catégories, accueil et cube, admin Accueil

Source : `16-CONTEXT.md` (D-01..D-10), `12-CONTEXT.md` (C3), `11-CONTEXT.md` (C4), `V12-OPEN-QUESTIONS.md` (Q2 : 3 propositions A/B/C ; Q3 : phase construite dans v1.2). Maquettes : `design/` (index `design/MOCKUPS.md`). Aucun code applicatif. Tokens et photos partagés avec la phase 12 (`../12-portfolio-public/design/tokens.css`, `assets/`). Thème nuit uniquement.

## 1. Transition entre catégories (HOME-01)
### 1.1 Principe
Au clic sur une catégorie du sélecteur, trois bandes verticales (un tiers de l'écran chacune) montrent 3 photos de la **catégorie d'arrivée**. Bande 1 **monte**, bande 2 **descend**, bande 3 **monte** (décalage 70 ms). Elles couvrent la page, la route change, puis chaque bande **poursuit son sens** (haut, bas, haut) et découvre la nouvelle grille. C'est l'effet d'entrée du site (`IntroAnimation`, constantes `T` et courbes expo existantes) condensé : 1,28 s au lieu de ~2,5 s. Maquette : `01-transition-storyboard` (3 images à 300, 640, 1000 ms) ; démo rejouable animée : `demo-transition.html`.
### 1.2 Calendrier (D-05, D-06)
| Élément | Départ | Durée | Courbe |
|---|---|---|---|
| Bandes 1/2/3 entrée | 0 / 70 / 140 ms | 440 ms | `cubic-bezier(0.16,1,0.3,1)` (expo out, existant) |
| Nom de la catégorie d'arrivée (Cormorant italique, `clamp(2rem,6vw,3.5rem)`) | 580 ms | 180 ms, opacité + translateY 8 → 0 px | `cubic-bezier(0.22,1,0.36,1)` |
| `onCovered` : `router.push` via `navigateToCategory` | 580 ms | attente du rendu ≤ 600 ms | — |
| Nom : sortie | 700 ms | 120 ms | linéaire |
| Bandes 1/2/3 sortie | 700 / 770 / 840 ms | 440 ms | `cubic-bezier(0.7,0,0.84,0)` (expo in, existant) |
| Total nominal | — | **1 280 ms** (cible D-05 ≤ 1,4 s) | — |
| Garde-fou | 1 800 ms | overlay retiré de force | — |
Le calque est `position:fixed; inset:0; z-index` au-dessus de la navbar mais sous la modale du panier ; `pointer-events:auto` pendant l'animation (clics bloqués) ; `aria-hidden="true"`. Les photos des bandes : `object-fit:cover`, dégradé bas `rgba(8,8,8,.55)`, filet 1 px `rgba(255,255,255,.07)` entre bandes.
### 1.3 Choix des 3 photos (D-04)
Positions 1..3 = photos choisies par l'admin (`categories.transition_photo_ids`) ; positions libres complétées par les premières photos de la catégorie (ordre d'affichage) ; catégorie de 1 ou 2 photos : répétition cyclique ; catégorie sans photo : pas de transition. Pré-chargement des 3 images à l'ouverture du sélecteur ; si non décodées 400 ms après le clic : navigation sans transition.
### 1.4 États (maquette `02-transition-states`)
Nominal, complété (« AUTO »), peu de photos, désactivée par l'admin, `prefers-reduced-motion`, images non prêtes, pendant l'animation (clics/Échap ignorés ; Retour du navigateur rejoue la transition), sans JavaScript (liens simples).
### 1.5 Mouvement réduit
`prefers-reduced-motion: reduce` ⇒ **aucune** transition : navigation directe, focus sur le `<h1>`, annonce `aria-live` « DJS : 7 photos » (phase 12, D-13). Même comportement quand l'interrupteur admin est sur « Désactivée ».

## 2. Accueil : « cube » agrandi (HOME-04)
### 2.1 Gabarit
Section PRESTATIONS : grille `minmax(0,1fr) minmax(0,1.1fr)` (au lieu de `minmax(0,1fr) minmax(0,420px)`), écart `clamp(2.5rem,5vw,6rem)`, hauteur du cube `clamp(420px,60vw,720px)`. À 1440 px, le cube occupe ≈ 590 × 720 px, soit environ la moitié de la largeur (l'ancien : 420 px max). Les 4 photos sont positionnées en absolu en pourcentages de la boîte ; un anneau de 6 px couleur `--bg` sépare les tuiles qui se chevauchent. Le libellé décoratif « 04 / 04 » (0,52 rem, sous le plancher) est supprimé. Apparition : opacité + translateY 24 px, 800 ms `--ease-out`, décalage 0/90/180/270 ms (existant `.cp-in`), supprimée sous mouvement réduit. Survol : zoom 1,04 en 600 ms.
### 2.2 Trois compositions irrégulières (réponse Q2 : le client choisit ; l'admin pourra changer)
Écrans : `03-home-cube-A`, `04-home-cube-B`, `05-home-cube-C` (accueil complet, FR) ; comparatif pour le client : `06-cube-choix-client`. Mêmes 4 photos (emplacements `collage_1..4`).
| | Nom | Idée | Géométrie desktop (gauche, haut, largeur, hauteur en % de la boîte) |
|---|---|---|---|
| **A** | Éclat | rectangles inégaux qui se chevauchent, décalés en hauteur | t1 0/6/58/52 ; t2 40/0/60/33 ; t3 8/62/40/30 ; t4 52/40/48/60 |
| **B** | Faille | 4 parallélogrammes sur une même diagonale (`clip-path: polygon(9% 0,100% 0,91% 100%,0 100%)`), 2 colonnes décalées | t1 0/0/51/43 ; t3 0/46/51/54 ; t2 49/10/51/50 ; t4 49/63/51/37 |
| **C** | Arche | formes mêlées : arche (`border-radius:999px 999px 0 0`), ellipse, cercle, grand coin arrondi (150 px) | t1 0/8/46/56 ; t2 38/0/62/30 ; t3 6/68/34/28 ; t4 48/36/52/64 |
Mobile (≤ 760 px) : boîte de 640 px de haut, **pile verticale décalée** (une tuile à gauche, la suivante à droite, recouvrement vertical 1–4 %) pour chaque composition ; valeurs dans `design.css`. Recommandation du designer (non contraignante) : **A** pour la sobriété et la lisibilité des visages ; **C** pour l'effet « forme bizarre » le plus net ; B découpe les portraits en diagonale.
### 2.3 États
Emplacement vide → fichier statique d'origine (D-02) ; texte alternatif repris de `site_images.alt`, sinon défaut FR (« Photographie de club », « Ambiance de festival », « Moment capturé », « Soirée ONESH ») ; mouvement réduit : affichage direct.

## 3. Admin Accueil (HOME-02, HOME-03, HOME-04)
Entrée « Accueil » ajoutée au `NAV` (entre Contacts et Stats). Maquettes : `07-admin-accueil` (avec modifications), `08-admin-accueil-defaut` (réglages par défaut : transition désactivée, 8 images d'origine, composition A), `09-admin-categorie-transition` (slot C4 de `/admin/portfolio/[id]`).
### 3.1 Sections de `/admin/accueil`
1. **Transition entre catégories** : interrupteur `role="switch"` 64 × 44 px (« Transition active » + état texte « Activée » / « Désactivée : changement instantané »), puis une ligne par catégorie : nom, « n photos choisies, m auto » ou « Automatique », aperçu des 3 bandes (marque « AUTO »), bouton « Modifier » vers `/admin/portfolio/[id]#transition`.
2. **Images de l'accueil** : 8 cartes (hero, intro gauche/centre/droite, cube 1..4). Chaque carte : aperçu 4/3, pastille « Personnalisée » ou « Origine », champ « Texte alternatif », « Remplacer » (upload `site-assets`, compression `compressImage`), « Image d'origine » (désactivé tant que l'image est d'origine).
3. **Composition du cube** : 3 cartes radio avec vignette réelle (le même composant que le site) ; nom A/B/C et description.
4. **Barre d'enregistrement** collante : « Modifications non enregistrées » / « Aucune modification » + bouton `Enregistrer` (désactivé sans changement). Enregistrement ⇒ `revalidatePath('/')` et `/portfolio`.
### 3.2 Slot C4 dans `/admin/portfolio/[id]` (D-04)
Grille des photos de la catégorie en boutons `aria-pressed` (≥ 110 px de large) ; les choisies portent un badge 1, 2, 3 (ordre de sélection = ordre des bandes) ; aperçu des 3 bandes avec « AUTO » pour les emplacements complétés ; « Tout remettre en automatique » ; lien vers le réglage global. Maximum 3 (la 4e sélection est ignorée avec message « 3 photos maximum »).
### 3.3 Microcopy admin (FR uniquement, comme le reste de l'admin)
Titre « Page d'accueil et transitions » · « Quand elle est active, passer d'une catégorie du portfolio à une autre joue l'effet des 3 photos (1,3 s). Les visiteurs qui ont réduit les animations sur leur appareil ne la voient jamais. » · « Aucune image personnalisée : l'accueil utilise les 8 images d'origine du site. » · « Formats JPEG, PNG ou WebP, compressés automatiquement. » · « Les 4 photos du cube s'affichent en grand dans la composition choisie. Sur mobile, elles s'empilent en quinconce. » · succès « Accueil enregistré » · erreur « Enregistrement impossible, réessayez » · upload invalide « Format non pris en charge (JPEG, PNG ou WebP) ». Microcopy visiteur : aucune nouvelle chaîne (le nom de catégorie affiché pendant la transition vient de la base, majuscules, non traduit, D-14 phase 11).

## 4. Tokens
Ceux de la phase 12 (`tokens.css`) plus : `--ease-expo-out`, `--ease-expo-in` (existants dans `IntroAnimation`), `--dur-3: 350ms`. Admin : chrome et surfaces de la phase 10 (`#0a0a0a`, `#0e0e0e`, texte courant 14 px minimum, `--muted-aa` `#9a9a93`).

## 5. Points de rupture
| Largeur | Transition | Cube | Admin |
|---|---|---|---|
| ≤ 760 px | bandes plein écran (même geste) | pile décalée, 640 px de haut | 1 colonne, cartes empilées, 2 colonnes d'images (1 colonne ≤ 420 px) |
| 761–899 px | idem | grille 2 colonnes, cube à `clamp(420px,60vw,720px)` | 2 colonnes d'images |
| ≥ 900 px | idem | composition desktop | 4 colonnes d'images, 3 cartes de composition |

## 6. Accessibilité
Overlay `aria-hidden`, pas de piège de focus, focus rendu au `<h1>` par la phase 12 ; interrupteur `role="switch"` avec `aria-checked` et libellé associé ; boutons de remplacement nommés par l'emplacement (« Remplacer : Cube, photo 3 », partie `sr-only`) ; radios de composition = vrais `<input type="radio">` dans un `<fieldset>` (zone cliquable = carte entière, ≥ 44 px) ; sélection de photos `aria-pressed` + nom « Photo 3, choisie en position 1 » ; barre d'enregistrement `role="status"`. Contrastes AA mesurés (texte ≥ 14 px). Les compositions sont décoratives mais conservent leur `alt`.

## 7. Contrôles d'acceptation mesurables
| ID | Contrôle | Méthode | Seuil |
|---|---|---|---|
| P16-A01 | Maquettes sans débordement, texte ≥ 14 px, cibles ≥ 44 px, contraste AA | `shoot.mjs` (18 vues) | 0 violation |
| P16-A02 | Durée totale de la transition | `performance.now()` entre clic et retrait de l'overlay, 5 essais, desktop | médiane ≤ 1 400 ms, max ≤ 1 800 ms |
| P16-A03 | Sens des bandes | lecture des `getComputedStyle(...).transform` à t = 300 ms | bande 1 `translateY > 0` en décroissance, bande 2 `< 0` en croissance, bande 3 `> 0` |
| P16-A04 | Navigation au moment couvert | `location.pathname` change entre 580 et 1 180 ms | vrai |
| P16-A05 | Mouvement réduit | émulation `prefers-reduced-motion: reduce` | 0 élément `.strip` créé, navigation < 200 ms |
| P16-A06 | Interrupteur désactivé | `site_settings.category_transition_enabled = false` | 0 `.strip` créé |
| P16-A07 | Garde-fou | route volontairement ralentie (3 s) | overlay retiré à 1 800 ms ± 100 |
| P16-A08 | Images non prêtes | réseau bridé, images > 400 ms | navigation sans overlay |
| P16-A09 | Clics pendant l'animation | 2e clic à t = 300 ms | une seule navigation |
| P16-A10 | Cube agrandi | largeur du conteneur du cube à 1440 px | 600–660 px (mesuré 641 ; ≥ 1,4 × l'ancien 420 ; `cube-width.mjs`) |
| P16-A11 | Composition choisie | `site_settings.collage_layout = 'b'` | classe `.cube-b` rendue, tuiles = 4 |
| P16-A12 | Repli | `site_images` vide | 8 fichiers statiques d'origine servis |
| P16-A13 | Mobile | cube à 390 px | pas de débordement horizontal, hauteur 640 px |
| P16-A14 | Admin | boutons Remplacer / Image d'origine / Enregistrer / interrupteur | cibles ≥ 44 px, désactivé quand sans objet |
| P16-A15 | Limite de 3 | sélectionner une 4e photo dans le slot C4 | refusé, message |
| P16-A16 | Revalidation | enregistrement | `/` et `/portfolio` reflètent le changement au rechargement |

## 8. Exigence → écran → contrôle
| Exigence | Écrans | Contrôles |
|---|---|---|
| HOME-01 transition 3 photos, une monte une descend | `01-transition-storyboard`, `02-transition-states`, `demo-transition.html` | P16-A02..A05, A07..A09 |
| HOME-02 admin choisit les photos et active/désactive | `07-admin-accueil`, `08-admin-accueil-defaut`, `09-admin-categorie-transition` | P16-A06, A14, A15 |
| HOME-03 admin modifie les images de l'accueil | `07-admin-accueil`, `08-admin-accueil-defaut` | P16-A12, A14, A16 |
| HOME-04 cube grand, irrégulier, modifiable | `03/04/05-home-cube-A/B/C`, `06-cube-choix-client`, `07-admin-accueil` | P16-A10, A11, A13 |

## 9. Hors périmètre
Éditeur libre des formes, transition hors portfolio, vidéo dans les emplacements (reportés, 16-CONTEXT).

## 10. Fichiers
`design/design.css`, `build.mjs`, `demo-transition.html`, `shots/`, `measure-report.json` ; `tokens.css`, `assets/` et `shoot.mjs` viennent de `../12-portfolio-public/design/`. Les photos sont les fichiers réels de `public/` ; les noms de catégories sont illustratifs.
