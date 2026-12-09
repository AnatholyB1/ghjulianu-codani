# Phase 15 : corrections de l'audit (fix/phase-15-audit)

| Finding | Disposition | Commit |
|---|---|---|
| MEDIUM export CSV tronque a 1000 lignes | Corrige : `listProContacts` avec `pageSize: null` boucle par pages de 1000 (`.order(col).order('id').range()`) jusqu'a page incomplete. Tests : 2500 lignes simulees -> 2500, cas 1000 pile, cas 0. | 53bfcb6 |
| LOW cron 500 si table absente | Corrige : l'etape `pro_contacts` traite 42P01 / PGRST205 comme "skipped" (log + `retention.skipped`), pas comme echec ; les autres erreurs restent des echecs. Test inclus. | 25c390c |
| LOW phrase "Pour un album prive..." pendant le chargement | Corrige : le bloc de confidentialite reste invisible (`visibility: hidden`, place conserve) tant que `getCartPrivacy` n'a pas repondu ; en cas d'echec du lookup, la phrase neutre conditionnelle reste affichee. | 91ad2cf |
| LOW `*` non neutralise dans la recherche | Corrige : `*` remplace par espace dans `sanitizeSearch`. Test inclus. | 53bfcb6 |
| LOW `countDistinctEmails` relit la table | Corrige : RPC `count_pro_contact_emails()` (count distinct cote base, ajoutee a la migration, service_role seul) ; repli pagine si la fonction n'est pas deployee. | 53bfcb6 |
| Migration : cast `::uuid` du backfill | Corrige (migration non appliquee, modifiee en place) : `photos` non-tableau ignore (`jsonb_typeof`), `photo_id` passe par un `CASE WHEN ~* regex UUID THEN ::uuid END` (l'ordre d'evaluation du CASE est garanti). | 53bfcb6 |
| LOW `listContacts` sans appelant | Documente, non modifie (code mort protege par `isAdmin`). | - |
| LOW `getCartPrivacy` sans rate limit | Documente, non modifie : action publique qui revele un booleen agrege pour des UUID non devinables. Ajout optionnel d'un `hit()` par IP. | - |
| Risque produit/RGPD : email d'un tiers conserve 3 ans | Documente, a arbitrer par l'utilisateur : un email saisi par un tiers pour un album prive est conserve 3 ans apres la derniere demande (base legale a confirmer, mention dans la politique de confidentialite deja en place, purge cron et effacement admin disponibles). | - |

## Non prouve
Aucun SQL execute (migration non appliquee) : la syntaxe du CASE/regex, `jsonb_typeof` et la fonction `count_pro_contact_emails` sont verifiees par lecture et par tests de texte, pas contre Postgres. Les codes d'erreur de table absente (42P01, PGRST205) ne sont pas observes sur une vraie base. Le masquage du texte pendant le chargement n'est pas verifie visuellement dans un navigateur.
