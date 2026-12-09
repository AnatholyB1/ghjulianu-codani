# Phase 11 : code review (audit/phase-11, base 201480e..HEAD)

Gate rerun in a fresh worktree: `npx tsc --noEmit` exit 0; `npm run build` exit 0; `npx eslint src` 26 errors + 5 warnings, none in `src/app/admin/portfolio/**`, `src/lib/categories.ts`, `src/app/admin/actions.ts` (same count the builder reported; the others are in files with pre-existing patterns). Builder claim confirmed.

## Findings
| Sev | Where | Problem | Fix |
|---|---|---|---|
| MEDIUM | supabase/migrations/20261207000001 lines 50-66 and 86-91 | Not idempotent once the feature is in use. A re-run resets every `categories.position` to alphabetical rank and re-inserts every photo into EVENTS (`ON CONFLICT DO NOTHING` only skips existing pairs, so photos the admin removed from EVENTS come back). The test output "idempotent re-run" only proves no error on an untouched DB. | Guard the backfill with `WHERE NOT EXISTS (SELECT 1 FROM portfolio_photo_categories)` and the position update with `position = 0`; or state "run once" in the deploy checklist. |
| MEDIUM | src/app/admin/actions.ts `reorderCategoryPhotos` | Uses `upsert` on `(photo_id, category_id)`: any photo id in the list becomes a member of the category, including a photo removed in another tab or an id from another category. A stale drag save silently re-links photos. | Per-row `update ... eq(photo_id).eq(category_id)`, or restrict `ids` to current members first. |
| LOW | actions.ts `deleteCategoryChecked` | Album move then delete is not atomic; photos that only belonged to the deleted category become invisible everywhere. | Acceptable (D-08); wording "N photos sans catégorie". |
| LOW | actions.ts `createCategoryChecked`, `moveCategory` | `position = max+1` read-then-insert and N parallel updates: concurrency can give duplicate positions (sort falls back to name). | RPC or single upsert. |
| LOW | actions.ts `setPhotoCategories`, `removePhotosFromCategory`, `bulkAssignPhotos` | A photo can be removed from its last category (orphan, only visible via the "Sans catégorie" filter). Matches D-09, nothing warns. | Optional toast. |
| LOW | src/app/portfolio/PortfolioGrid.tsx | D-03 says server-side shuffle per request; shipped code shuffles client-side in an effect. Phase 12 rewrites it. | Note in 12. |
| LOW | actions.ts `uploadFile`, `addPortfolioPhoto` | bucket name, extension and `src` URL unvalidated. Pre-existing, admin only, storage RLS limits buckets. | Allowlist. |
| LOW | actions.ts `renameCategory` | Refuses a rename whose slugified name equals another slug although the slug never changes. Over-strict, harmless. | Optional. |
| LOW | Migration step 4 | No `is_day` to category mapping: day and night photos all land in EVENTS (D-06). The day/night info survives only in `is_day` until phase 14. | Document before phase 14 drops the column. |

## Checked and clean
- Every exported server action starts with `await requireAdmin()` (the 3 legacy wrappers delegate to checked variants that do). Ids pass `isUuid`; mode enum validated; name length, whitespace and slug emptiness validated.
- Day/night residue: grep of `src` for `is_day|day-night|useDayNight|toggleTo*|.day|transitions/` finds only types, stats/track (phase 14) and French prose ("nuit"). `public/transitions` is gone. i18n: the 4 toggle/switch keys removed and `empty` reworded in FR and EN (parity kept).
- Admin pages call `requireAdminPage` before queries; `[id]` validates UUID then `notFound()`.
- Dialog: focus trap, Escape, focus return, busy lock. 44px (`--tap`) on btn, ibtn, pick, menu items, links; keyboard reorder via grip button (Space/arrows) plus up/down buttons.
