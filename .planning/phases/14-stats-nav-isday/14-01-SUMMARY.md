# Phase 14, plan 01 : summary

Branche `phase/14-stats-nav-isday` (depuis `milestone/v1.2`). Exigences STAT-01, DN-03, NAV-01, NAV-02. Mode flat.

## Livré
- **Migrations (fichiers, NON appliquées)** : `20261207000003_v12_events_category.sql` (colonnes `category_id` sur `events` et `events_daily`, index, backfill D-03 une seule fois, clé `events_daily_key` avec `category_id`, `purge_old_events` et `kpi_dashboard` sans `is_day`, `categories` à la place de `day_night`) ; `20261207000004_v12_drop_is_day.sql` (archive `_archive_is_day_v11` RLS sans policy, fusion des rollups, clé sans `is_day`, DROP des colonnes et index, garde-fou si 000003 n'est pas passée, rollback commenté). Idempotentes.
- **Écriture** : `logEvent` fige la catégorie (album -> `albums.category_id`) et retente l'insert sans `category_id` si la colonne manque ; `/api/track` valide le slug envoyé par `ViewBeacon` (`src/lib/server/trackCategory.ts` : catégorie existante ET photo liée à elle, sinon catégorie par défaut si liée, sinon `NULL`) ; `ViewBeacon` lit `closest('[data-track-category]')` (C2).
- **Lecture** : `fetchKpis` met `categories: null` si la base n'a pas la clé ; `StatsView` : panneau « Par catégorie » (échelles séparées vues / téléchargements, tableau de repli, « Sans catégorie », « Catégorie supprimée », vide + « Afficher 90 jours », base sans `categories` : message), `--c-day/--c-night` retirés.
- **is_day** : `grep -rn "is_day" src` vide.
- **Barre du haut** : `--navbar-h` 88px dès 1180px (`globals.css`), `Navbar.tsx` réécrite (+ `navbar.css`) : logo 1.8rem, liens 14px opacité .85, dégradé sombre au repos, contrôle segmenté « Français | English » (`aria-pressed`, `lang`), mobile : bouton de l'autre langue + burger + menu `role=dialog` (piège du focus, Échap, scroll verrouillé, `inert` fermé), annonce `aria-live`, `<html lang>` mis à jour (`LanguageContext`). i18n `nav` FR+EN.

## Vérification
- `verify/test-migrations.sh` (Postgres 18 jetable, port 3109) : backfill, purge, `kpi_dashboard` (somme des vues par catégorie = total, NULL, catégorie supprimée, renommage), droits, fusion des jumeaux `is_day`, archive, idempotence : tout passe.
- `verify/verify.mjs` (Playwright chromium headless, mock Supabase `verify/mock-supabase.mjs`, la base réelle n'a pas les migrations) : **136/136** contre `next dev -p 3108`. Contrôles B1..B12 du contrat sur 320/360/390/1024/1179/1180/1181/1280/1440 FR+EN, comparaison à l'oeil des captures (`verify/shots/`) aux maquettes validées, chemins d'échec : catégorie inconnue / hors liens / injection / non-chaîne envoyée à `/api/track`, photo inconnue, base sans `category_id`, RPC en erreur, base sans `categories`, période vide, uniquement « Sans catégorie ».

## Écarts
1. Échelles séparées vues / téléchargements (décision V12-OPEN-QUESTIONS du 2026-12-09) : le contrat des maquettes (échelle commune) est donc ajusté ; une note sous le panneau l'explique.
2. Ordre de déploiement : app v1.2 d'abord (elle tolère les deux états), puis `…000003`, contrôle, `…000004` (consigne de l'orchestrateur ; D-05 disait 000003 avant l'app). Voir `DEPLOY-CHECKLIST-v1.2.md`.
3. `supabase/schema.sql` ligne 36 : faute préexistante (`DEFAULT NOW` sans parenthèses), corrigée seulement dans la copie temporaire du script de test. Le fichier appartient à l'orchestrateur.
4. `grep "is_day" supabase/migrations/20261207*` renvoie les migrations 000003/000004 (clé transitoire, commentaires, archive) : voulu.
5. Une photo vue dans deux catégories le même jour compte une fois (index unique de vue par photo/visiteur/jour) : la première catégorie gagne.
6. Fichier non listé dans le tableau de propriété mais modifié : `src/contexts/LanguageContext.tsx` (D-11).

## Non prouvé
Base réelle (aucune migration appliquée, aucune écriture), Safari/Firefox, lecteur d'écran, lisibilité du dégradé sur toutes les photos réelles, geste tactile réel, `next start` d'un build de production avec les mêmes scénarios (vérifié en `next dev`), `purge_old_events`/`kpi_dashboard` sur gros volume (le plan d'exécution est celui de la v1.1 + une colonne de regroupement).
