# Phase 14 : code review (audit/phase-14, base milestone/v1.2 33426c7)

Périmètre : migrations 20261207000003/000004, `api/track/route.ts`, `lib/server/{events,stats,trackCategory}.ts`, `ViewBeacon.tsx`, `admin/stats/**`, `Navbar.tsx` + `navbar.css`, `LanguageContext.tsx`, `globals.css`. Lecture seule du code source.

Gate (worktree) : `tsc --noEmit` OK ; `eslint` sur les fichiers de la phase OK (repo entier : 17 erreurs préexistantes hors phase 14, dont `mentions-legales`, `not-found`, `DeliveryView`, `admin/newsletter`, scripts `.mjs` et `.planning/**`) ; `npm run build` OK.

## Critique
Aucun.

## Haut
**H1 | src/lib/server/deliveryHttp.ts:96-108 | `logDownloads` insère les événements `download` directement, sans `category_id` (il ne passe pas par `logEvent`). Tous les téléchargements écrits après le déploiement tombent dans « Sans catégorie », alors que l'historique rétro-rempli (D-03) est rangé par catégorie. D-02 exige « download -> catégorie de l'album quand `album_id` est connu ». Le panneau « Par catégorie » (STAT-01) donne donc des téléchargements faux pour tout le nouveau trafic. Le harnais ne le voit pas : il n'émet que des `view` (le seul `download` du harnais est un type refusé par `/api/track`).** | Dans `logDownloads`, lire `categoryOfAlbum(ctx.albumId)` une fois par appel et l'ajouter à chaque ligne, avec le même repli « colonne absente -> réinsérer sans `category_id` » que `logEvent` ; ou, plus robuste, un trigger `BEFORE INSERT ON events` qui remplit `category_id` depuis `albums` quand il est nul (couvre tous les écrivains actuels et futurs). Ajouter un test (mock + migration) sur un `download`.

## Moyen
**M1 | src/app/portfolio/PortfolioGrid.tsx:86-110 | La `Lightbox` est un frère de `<section data-track-category>`, pas un descendant : une photo dont la première vue se produit dans la lightbox (miniature pas encore restée 1 s à 50 %) part sans indice et est rangée dans la catégorie par défaut (EVENTS) si elle y est liée, sinon « Sans catégorie », au lieu de la catégorie de la page. Le dédoublonnage par `src` (client) et par photo/IP/jour (serveur) empêche toute correction ensuite.** | Envelopper grille + lightbox dans un conteneur portant `data-track-category` (ou passer l'attribut à la racine de la Lightbox).

**M2 | supabase/migrations/20261207000004_v12_drop_is_day.sql:20-28 | Le rollback commenté ne restaure pas fidèlement : `ADD COLUMN ... DEFAULT true` remplit toutes les lignes existantes à `true`, y compris celles qui valaient NULL (« visible des deux côtés », cas majoritaire depuis `20240626000005_reset_is_day_to_null`) ; l'archive ne contient que les valeurs non NULL. Après rollback, ces albums/photos deviennent « jour seulement ».** | Rollback : `ADD COLUMN is_day boolean` (sans défaut), restaurer depuis l'archive, puis `ALTER COLUMN is_day SET DEFAULT true`.

**M3 | supabase/migrations/20261207000004_v12_drop_is_day.sql (+ DEPLOY-CHECKLIST-v1.2.md étape 5) | Après 000004, un retour de l'app vers v1.1 est impossible : l'admin v1.1 écrit/lit `is_day` (`admin/actions.ts:97,233,245,254`, `albums/[id]/page.tsx`), alors que l'en-tête ne parle que des inserts d'événements « analytiques ». Aucun `lock_timeout` : le `DROP COLUMN` (ACCESS EXCLUSIVE sur `events`, `albums`, `album_photos`, `portfolio_photos`) peut s'empiler derrière une requête longue (`kpi_dashboard`) et bloquer tout le site en attendant.** | Ajouter `SET LOCAL lock_timeout = '5s'` (rejouer si échec) ; écrire dans la checklist « point de non-retour pour l'app ».

**M4 | src/components/Navbar.tsx (bouton `.nb-other`), i18n `nav.switchToOther` | Le libellé visible est « English » / « Français » mais le nom accessible (`aria-label`) est « Passer le site en anglais » / « Switch the site to French » : il ne contient pas le libellé visible (WCAG 2.5.3, niveau A, commande vocale) et, avec `lang={other}`, la phrase française est lue avec la voix anglaise.** | Retirer l'`aria-label` (le texte visible suffit) ou le faire commencer par le libellé visible, et poser `lang` sur le seul texte.

## Bas (9)
1. `scripts/e2e-kpis.mjs:88,132`, `kpi-sql-test.sql:17-29,138-139,150`, `perf-kpi-sql.mjs:32-51`, `verify-kpi-sql.mjs:28-30` lisent encore `is_day` / `day_night` (cassés après 000004 ; `grep is_day src` est vide, pas les scripts). `supabase/schema.sql` aussi (orchestrateur).
2. 000003 n'est pas rejouable après 000004 (`ADD CONSTRAINT ... is_day` : la transaction échoue proprement, rien n'est modifié).
3. 000003 : ADD COLUMN + backfill + `CREATE INDEX` non concurrent dans une seule transaction : écritures sur `events` bloquées pendant la durée ; l'action de demande attend `logEvent` (latence visible pendant la fenêtre).
4. `/api/track` : ~7 à 9 allers-retours base par vue (rate limit, résolution photo, 3 requêtes de catégorie, insert). Borné par 120/min/IP, mais coûteux ; résoudre catégorie + liaison en une jointure.
5. `events.ts isMissingColumn` : `/category_id/.test(message)` trop large (toute erreur citant la colonne relance sans catégorie, sans alerte).
6. `LanguageContext` : `localStorage` non protégé (SecurityError si stockage bloqué) ; visiteur EN voit FR puis EN (hydratation), `<html lang>` reste `fr` jusqu'à l'effet.
7. Menu mobile : après un clic sur un lien, le menu se ferme sans rendre le focus (retombe sur `body`).
8. Bordure `--nb-lang-border` (#74746e) : 4,2:1 sur #080808 mais ~1,9:1 au pire sur une photo claire derrière le dégradé non défilé (1.4.11 non garanti hors fond sombre).
9. `resolvePhoto` : si un même `src` existe dans `album_photos` et `portfolio_photos`, l'album gagne ; CONTEXT D-05/D-08 (900 px, ordre 000003 avant l'app) périmé par rapport à l'ordre livré (écarts n°1/n°2 du SUMMARY, assumés).

## Sondes propres
Pas d'injection (PostgREST paramétré, slug `^[a-z0-9-]+$` <= 80, UUID regex, `src` https nettoyé, corps <= 2 Ko) ; réponse 204 identique pour slug inconnu/forgé (pas d'oracle) ; rate limit en échec fermé ; `kpi_dashboard`/`purge_old_events` SECURITY DEFINER avec `search_path` fixé, REVOKE PUBLIC/anon/authenticated, GRANT `service_role` ; archive `_archive_is_day_v11` RLS sans policy, droits retirés ; somme des vues par catégorie = vues totales (B10) ; noms de catégories rendus en texte (pas de HTML brut) ; parité FR/EN des 10 clés `nav` ; seuil 1180 identique entre `matchMedia`, `navbar.css` et `globals.css` ; cibles 44 px, `aria-pressed`, `lang`, Échap, piège de focus, `inert`.
