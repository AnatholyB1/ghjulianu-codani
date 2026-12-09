# Phase 14 : Design contract (barre du haut, sélecteur de langue, stats par catégorie)

Statut : prototype-backed (`design/*.html`, PNG dans `design/shots/`). Tokens partagés : `../../13-albums-categories/design/tokens.css`. Les décisions de `14-CONTEXT.md` D-04, D-08, D-09 sont respectées avec les ajustements de la section 9. Toutes les données sont des EXEMPLES.

## 1. Tokens (ajouts à ceux de la phase 13)
| Token | Valeur | Usage |
|---|---|---|
| `--navbar-h` | 64 px ; **88 px à partir de 1180 px** | barre ; les pages qui l'utilisent suivent (`globals.css`, seule modif de la phase) |
| `--nav-lang-border` | `#74746e` (>= 3:1 sur `#080808`, WCAG 1.4.11) | contour du sélecteur ; `--border` (.07) serait invisible |
| `--on-accent` | `#080808` | texte sur fond accent (contraste ~9:1) |
| `--c-views` / `--c-downloads` | `#3987e5` / `#d95926` | séries du panneau stats (paire validée phase 10) |
| Texture | `tex-stripe` 45 deg sur la série téléchargements | encodage secondaire (daltonisme, impression) |

