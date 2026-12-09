# Phase 11 : journal de discussion

Mode : décision par délégation (option recommandée retenue sur chaque zone grise). Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Une table de catégories ou plusieurs | (a) une table `categories` partagée sans drapeau ; (b) une table + drapeaux `show_in_portfolio/show_in_albums` ; (c) tables séparées portfolio / albums | (a) | Les albums ont déjà `category_id` ; « vide = masqué » remplace les drapeaux ; stats unifiées |
| 2 | Lien photo ↔ catégorie | (a) colonne `category_id` sur `portfolio_photos` ; (b) table de liaison avec `sort_order` | (b) | PCAT-01 : plusieurs catégories par photo ; ordre manuel propre à chaque catégorie |
| 3 | Mode d'ordre | (a) par catégorie ; (b) global | (a) | Le client parle d'un bouton « aléatoire ou non » par portfolio orienté |
| 4 | Aléatoire : quand mélanger | (a) à chaque requête, côté serveur ; (b) graine quotidienne ; (c) côté client après hydratation | (a) | Reproduit le comportement actuel (mélange à chaque visite), pas de décalage d'hydratation, coût nul à ~60 photos |
| 5 | Mode par défaut | `random` / `manual` | `random` (EVENTS et nouvelles catégories) | Ne change pas ce que voient les visiteurs aujourd'hui |
| 6 | EVENTS par défaut | (a) slug codé en dur dans l'app ; (b) `is_default` + triggers de protection ; (c) réglage dans une table de config | (b) | Protection en base + message clair côté app |
| 7 | Reprise des photos et albums | (a) photos → EVENTS, albums sans catégorie → EVENTS ; (b) photos sans catégorie à trier à la main | (a) | Critère de succès 2 : « sans aucune perte », site identique au jour 1 |
| 8 | Slug au renommage | (a) recalculé (actuel) ; (b) stable, éditable explicitement | (b) | URL indexables stables ; le slug d'EVENTS est verrouillé |
| 9 | Suppression d'une catégorie avec contenu | (a) refuser ; (b) détacher les photos, déplacer les albums vers EVENTS, avec compteurs ; (c) supprimer les photos | (b) | Rien n'est perdu, l'admin voit l'impact avant de confirmer |
| 10 | Pages admin | (a) hub `/admin/portfolio` + `/admin/portfolio/[id]` ; (b) une page avec onglets ; (c) tout dans `/admin/categories` | (a) | Demande explicite : « des pages différentes, accessibles depuis Portfolio » ; URL par id (stable) |
| 11 | Où vit le CRUD des catégories | (a) `/admin/categories` seul ; (b) dupliqué dans le hub | `/admin/categories` + formulaire de création dans le hub (même action) | Un seul code, deux points d'entrée |
| 12 | Nouvelle photo : position | en tête / en fin | en tête | Cohérent avec « récents en haut » (ALB-05) |
| 13 | Périmètre du retrait jour/nuit public | (a) portfolio seulement ; (b) tout, y compris newsletter et page de livraison | (b) | « Supprimer entièrement le jour/nuit » ; un thème clair orphelin serait incohérent |
| 14 | État du site entre 11 et 12/13 | (a) patchs intermédiaires minimaux ; (b) laisser JOUR/NUIT jusqu'aux phases suivantes | (a) | La phase 11 doit satisfaire DN-01 seule |
| 15 | Traduction des noms de catégories | champ EN / un seul nom | un seul nom | Libellés de type nom propre (EVENTS, DJS) ; reporté |
| 16 | Vidéos `public/transitions/*.mp4` | garder / supprimer | supprimer | Préchargées sur toutes les pages aujourd'hui (`layout.tsx:125-126`), coût réseau inutile |
