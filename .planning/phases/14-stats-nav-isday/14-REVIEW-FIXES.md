# Phase 14 : corrections de l'audit (branche fix/phase-14-audit, base milestone/v1.2)

| Finding | Disposition | Commit |
|---|---|---|
| H1 `logDownloads` sans `category_id` | CORRIGÉ côté app (pas de trigger) : `categoryOfAlbum(albumId)` une fois par appel, ajouté à chaque ligne ; repli « colonne absente » (réinsertion sans `category_id`, `isMissingColumn` exporté). Tests : `verify/download-category.test.mjs` (vraie fonction, mock Supabase : catégorie, zip multi-lignes, album sans catégorie, base avant 000003) + `test-migrations.sh` (downloads avec `category_id` comptés dans `kpi_dashboard.categories`, +2). | 63b1f30 |
| M1 Lightbox hors `[data-track-category]` | CORRIGÉ : un `div` (`display: contents`) porte l'attribut et enveloppe grille ET lightbox ; `Lightbox.tsx` non touché (piège de focus intact). Test navigateur `LIGHTBOX scope`. | 622acd7 |
| M2 Rollback 000004 | CORRIGÉ : `ADD COLUMN` sans défaut, restauration depuis l'archive, puis `SET DEFAULT true` (les NULL restent NULL). Commentaire seulement, non exécuté. | e4d2486 |
| M3 lock_timeout + point de non-retour | CORRIGÉ : `SET LOCAL lock_timeout = '5s'` après `BEGIN` ; en-tête de la migration et étape 5 de `DEPLOY-CHECKLIST-v1.2.md` : point de non-retour pour l'app (admin v1.1 lit/écrit `is_day`), rejouer en cas d'échec de lock. | e4d2486 |
| M4 `.nb-other` (WCAG 2.5.3) | CORRIGÉ : `aria-label` retiré (nom accessible = texte visible) ; `lang={other}` conservé car le texte est dans la langue cible ; clé i18n `switchToOther` supprimée (FR/EN). Contrôle B8b mis à jour. | 56aad79 |
| Bas 1 scripts `*kpi*` + `schema.sql` lisent `is_day` | MARQUÉS OBSOLÈTES (en-tête) : ce sont la base v1.1 (`schema.sql` est le point de départ de `test-migrations.sh`, qui exige `is_day` avant 000004) ; non alignés volontairement. | 84418d1 |
| Bas 6 `localStorage` non protégé | CORRIGÉ (`try/catch` en lecture et écriture). Le flash FR puis EN à l'hydratation reste (documenté). | 56aad79 |
| Bas 7 focus du menu mobile | CORRIGÉ : un clic sur un lien ferme le menu et rend le focus au burger. Contrôle `NAV focus returns to the burger`. | 56aad79 |
| Bas 3 backfill 000003 bloque `events` | DOCUMENTÉ (checklist étape 3 : hors pic). Non modifié. | e4d2486 |
| Bas 4 ~7 à 9 requêtes base par vue | DOCUMENTÉ (checklist). Non modifié. | e4d2486 |
| Faute `DEFAULT NOW` ligne 36 de `schema.sql` | DOCUMENTÉE (en-tête + checklist), non corrigée : la copie temporaire du test la patche. | 84418d1, e4d2486 |
| Bas 2, 5, 8, 9 | NON TRAITÉS (hors périmètre demandé). | - |

Outils : `verify.mjs` accepte `APP_PORT` / `MOCK_PORT` ; `mock-supabase.mjs` accepte les insertions en tableau et l'embed `photo:portfolio_photos(*)`.

Résultats : `test-migrations.sh` ALL PASSED (avec le nouveau contrôle H1, Postgres jetable 3118 détruit) ; `verify.mjs` 138/138 sur `next start` (app 3113, mock 3118) ; `download-category.test.mjs` 5/5. Gate : `tsc --noEmit`, eslint sur les fichiers touchés, `npm run build`, `tsc` OK. `git merge milestone/v1.2` : déjà à jour.
