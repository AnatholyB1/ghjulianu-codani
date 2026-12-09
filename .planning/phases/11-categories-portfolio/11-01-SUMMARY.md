# Phase 11, plan 01 : summary

Branch `phase/11-categories` (from `milestone/v1.2`). Flat GSD, one plan.

## Built
- Migration `supabase/migrations/20261207000001_v12_categories_portfolio.sql` (not applied anywhere): `categories.is_default/position/portfolio_order`, protected EVENTS (reused or seeded), table `portfolio_photo_categories` (PK photo+category, per-category `sort_order`, cascade), RLS (public read, `is_portfolio_admin()` writes, guard at top), backfill of all portfolio photos and uncategorised albums to EVENTS, delete/update protection triggers, commented rollback. Tested on a throwaway local Postgres 18: `verify/migration-test.sql` and `verify/migration-test-output.txt`.
- `src/lib/categories.ts` (contract C1: `listCategories`, `getDefaultCategory`, `getCategoryBySlug`, `getPortfolioPhotos`, `slugify`, `sortCategories`, `shuffle`; the caller passes its Supabase client).
- Server actions in `src/app/admin/actions.ts`: create / rename (slug kept) / delete (albums moved to EVENTS first) / move / order mode, add / remove / assign / bulk assign / reorder photos, library delete, new photo linked first in its category. Day/night actions removed.
- Admin UI: `/admin/portfolio` hub and `/admin/portfolio/[id]` per the validated mockups (see `verify/`); `CategoryTransitionSlot` placeholder (C4).
- Public: day/night removed everywhere (toggle, store, provider, welcome modal, overlay, videos, `.day` CSS, newsletter and delivery themes); `/portfolio` shows EVENTS through the link table with the category's order mode; albums track is one row.
- Admin: day/night removed from album form, badges, photo grids; album category select has no empty option, EVENTS first.

## Requirements
| Req | Status | Evidence |
|---|---|---|
| DN-01 | Done | grep of `src` finds no use of the removed modules; build green; public pages render without theme code |
| DN-02 | Done | admin day/night UI and actions removed (`is_day` column and tracking untouched) |
| PCAT-01 | Done (UI), DB proven | link table tested; dialogs rendered in harness; actions not run against Supabase |
| PCAT-06 | Done (UI) | hub and `[id]` pages, 34 harness screenshots, M1 to M4: 0 violations |
| PCAT-07 | DB proven, UI rendered | triggers refuse delete, un-default, re-slug, second default (test output); server action path not run end to end |
| PCAT-08 | UI + keyboard proven | M6 report: Space/arrows reorder, Escape restores; random/manual stored per category |

## Gate
`npx tsc --noEmit` clean (twice), `npm run build` green. `npx eslint`: 26 errors in files/lines not touched by this phase (mentions-legales, IntroAnimation, Navbar, LanguageContext, app/page.tsx effects, AlbumSortableList refs/entities); all admin portfolio files clean.

## Not proven
- Server actions against a real Supabase (no auth/DB here): error texts (name taken, EVENTS refusal), delete counts, M7 and M8.
- Mouse drag and drop, reduced motion (M5), the real `/admin` nav shell render, public `/portfolio` rendering with real data.
- Migration numbered `...000001` (reserved for phase 11 in CONTEXT) so it sorts before phase 15's `...000002`.
