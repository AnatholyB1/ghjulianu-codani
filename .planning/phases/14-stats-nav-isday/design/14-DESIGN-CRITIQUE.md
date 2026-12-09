# Phase 14 : Critique et audit des maquettes

Méthode : critique + audit sur mes rendus (390x844 @2x, 1440x900) et largeurs additionnelles 320, 360, 1024, 1180, 1181, 1280 (`measure-extra.json`). Dataviz appliqué au panneau stats : forme (barres horizontales classées, car comparaison de magnitudes entre catégories nommées), une échelle commune, pas de double axe, légende présente (2 séries), valeurs en texte, tableau de repli, texture en encodage secondaire, palette déjà validée (phase 10).

## Constats corrigés pendant la conception
| # | Constat | Correction |
|---|---|---|
| 1 | À 1101 px la barre déborde (EN +6 px, un lien écrasé sous 44 px) avec le sélecteur complet | seuil desktop 1180 px ; mesuré 0 débordement à 1180/1181/1280/1440 |
| 2 | Mobile 360/320 px : logo + bouton « English » + burger débordent de 2 à 23 px | logo réduit <= 380 / 340 px, padding 12 px : 0 débordement |
| 3 | Liens à 0,8 rem = 12,8 px < plancher 14 px | liens et segments à 14 px |
| 4 | Contour du sélecteur `rgba(255,255,255,.07)` invisible (< 3:1) | `#74746e` (>= 3:1) |
| 5 | Barre transparente illisible sur photo claire | dégradé sombre `.74` sous la barre |
| 6 | Hachures des barres « téléchargements » écrasées par `background:` inline | `background-color` : texture visible |
| 7 | Actif du segment signalé par la couleur seule | fond plein + gras 700 + `aria-pressed` |

## Constats ouverts
- Sur 4 photos réelles la lisibilité du dégradé n'est vérifiée qu'à l'oeil (texte sur image exclu du script).
- La barre admin mobile (phase 10) défile horizontalement : héritée, hors périmètre.
- Mesures : 0 débordement, 0 texte < 14 px, 0 cible < 44 px, 0 échec de contraste sur 18 rendus aux 2 viewports + 0 débordement de barre aux 6 largeurs additionnelles.

## Questions ouvertes (3)
1. **Seuil 1180 px au lieu de 900 px (D-08)** : accepter que les tablettes paysage (<= 1179 px) gardent la barre mobile à hamburger, ou réduire le contenu (retirer « FAIRE UN DON » de la barre, le garder dans le menu) pour garder la barre desktop dès 900 px ?
2. **Dégradé sombre sous la barre transparente** : acceptable pour le client (bandeau sombre léger sur la photo du hero) ou préférer une barre toujours opaque dès le premier pixel ?
3. **Échelle des téléchargements** : échelle commune (honnête, téléchargements parfois quasi invisibles, ex. 7 sur 2 140) ou deux petites séries séparées avec leur propre échelle (plus lisible, moins comparable) ?
