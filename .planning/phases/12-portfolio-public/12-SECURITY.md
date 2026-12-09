# Phase 12 : Security audit (pass B)

Branch `audit/phase-12`. No write to any database; migrations not applied; mock Supabase fixture only (the real DB lacks the phase 11 migration).

## Verdict: no critical, high or medium security finding. Surface = anonymous read-only.

| Threat | Result | Evidence |
|---|---|---|
| Injection through slug / query string | CLEAN | Slug is only compared in memory (`categories.find(c => c.slug === slug)`) to rows already read; no query is built from it. `/portfolio/..%2fadmin`, `%00`, `?x=<script>` give 404 / ignored. Output goes through React escaping; `data-track-category={slug}` is an escaped attribute. Slugs are `[a-z0-9-]` (`slugify`), so `encodeURIComponent` in the sitemap vs raw in `categoryHref` is equivalent. |
| Open redirect | CLEAN | `permanentRedirect('/portfolio')` constant target; client navigation builds `/portfolio/${encodeURIComponent(slug)}` from server-supplied slugs. |
| Data leak (private categories/albums) | CLEAN | Phase 12 reads only `categories`, `portfolio_photo_categories`, `portfolio_photos` (public by design: `categories_public_read`, `portfolio_public_read`, `portfolio_photo_categories_public_read` USING true). No album/private-album table is touched. No `service_role` import in scope. The sitemap uses the anon key without session (`persistSession:false`). |
| Cookie client on pages | NOTE (info) | `data.ts` uses the cookie-bound server client; for a signed-in admin the same public rows come back (all three tables are public-read), so no elevation of what is shown. Anonymous visitors use the anon role. |
| Error disclosure | CLEAN | `throw new Error('portfolio: ...')` messages are not rendered (`error.tsx` shows a fixed i18n text; production digest only). Failed reads return 500, never a different data set. |
| Cache poisoning / shuffle | CLEAN | `force-dynamic`, `Cache-Control: private, no-cache, no-store` observed; the random order is not shared between visitors by a CDN. Side effect: unstable `og:image` (see 12-REVIEW, MEDIUM). |
| SEO safety | CLEAN | Empty category `<meta name="robots" content="noindex">`, unknown slug `noindex` + HTTP 404, canonical absolute via `metadataBase`, absent from sitemap. `/portfolio/zzz` is not indexable. |
| DoS / amplification | LOW | Each uncached request does 3 reads (index x2 tables, photos); no per-IP limit, each read is cheap and bounded by 1000 rows (PostgREST). Acceptable at this traffic; mitigation: short revalidate on the index. |
| XSS via alt/name | CLEAN | Category name and photo alt rendered as text/attribute by React; OG meta via Next metadata API (escaped). |
| Dependency / secrets | CLEAN | `.env.local` copied for the build, never printed or committed (git-ignored). No secret in scope files. |

## Probes run (all against production build, port 3114, scenarios normal/single/none/error)
`/portfolio/events` 308; `/portfolio/events/` 308 then 308 (no loop); `/portfolio/zzz` 404; `/portfolio/DJS` 404; `/portfolio/%00` 404; `/portfolio/..%2fadmin` 404; `/portfolio/%E0%A4%A` 500 (framework, same on `/albums/...`, low); `/portfolio/djs?x=<script>` 200 ignored; error scenario: 500 on all `/portfolio*`, sitemap 200.
