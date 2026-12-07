# Phase 14 : journal de discussion

Mode : décision par délégation. Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Attribuer une catégorie aux événements | (a) jointure à la lecture (album → catégorie) ; (b) `category_id` figé à l'écriture | (b) | Photos de portfolio multi-catégories : seule la page vue sait ; l'historique ne bouge pas quand on recatégorise |
| 2 | Catégorie d'une vue de portfolio | (a) envoyée par le client (attribut de la page) et validée serveur ; (b) première catégorie de la photo | (a), repli (b) sur la catégorie par défaut | Exact quand possible, jamais d'injection (validation d'appartenance) |
| 3 | Historique | laisser `NULL` / backfill album → catégorie, portfolio → EVENTS | backfill | Avant v1.2 le portfolio unique est devenu EVENTS ; les stats passées restent lisibles |
| 4 | DN-03 : retirer ou déprécier `is_day` | (a) déprécier et documenter ; (b) retirer maintenant en 2 migrations avec archive | (b) | Une colonne morte finit par être relue ; l'archive + la fusion des rollups garantissent « sans perte » |
| 5 | Fusion `events_daily` | supprimer `is_day` directement / sommer les doublons d'abord | sommer d'abord | Sinon la nouvelle clé unique échoue ou les compteurs se perdent |
| 6 | Ordre de déploiement | une migration / deux (avant et après déploiement) | deux | Aucune fenêtre où l'app lit une colonne supprimée |
| 7 | Hauteur de la barre desktop | 72 / 80 / 88 / 96 px | 88 px | Nettement plus haute qu'aujourd'hui (64) sans manger le hero ; ajustable au mockup |
| 8 | Sélecteur de langue desktop | « FR / EN » agrandi / « Français \| English » segmenté | segmenté en toutes lettres | Demande explicite (« écrit en entier ») |
| 9 | Sélecteur de langue mobile | seulement dans le menu / bouton dans l'en-tête montrant l'autre langue + segmenté dans le menu | les deux | « Vraiment en évidence » ; deux mots complets ne tiennent pas à côté du logo en 64 px |
| 10 | NAV-02 déjà livré par 1d39295 ? | vérifié | non livré | Le commit concernait la bascule jour/nuit ; la barre affiche encore « FR »/« EN » en 0,62 rem |
