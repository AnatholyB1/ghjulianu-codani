# Phase 13 : Critique et audit des maquettes

Méthode : critique heuristique + audit technique sur mes propres rendus (390x844 @2x, 1440x900), mesures par script (`measure.mjs` -> `measure-report.json`). Principes des skills impeccable (pas de gradient text / side-stripe / modale par réflexe, ease-out-expo, hiérarchie par échelle), dataviz (non applicable ici, voir phase 14), motion-doctrine (pas d'animation de mise en page, reduced motion) appliqués.

## Constats corrigés pendant la conception
| # | Constat | Correction |
|---|---|---|
| 1 | 2 roues à `46vh` + barre 88 px = 102 % de l'écran : le « 2 roues comme aujourd'hui » de D-02 casse | hauteur `(100vh - navbar)/2` : 406 + 406 + 88 = 900 px mesuré |
| 2 | Agrandissement en hauteur de carte = animation de propriété de mise en page, et les voisines se chevauchent à x1,15 | `scale(1.15)` de la piste, origine gouttière : pas de chevauchement |
| 3 | Débordement horizontal de la planche d'effet (152 px) | `min-width:0` sur les cadres de grille |
| 4 | Admin : texte 9 px, cibles < 44 px, aucune alternative clavier au glisser | 14 px mini, cibles 44 px, poignée `<button>` + flèches (contrat 7) |
| 5 | Barre de progression affichée pour une roue à 1 album (faux signal) | masquée si <= 3 albums |
| 6 | Planche « après » trop discrète à l'oeil (±15 %) | ajout d'un repère fixe et de l'option B (±25 %) pour trancher |

## Constats ouverts (non bloquants)
- Contraste des titres de carte sur photos claires non mesuré par script (texte sur image exclu) : à contrôler au build avec de vraies photos.
- « Avant » reconstruit du code, pas capturé : je n'ai pas lancé le site (login admin non requis mais temps) ; l'état réel peut différer (l'effet est décrit « presque invisible » par le client).
- Mesure : 0 débordement, 0 texte < 14 px, 0 cible < 44 px, 0 échec de contraste sur 22 rendus (11 pages x 2 viewports).

## Questions ouvertes (3)
1. **Amplitude de l'effet (ALB-03)** : zoom 1,30 / ±15 % (D-05, 48 px de course sur carte de 160 px) ou zoom 1,50 / ±25 % (80 px, recadrage plus serré, plus « nettement visible ») ? Voir `albums-effect.html`. Recommandation : essayer 1,5 si le client trouve 1,3 encore trop discret ; impact : seulement deux constantes.
2. **Point de départ de la piste** : alignée sur le nom (gouttière, proposé) ou au centre de l'écran comme aujourd'hui ? Gouttière = pas de demi-écran vide au repos ; centre = geste « roue » plus marqué.
3. **Alternative clavier au glisser-déposer admin** : l'inclure dans la phase 13 (proposé, 1 composant) ou la reporter ?
