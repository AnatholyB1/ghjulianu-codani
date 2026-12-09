# Deploy checklist — v1.2

Human actions deferred to go-live. Each item: what, who, status.

- [ ] Apply v1.2 migrations to production Supabase (user approval required, in a transaction, verified after).
- [ ] User proofreads the privacy-policy update (FR/EN): legitimate interest, 3-year retention after last request, auto purge, erasure on request (decided 2026-12-07).
- [x] Mockups validated by user 2026-12-09 (client validation of cube A still advisable).
- [ ] Client budget: 240 € announced for the month; the full scope (optional items included) likely exceeds it: invoice/plan with the client.

- [ ] Phase 15: apply supabase/migrations/20261207000002_v12_pro_contacts.sql to production (creates pro_contacts, upsert_pro_contact, one-time backfill; idempotent). Until applied, contact capture logs a warning and the download flow is unaffected. Confirm RLS afterwards (anon/authenticated get permission denied).
