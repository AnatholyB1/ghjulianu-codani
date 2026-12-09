# Phase 15 : journal de discussion

Mode : décision par délégation. Décisions déjà verrouillées par l'utilisateur : albums privés uniquement, table permanente hors purge 90 j, politique de confidentialité, effacement, CSV, RLS fermée, import unique. Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Point de capture | (a) à la demande (server action) ; (b) au téléchargement effectif ; (c) les deux | (a) | PRO-01 parle de la demande ; seul point où l'email est saisi ; un seul point d'écriture. (b) reporté |
| 2 | Clé d'upsert | email seul / (email, album) | (email, album) | « Email + album/prestation » demandé ; un pro peut avoir plusieurs prestations |
| 3 | Album supprimé | supprimer le contact / garder avec titre copié | garder, `album_id` → NULL, `album_title` conservé | La prestation a eu lieu, le suivi reste utile |
| 4 | Incrément du compteur | supabase-js `upsert` / fonction SQL `ON CONFLICT … +1` | fonction SQL | Atomique ; `upsert` ne sait pas incrémenter |
| 5 | Backfill : quel album | `download_requests.album_id` / albums déduits des photos | déduits des photos | `album_id` est NULL pour les demandes multi-albums ou mixtes |
| 6 | Backfill : demandes en échec | incluses / exclues | exclues (`email_status <> 'failed'`) | Lien révoqué, pas de livraison |
| 7 | Effacement | suppression physique / pierre tombale (hash) empêchant le réenregistrement | suppression physique | Effacement réel ; une nouvelle demande = nouveau traitement, annoncé à la collecte |
| 8 | Information à la collecte | rien / phrase spécifique quand le panier contient un album privé | phrase spécifique | La phrase actuelle (« sert uniquement à vous envoyer ce lien ») deviendrait fausse (art. 13 RGPD) |
| 9 | Base légale et durée | intérêt légitime 3 ans / consentement / 5 ans / illimité | intérêt légitime, 3 ans après la dernière demande, **soumis à Q1** | Usage courant pour un suivi client B2B ; « illimité » n'est pas conforme ; décision juridique laissée à l'utilisateur |
| 10 | Purge à l'échéance | manuelle / cron existant | cron existant | Déjà en place pour les autres données |
| 11 | Export | nouveau code / réutiliser `src/lib/newsletter/csv.ts` | réutiliser | Déjà testé (BOM, `;`, anti-injection) |
