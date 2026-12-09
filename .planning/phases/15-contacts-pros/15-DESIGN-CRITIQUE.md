# Phase 15 : critique et audit des maquettes admin

## Corrigé pendant la passe

1. Cellule « Album » en `display:flex` qui cassait les bordures du tableau : classe de cellule séparée du contenu.
2. Bouton « Supprimer <email> partout » : interligne serré sur 2 lignes en mobile, interligne 1,3.
3. Cibles mobiles : tri, recherche, croix d'effacement, pagination et boutons de confirmation à 44 px minimum.
4. Texte atténué passé à `#9b9b94` (AA sur `#0e0e0e` et `#141414`).

## Questions ouvertes (3)

1. **Une ligne par (email, album) ou une ligne par personne ?** D-02 donne une ligne par album, donc une même adresse peut apparaître plusieurs fois (studio@exemple.fr x2). C'est fidèle à la base, mais le compteur « 86 contacts / 128 lignes » exposé par la maquette peut dérouter. Garder les deux chiffres, ou grouper visuellement par adresse (lignes d'album repliables) ?
2. **Colonne « dernier téléchargement ».** La demande initiale parle de « première / dernière demande » et le contexte reporte le téléchargement effectif. Le libellé « demande » est-il acceptable pour le client, qui dit « téléchargement » ?
3. **Sens du tri.** Seuls deux critères (dernière, première) en ordre décroissant sont proposés (D-06). Faut-il un bouton pour inverser l'ordre (plus ancien d'abord), utile pour repérer les contacts proches de l'échéance de 3 ans ?
