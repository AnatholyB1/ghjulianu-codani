# Deploy checklist — v1.2

Human actions deferred to go-live. Each item: what, who, status.

- [x] Migrations v1.2 appliquées en prod le 2026-12-10 : 000001, 000002, 000003, 000008, puis 000004 (DROP is_day) après déploiement et contrôle de /admin/stats. Archive `_archive_is_day_v11` conservée (116 lignes).
- [x] Push master + déploiement Vercel (8226528) vérifiés le 2026-12-10.
- [ ] User proofreads the privacy-policy update (FR/EN): legitimate interest, 3-year retention after last request, auto purge, erasure on request (decided 2026-12-07).
- [x] Mockups validated by user 2026-12-09 (client validation of cube A still advisable).
- [ ] Client budget: 240 € announced for the month; the full scope (optional items included) likely exceeds it: invoice/plan with the client.

- [x] (fait) Phase 15: apply supabase/migrations/20261207000002_v12_pro_contacts.sql to production (creates pro_contacts, upsert_pro_contact, one-time backfill; idempotent). Until applied, contact capture logs a warning and the download flow is unaffected. Confirm RLS afterwards (anon/authenticated get permission denied).

- Ordre de déploiement : appliquer les migrations (dont 20261207000002 qui contient la fonction RPC `count_pro_contacts_emails`/`count_pro_contact_emails`) AVANT le code de la phase 15. Le test RLS anon/authenticated sur la base réelle reste à faire après application.
- RGPD (à valider par l'utilisateur) : un email saisi par un tiers dans le formulaire d'album privé est conservé 3 ans ; relecture juridique de la politique (Q1) à faire.

- Phase 14 (stats par catégorie + retrait `is_day`), ORDRE DE DÉPLOIEMENT des migrations (aucune n'est appliquée automatiquement) :
  1. `20261207000001` (11) puis `20261207000002` (15) AVANT le code v1.2.
  2. Déployer l'app v1.2 : elle tolère la base AVANT `…000003` (insert d'événement retenté sans `category_id`, panneau « Par catégorie » qui dit que la mise à jour est en attente) et APRÈS (lecture de `categories`). Elle ne lit ni n'écrit plus `is_day`, donc elle tolère aussi la colonne présente OU absente.
  3. Appliquer `20261207000003_v12_events_category.sql` (ajoute `category_id`, backfill unique D-03, remplace `purge_old_events` et `kpi_dashboard` : `categories` remplace `day_night`). À APPLIQUER HORS PIC DE TRAFIC : l'ADD COLUMN, le backfill et le `CREATE INDEX` non concurrent tournent dans une seule transaction et bloquent les écritures sur `events` pendant la durée (les demandes d'album attendent `logEvent` : latence visible). Attention : la page stats de l'ancienne app v1.1 casse avec ce `kpi_dashboard` (plus de `day_night`) : ne pas l'appliquer avant le déploiement v1.2.
  4. CONTRÔLE : ouvrir `/admin/stats` (panneau « Par catégorie » rempli, somme des vues par catégorie = vues totales), vérifier qu'une vue de portfolio récente porte une `category_id` (`select category_id, count(*) from events where created_at > now() - interval '1 day' group by 1`), lancer `select purge_old_events(13)` sur une copie si possible.
  5. Seulement ensuite : `20261207000004_v12_drop_is_day.sql` (IRRÉVERSIBLE : archive `_archive_is_day_v11`, fusion des rollups, DROP de toutes les colonnes `is_day`). Sauvegarde de la base d'abord. POINT DE NON-RETOUR POUR L'APP : après 000004 l'app v1.1 (admin qui lit/écrit `is_day`, inserts d'événements avec `is_day`) ne tourne plus ; seul v1.2 est possible. La migration pose `lock_timeout = 5s` (le DROP COLUMN prend un ACCESS EXCLUSIVE) : si elle échoue sur « lock timeout », la rejouer (rien n'est modifié). Rollback commenté dans le fichier (valeurs archivées restaurables, NULL conservés ; répartition jour/nuit des événements perdue).
  6. `20261207000005` (16) est indépendante de cet ordre.
  Test des deux migrations sur Postgres jetable : `bash .planning/phases/14-stats-nav-isday/verify/test-migrations.sh` (nécessite initdb/psql, port 3109).
  Note de coût : `/api/track` fait ~7 à 9 allers-retours base par vue (limite 120/min/IP) ; à optimiser (jointure unique) si la charge l'exige. Dette connue : `supabase/schema.sql` ligne 36 `DEFAULT NOW` sans parenthèses (le test la corrige dans une copie temporaire).

- Poignée clavier admin albums : différée (pas de bibliothèque DnD ; décision phase 13). Alternative accessible actuelle : bouton « Trier par date ». À reprendre si une bibliothèque DnD est adoptée.
- Phase 13 : vérifier `pg_policies` de `albums` en production (`albums_auth_all` remplacée par `albums_admin_all`, migration 20261107000006) ; unifier `is_portfolio_admin()` et `ADMIN_EMAILS`.

- Phase 16 (accueil et transitions), migration `20261207000008_v12_site_settings.sql` (NON appliquée) :
  - QUESTION CLIENT À POSER : la transition entre catégories doit-elle être active dès le déploiement ? La colonne `category_transition_enabled` vaut `true` par défaut (décision D-01 conservée) : appliquer la migration l'allume pour les visiteurs sans action de l'admin. Si la réponse est non, changer le défaut de la colonne et la ligne insérée à `false` AVANT d'appliquer, ou la couper dans `/admin/accueil` juste après.
  - Un réglage illisible (base indisponible, migration absente) coupe la transition (navigation simple) : comportement voulu, conservé.
  - Le bucket `site-assets` est créé avec `file_size_limit` 10 Mo et types jpeg/png/webp/avif (`ON CONFLICT DO UPDATE`, donc aussi si le bucket existe déjà).
  - L'accueil est désormais en ISR (`revalidate = 3600`) : l'enregistrement admin le rafraîchit immédiatement. Si la migration est appliquée APRÈS le build, l'accueil garde les images d'origine jusqu'au prochain enregistrement admin ou jusqu'à 1 h ; tant que la lecture échoue, la page précédente est servie (erreur journalisée à la régénération).
  - Limites connues, non corrigées : un seul texte alternatif par image (FR et EN identiques) ; l'enregistrement admin de l'accueil n'est pas atomique (réglages, images, suppressions en séquence) ; Retour du navigateur pressé dans les 580 premières ms de la transition rejoue la catégorie quittée ; `is_portfolio_admin()` (migration 20261107000006) code deux e-mails en dur alors que l'app lit `ADMIN_EMAILS` (hérité, à unifier).

- Reste ouvert : question client sur la transition active par défaut (actuellement ACTIVÉE en prod) ; relecture juridique RGPD ; unifier is_portfolio_admin()/ADMIN_EMAILS ; UAT admin en écriture et bascule EN non faits.