## 2. Barre du haut desktop (NAV-01), `design/nav-fr.html`, `nav-en.html`
- Hauteur 88 px, padding horizontal 40 px (28 px entre 1180 et 1279 px). Fond : dégradé `rgba(8,8,8,.74)` plein sur 78 % puis transparent (lisibilité garantie sur photo : texte `#E8E4DC` sur fond >= .74 de noir sur n'importe quelle photo = >= 6:1) ; après défilement > 40 px : `--navbar-scrolled-bg` + `blur(12px)` + filet bas (inchangé).
- Logo « GHJULIANU C. » Cormorant italique **28,8 px** (1,8 rem), `letter-spacing .04em`, lien d'accueil, `aria-label="Accueil, Ghjulianu C."`.
- Liens : **14 px** (0,875 rem, au lieu de 0,8 rem de D-08 : plancher de lisibilité), majuscules, `letter-spacing .12em`, opacité repos `.85`, survol 1, page active : `--accent-text`, filet bas 1 px, `aria-current="page"`. Hauteur de cible 44 px (`min-height`). Écart 28 px.
- « MON ALBUM » : bouton contour accent 44 px de haut, padding 0 20 px, 14 px ; plein au survol et si page active.
- Largeur mesurée (bord droit de la barre) : 1152/1180, 1240/1280 : aucun chevauchement ni débordement en FR et EN (« FAIRE UN DON » / « SUPPORT ME » inclus).

## 3. Sélecteur de langue (NAV-02)
### Desktop (>= 1180 px) : contrôle segmenté
`<div role="group" aria-label="Langue">` avec deux `<button aria-pressed>` : **« Français »** (`lang="fr"`) et **« English »** (`lang="en"`), en toutes lettres. 14 px, `font-weight 500`, 44 px de haut, 96 px de large chacun (84 px entre 1180 et 1279), contour 1 px `--nav-lang-border`, séparateur interne. **Actif : fond `--accent` plein, texte `#080808`, gras 700**, non cliquable de fait (`cursor: default`, pas de hover). Inactif : fond transparent, texte `--text`, survol `rgba(255,255,255,.08)`. Placé tout à droite de la barre, séparé des liens de 16 px.
### Focus clavier
Anneau 2 px `--focus` (`#E8E4DC`), `outline-offset:-4px` (intérieur, pour ne pas être rogné), sombre `#080808` sur le bouton actif. Prototype : `nav-focus.html`. Ordre de tabulation : logo, liens, Mon album, Français, English.
### Mobile / tablette (< 1180 px)
- En-tête 64 px : logo (21,6 px) à gauche ; à droite un bouton contour **affichant l'autre langue** (« English » si le site est en français, « Français » en anglais), 44 px de haut, 14 px, `lang` de l'autre langue, `aria-label` « Passer le site en anglais » / « Switch the site to French » ; puis hamburger 44x44.
- Menu ouvert (`nav-menu-open.html` / `-en`) : liens Cormorant italique `clamp(1.6rem, 6.4vw, 2.2rem)` (cibles 44 px), « MON ALBUM » en bouton contour 48 px, puis le **même contrôle segmenté en grand** (320 px max, 56 px de haut, 16 px). Le fond est `rgba(8,8,8,.97)`.
- Étroits : <= 380 px : logo 1,15 rem, padding 12 px ; <= 340 px : logo 1 rem. Mesuré sans débordement à 360 et 320 px.
### Comportement
- `setLang` met à jour `localStorage`, le contexte et `document.documentElement.lang` (D-11). Le changement ne recharge pas la page ; annonce `aria-live="polite"` : « Langue : Français » / « Language: English ».
- La page ne doit pas perdre le scroll ni l'état d'ouverture du menu au changement (le menu reste ouvert sur mobile, la valeur segmentée bascule).

## 4. Stats par catégorie (STAT-01, D-04), `design/stats-categories*.html`
- Remplace le panneau « Jour / nuit ». Mise en page : grille `2fr 1fr` à partir de 900 px (« Par catégorie » + « Appareils »), une colonne en dessous.
- Carte « Par catégorie », sous-titre « Catégorie de l'album ou de la photo consultée ». Légende : Vues (plein bleu), Téléchargements (orange + hachures). Une ligne par catégorie triée par vues décroissantes : nom (Cormorant italique 20 px, majuscules) + « 50,5 % des vues » ; deux barres sur **une seule échelle commune** (vues en bleu, téléchargements en orange hachuré) avec valeur à droite (gras, chiffres tabulaires) ; barre minimale 2 px si valeur > 0, aucune barre si 0.
- Lignes spéciales : « Sans catégorie » (événements `category_id` NULL, texte normal) ; « Catégorie supprimée » avec puce « Supprimée » (catégorie effacée depuis). Les noms viennent de la jointure à la lecture (renommer se reflète).
- Alternative accessible : `<details>` « Voir les données (tableau) » avec vrai `<table>` (légende, `th scope`, colonne « Part des vues »). Les barres portent `role` implicite ; les valeurs textuelles portent `sr-only` « vues » / « téléchargements » (`stats-categories-tables.html` pour l'état ouvert).
- Identité par libellé, pas par couleur (les couleurs ne servent qu'à distinguer les deux mesures). Paire de couleurs validée en phase 10 (`palette-validation.txt` : ΔE normal 31,8 ; CVD 26,8) + texture.
- Vide (`stats-categories-empty.html`) : « Aucune vue ni aucun téléchargement sur cette période. » + « Les vues sont rattachées à la catégorie de l'album ou de la photo consultée. Essayez une période plus longue (90 jours). » + bouton « Afficher 90 jours ».
- Chargement / erreur : squelette et alerte de la phase 10 inchangés (`loading.tsx`, `RetryButton`).
- Mobile : lignes empilées (nom au-dessus, barres pleine largeur, valeur 72 px à droite), >= 14 px.

## 5. Breakpoints
### 5.1 Barre desktop à 1180 px, pas 900 px
D-08 fixait 900 px. Mesuré : à 1101 px la barre FR/EN déborde (EN +6 px, cible écrasée en FR) car 7 liens + logo 28,8 px + sélecteur segmenté de 192 px demandent environ 1150 px. Le contrat fixe donc **1180 px** : en dessous, barre mobile 64 px (menu hamburger) ; au-dessus, 88 px. Mesures à 1180 et 1181 px : 0 débordement. Conséquence : tablettes paysage (1024) passent en barre mobile ; `--navbar-h` et la hauteur de roue desktop de la phase 13 utilisent le même seuil.
### 5.2 Autres
Stats : 600 px (sélecteur de période auto), 700 px (lignes catégorie en 2 colonnes), 900 px (grille 2fr/1fr).

## 6. Mouvement
Survol des liens/segments : 150 ms ; icône hamburger 300 ms ease-out-expo ; menu mobile : fondu 350 ms, liens décalés de 60 ms. `prefers-reduced-motion` : toutes transitions à 0. Aucun mouvement de mise en page.

## 7. Microcopy

| Élément | FR | EN |
|---|---|---|
| Libellés de liens | PORTFOLIO, ALBUMS, À PROPOS, TARIFS, CONTACT, FAIRE UN DON, MON ALBUM | PORTFOLIO, ALBUMS, ABOUT, PRICING, CONTACT, SUPPORT ME, MY ALBUM |
| Sélecteur (groupe) | Langue | Language |
| Boutons | Français / English (toujours dans leur langue) | idem |
| Bouton mobile | English | Français |
| aria du bouton mobile | Passer le site en anglais | Switch the site to French |
| Menu | Ouvrir le menu / Fermer le menu | Open menu / Close menu |
| Annonce de langue | Langue : Français | Language: English |
| Stats : titre | Par catégorie | By category |
| Stats : sous-titre | Catégorie de l'album ou de la photo consultée | Category of the album or photo viewed |
| Stats : sans catégorie / supprimée | Sans catégorie / Catégorie supprimée | No category / Deleted category |
| Stats : vide | Aucune vue ni aucun téléchargement sur cette période. | No views or downloads in this period. |
(L'admin est en français seul ; les clés `nav` du site sont dans `i18n.ts` namespace `nav`.)

## 8. Accessibilité
Contraste AA mesuré 0 échec ; cibles >= 44 px ; focus visible sur chaque contrôle ; `aria-pressed` ; `lang` par libellé ; `aria-current="page"` ; menu `role="dialog"` avec piégeage du focus et Échap pour fermer (à l'implémentation) ; `forced-colors` : le segment actif reçoit un contour `CanvasText`. Barres : texte alternatif par table.

## 9. Écarts vs `14-CONTEXT.md`
1. Liens 14 px (au lieu de 0,8 rem = 12,8 px) : plancher 14 px du contrat.
2. Seuil desktop 1180 px (au lieu de 900 px) : section 5.1.
3. Dégradé sombre sous la barre au repos (n'existe pas aujourd'hui) pour garantir le contraste sur photo.
4. Mobile : le bouton affiche l'autre langue (conforme D-09) ; <= 380 px le logo se réduit.

## 10. Contrôles d'acceptation mesurables
| # | Contrôle | Méthode | Résultat |
|---|---|---|---|
| B1 | `--navbar-h` calculé = 88 px à 1180/1440, 64 px à 1179 et 390 | `getComputedStyle` | 88 / 64 mesurés (h de barre) |
| B2 | Pas de débordement de la barre à 320, 360, 390, 1024, 1180, 1280, 1440 (FR et EN) | `scrollWidth - clientWidth`, chevauchement des blocs | 0 partout |
| B3 | Taille logo desktop >= 28 px ; liens >= 14 px | style calculé | 28,8 / 14 |
| B4 | Boutons « Français » et « English » présents en toutes lettres, `aria-pressed` exactement un `true` | DOM | OK |
| B5 | Segment : hauteur >= 44 px, contour >= 3:1 | mesure | 44 px ; `#74746e` sur `#080808` |
| B6 | Focus visible sur chaque bouton de langue (anneau >= 2 px) | capture `nav-focus` + test Tab | OK (prototype) |
| B7 | Changer de langue met à jour `document.documentElement.lang` | e2e | à tester au build |
| B8 | Mobile : bouton de langue affiche la langue opposée | e2e | à tester au build |
| B9 | Contraste AA, texte >= 14 px, cibles >= 44 px, 0 débordement à 390 et 1440 sur les 9 rendus | script | 0 échec |
| B10 | Stats : somme des vues par catégorie = vues totales de la période (hors rattrapage) | test SQL `kpi_dashboard` | à tester au build |
| B11 | Stats : catégorie NULL -> « Sans catégorie », supprimée -> « Catégorie supprimée » | test | à tester au build |
| B12 | Stats : tableau alternatif contient les mêmes valeurs que les barres | test DOM | OK (prototype) |

## 11. Exigence -> écran -> contrôle
| Exigence | Écran | Contrôles |
|---|---|---|
| NAV-01 barre plus haute, logo et liens lisibles | nav-fr, nav-en, nav-scrolled | B1, B2, B3, B9 |
| NAV-02 « Français / English » en évidence | nav-fr, nav-en, nav-focus, nav-menu-open (mobile), bouton mobile | B4, B5, B6, B7, B8 |
| STAT-01 KPIs par catégorie | stats-categories, -tables, -empty | B10, B11, B12 |
| DN-03 (retrait `is_day`) | sans écran (base) | grep de sortie de la phase 14 |
