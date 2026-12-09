# Phase 16 - Verification (goal-backward)

Goal: the admin personalises the home visuals and the category transition reuses the site's entry effect.
Method: re-ran the builder's harness (`verify/check.mjs`, mock Supabase, production build, port 3110, chromium headless shell 1255 via PW_EXE, run from the repo root because `check.mjs` reads `public/...` relative to the cwd) plus extra probes. Harness result: home and transition suites all `ok` (no FAIL line), admin suite 26/26 ok, consistent with the claimed 72/72. Gate: tsc clean, build OK, eslint clean on phase files.

| Req | Verdict | Evidence |
|---|---|---|
| HOME-01 transition 3 photos on category change | VERIFIED (mock) | A02 median 1334 ms; A03 strips up/down/up; A04 route at 617-1007 ms while covered; name of the destination shown (DJS); A09 one pushState; Back not replayed (overlay count 1/1, page changes); reduced motion: no overlay, 54 ms; guard 1816 ms with a 3 s route; keyboard only: Tab x19 reaches the selector, Enter opens, Tab to CORPORATE, Enter plays the overlay (aria-hidden), ends at /portfolio/corporate with focus on `#portfolio-title`. |
| HOME-02 admin picks the photos and can disable | PARTIAL | A06 switch off gives plain navigation; slot C4 (3 max, badges in order, AUTO, reset) verified; but a save after a failed settings read silently turns the transition off (review finding 1). Real DB behaviour unproven. |
| HOME-03 admin replaces home images, visible on public site | HUMAN_NEEDED | A16 on mock: save persists, home shows new alt/composition, unreachable file falls back to the static one. Real upload to `site-assets`, RLS and storage limits cannot be proven before the migration is applied (bucket has no size/type limit, finding 4). |
| HOME-04 4 cube images large, irregular, admin can change | VERIFIED (mock) | Cube A default (DEFAULT_SETTINGS and migration default 'a'); A10 641x720 at 1440; geometry of A/B/C within 0.6 % of contract 2.2; mobile no overflow (A13, height 640); layout change saved and reflected on reload. |

Mockup validation (V12-OPEN-QUESTIONS): cube A by default: yes; transition shows the destination category name: yes; not replayed on Back: yes.

## Measured beyond the harness
- Zoom 200 % (720x450 css): home no horizontal overflow, cube 648x640; /portfolio no overflow. Zoom 400 % (360 css): /portfolio no overflow; home `scrollWidth` 378 vs 360 (`.event-arrow`, pre-existing, cube 312 px fits).
- Keyboard only: see HOME-01.
- LCP (slow 4G emulation, latency 150 ms, 1.6 Mbit/s): desktop LCP 2224 ms on the hero (`furtive-109.jpg`, w=1920, preloaded with imagesrcset), mobile 776 ms (w=828); CLS 0.003 / 0.004. Hero is preloaded and `priority`. Not measured: real Vercel edge, real large uploads.
- Fail-soft: row absent / tables missing / 500 / hang: home always 200 (hang bounded 2.7 s).

## Not proven
Real database and storage after migration, RLS in situ, Safari/Firefox/real touch, screen reader output, Vercel build, large real photos on slow networks.

## Gaps to close before sign-off
1. Admin save must not write unreadable defaults (finding 1).
2. Cache/parallelise the settings reads (findings 2 and 3).
3. Bucket size/type limits (finding 4).
4. Client decision: transition ON at deploy (table default true) or OFF.
