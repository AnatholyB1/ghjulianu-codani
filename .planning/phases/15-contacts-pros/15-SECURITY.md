# Phase 15 : audit sécurité

| Sonde | Résultat |
|---|---|
| RLS fermée (migration 20261207000002) | ENABLE RLS, aucune policy, `REVOKE ALL ... FROM PUBLIC, anon, authenticated`, `GRANT ALL TO service_role`. Fonction `upsert_pro_contact` SECURITY DEFINER, `search_path = pg_catalog, public`, EXECUTE révoqué à PUBLIC/anon/authenticated. Propre (lecture statique ; non rejoué contre Supabase, migration non appliquée). |
| Écriture anon | Impossible : seule la server action `requestDownload` écrit, via `getAdminClient()`. |
| Contrôle admin | `/admin/contacts` et `/admin/contacts/export` : 307 vers `/admin/login` sans session (testé sur `next start`, port 3111). Page : `requireAdminPage`. Actions : `getAdminUser()` (allowlist `ADMIN_EMAILS`, fail closed) avant tout accès. Pas d'IDOR : aucune ressource par utilisateur, suppression par UUID validé, admin unique. |
| Injection de formule CSV | `csvCell` neutralise `= + - @ TAB CR`, y compris après espaces de tête ; email et titre d'album traités ; test unitaire OK. Échappement `;` `"` CR LF, BOM UTF-8, CRLF. Propre. |
| Injection filtre PostgREST `or()` | `sanitizeSearch` échappe `\ % _` et retire `, ( ) "`. Reste `*` (LOW, élargissement seulement). |
| Course upsert | `INSERT ... ON CONFLICT DO UPDATE` atomique, incrément en SQL. Propre. |
| Rétention | 3 ans après la dernière demande, purge cron `lt(last_request_at, cutoff)` ; cron protégé par CRON_SECRET en temps constant. Propre. Risque d'ordre de déploiement (cron 500 avant migration), LOW. |
| Effacement | Suppression physique par ligne ou par email, sans pierre tombale ; ne touche pas `download_requests` (documenté dans la politique). |
| Minimisation | email, titre d'album, dates, compteur, langue. Pas d'IP ni de hash. Propre. |
| Fuite d'existence d'email | Réponse de `requestDownload` identique (générique) ; aucun écho depuis `pro_contacts`. Propre. |
| Rate limiting formulaire | IP/h, email/h, plafond IP/jour et global conservés, upsert placé après eux. `getCartPrivacy` non limité (LOW). |
| Donnée tierce | Quiconque a accès à un album privé peut saisir l'email d'un tiers, conservé alors 3 ans (pas de double confirmation). Risque inhérent au design (intérêt légitime, droit d'opposition publié). LOW, à relire avec Q1. |
| Backfill | Idempotent (`ON CONFLICT DO NOTHING`), exclut `failed`, albums publics exclus. Le cast `::uuid` sur `photo_id` ferait échouer toute la migration sur donnée corrompue (LOW). |
