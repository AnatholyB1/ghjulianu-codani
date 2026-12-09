# Phase 12, plan 01 : summary

Branch `phase/12-portfolio-public` (from `milestone/v1.2`). Flat mode, no migration.

## Built
- `src/app/portfolio/layout.tsx` (server, dynamic) reads the category index once per request (`data.ts`, React `cache`) and hands it to `PortfolioShell` (client): title, `CategorySelector`, permanent help text, `role=status` live region. It persists between `/portfolio` and `/portfolio/[slug]` (C3).
- `page.tsx` = default category; `[slug]/page.tsx` = others: default slug -> `permanentRedirect('/portfolio')` (308, generic on `is_default`, so it also covers a legacy slug), unknown -> `notFound()` (404 rendered by `portfolio/not-found.tsx` inside the layout), empty category -> 200 + noindex + empty state with a link to the first category that has photos.
- Selector: disclosure button + `<ul id=cs-list>` of real links (in the HTML while closed, `visibility:hidden`), keyboard (Enter/Space/ArrowDown open and focus the current link, arrows/Home/End, Escape, Tab out, outside click), inert `<p>` box when there is nothing to switch to, `<noscript>` inline list. Navigation goes through `navigateToCategory(slug, router, isDefault)` (`categoryNav.ts`, C3), which pushes the route and focuses the `<h1>`.
- `PortfolioGrid` presentation only (props), `data-track-category` (C2), next/image, scroll reveal kept but only from 1100px, only after hydration, never under reduced motion. Old fetch, fade, `PortfolioHeading` removed.
- `src/lib/portfolioIndex.ts`: `fetchPortfolioIndex(db)` (categories + counts, reports read errors, which the C1 helpers swallow) used by layout, pages, metadata and sitemap. C1 `categories.ts` untouched.
- Metadata per D-09 (title, description, clean canonical, OG = first photo, `robots: noindex` for empty). `sitemap.ts` async + `force-dynamic` (otherwise Next prerenders it at build and freezes the list), anon client, static fallback on any error.
- i18n `portfolio` namespace FR+EN (all contract keys + `none`, `loadedOne`, `photoAlt`, `unavailable*`, `retry`); old `loading`/`empty`/`loaded` replaced.
- Decision beyond the CONTEXT: a failed read (Supabase down, migration missing) yields a 500 with an "unavailable" state (`error.tsx`), never a 404 (would de-index valid slugs) nor a fake empty page.

## Verification (reproducible, `verify/`)
`mock-supabase.cjs` (a `--require` fetch stand-in for the 3 PostgREST reads: scenarios normal/single/none/error; needed because the real DB has no phase 11 migration) + `check.mjs` (Playwright headless chromium, 390x844@2x and 1440x900, FR and EN) + `shots/` + `*-report.json`. Run against `next start -p 3105` of the production build.
- normal 62/62, single 8/8, none 8/8, no-JS 4/4, error 4/4. Measured per screen on the new chrome: no horizontal overflow, text >= 14px, targets >= 44px, AA contrast; widths 360/560/561/768/1099/1100/1920 no overflow or title/box overlap; columnCount 2 (390) / 4 (1440).
- Behaviour: keyboard flow, focus on H1 after navigation, live region "DJS : 7 photos", same `<h1>` node across navigation, aria-current, lightbox, random reshuffle vs stable manual order, reduced motion (0 animations, no hidden tile).
- curl: `/portfolio/events` 308 -> `/portfolio`; `/portfolio/zzz` 404; 4 links in `#cs-list` in the initial HTML; canonical clean; empty category `noindex` and absent from the sitemap; sitemap lists `/portfolio/djs|corporate|portraits`.
- Screens compared by eye with the validated mockups (S1, S2, S4, S5, S8 match).
- Real (unmigrated) Supabase: `/portfolio*` returns 500 and the sitemap stays static: expected until the phase 11 migration is applied.

## Requirements
PCAT-02, 03, 04, 05, 09: implemented and verified as above.

## Not proven
Real data (only the fixture), real Supabase after migration, Safari/Firefox/real touch devices, screen reader output, view-beacon (`/api/track`) accepting events (fixture photo URLs are http so it answers 400; phase 14 territory), build-time behaviour on Vercel.
