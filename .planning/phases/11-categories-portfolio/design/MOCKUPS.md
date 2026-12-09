# Phase 11 : index des maquettes admin

Ouvrir les `.html` dans un navigateur (ils chargent `tokens.css`, `mockups.css`, `portfolio.css`). PNG dans `shots/` : `<nom>-mobile.png` (390x844 @2x, pleine page) et `<nom>-desktop.png` (1440x900, pleine page). Mesures : `measure-report.json` (0 violation sur 22 mesures).

| Fichier | Écran | Exigences |
|---|---|---|
| 01-hub, 01-hub-empty, 01-hub-selection | Hub `/admin/portfolio` | PCAT-06, 07, 01 |
| 02-category-manual, -random, -drag, -empty, -default | Page catégorie `/admin/portfolio/[id]` | PCAT-06, 08, 07 |
| 03-assign, 03-assign-photo | Plusieurs catégories pour une photo | PCAT-01 |
| 04-add-from-library | Ajouter depuis la bibliothèque | PCAT-01 |
| 05-delete-confirm, -empty, -default | Suppression et protection EVENTS | PCAT-07 |
| 06-errors | Planche d'erreurs | PCAT-07, 08 |

Photos : placeholders étiquetés (ratio), aucune vraie photo. Contrat : `../11-DESIGN-CONTRACT.md`. Critique : `../11-DESIGN-CRITIQUE.md`.
Régénérer : `node _src/build.mjs` puis `node _src/shoot.mjs . <dossier node_modules de playwright>`.

## Note de reprise
Livré et commité : 11 écrans HTML, 22 PNG, contrat, critique, mesures. Rien en cours. Reste hors périmètre : maquette du menu « ⋯ » ouvert (mobile) et du renommage en ligne (décrits dans le contrat).
