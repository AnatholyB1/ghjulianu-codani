# Phase 15 : revue de code (audit/phase-15, base milestone/v1.2)

Gate rejoué dans le worktree : `tsc --noEmit` propre, eslint propre sur les fichiers de la phase, `npm run build` OK, `scripts/test-pro-contacts.test.mjs` 6/6 (lancé avec `--conditions=react-server --import ./scripts/ts-register.mjs`, sans ces options il échoue sur l'alias `@/`).

## Findings
| Sév | Lieu | Problème | Correctif |
|---|---|---|---|
| MEDIUM | src/lib/server/proContacts.ts `listProContacts` (pageSize null), utilisé par `exportContactsCsv` | L'export CSV n'a pas de `.range()` : PostgREST plafonne à `max-rows` (1000 par défaut sur Supabase). Au-delà de 1000 lignes le fichier est tronqué sans erreur ni avertissement. L'export newsletter pagine par 1000 (`admin/newsletter/export/route.ts:16`), pas celui-ci. | Boucler par pages de 1000 avec `.order(col).order('id').range()` jusqu'à page incomplète. |
| LOW | src/lib/server/retention.ts (étape `pro_contacts`) | Si le code est déployé avant la migration, l'étape échoue et le cron renvoie HTTP 500 (les autres étapes s'exécutent quand même). | Mentionner l'ordre migration puis déploiement dans DEPLOY-CHECKLIST-v1.2.md. |
| LOW | src/components/cart/RequestStep.tsx + requestCopy.ts `privacyBeforeAlbum` | Point ouvert « album privé » : corrigé pour le cas connu (public = phrase d'origine, privé = phrase dédiée). Tant que `getCartPrivacy` est en cours ou échoue, un panier public affiche la phrase conditionnelle « Pour un album privé… » (vraie mais bruyante, texte qui change au chargement). | Acceptable ; sinon masquer la phrase tant que `anyPrivate === null`. |
| LOW | src/app/telechargement/actions.ts `getCartPrivacy` | Server action publique sans rate limit : confirme si un UUID de photo appartient à un album privé (booléen agrégé, UUID non devinables). | Optionnel : `hit()` par IP. |
| LOW | src/lib/server/proContacts.ts `sanitizeSearch` | `*` n'est pas neutralisé : PostgREST le traduit en `%` dans ilike (élargit la recherche, pas d'injection). | Remplacer `*` par espace. |
| LOW | src/app/admin/contacts/page.tsx | `countDistinctEmails` relit toute la table (pages de 1000) à chaque affichage. Négligeable à l'échelle visée. | RPC `count(distinct email)` si le volume grossit. |
| LOW | src/app/admin/contacts/actions.ts | `listContacts` est une server action sans appelant (code mort exposé, protégée par `isAdmin`). | Supprimer. |

## Points vérifiés propres
Capture après `emailStatus !== 'failed'`, albums privés seulement, try/catch qui n'altère jamais la réponse. Upsert atomique `ON CONFLICT (email, album_id)` côté SQL (pas de course). Email en minuscules à l'écriture, CHECK en base, suppression normalisée. Garde admin dans la page (`requireAdminPage`), chaque action et la route CSV (via `exportContactsCsv`), plus `proxy.ts`. Validation UUID/email des entrées de suppression. Purge `lt('last_request_at', now-3 ans)` correcte, limitée à la table, scope de test uniquement. FR/EN : `requestCopy` typé `typeof fr` (parité forcée), PrivacyContent FR et EN symétriques. Cibles tactiles 44 px et focus-visible dans contacts.css, alertdialog avec focus sur Annuler et Escape.
