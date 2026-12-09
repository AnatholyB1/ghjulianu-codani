# Phase 16 - Security audit

| Probe | Result |
|---|---|
| Admin actions authorization | `saveHomeSettings` and `saveCategoryTransition` call `requireAdmin()` first (ADMIN_EMAILS allowlist, fail closed); `/admin/accueil` uses `requireAdminPage`; harness: unauthenticated visit redirects to login. CLEAN |
| Input validation | slot whitelist and uniqueness (all 8 required), layout enum, boolean, UUID regex for category and photo ids, max 3, alt trimmed to 300, width/height positive ints < 20000. CLEAN |
| IDOR | Category id and photo ids validated; photos must belong to the category (RLS-scoped select). Single-tenant admin, no per-user rows. CLEAN |
| Image URL / path injection | `objectPath()` requires the exact public prefix of the bucket from env, `decodeURIComponent` then `..` refusal (encoded `%2e%2e` caught); orphan removal only for paths read from `site_images` itself. CLEAN (a query string or fragment is accepted in src: harmless) |
| SSRF / open redirect | No server-side fetch of user URLs; `/_next/image` limited by `remotePatterns` to the project storage host (+ picsum for albums, pre-existing); `isAllowedImageSrc` refuses `//`, backslash and other hosts (harness: non-allowed host ignored). No redirect built from input. CLEAN |
| XSS | Alt and category name rendered as React text/attributes; `src` goes through `encodeURIComponent` in strip URLs. CLEAN |
| RLS (migration read only, NOT applied) | `site_settings`, `site_images`: RLS enabled, SELECT true, writes `FOR ALL TO authenticated` with `is_portfolio_admin()`; constraints (id=1, layout enum, slot enum, lengths, cardinality <= 3). Storage: public read, INSERT/DELETE admin only, no UPDATE policy (matches `upsert:false`). Guards on missing helper/table, idempotent, commented rollback. CLEAN |
| Bucket hardening | MEDIUM: no `file_size_limit`, no `allowed_mime_types` (only client-side checks); `uploadFile(bucket, file)` accepts any bucket string and the file-name extension (pre-existing, admin-only, bucket is public). |
| Admin identity | LOW: RLS helper hard-codes two e-mails, app uses ADMIN_EMAILS (drift). Pre-existing. |
| Fail-soft / availability | Home answers 200 on row absent, tables missing, DB 500, DB hang (2.7 s bound). Portfolio with settings missing/error: plain navigation. CLEAN |
| Data exposure | Public read of `site_settings`/`site_images` exposes non-sensitive content; `categories.transition_photo_ids` are ids of photos already public. CLEAN |
| Secrets | `.env.local` copied from the integration worktree, never printed or staged. CLEAN |
| Real database | No write, no migration applied. |
