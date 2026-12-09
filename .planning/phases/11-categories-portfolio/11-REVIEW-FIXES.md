# Phase 11 : review fixes

| Finding | Disposition | Commit |
|---|---|---|
| MEDIUM migration 20261207000001 not idempotent after use | FIXED. A first-run marker (`to_regclass('portfolio_photo_categories') IS NULL`, temp table inside the transaction) gates the position ranking, the EVENTS backfill (also `NOT EXISTS` on the link table) and the album `category_id IS NULL` reassignment. Guard also aborts if legacy policy `categories_auth_all` still exists. Re-tested on a throwaway local Postgres with verify/migration-test.sql (extended): positions 1/3/7 and removed links preserved after re-run, guard aborts with the legacy policy. | 8cc9dd7 |
| MEDIUM reorderCategoryPhotos could re-link photos | FIXED. Upsert replaced by per-row `update ... eq(category_id).eq(photo_id)`: non-member ids are no-ops. | f068a8a |
| LOW non-atomic category delete | FIXED. RPC `delete_category_checked(uuid)` (SECURITY INVOKER, authenticated only) in the migration; action calls it and falls back to the old two-step path only on PGRST202 (function not deployed). RPC behaviour tested in local PG (albums moved to EVENTS, default refused). | 8cc9dd7, f068a8a |
| LOW removing last category of a photo | LEFT (UI already warns). | - |
| LOW duplicate positions under concurrency (create/move) | DOCUMENTED ONLY: sort falls back to name, harmless. | - |
| LOW is_day -> category mapping | DOCUMENTED ONLY: all photos go to EVENTS (D-06); day/night survives only in `is_day` until phase 14 drops it. | - |
| LOW client-side shuffle (PortfolioGrid) | NOT TOUCHED: phase 12 rewrites it server-side. | - |
| LOW uploadFile validation, renameCategory strictness | LEFT (pre-existing / harmless). | - |

Not proved: RPC call through real PostgREST/Supabase (only plain psql; PGRST202 fallback untested at runtime); migration not applied to any real database.
