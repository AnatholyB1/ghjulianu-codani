# Phase 14 : vérification goal-backward (audit/phase-14)

Sources : ROADMAP (critères 1-4), 14-CONTEXT (D-01..D-11), design/14-DESIGN-CONTRACT.md, 14-01-SUMMARY.md, V12-OPEN-QUESTIONS.md (échelles séparées, barre 88 px dès 1180 px).

## Re-vérification des affirmations du builder
- **136/136 : CONFIRMÉ sur build de production.** `npm run build` avec l'env du mock puis `next start -p 3121` (le port 3111 réservé était déjà tenu par le `next start` d'un autre worktree, laissé intact ; mock sur 3122) ; harnais copié hors du dépôt avec ports changés : 136 PASS, 0 FAIL, exit 0. La réserve « vérifié en `next dev` seulement » est levée.
- **Migrations : CONFIRMÉ.** `test-migrations.sh` (Postgres jetable, port 3117, arrêté puis supprimé) : « ALL PASSED » (backfill, purge, kpi, droits, ré-exécution, fusion, archive).
- **Angle mort du harnais :** aucune écriture `download` n'est testée (voir H1).

## Par exigence
| Exigence | Verdict | Preuve |
|---|---|---|
| STAT-01 (KPIs par catégorie) | **PARTIAL** | Vues : somme par catégorie = total (B10, test SQL), « Sans catégorie »/« Catégorie supprimée »/renommage OK, échelles séparées + tableau de repli, jour/nuit disparu. Téléchargements : `logDownloads` (`deliveryHttp.ts:96-108`) n'écrit pas `category_id` : tout nouveau téléchargement est « Sans catégorie » (H1). Vues depuis la lightbox mal rattachées (M1). |
| DN-03 (retrait `is_day`) | **VERIFIED** (code + base jetable) ; application en production **HUMAN_NEEDED** | `grep is_day src` vide ; kpi/purge sans `is_day` ; colonnes, index, clé unique retirés ; archive fermée ; idempotent ; trois états de base cohérents (ci-dessous). Réserves : rollback inexact (M2), pas de `lock_timeout` ni de mention du point de non-retour app (M3), scripts `scripts/*kpi*` périmés (Bas 1). |
| NAV-01 (barre haute) | **VERIFIED** | 88 px à 1180/1280/1440, 64 px à 1179 (B1..B9, 136/136 en `next start`), logo 1,8 rem, liens 14 px opacité .85, dégradé sombre ; `--navbar-h` suivi par hero/menu ; seuil identique CSS/`matchMedia`. |
| NAV-02 (« Français / English ») | **VERIFIED** (visuel, clavier) ; lecteur d'écran **HUMAN_NEEDED** | Contrôle segmenté, `aria-pressed`, `lang`, cibles >= 44 px, focus visible, mobile : bouton de l'autre langue + menu ; `<html lang>` mis à jour (D-11) ; parité FR/EN. Réserve : nom accessible du bouton mobile (M4). |

## Les trois états de la base (app v1.2 déployée)
1. **Avant 000003** : `logEvent` retente sans `category_id` (PGRST204/42703) ; `kpi_dashboard` v1.1 renvoie `day_night` ignoré, `categories` absent -> panneau « mise à jour en attente » ; aucune lecture ni écriture de `is_day`. OK. Les événements de cette fenêtre sont couverts par le backfill de 000003 (album -> catégorie de l'album, vue portfolio -> EVENTS).
2. **Entre 000003 et 000004** : `category_id` écrit ; `is_day` existe mais n'est plus écrit (NULL) ; clé `events_daily` contient encore `is_day` (NULLS NOT DISTINCT : le purge reste correct). OK, hors H1 pour les téléchargements.
3. **Après 000004** : colonnes retirées, clé sans `is_day`, kpi/purge fonctionnels (testé). OK ; l'app v1.1 ne peut plus tourner (M3).

## Ordre de déploiement (DEPLOY-CHECKLIST-v1.2.md)
Cohérent, sans fenêtre cassée : 000001/000002 -> app v1.2 (tolère les deux états) -> 000003 -> contrôle -> 000004. Écart assumé avec D-05 (000003 avant l'app) : l'ordre livré est le bon car l'ancienne page stats casse avec le nouveau `kpi_dashboard`. Manques : point de non-retour après 000004 (M3) ; `supabase/schema.sql` (is_day, ancienne clé) à mettre à jour par l'orchestrateur ; la checklist cite le port 3109 du script (paramétrable via `PGPORT_TEST`).

## Exactitude des stats
- Double comptage : pas de recouvrement `events`/`events_daily` (la purge supprime ce qu'elle agrège, de façon atomique).
- Catégorie figée : écrite à l'événement (album : `albums.category_id` ; portfolio : slug validé), noms joints à la lecture.
- Photo dans plusieurs catégories : comptée une fois par IP/jour (index unique), première catégorie gagnante ; documenté. M1 (lightbox) peut fausser ce « premier ».

## Reste à faire
Corriger H1 puis M1-M4 ; appliquer les migrations sur une copie de la base réelle (HUMAN_NEEDED) ; test lecteur d'écran et Safari/Firefox.
