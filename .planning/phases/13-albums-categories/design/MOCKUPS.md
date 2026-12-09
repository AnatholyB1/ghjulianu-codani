# Mockups : Phase 13 (albums par catégorie)

Static HTML + CSS (no JS). Open any file directly. All data is SAMPLE; photos are real files from `/public` (reused). Regenerate: `node build.mjs`. Render + measure: `node measure.mjs . '^(albums|admin)' measure-report.json` (resolves Playwright from a sibling worktree, uses installed Chrome; set `EXTRA=1` for extra widths). PNGs in `shots/` (`<page>-mobile.png` 390x844 @2x full page, `<page>-desktop.png` 1440x900 @1x full page).

| File | State |
|---|---|
| `albums-2cat.html` | 2 catégories, roue 1 agrandie (survol / centre) |
| `albums-2cat-focus.html` | idem, focus clavier sur une carte |
| `albums-2cat-en.html` | microcopy EN |
| `albums-4cat.html` | 4 catégories (dont une à 1 album), roue 2 agrandie |
| `albums-empty.html` / `albums-empty-en.html` | aucun album |
| `albums-effect.html` | planche avant / après / option B de l'effet de défilement (ALB-03) |
| `admin-albums-list.html` | liste, récents en haut, bouton de tri par date |
| `admin-albums-sort-confirm.html` | confirmation inline du tri |
| `admin-albums-sorted.html` | tri effectué |
| `admin-albums-filtered.html` | vue filtrée par catégorie (glisser désactivé) |
| `admin-albums-empty.html` | aucun album |

Shared: `tokens.css` (site tokens, also used by phase 14), `shared.mjs` (header builder), `albums.css`, `admin-albums.css`. Header CSS lives in `../../14-stats-nav-isday/design/nav.css`.
Contract: `13-DESIGN-CONTRACT.md`. Review: `13-DESIGN-CRITIQUE.md`. Measures: `measure-report.json` (0 overflow / small text / small tap / low contrast on all 22 renders).

## Resume note
State at last commit: all screens, contract, critique and index done. If resuming after a cut: re-run `node build.mjs` and the measure command above, verify `git status` is clean, then only polish (no scope left).
