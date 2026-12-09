# Phase 13 : Audit sécurité (audit/phase-13)

Aucune écriture en base réelle (mock PostgREST/GoTrue en mémoire), migrations non appliquées. Lecture seule du code source.

## Verdict : aucun critique ni haut ; 1 moyen (défense en profondeur), 3 bas.

## Autorisation des actions admin
| Action | `requireAdmin()` | Validation d'entrée | Verdict |
|---|---|---|---|
| `createAlbum` | oui, 1re instruction | catégorie : `isUuid` + existence, repli EVENTS ; `is_public` : seul `'true'` rend public (défaut sûr = privé, clé générée via `randomBytes`) ; `title` non validé | OK (bas : titre) |
| `updateAlbum` | oui | idem ; `id` non validé (paramètre lié, requête paramétrée PostgREST) | OK |
| `sortAlbumsByDate` | oui | aucune entrée | OK |
| `reorderAlbums` | oui | `orderedIds` non validé (ni UUID ni unicité) | OK sécurité, bas intégrité |
`requireAdmin` = allowlist `ADMIN_EMAILS`, ferme par défaut, refuse les e-mails non ASCII ; les pages `new/` et `[id]/` et la liste utilisent `requireAdminPage`. Pas d'IDOR : il n'existe qu'un rôle admin, aucune ressource par utilisateur ; les `id` ne servent qu'à des `eq('id', …)` sous RLS.

## Albums privés non exposés dans les roues publiques
- Anon : `albums_public_read USING (is_public = TRUE)` : le `SELECT` de `/albums` ne renvoie que les albums publics (harnais : scénario `private`, cadenas absent en anon, présent + `aria-label` pour admin).
- **M (défense en profondeur) | `src/app/albums/page.tsx:15-18`** : aucun `.eq('is_public', true)` côté code. Protection = RLS seule. `supabase/schema.sql` garde `albums_auth_all` (`auth.role() = 'authenticated'`) ; la migration `20261107000006_portfolio_admin_rls.sql` le remplace par `is_portfolio_admin()` (e-mails codés en dur, distincts de `ADMIN_EMAILS`). Si cette migration n'est pas appliquée en production, tout compte inscrit (inscription ouverte) voit les albums privés (titre, couverture, slug) sur `/albums`. Correctif : filtrer `is_public` sauf `isAdminUser(user)` ; vérifier `pg_policies` en production ; unifier les deux listes d'admins.
- La fuite d'existence via `/albums/[slug]` est déjà traitée (métadonnées génériques, `noindex`).

## Autres sondes
- XSS : titres/noms de catégorie rendus via React (échappés) ; `aria-label` construit par `replace` sur une chaîne, pas d'`innerHTML`, pas de `dangerouslySetInnerHTML` dans le périmètre.
- Injection : tout passe par le client Supabase (paramétré) ; pas de SQL brut.
- `cover_url`/`background_url` acceptés tels quels depuis le formulaire (admin) : en production `next/image` refuse les hôtes hors `remotePatterns` (400), pas d'exécution ; bas.
- Abus : `sortAlbumsByDate` et `reorderAlbums` font N écritures parallèles, réservées à l'admin ; la poignée clavier amplifie (4 appuis = 84 écritures mesurées) : risque de charge/ordre, pas d'escalade.
- Secrets : `.env.local` copié hors dépôt, non affiché ni committé ; le harnais utilise des clés factices.

## Sondes propres
Autorisation des 3 actions, défaut privé, UUID de catégorie, repli EVENTS, absence d'`innerHTML`, lecture anon (RLS), fuite d'existence slug, absence de handlers globaux.
