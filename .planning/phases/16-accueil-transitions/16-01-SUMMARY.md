# Phase 16, plan 01: summary

Branch `phase/16-accueil-transitions` (from `milestone/v1.2`). Flat mode. One migration, FILE ONLY, not applied.

## Built
- `supabase/migrations/20261207000008_v12_site_settings.sql` (000006/000007 stay reserved to phase 13): `site_settings` (single row, `category_transition_enabled` default true, `collage_layout` 'a'|'b'|'c'), `site_images` (8 slots), `categories.transition_photo_ids uuid[]` (CHECK <= 3), RLS public read / `is_portfolio_admin()` write, public bucket `site-assets` with admin-only insert/delete policies, idempotent, commented rollback, guards on `is_portfolio_admin()` and `categories`.
- `src/lib/siteSettings.ts`: types, slot fallbacks (the 8 static files), pure resolvers, fail-soft reads (2.5 s abort timeout; any error gives the defaults), `pickTransitionPhotos` (chosen first, auto fill, cyclic repeat), `fetchTransitionConfig`, `fetchTransitionPreview`. Image sources are validated (local path or the configured Supabase host only) because next/image throws on other hosts.
- Home: `page.tsx` is now a Server Component (D-10, `force-dynamic`, anon client) rendering `HomeClient.tsx` (the former page) with props; `SiteImage` falls back to the static file on load error; cube = `home.css` (A/B/C geometry copied from the validated mockups, 6 px ring, mobile staggered pile, reveal armed by script so no-JS shows the tiles); `IntroAnimation` takes a `srcs` prop (D-07). i18n `home.heroAlt`, `home.collageAlt` FR+EN.
- Transition: `src/components/CategoryTransition.tsx` + `categoryTransition.css` (pure CSS animations, 3 strips up/down/up, name of the destination, timeline 580 / 700 / 1280 ms, guard 1800 ms). `categoryNav.ts` keeps `navigateToCategory` as the single entry and adds an interceptor hook; `portfolio/layout.tsx` mounts the provider with the server-computed config (fail-soft). Preload on selector open / link hover; 400 ms budget; no transition under reduced motion, when switched off, for the current category, or while one is running.
- Admin: `/admin/accueil` (switch, per-category preview, 8 image cards with upload via `compressImage` + `uploadFile('site-assets')`, 3 composition radios, sticky save bar), `actions.ts` (`saveHomeSettings`, `saveCategoryTransition`: admin only, validated, `revalidatePath('/')` and `/portfolio`, best-effort cleanup of replaced files), slot C4 filled (`CategoryTransitionSlot` + `TransitionPicker`, 3 max, numbered badges, AUTO preview, reset). ACCUEIL appended to the admin `NAV`.

## Verification (reproducible: `verify/`)
`mock-supabase.cjs` (state-file driven stand-in for the PostgREST/auth/storage calls) + `check.mjs` (Playwright headless chromium, 390x844@2x and 1440x900) against `next start -p 3107` of the production build: **72/72**. The real database has neither migration, hence the mock; no real write was made (the browser-side album read is intercepted; the optimizer may issue one read of a non-existent object on the real storage host in the "uploaded file unreachable" case).
Measured: A02 median 1323 ms, max 1334 ms; A03 directions; A04 route at ~620 ms; A05 32 ms; A07 guard 1806 ms; A08; A09 one pushState; A10 cube 641 x 720 at 1440; A11 compositions with geometry within 0.6 % of contract 2.2; A12 fallbacks (row absent, tables missing, 500, 6 s hang bounded at 2.7 s, 404 image, forbidden host, no JS, reduced motion); A13; A14/A15/A16; admin measured (no overflow, text >= 14 px, targets >= 44 px, AA). Cube screens match mockups 03 by eye.

## Decisions / deviations
- Unreadable or absent settings: transition OFF, composition A (mockup 08 "defaults: transition disabled"); the table default after migration is `true` (D-01). Needs the client's confirmation.
- `IntroAnimation` was only given `srcs` (D-07); the transition is its own component (vertical strips, name, 1.28 s per contract) rather than a parametrised `IntroAnimation` (D-05 wording).
- Strips use the 640 px / q=75 optimised variant (Next 16 allows only q=75 by default).
- An origin slot may keep an alt text (row with the static path).

## Not proven
Real database and storage after the migration, real upload to the bucket, RLS behaviour, Safari/Firefox/real touch devices, screen reader output, build on Vercel, behaviour with large real photos on slow mobile networks (400 ms budget then no transition).
