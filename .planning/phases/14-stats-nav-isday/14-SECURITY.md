# Phase 14 : audit de sécurité (audit/phase-14)

Surface : `POST /api/track` (anonyme), migrations 000003/000004, RPC `kpi_dashboard`/`purge_old_events`, table d'archive, page `/admin/stats`. Aucune écriture en base réelle ; migrations rejouées sur un Postgres 18 jetable (port 3117, détruit).

## /api/track
| Sonde | Résultat |
|---|---|
| Slug de catégorie forgé / inconnu / injection SQL / non-chaîne | Ignoré : regex `^[a-z0-9]+(-[a-z0-9]+)*$`, <= 80 car., `.eq()` paramétré ; repli défaut-si-lié sinon NULL ; toujours 204 (pas d'oracle d'énumération). Confirmé par le harnais (136/136). |
| Fausser les stats avec une catégorie réelle mais non liée à la photo | Impossible : la photo doit être liée à la catégorie (`portfolio_photo_categories`). Un client ne peut choisir que parmi les catégories de la photo elle-même (impact nul : 1 vue/photo/IP/jour). |
| Catégorie envoyée pour une photo d'album | Ignorée ; catégorie = `albums.category_id` côté serveur. |
| Type d'événement forgé (`download`, `request`...) | 400 : seul `view` accepté. |
| Rate limit | 120/min/IP salée, avant toute lecture, en échec fermé. Vues dédoublonnées par index unique (photo, hash IP, jour Paris). |
| Origine | `Origin` absent accepté (beacons) : un script non navigateur reste limité par l'IP. `X-Forwarded-For` : premier élément, correct derrière Vercel (réécrit), à revoir hors Vercel. |
| Amplification | ~7-9 requêtes base par vue (Bas 4), bornées par le rate limit. |
| Fuite | Aucun détail d'erreur renvoyé ; journaux sans PII (code d'erreur seulement). |

## Migrations
- 000003/000004 : transactions, gardes préalables (`DO`), idempotentes, `SECURITY DEFINER` + `SET search_path = pg_catalog, public`, noms qualifiés `public.`, `REVOKE ALL ... FROM PUBLIC, anon, authenticated` puis `GRANT ... TO service_role` : vérifié par le test (droits inchangés après les deux migrations).
- Archive `_archive_is_day_v11` : RLS activé sans policy + REVOKE anon/authenticated/PUBLIC : vérifié (test « RLS on, no anon/authenticated grant »).
- Perte de données avant DROP : valeurs non NULL archivées pour 4 tables ; jumeaux `events_daily` fusionnés (totaux conservés : 20 = 20 ; 5+7+1 = 13) ; `events.is_day` brut abandonné (décision D-06). Faille d'exactitude : le rollback commenté restaure NULL en `true` (M2 de 14-REVIEW.md).
- Verrous : 000003 tient ACCESS EXCLUSIVE sur `events` pendant le backfill ; 000004 sans `lock_timeout` (M3). Disponibilité, pas confidentialité.
- Aucune policy RLS ni vue ne dépend de `is_day` (grep des migrations) : le DROP COLUMN ne casse rien.

## Application
`/admin/stats` protégée par `getAdminUser` + `noindex` ; noms de catégories rendus en nœuds texte React (pas de `dangerouslySetInnerHTML`) ; `LanguageContext`/`Navbar` sans entrée utilisateur interprétée.

## Verdict
Aucune vulnérabilité critique ou haute. Constats adjacents : M3 (disponibilité au DROP, retour arrière app impossible), Bas 4 (coût par requête anonyme), Bas 5 (erreurs avalées). L'exactitude des stats (H1 de 14-REVIEW.md) n'est pas une faille mais fausse une décision métier.
