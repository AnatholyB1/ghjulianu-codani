# Phase 12 — Maquettes (portfolio public par catégorie)

Contrat : `../12-DESIGN-CONTRACT.md` · Critique : `../12-DESIGN-CRITIQUE.md`.
Régénérer : `node build.mjs` puis `PW_DIR=<dossier avec node_modules/playwright> node shoot.mjs .` (Chrome installé, PNG dans `shots/`, rapport `measure-report.json`). `node widths.mjs` pour les largeurs intermédiaires.
Prototypes HTML statiques (ouvrir dans un navigateur : le sélecteur est montré dans son état figé ; le chevron s'anime une fois). Thème nuit uniquement.

| Écran | HTML | Mobile 390×844 @2x | Desktop 1440×900 |
|---|---|---|---|
| S1 sélecteur fermé | `01-selector-closed.html` | `shots/01-selector-closed-m.png` | `shots/01-selector-closed-d.png` |
| S2 sélecteur ouvert + focus clavier | `02-selector-open.html` | `shots/02-selector-open-m.png` | `shots/02-selector-open-d.png` |
| S3 catégorie DJS | `03-category-grid.html` | `shots/03-category-grid-m.png` | `shots/03-category-grid-d.png` |
| S4 catégorie vide | `04-category-empty.html` | `shots/04-category-empty-m.png` | `shots/04-category-empty-d.png` |
| S5 404 slug inconnu | `05-not-found.html` | `shots/05-not-found-m.png` | `shots/05-not-found-d.png` |
| S6 une seule catégorie | `06-single-category.html` | `shots/06-single-category-m.png` | `shots/06-single-category-d.png` |
| S7 portfolio entièrement vide | `07-portfolio-empty.html` | `shots/07-portfolio-empty-m.png` | `shots/07-portfolio-empty-d.png` |
| S8 sans JavaScript | `08-no-js.html` | `shots/08-no-js-m.png` | `shots/08-no-js-d.png` |
Versions anglaises : même nom avec le suffixe `-en` (ex. `01-selector-closed-en.html`).

Mesures : 32/32 vues sans débordement, texte ≥ 14 px, cibles ≥ 44 px, contraste AA (Navbar/Footer existants exclus, voir critique).
Photos : 10 fichiers réels de `public/` réduits à 900 px (`assets/`). Noms de catégories et répartition des photos : illustratifs.

## Reprise (resume note)
Phase 12 : terminée (maquettes, contrat, critique, mesures). Rien à reprendre. Les assets et `tokens.css` sont réutilisés par `../../16-accueil-transitions/design/`.
