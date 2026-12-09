# Phase 12 : Goal-backward verification (pass C)

Goal (ROADMAP): the visitor browses the portfolio category by category, EVENTS by default, with clean indexable URLs.
Branch `audit/phase-12` from `milestone/v1.2`. Data = mock Supabase fixture (real DB has no phase 11 migration), production build on port 3114, Chromium headless shell (Playwright 1.65, `PW_EXE` override because the package wants build 1254, installed is 1255).

## Re-run of the builder harness (`verify/check.mjs`)
normal 62/62, single 8/8, none 8/8, error 4/4, no-JS 4/4 = **86/86 reproduced** (mock fixture only: the claim is true for the fixture, not for real data). Console noise (404/400, `_vercel/insights`) comes from the dev-less environment, unrelated to the phase.

## Measured beyond the harness
| Probe | Result |
|---|---|
| Zoom 200 % (720x450 CSS px) | no horizontal overflow, list inside viewport (221..413 of 720), button 52px high, no title/box overlap |
| Zoom 400 % / reflow (320x256) | no overflow, list 24..296 of 320 |
| CLS (1440, full scroll) | 0 |
| Images | 384px request at 1440, 512px at 390@2x; 4 priority, others lazy; fixed width/height |
| Keyboard only | Tab order Navbar then selector; Enter/Space opens and focuses current link, arrows wrap, Escape returns to button, Tab out closes (harness + own run) |
| Lightbox via keyboard | opens, Escape closes, but focus is not moved into the dialog and Tab reaches background tiles; `aria-modal` without label (MEDIUM in 12-REVIEW, shared component) |
| Browser Back | URL and live region follow ("EVENTS : 16 photos"), `h1` persists |
| Random order | og:image differs per request (MEDIUM) |
| Not measurable here | screen reader output, Safari/Firefox, real touch devices, real Supabase data, Vercel runtime |

## Requirements
| Req | Verdict | Proof |
|---|---|---|
| PCAT-02 `/portfolio` shows EVENTS | VERIFIED (fixture) | `/portfolio` 200 renders default category with server-rendered tiles; manual order stable and random reshuffled per request (harness); `index.ok=false` gives 500 not an empty page. Real data pending phase 11 migration. |
| PCAT-03 `/portfolio/<slug>`, unknown = 404 | VERIFIED | curl: `/portfolio/djs` 200, `/portfolio/zzz` 404 (+noindex), `/portfolio/events` 308 to `/portfolio` (no loop, single canonical URL), `/portfolio/DJS` 404. |
| PCAT-04 selector + FR/EN help text | VERIFIED (Chromium) / screen reader HUMAN_NEEDED | Disclosure button with `aria-expanded/controls`, real links in HTML (4 in `#cs-list`), `aria-current`, 44px+ targets, AA contrast, reduced motion, no-JS `<noscript>` list, FR and EN `help` present (21/21 keys parity). Small gap: help text visible without JS (LOW). |
| PCAT-05 old animation removed | HUMAN_NEEDED | Day/night modal, transition videos and 300 ms fade are gone (grep: no `useDayNight`/`WelcomeModal` in `src/app/portfolio`). The scroll-in reveal is kept on purpose (D-08, >=1100px, off under reduced motion): if the client regards that as "the animation", it is a one-line removal of the `@media (min-width:1100px)` block. Needs the client's opinion. |
| PCAT-09 SEO metadata + sitemap | PARTIAL | Verified: per-page title/description, clean canonical (never `/portfolio/events`), empty category `noindex`, sitemap lists `/portfolio/djs|corporate|portraits` only (non-default, non-empty), sitemap falls back to static on read error (200). Gap: OG image unstable in random mode (MEDIUM); `/portfolio` kept in sitemap while possibly noindex (LOW). |

## Open items
1. Fix OG determinism (MEDIUM), Lightbox focus management (MEDIUM, shared with albums).
2. Re-run the harness against real data once the phase 11 migration is applied (not done here: no real-DB writes, migrations not applied).
3. PCAT-05 client decision on the scroll reveal.
