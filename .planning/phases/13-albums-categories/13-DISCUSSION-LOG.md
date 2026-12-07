# Phase 13 : journal de discussion

Mode : décision par délégation. Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Ordre des roues | alphabétique / `position` admin avec EVENTS d'abord / nombre d'albums | `position`, EVENTS d'abord | Même ordre que le sélecteur du portfolio, réglable par l'admin |
| 2 | Catégories vides | roue vide avec message / masquée | masquée | Critère de succès 1 |
| 3 | Albums sans catégorie | roue « Autres » / rattachés à EVENTS | rattachés à EVENTS (migration phase 11) + catégorie obligatoire | Aucune roue fourre-tout, EVENTS est le défaut |
| 4 | Mise en page avec N roues | garder 100vh divisé par N / page qui défile | page qui défile, roues de hauteur fixe | Lisible à 2 comme à 6 catégories |
| 5 | Effet de défilement | amplifier la parallaxe seule / zoom de base + parallaxe ±15 % + inertie | zoom + parallaxe + inertie | Aujourd'hui l'image n'est pas plus large que son cadre : la parallaxe ne se voit pas ; le client demande « zoomer dans l'image + effet plus fort » |
| 6 | Molette | déplacer la roue / défiler la page | horizontal → roue, vertical → page | Avec plusieurs roues, capturer la molette verticale piégerait la page |
| 7 | Agrandissement | `scale()` de la roue / hauteur des cartes +15 % | hauteur +15 % | Pas de flou de mise à l'échelle sur les images, mise en page stable |
| 8 | Roue « au centre » sur mobile | scroll listener / IntersectionObserver bande centrale | IntersectionObserver, une seule active | Économe, une seule roue agrandie à la fois |
| 9 | Albums récents en haut (admin) | (a) liste triée par date, fin du glisser-déposer ; (b) nouveaux albums en tête via `sort_order`, glisser-déposer conservé + bouton « Trier par date » | (b) | Satisfait la demande sans détruire un ordre manuel existant |
| 10 | Rendu de `/albums` | client / Server Component | Server Component | Fin du « CHARGEMENT… », meilleur premier affichage |
