# Phase 16 - Review fixes

Branch `fix/phase-16-audit` (from `milestone/v1.2`). Nothing applied to the real database, no migration applied, no push.

| Finding | Disposition | Commit |
|---|---|---|
| M1 editor overwrites settings after a failed read | FIXED: when `readFailed`, Enregistrer is disabled (button and `save()` guard) with a FR/EN message in the callout and the save bar. Chosen over "send only touched fields" because the action upserts the whole settings row, so a partial save would need a new contract. | be41e92 |
| M2 /portfolio TTFB (3 sequential reads) | FIXED: `src/lib/transitionConfig.ts` (`unstable_cache`, tag `transition-config`, 300 s safety TTL, anon client) read in `Promise.all` with the index. Expired immediately (`revalidateTag(tag, {expire:0})`) by `revalidateCategories`, `revalidatePortfolio` (all category/link/photo actions) and both accueil actions. A failed read throws inside the cache so it is never stored; the layout falls back to `EMPTY_TRANSITION`. 2.5 s timeouts kept. | 8c9a664 |
| M3 home `force-dynamic` | FIXED: `revalidate = 3600`. At build a failed read renders the defaults; at revalidation a failed read throws so Next keeps the previous page (an earlier `connection()` attempt did not stop the build from baking defaults, replaced). | d99d982, a9edd40 |
| M4 bucket and uploadFile | FIXED: migration 20261207000008 (not applied) sets `file_size_limit` 10 MB and jpeg/png/webp/avif, `ON CONFLICT DO UPDATE`; `uploadFile` whitelists the 5 buckets used by the admin UI and derives the extension from the validated MIME (`src/lib/uploadPolicy.ts`). Existing callers unchanged (compressImage outputs jpeg/png). | d6b28bf |
| LOW paginated links read | FIXED: `fetchAllLinks` pages 1000 rows with a stable order. | d99d982 |
| LOW hard-coded allowed host | FIXED: prefix derived from `NEXT_PUBLIC_SUPABASE_URL` (https only), safe fallback to the production host; `next.config.ts` remotePatterns derived the same way. | d99d982 |
| LOW `.event-arrow` overflow at 360 px | FIXED (localized, home albums list): the title gets `minWidth: 0` and `overflowWrap: anywhere`. Not re-measured at 400 % zoom (see below). | d99d982 |
| LOW preload of originals / strips unoptimized | NOT DONE: the intro strips are `unoptimized` on purpose, so preloading the originals warms exactly what they display; switching to optimized variants is not trivial. | - |
| Default `true` of the transition (D-01) | DOCUMENTED, client question in DEPLOY-CHECKLIST-v1.2.md | 004422d |
| Unreadable setting = transition off | DOCUMENTED, kept | 004422d |
| Single alt FR/EN | DOCUMENTED | 004422d |
| Non-atomic admin save | DOCUMENTED | 004422d |
| Back pressed before 580 ms | DOCUMENTED | 004422d |
| `is_portfolio_admin()` hard-coded e-mails (inherited) | DOCUMENTED | 004422d |

## Verification

Harness `verify/check.mjs` (port 3112, mock Supabase, headless chromium):
- `all`: 77/77 (65 previous checks, 4 upload policy, M1 editor disabled check, 7 transition checks that now flush the cache first through a real admin save: `bust()`). Run on a throwaway build where `/` was forced dynamic (the suites flip the database state on `/`, which an ISR page by design ignores); that edit was reverted, not committed.
- `isr` (committed code, build with the mock in state ok, `/` prerendered with revalidate 1h): 3/3 (identical HTML while the database errors or hangs, 15 ms, `s-maxage=3600`).
- `admin` on the same ISR build: 27/27, including "home reflects the save on reload" (proves `revalidatePath('/')` refreshes the ISR page).
- New: M1 check (switch toggled, save stays disabled, FR/EN text), M4 policy checks (bucket whitelist, MIME to extension, svg/html/gif/prototype keys refused).

## Not proven

- `uploadFile` refusal is tested on the pure policy module, not through a real server action call; the bucket `file_size_limit` / MIME restriction is SQL only, never executed (migration not applied).
- The ISR failure-at-revalidation behaviour (stale page kept) rests on Next semantics, not observed end to end.
- Cache expiry by the admin actions is exercised through the accueil save only (`bust()`); the category/link actions call the same function but were not each driven.
- `.event-arrow` fix not measured at 360 px / 400 % zoom.
