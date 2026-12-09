# Phase 12 — Critique et audit des maquettes

Passe de critique (hiérarchie, identité, a11y, états) puis audit mesuré (`shoot.mjs`, `widths.mjs`). Les constats corrigés le sont dans les maquettes ; le contrat reflète l'état final.

## Constats corrigés
| # | Constat | Gravité | Correction |
|---|---|---|---|
| 1 | Grille : à 390 px, `columns: 4 180px` donne **1 colonne** (358 px de contenu < 2 × 180) : portfolio interminable sur mobile | Haute | 2 colonnes ≤ 560 px (contrat § 3.3, P12-A17) |
| 2 | Photos en `loading="lazy"` vides dans les captures pleine page | Faible | maquettes en chargement direct (la prod garde `next/image`) |
| 3 | Cases radio/boutons nus : cibles 13 px (détecté en phase 16, même motif ici évité) | Moyenne | boîte 52 px, items 48 px, tuiles = boutons plein cadre |
| 4 | Le texte d'aide est masqué par la liste ouverte sur desktop | Faible | accepté : la liste est un calque temporaire ; l'aide est lue via `aria-describedby` |
| 5 | Sélecteur à catégorie unique ressemblait à un faux contrôle | Moyenne | `<p>` inerte, bordure grise, sans chevron ni aide (D-05) |
| 6 | Libellé « Portfolio | EVENTS » : titre et boîte à la même ligne cassait à 390 px | Moyenne | empilement ≤ 560 px, boîte pleine largeur |

## Audit mesuré (voir `measure-report.json`)
- 32 vues (8 écrans × FR/EN × mobile/desktop) : 0 débordement horizontal, 0 texte nouveau < 14 px, 0 cible < 44 px, 0 contraste sous AA.
- `widths.mjs` : 360, 560, 561, 768, 1099, 1100, 1920 px, 3 écrans : 0 débordement, titre et boîte jamais superposés.
- Exclus de la mesure (classe `.ctx`) : Navbar et Footer existants (texte 9,6–10,9 px, propriété phase 14). **À signaler à la phase 14** : leur taille sous 14 px ne respecte pas le plancher adopté ici.

## Questions ouvertes (max 5)
1. **Texte d'aide permanent ou temporaire ?** Maquette : permanent. Alternative : le masquer après le premier usage du sélecteur (localStorage). Le permanent est plus simple et plus honnête ; à confirmer avec le client.
2. **Apparition des photos au défilement (D-08)** : conservée dans la maquette, retirable. Le client la considère-t-il comme « l'animation actuelle » à supprimer ?
3. **Grille mobile en 2 colonnes** (au lieu de 1 aujourd'hui) : valider, car cela change l'impression des photos verticales.
4. **Nombre de photos dans la liste du sélecteur** (« DJS · 7 ») : non retenu pour rester sobre ; à ajouter si le client veut guider les visiteurs.
5. **Nom d'une catégorie vide** : S4 affiche son nom dans la boîte alors qu'elle est absente de la liste. Acceptable pour l'aperçu admin (D-07) ou préférer un bandeau « Aperçu : catégorie vide, non publiée » réservé à l'admin connecté ?
