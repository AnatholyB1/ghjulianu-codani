# Phase 16 - Code review (audit/phase-16, flat mode)

Scope: siteSettings.ts, migration 20261207000008, page.tsx/HomeClient.tsx, admin/accueil/**, CategoryTransition(.tsx/.css), CategoryTransitionSlot, IntroAnimation, portfolio/layout.tsx, categoryNav.ts. Read-only audit, nothing applied to the real database.

Gate (own worktree): `tsc --noEmit` clean; `next build` OK; eslint on the phase files clean (3 pre-existing issues outside scope: DragTrack, Lightbox, Navbar).

## Findings

| Sev | Where | Problem | Fix |
|---|---|---|---|
| MEDIUM | AccueilEditor.tsx:46-96, actions.ts:78 | When the settings read fails (timeout 2.5 s, DB blip) the editor shows DEFAULT_SETTINGS (transition OFF, layout A). A save of any image then upserts those values and silently turns the transition off / resets the composition. Only a warning callout protects it. | When `readFailed`, disable Save (or send only the fields the admin touched; the action skips the `site_settings` upsert for untouched fields). |
| MEDIUM | portfolio/layout.tsx:19-26, siteSettings.ts:196-232 | Every /portfolio request now chains 3 sequential round trips (settings, categories+links, photos) after `loadPortfolioIndex`, each bounded at 2.5 s: TTFB of every portfolio page grows, worst case +2.5 s. | Run the settings read in parallel with the index; cache the config (`unstable_cache` with a tag revalidated by the two admin actions) instead of reading on each request. |
| MEDIUM | page.tsx:7 | `force-dynamic` home: one Supabase read per visit, bounded 2.5 s (measured 2699 ms with a hanging DB). The home was static before. | `export const revalidate = 3600` (anon client, no cookies, so ISR works; `revalidatePath('/')` already exists in the action). |
| MEDIUM | migration:89-91, admin/actions.ts:529 | Bucket `site-assets` created with no `file_size_limit` / `allowed_mime_types`; `uploadFile` accepts any bucket name and any file, extension taken from the file name. Types/size are enforced only in the browser. Admin-only, but the bucket is public. | Insert the bucket with `file_size_limit` 5 MB and `allowed_mime_types` jpeg/png/webp (`ON CONFLICT DO UPDATE`); in `uploadFile` whitelist the bucket and derive the extension from `file.type`. |
| LOW | siteSettings.ts:216 | `portfolio_photo_categories` read has no range: PostgREST max-rows (1000) silently truncates, later categories get fewer or no transition photos. | Query per category with a limit of 12. |
| LOW | CategoryTransition.tsx:182 | Browser Back pressed during the first 580 ms: `go()` still fires and pushes the category the user just left. | Skip `go` if `pathname` changed before COVERED. |
| LOW | siteSettings.ts:77 vs actions.ts:38 | Allowed host hard-coded in `ALLOWED_PREFIXES`, but the action validates against `NEXT_PUBLIC_SUPABASE_URL`: on another project an upload passes the action then is ignored on read. | Derive both from the env var. |
| LOW | HomeClient.tsx:62-85, IntroAnimation.tsx:79 | First-visit preload fetches the raw originals (not the optimized variants), and intro strips are `unoptimized` with no onError fallback (a broken custom file leaves a blank strip; hero/cube have `SiteImage`). | Preload `/_next/image` URLs; reuse the fallback in strips. |
| LOW | actions.ts (alt) | One alt text per slot, shown to FR and EN visitors. | Optional `alt_en`. |
| LOW | actions.ts:53-100 | `saveHomeSettings` is not atomic (settings, images, deletes sequential): a failed middle step leaves a partial state. | RPC / single transaction, or document. |
| LOW | HomeClient.tsx:448 | At 400 % zoom (360 css px) `html.scrollWidth` = 378 (`.event-arrow`), pre-existing; the cube itself fits (312 px). | Not phase 16. |
| LOW | phase 11 migration 20261107000006:25-28 | `is_portfolio_admin()` hard-codes two e-mails while the app uses `ADMIN_EMAILS`: drift risk. Pre-existing. | Single source. |

## Opinion on the builder's flagged inconsistency (unreadable setting = transition OFF, table default = true)

Fail-OFF on read is correct and not really inconsistent: the transition needs photos read from the same database, so an unreadable config cannot play anyway. The real hazards are (1) the admin save after a failed read (finding 1) and (2) applying the migration switches the transition ON for visitors without any admin action (default true, row inserted by the migration). Fix: keep runtime fail-OFF, make the admin refuse to save settings it could not read, and have the client confirm whether "ON at deploy" is wanted; if not, change the column default and the inserted row to false.

## Positives

`requireAdmin()` is the first line of both actions; slot whitelist, UUID regexes, alt cap 300, `..` rejected after decode; `saveCategoryTransition` re-checks that photos belong to the category through an RLS-scoped select; `navigateToCategory` stays the single entry; interceptor wrapped in try/catch; every timer cleared; guard 1800 ms; busy flag reset in `finish`; one `router.push`; SiteImage fallback; fail-soft reads.
