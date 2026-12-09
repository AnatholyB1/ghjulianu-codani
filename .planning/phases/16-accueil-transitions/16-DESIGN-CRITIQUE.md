# Phase 16 — Critique et audit des maquettes

## Constats corrigés
| # | Constat | Gravité | Correction |
|---|---|---|---|
| 1 | Images cassées dans les maquettes (clés de photos au lieu des noms de fichiers) | Haute | table de correspondance dans `build.mjs`, 18 vues revérifiées visuellement |
| 2 | Boutons radio de la composition : cible 13 px (échec P16-A01) | Haute | l'`<input>` recouvre toute la carte (≥ 44 px), carte entière cliquable |
| 3 | Barre d'enregistrement en `fixed` apparaissait au milieu des captures pleine page et masquait du contenu | Moyenne | `position:sticky; bottom:0`, marge basse normale |
| 4 | Catégorie « EVENTS » affichait « AUTO » sur un seul emplacement alors que rien n'est choisi | Faible | marque AUTO sur chaque emplacement non choisi |
| 5 | Libellé décoratif « 04 / 04 » du cube à 0,52 rem (sous le plancher 14 px) | Faible | supprimé du contrat |
| 6 | Sortie des bandes « en miroir » de l'entrée donnait un effet de rebond | Moyenne | les bandes **continuent** dans leur sens (haut, bas, haut), plus proche de l'entrée du site et plus fluide |
| 7 | Compositions B et C : tuiles qui se touchaient (pas de respiration) | Faible | anneau `--bg` de 6 px (A, C), 1 % d'écart géométrique (B) |

## Audit mesuré
- 18/18 vues (9 écrans × mobile/desktop) : 0 débordement, 0 texte nouveau < 14 px, 0 cible < 44 px, 0 contraste sous AA (`measure-report.json`). Exclus : navbar/footer existants (`.ctx`) et vignettes de storyboard (`[data-mini]`, décoratives, `aria-hidden`).
- `cube-width.mjs` : cube à 641 × 720 px à 1440 (l'ancien : 420 max), 0 débordement à 390, 760, 761, 900, 1100, 1440, 1920.
- Limite assumée : le storyboard est statique ; le timing réel est à valider sur `demo-transition.html` (animation CSS réelle, bouton « Rejouer ») et par P16-A02 sur l'implémentation.

## Questions ouvertes (max 5)
1. **Composition du cube : A, B ou C ?** (choix du client, `06-cube-choix-client`). Recommandation du designer : A pour la sobriété, C pour l'effet « forme bizarre ». Si aucune ne rappelle la version d'origine, le client peut envoyer une capture (Q2, option B).
2. **Le nom de la catégorie d'arrivée doit-il s'afficher au milieu de la transition ?** Maquette : oui (180 ms), il oriente le visiteur ; sinon retirer, sans impact sur le reste.
3. **Retour du navigateur** : la transition se rejoue-t-elle (maquette : oui, cohérence) ou la navigation est-elle directe ?
4. **Poids des images d'accueil** : imposer une taille minimale à l'upload (par exemple 1 600 px de large pour le hero) et un message d'erreur, ou accepter tout fichier compressé ?
5. **Transition sur mobile** : conservée (maquette) ; si le client la trouve trop lourde sur réseau mobile, la désactiver sous 560 px.
