# Phase 13 : correctifs d'audit (branche fix/phase-13-audit)

Harnais `verify/` : 77/77 (75 avant ; -2 contrôles clavier retirés, +4 : absence de poignée clavier, DnD souris, rollback sur échec, filtre `is_public` anon/admin). Mock PostgREST en mémoire, aucune base réelle.

| Finding | Disposition | Commit |
|---|---|---|
| M1 (84 écritures, courses, pas de rollback) | Réglé : la poignée clavier est retirée (plus d'écriture par appui). Le DnD souris n'écrit plus si l'ordre n'a pas changé, restaure l'état précédent en cas d'erreur (message « ancien ordre rétabli ») | bdf7eda |
| M2 (poignée clavier hors décision) | Poignée clavier admin albums : **différée** (pas de bibliothèque DnD, la condition de la décision n'est pas remplie). `onHandleKey`, bouton, annonce `aria-live` retirés ; reste un grip décoratif `aria-hidden`, le DnD natif et « Trier par date ». Ligne ajoutée dans DEPLOY-CHECKLIST-v1.2.md | bdf7eda |
| M3 (contraste titre sur photo blanche) | Corrigé : scrim `rgba(8,8,8,.9) -> transparent 76%` (avant `.82 / 58%`). Mesure sur fond blanc (`verify/contrast.mjs`, texte #E8E4DC) : desktop 1 ligne 5,33 -> 8,02 ; desktop 2 lignes 3,69 -> 5,80 ; mobile 1 ligne 4,65 -> 7,13 ; mobile 2 lignes 3,01 -> 4,81. Tous >= 4,5:1 (sans compter d'ombre portée) | 38a6fda |
| M4 (RLS seule barrière) | Corrigé : `/albums` ajoute `.eq('is_public', true)` sauf `isAdminUser(user)` (mécanisme admin existant, `ADMIN_EMAILS`). 3e clé de tri `id` (déterministe) | cce10f2 |
| Bas 1 | Corrigé : titre obligatoire, <= 200 caractères, slug via `slugify` (accents translittérés), repli `album-<8 hex>` si vide | b760b39 |
| Bas 3 | Corrigé : `reorderAlbums` exige UUID, sans doublon, tous existants (sinon `Ordre invalide`) | b760b39 |
| Bas 4 | `runSortByDate` : try/catch ajouté ; `persist` avait déjà un try/catch, rollback ajouté. Non-transactionnalité : documentée ci-dessous | bdf7eda |
| Bas 5 | Corrigé : `maxScroll()` calculé une fois par frame dans `tick` | 94e06c8 |
| Bas 8 (partiel) | Clé `albums.dateLocale` : inutilisée (grep `t.albums.dateLocale` vide), retirée en FR et EN. Tri par `id` ajouté (tiebreak public) | 94e06c8, cce10f2 |

## Documenté seulement (non corrigé)
- Bas 2 : `max(sort_order)+1` sans verrou ; deux créations simultanées peuvent partager un `sort_order` (départagées par `created_at`, sans effet visible). Un échec de lecture envoie l'album en bas. Acceptable pour un admin unique ; une vraie solution = séquence ou RPC transactionnelle.
- Bas 4 : `reorderAlbums` / `sortAlbumsByDate` font N `UPDATE` non transactionnels ; un échec partiel laisse un ordre mixte (le client l'annonce et, pour le DnD, restaure l'affichage). Correctif propre = une RPC unique `UPDATE ... FROM unnest(...)`.
- Bas 6 (pointer capture après 4 px) : non traité, rare.
- Bas 7 : `will-change: transform` sur chaque image (26 calques mesurés) : non traité (coût mémoire mobile avec beaucoup d'albums).
- Bas 8 : puce « Sans catégorie » en admin pour un album orphelin (le public le range sous EVENTS), puces triées alphabétiquement, `fmtDate` figé en `fr-FR` : non traités.

## À faire par l'utilisateur (non fait ici, aucun accès production)
Vérifier `pg_policies` en production pour la table `albums` : la policy `albums_auth_all` (`schema.sql`, tout utilisateur authentifié) doit avoir été remplacée par `albums_admin_all` (migration `20261107000006_portfolio_admin_rls.sql`, `is_portfolio_admin()`). Le filtre côté code ci-dessus protège `/albums`, pas les autres lectures directes de la table. Unifier aussi `is_portfolio_admin()` (e-mails en dur) et `ADMIN_EMAILS`.

## Gate
`npx tsc --noEmit` OK, eslint sur le périmètre : 0 erreur (2 warnings préexistants `albums/[slug]/AlbumPageClient.tsx`), `npm run build` : voir rapport final.
