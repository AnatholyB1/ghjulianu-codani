# Phase 16 — Maquettes (transition, accueil, cube, admin)

Contrat : `../16-DESIGN-CONTRACT.md` · Critique : `../16-DESIGN-CRITIQUE.md`.
Régénérer : `node build.mjs` puis `PW_DIR=<dossier avec node_modules/playwright> node ../../12-portfolio-public/design/shoot.mjs .` ; `node cube-width.mjs` pour les largeurs du cube. Tokens et photos : `../../12-portfolio-public/design/`.

| # | Écran | HTML | Mobile 390×844 @2x | Desktop 1440×900 |
|---|---|---|---|---|
| 01 | Storyboard de la transition (3 images + chronologie) | `01-transition-storyboard.html` | `shots/01-transition-storyboard-m.png` | `shots/01-transition-storyboard-d.png` |
| 02 | États et cas limites (mouvement réduit, désactivée, repli) | `02-transition-states.html` | `shots/02-transition-states-m.png` | `shots/02-transition-states-d.png` |
| 03 | Accueil, cube **A Éclat** | `03-home-cube-A.html` | `shots/03-home-cube-A-m.png` | `shots/03-home-cube-A-d.png` |
| 04 | Accueil, cube **B Faille** | `04-home-cube-B.html` | `shots/04-home-cube-B-m.png` | `shots/04-home-cube-B-d.png` |
| 05 | Accueil, cube **C Arche** | `05-home-cube-C.html` | `shots/05-home-cube-C-m.png` | `shots/05-home-cube-C-d.png` |
| 06 | Comparatif A/B/C pour le choix du client | `06-cube-choix-client.html` | `shots/06-cube-choix-client-m.png` | `shots/06-cube-choix-client-d.png` |
| 07 | Admin Accueil (avec modifications) | `07-admin-accueil.html` | `shots/07-admin-accueil-m.png` | `shots/07-admin-accueil-d.png` |
| 08 | Admin Accueil (réglages par défaut, vide) | `08-admin-accueil-defaut.html` | `shots/08-admin-accueil-defaut-m.png` | `shots/08-admin-accueil-defaut-d.png` |
| 09 | Admin catégorie : slot Transition (C4) | `09-admin-categorie-transition.html` | `shots/09-admin-categorie-transition-m.png` | `shots/09-admin-categorie-transition-d.png` |
| — | Démo animée rejouable (non capturée) | `demo-transition.html` | — | — |

Mesures : 18/18 vues sans débordement, texte ≥ 14 px, cibles ≥ 44 px, contraste AA.
Photos : fichiers réels de `public/` ; noms de catégories illustratifs.

## Reprise (resume note)
Phase 16 : terminée (maquettes, contrat, critique, mesures). Rien à reprendre. Attente : choix du client sur la composition A/B/C (question 1 de la critique).
