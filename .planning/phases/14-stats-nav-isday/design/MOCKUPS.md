# Mockups : Phase 14 (barre du haut, langue, stats par catégorie)

Static HTML + CSS. All data is SAMPLE; the hero photo is a real repo file. Regenerate: `node build.mjs`. Render + measure: `node ../../13-albums-categories/design/measure.mjs . '^(nav|stats)' measure-report.json` (`EXTRA=1` adds widths 320, 360, 1024, 1180, 1181, 1280 -> `measure-extra.json`). PNGs in `shots/` (390x844 @2x and 1440x900, full page). Tokens: `../../13-albums-categories/design/tokens.css`; header CSS: `nav.css`; stats reuse `../../10-kpis-admin/design/stats.css` + `stats-cat.css`.

| File | State |
|---|---|
| `nav-fr.html` | barre FR, Albums actif (desktop 88 px / mobile 64 px) |
| `nav-en.html` | barre EN, Portfolio actif |
| `nav-focus.html` | focus clavier sur « English » |
| `nav-scrolled.html` | après défilement (fond + flou) |
| `nav-menu-open.html` / `nav-menu-open-en.html` | menu mobile ouvert (aux 1440 px le menu n'existe pas : rendu = barre normale) |
| `stats-categories.html` | panneau « Par catégorie » avec contenu (inclut Sans catégorie, Catégorie supprimée) |
| `stats-categories-tables.html` | tableau alternatif ouvert |
| `stats-categories-empty.html` | vide |

Contract: `14-DESIGN-CONTRACT.md`. Review: `14-DESIGN-CRITIQUE.md`. Measures: `measure-report.json` (0 overflow / small text / small tap / low contrast on 18 renders), `measure-extra.json` (barre sans débordement aux 6 largeurs).

## Resume note
State at last commit: all screens, contract, critique and index done. If resuming after a cut: re-run `node build.mjs` and the measure commands, verify `git status` is clean, then only polish.
