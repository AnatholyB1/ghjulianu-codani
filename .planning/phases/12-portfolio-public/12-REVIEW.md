# Phase 12 : Code review (pass A)

Branch `audit/phase-12` (from `milestone/v1.2`, HEAD `f0e871d`). Read-only audit. Scope: `src/app/portfolio/**`, `src/app/sitemap.ts`, `src/lib/portfolioIndex.ts`, i18n namespace `portfolio`.
Gate: `tsc --noEmit` 0 errors, `eslint` (scope) 0 problems, `next build` OK (`/portfolio` and `/portfolio/[slug]` are dynamic, `/sitemap.xml` dynamic).

## Findings

| Sev | Location | Problem | Fix |
|---|---|---|---|
| MEDIUM | `CategoryView.tsx:43-47`, `data.ts:11-14` | OG image = first photo of the category after the server shuffle (D-02). In random mode (EVENTS default) `og:image` changes on every request (observed `droite.jpg`, `IMG_1022-2.jpg`, `furtive-109.jpg` in three consecutive curls). Facebook/LinkedIn/WhatsApp scrapers cache the first one, a re-scrape yields another; the preview of the main page is non-deterministic. | Pick the OG photo deterministically (lowest `sort_order`, or most recent) with a separate read that does not go through the shuffle. |
| MEDIUM | `PortfolioGrid.tsx:104` (shared `src/components/Lightbox.tsx`) | Keyboard-only: Enter on a tile opens the lightbox but focus stays on the tile behind (measured `activeElement` = "Ouvrir la photo 1 sur 16"), Tab walks the background tiles (7 Tabs = tiles 2..7), `aria-modal="true"` without `aria-label`, no focus trap. Close (Escape) works, focus is "restored" only because it never left. Arrow keys work through a window listener. | In Lightbox: focus the close button on open, trap Tab, add `aria-label`, restore the opener on close (store `document.activeElement`). Shared component, so fix once for albums too. |
| LOW | `portfolioIndex.ts:25`, `categories.ts:64` | `portfolio_photo_categories select category_id` has no range: PostgREST `max-rows` (1000 by default) silently truncates. Past 1000 links, counts drop, a populated category can become "empty" (noindex, out of selector and sitemap) with no error. Latent (about 60 photos today). | Count per category with `{ count: 'exact', head: true }` or an RPC/view, or paginate with `.range()`. |
| LOW | `src/app/portfolio/[slug]/page.tsx` | Malformed percent-escape (`/portfolio/%E0%A4%A`) returns 500 instead of 404/400. Same on `/albums/%E0%A4%A` (framework behaviour on dynamic params), so not specific to the phase. | Ignore or handle globally. |
| LOW | `[slug]/page.tsx:21`, routing | `/portfolio/events/` gives two hops: 308 `/portfolio/events` then 308 `/portfolio`. No loop (verified), only an extra hop. | None needed. |
| LOW | `sitemap.ts:19` | `/portfolio` stays in the static routes even if the default category is empty (the page is then `noindex`): sitemap/robots contradiction. `lastModified: now` on every URL (pre-existing pattern). | Add `/portfolio` only if EVENTS has photos; use the max `created_at` of photos as `lastModified`. |
| LOW | `PortfolioShell.tsx:75-79` | Without JS the selector box is hidden by the `<noscript>` style but the help sentence "Cliquez sur la catégorie..." stays visible and points to a non-existent control. | Put the help inside a JS-only wrapper or reword in `<noscript>`. |
| LOW | `layout.tsx:9` | `force-dynamic` + cookie client: every `/portfolio*` hit costs 2 index reads + 1 photo read, header `Cache-Control: private, no-store`. Inherent to D-02 (random per request) but also applies to `manual` categories. | Optional: cache the index with a short `revalidate`, skip no-store for manual mode. |
| LOW | `CategoryView.tsx:15` | Category with `photoCount > 0` whose photo read comes back empty throws (500). Correct choice (no fake empty page), noted as intended. | None. |

## Checked without findings
- Routing: `/portfolio/events` 308 to `/portfolio`, `/portfolio/zzz` 404 (real HTTP 404 and `noindex`), `/portfolio/DJS` 404 (slugs case-sensitive, lowercase by `slugify`), `/portfolio/..%2fadmin` 404, `?x=<script>` ignored. Slug is only compared with `===` to loaded rows (no query built from it, no injection). Rendering via React text/attributes, no `dangerouslySetInnerHTML`.
- Read failure: index `ok:false` gives 500 + `error.tsx` on `/portfolio`, `/portfolio/<slug>` (including unknown slug and default slug), sitemap stays 200 and static (error scenario).
- Metadata: clean canonical (never `/portfolio/events`), empty category `noindex`, titles/descriptions per D-09, OG falls back to `/opengraph-image`.
- Day/night: no `useDayNight`, `WelcomeModal`, video or fade left in `src/app/portfolio/**`; `PortfolioHeading.tsx` removed.
- i18n: FR and EN `portfolio` namespaces have the same 21 keys, all keys used by the code exist.
- CSS: reduced-motion disables transitions/animations and the reveal never hides tiles under `prefers-reduced-motion` or below 1100px; tiles are visible in SSR (reveal armed after hydration only); `width/height` on every image, `sizes` correct (384px request at 1440, 512px at 390@2x), first four images `priority`.
