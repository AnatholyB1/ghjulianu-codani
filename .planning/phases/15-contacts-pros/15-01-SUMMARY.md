# 15-01 SUMMARY : backend contacts pros

## Built
- `supabase/migrations/20261207000002_v12_pro_contacts.sql` : table `pro_contacts` (UNIQUE email+album_id, email lowercase CHECK), indexes, closed RLS (no policy, REVOKE, GRANT service_role), `upsert_pro_contact()` SECURITY DEFINER (atomic increment), idempotent backfill from `download_requests` (private albums, resolved via photos, `failed` excluded), rollback in header. Not applied to any real database.
- `src/lib/server/proContacts.ts` : `upsertProContacts` (never throws), `listProContacts` (search ilike with wildcard escaping, sort last/first, pagination 50), `deleteProContact` (by id or email), `buildProContactsCsv` (BOM, `;`, CRLF, formula-safe via csvCell, Paris dates), `PRO_CONTACT_RETENTION_YEARS = 3`.
- `src/app/admin/contacts/actions.ts` : admin-guarded `listContacts`, `exportContactsCsv`, `deleteContact`, `deleteContactEverywhere`.
- Capture in `requestDownload` (step 9b, after email status known, skipped when `failed`, private albums only).
- Purge step `pro_contacts` in `retention.ts` (cron route unchanged, it already returns the retention result).
- Form microcopy `privacyBeforeAlbum` (FR+EN), shown when the cart holds album photos (privacy of the album is not known client side, wording says "for a private album").
- Privacy page FR+EN: data, purpose + legitimate interest, 3-year retention, erasure/objection, no marketing.
- `scripts/test-pro-contacts.test.mjs` (6 tests) and a line in `DEPLOY-CHECKLIST-v1.2.md`.

## Requirements
PRO-01 done (backend). PRO-02 backend done, UI pending. PRO-03 backend done (server action returns CSV), UI/button pending. PRO-04 backend done, UI pending. PRO-05 done (pending user proofreading). PRO-06 done in SQL.

## Verified
Unit tests pass. Migration run twice on a throwaway local PostgreSQL 18 with stub tables: backfill merged case-variants, excluded public albums and failed requests, rerun idempotent, upsert increments count, anon/authenticated denied on table and function.

## Not proven
Not run against real Supabase (PostgREST rpc call, supabase-js `or()` search syntax, `delete` count). No end-to-end download request. Admin UI, `/admin/contacts` page, NAV entry and a CSV download route are not built (the route can wrap `exportContactsCsv`). `src/lib/server/proContacts.ts` imports are only exercised by the unit tests.

## 15-02 : admin UI (phase/15-ui)
Built: `/admin/contacts` (`page.tsx` guarded by `requireAdminPage`, presentational `ContactsView`, `ContactsTable`, `ContactsSearch` (300 ms debounce), `ExportButton`, `loading.tsx` skeleton, `contacts.css`, `params.ts`), `export/route.ts` (GET wrapper of `exportContactsCsv`, 401/500 JSON, no-store), NAV entry "CONTACTS PROS". Decisions applied: one row per (email, album) with two counters (unique addresses / lines), columns "Premier / Dernier téléchargement", reverse-order button (`?dir=asc`), delete one row or everywhere with in-line `alertdialog` (focus on Annuler, Escape cancels, focus returned), busy/error/empty/no-result/load-error states, mobile cards. Added `dir`, `countDistinctEmails`, `rowsPerEmail` to `proContacts.ts`.
Wording fix (D-10): new server action `getCartPrivacy` (telechargement/actions.ts) resolves whether the cart holds a private-album photo; `RequestStep` shows the original sentence for public carts, the "trace de votre prestation (3 ans)" sentence for private carts, and the conditional "Pour un album privé..." sentence while unknown/failed. FR+EN keys in `requestCopy.ts`.
Requirements: PRO-02, PRO-03, PRO-04 UI done; PRO-05/06 unchanged.

Verified (headless Chromium, 390x844 and 1440x900, mock data via a temporary uncommitted harness rendering `ContactsView`; harness removed): no horizontal overflow, text >= 14 px and tap targets >= 44 px inside the page (6 states x 2 viewports, 0 violations), confirm dialog 3 buttons with focus on Annuler, Escape closes and returns focus to the trigger, search debounce issues `?q=`, delete with no admin session shows "Session expirée" and keeps the row. Gate: tsc clean, `npm run build` ok, eslint clean on touched files (31 repo-wide errors pre-exist, not in touched files).
Not proven: real admin login, real Supabase (`or()` search, count, delete success path, toast after success, CSV download through the route), contrast measured only by eye, no e2e M7 (row gone from list and CSV), purge cron.
