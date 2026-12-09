# Phase 15 : index des maquettes admin

Ouvrir les `.html` dans un navigateur (`tokens.css`, `mockups.css`, `contacts.css`). PNG dans `shots/` : `<nom>-mobile.png` (390x844 @2x, pleine page) et `<nom>-desktop.png` (1440x900). Mesures : `measure-report.json` (0 violation sur 14 mesures). Emails factices `@exemple.fr`.

| Fichier | Écran | Exigences |
|---|---|---|
| 01-list | Liste `/admin/contacts` (tableau, fiches en mobile) | PRO-02, 03 |
| 01-list-empty | Aucun contact | PRO-02 |
| 02-search-results, 02-search-none | Recherche | PRO-02 |
| 03-delete-confirm, 03-delete-busy-error | Effacement RGPD | PRO-04 |
| 04-states | Chargement, erreurs, export, succès | PRO-02, 03, 04 |

Contrat : `../15-DESIGN-CONTRACT.md`. Critique : `../15-DESIGN-CRITIQUE.md`.
Régénérer : `node _src/build.mjs` puis `node _src/shoot.mjs . <dossier node_modules de playwright>`.

## Note de reprise
Livré et commité : 7 écrans HTML, 14 PNG, contrat, critique, mesures. Rien en cours.
