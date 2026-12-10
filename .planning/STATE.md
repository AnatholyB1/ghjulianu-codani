---
gsd_state_version: 1.0
milestone: v1.2
milestone_name: Portfolio par catégories & contacts pros
status: milestone_complete
last_updated: "2026-12-10T18:00:00.000Z"
last_activity: 2026-12-10
progress:
  total_phases: 6
  completed_phases: 6
  total_plans: 0
  completed_plans: 0
  percent: 100
---

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-07)

**Core value:** Remplacer le jour/nuit par des catégories libres (portfolio, albums, stats), appliquer les retouches du mail client « MODIF SITE » et suivre les contacts pros des albums privés.
**Current focus:** Phase 11 — Catégories de portfolio & retrait du jour/nuit

## Current Position

Phase: 11 of 16 (Catégories de portfolio & retrait du jour/nuit) — v1.2 phases 11-16
Plan: —
Status: v1.2 livré et archivé
Last activity: 2026-12-07 — Roadmap v1.2 created (6 phases, 30/30 requirements mapped)

Progress: [██████████] 100%

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260919-sax | Diagnose prod issue: album thumbnail import failures since end of Aug, slow image import/loading; restore compression regression + parallelize bulk upload | 2026-09-19 | 88a4ef0 | [260919-sax-j-ai-un-petit-soucis-en-prod-depuis-la-f](./quick/260919-sax-j-ai-un-petit-soucis-en-prod-depuis-la-f/) |

## Decisions

- Used IF NOT EXISTS guard in migration 007 for idempotency (03-01)
- is_day field in AlbumPhoto placed between alt and sort_order, matching PortfolioPhoto convention (03-01)
- UUID whitelist validation in bulkUpdatePortfolioPhotoDay before DB query (03-02)
- radioLabelSm added as separate constant (0.62rem) to avoid visual regression on existing radioLabel (0.7rem) (03-04)
- Badges in DraggablePhotoGrid at bottom:3px to avoid conflict with delete button at top:3px (03-05)
- Inheritance is app-level only — no DB computed columns (03-05)
- WelcomeModal ssr:false moved to WelcomeModalLoader client wrapper — Next.js App Router does not allow dynamic() with ssr:false in Server Components (04-06 fix)
- Seq Scans on portfolio_photos/albums are correct at current table sizes (58/20 rows); is_day index will activate at scale (04-07)
- v1.2 roadmap: DN-03 (retrait de `is_day` en base) placé en phase 14 avec STAT-01, car les vues KPI (events.is_day, events_daily.is_day) lisent encore la colonne ; DN-01/DN-02 (retrait UI) restent en phase 11
- v1.2 roadmap: HOME-* en dernière phase (16), à la demande du client (optionnels)

## Todos / Blockers

- NAV-02 probablement déjà en partie livré par le commit 1d39295 (toggle FR/EN agrandi + traductions) : à vérifier en phase 14
- Liaison photo ↔ catégorie : PCAT-01 autorise plusieurs catégories par photo ⇒ table de liaison (pas une simple colonne `category_id`) ; l'ordre manuel par catégorie (PCAT-08) doit vivre sur cette liaison

## Session Continuity

Last session: 2026-12-07
Stopped at: Roadmap v1.2 créée
Next: `/gsd:plan-phase 11`
