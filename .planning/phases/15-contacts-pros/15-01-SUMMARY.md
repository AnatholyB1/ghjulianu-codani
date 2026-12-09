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
