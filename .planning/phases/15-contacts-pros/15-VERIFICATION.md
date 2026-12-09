# Phase 15 : vérification goal-backward (PRO-01..06)

Gate : tsc OK, eslint OK (fichiers de la phase), build OK, 6/6 tests unitaires. Non mesuré : session admin réelle, Supabase réel (migration non appliquée, aucune écriture), Resend.

| Exigence | Verdict | Preuve |
|---|---|---|
| PRO-01 capture à la demande privée | PARTIAL | `actions.ts` étape 9b : `upsertProContacts` après `emailStatus !== 'failed'`, filtre `is_public` ; RPC atomique incrémente `request_count`, `last_request_at`. Test unitaire OK. Non rejoué contre Postgres/PostgREST réels (HUMAN_NEEDED : une demande de bout en bout après application de la migration). |
| PRO-02 liste, recherche, tri | PARTIAL | `page.tsx` + `listProContacts` (ilike échappé, tri last/first/dir, pagination 50, deux compteurs). Page gardée (307 sans session). Rendu non vérifié avec session admin ; mesures 390x844 du builder sur harnais non reproductibles ici. |
| PRO-03 export CSV | PARTIAL | BOM, `;`, CRLF, formules neutralisées, respecte `q`/tri. Défaut MEDIUM : tronqué à 1000 lignes (pas de pagination). |
| PRO-04 suppression | VERIFIED (code) | `deleteContact` / `deleteContactEverywhere` : garde admin, validation, delete physique, `revalidatePath`. Parcours « ligne absente de la liste et du CSV » non joué en réel. |
| PRO-05 politique FR/EN | VERIFIED | Sections 2, 3 (intérêt légitime 6.1.f), 4 (3 ans, purge auto), 6 (effacement/opposition) en FR et EN ; phrase du formulaire corrigée selon album privé/public. Relecture juridique Q1 : HUMAN_NEEDED. |
| PRO-06 RLS fermée + import unique | VERIFIED (SQL) | Voir 15-SECURITY.md ; backfill idempotent depuis `download_requests`. Test anon/authenticated sur base réelle : HUMAN_NEEDED après application. |

Décisions : 15-Q1 (une ligne par email+album, deux compteurs) appliquée ; 15-Q2 libellé « téléchargement » côté UI alors que la capture se fait à la demande (cohérent avec D-01) ; 15-Q3 bouton ordre inversé (`dir=asc`) présent. Point ouvert « album privé affiché pour album public » : corrigé via `getCartPrivacy`, reliquat LOW pendant le chargement.
