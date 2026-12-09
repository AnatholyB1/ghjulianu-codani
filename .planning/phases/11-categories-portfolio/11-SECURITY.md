# Phase 11 : security audit (audit/phase-11)

Read-only; nothing applied to a real database.

## Authorization of admin server actions
All exported actions in `src/app/admin/actions.ts` call `requireAdmin()` first (allowlist `ADMIN_EMAILS`, fail closed, ASCII-only email check). Admin pages call `requireAdminPage`. Runtime probe on `next start -p 3110`: unauthenticated `GET /admin/portfolio` and `/admin/portfolio/<uuid>` return 307 to `/admin/login?redirect=...` (proxy.ts); a forged `Next-Action` POST to `/admin/portfolio` returns 307 and reaches no action. PASS.
Second layer: actions use the user-JWT Supabase client (not service role), so RLS `is_portfolio_admin()` also applies to every write.

## IDOR
Single-tenant admin, no per-owner data. Ids validated as UUID, lookups by `eq('id')`. See MEDIUM in REVIEW: `reorderCategoryPhotos` links arbitrary photo ids (admin only, integrity not confidentiality).

## RLS and policies (migrations 20261207000001 / 000002)
- `portfolio_photo_categories`: RLS enabled; `SELECT USING (true)` for everyone (ids and order only, same exposure as `portfolio_photos`); `FOR ALL TO authenticated` with USING and WITH CHECK `is_portfolio_admin()`. anon has no write path. PASS.
- `categories`: write policy comes from 20261107000006 (`categories_admin_all`). PASS if that migration is applied; the guard tests only for the function. LOW: also assert `categories_auth_all` is gone, otherwise any signed-up user of the shared Supabase project can write categories.
- Triggers `categories_protect_default_*`: not SECURITY DEFINER, fixed messages, no dynamic SQL, apply to every role. Local PG18 evidence (`verify/migration-test-output.txt`): delete EVENTS, un-default, re-slug, second default and bad order value are all refused; non-default delete cascades links.
- 000002 `pro_contacts`: RLS on, no policy, privileges revoked from PUBLIC/anon/authenticated, SECURITY DEFINER function with `search_path = pg_catalog, public`, execute for service_role only. PASS. No overlap with phase 11 tables.
- INFO: `is_portfolio_admin()` hard-codes two emails while the app uses `ADMIN_EMAILS`; drift fails closed at RLS.

## Input validation and injection
Supabase query builder only (parameterised), no raw SQL in app code. Name trimmed, 60 chars max, must slugify to non-empty; slug computed server-side. Errors shown are fixed strings, except `throw new Error(error.message)` in legacy photo/album actions (admin only, pre-existing). `uploadFile` takes arbitrary bucket/extension (pre-existing, admin only).

## Integrity
Default category protected by action and trigger, uniqueness by partial index. Reorder upsert can re-link photos (MEDIUM). Migration re-run after go-live resets order and re-links EVENTS (MEDIUM).

Totals: 0 critical, 0 high, 2 medium (shared with REVIEW), 3 low.
