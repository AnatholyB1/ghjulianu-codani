# Phase 12 : Review fixes

Branch `fix/phase-12-audit` (from `milestone/v1.2`). Harness `verify/check.mjs` run on port 3112 (production build, mock Supabase fixture loaded by `NODE_OPTIONS --require`, which opens no port of its own): normal 68 + single 9 + none 9 + error 4 + nojs 4 = all pass (previous 86 plus 8 new checks, one of them informational).

| # | Finding | Disposition | Commit |
|---|---|---|---|
| 1 | MEDIUM og:image unstable in random mode | FIXED. `loadCategoryCover` (data.ts) reads the lowest link `sort_order` (tie-break `photo_id`, `limit(1)`) apart from the shuffled grid. 3 curls of `/portfolio` give the same `og:image`. | 0a24152 |
| 2 | MEDIUM Lightbox focus | FIXED in the shared `Lightbox.tsx`, backward compatible (same props, new optional `label`, default "Photo agrandie"): Close focused on open, Tab/Shift+Tab trap, `role=dialog aria-modal aria-label`, opener focus restored on close. Albums (`AlbumPageClient`) is the other user, unchanged call site. | ee740dc |
| 3 | LOW 1000-row truncation | FIXED. Link read paged with `.range()` (1000 per page, stable order category_id, photo_id, 100 pages cap; a failed page is a failed read). `getPortfolioPhotos` (C1, photos of one category) is not paged: out of scope here. | 02cd1a9 |
| 4 | LOW `%E0%A4%A` gives 500 | FIXED for `/portfolio/*` only, in `src/proxy.ts`: a path that does not decode returns a plain 404 (`X-Robots-Tag: noindex`, no-store). A rewrite to a missing slug did not work (the framework still decodes the original params). `/albums/%E0%A4%A` untouched (still 500, as asked). | 53bec23 |
| 5 | LOW double 308 on `/portfolio/events/` | DOCUMENTED, not changed. First hop is the framework trailing-slash normalisation (`/portfolio/events`), second the page `permanentRedirect('/portfolio')`. Collapsing it needs a static `redirects()` entry per default slug, but the default category is database-driven (renamable), so a hard-coded rule would go stale. No loop, only an extra hop for a URL nobody links. | - |
| 6 | LOW `/portfolio` in sitemap with empty default | FIXED. Omitted when the default category has 0 photos; kept on a read error (unknown state, as before). `lastModified` stays `now` (pre-existing pattern). | c6c62a6 |
| 7 | LOW help text visible without JS | DOCUMENTED: wanted, permanent text (client decision). | - |
| 8 | LOW `force-dynamic`, no-store, 3 reads per visit | DOCUMENTED: inherent to the per-request shuffle (D-02/D-03); the cover read adds no extra round trip on pages already doing the grid read only when the category is random (metadata and page now do 1 cover read + 1 photo read). Optional later: short `revalidate` on the index. | - |
| 9 | LOW PCAT-05 "l'animation" | DOCUMENTED: client decision, unchanged. | - |

Note on cost: the cover read is one extra small request per `/portfolio*` hit (index x2 reads + grid read + cover read, 4 instead of 3).

Harness additions (commit 4a7692c): og:image identical on 3 fetches, Close focus + dialog label, 12 Tab + 12 Shift+Tab stay in the dialog, focus restored to the opening tile, `/portfolio/%E0%A4%A` is 404, sitemap with/without `/portfolio` (single / none), info line on the redirect hops.

Gate (before and after merging `milestone/v1.2`): `tsc --noEmit`, eslint on touched files (one pre-existing warning in Lightbox, ternary used as a statement), `npm run build`.
