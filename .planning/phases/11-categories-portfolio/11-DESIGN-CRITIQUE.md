# Phase 11 : critique et audit des maquettes admin

Passes faites sur les propres maquettes (critique heuristique + audit technique par script). Les corrections ci-dessous sont déjà dans les fichiers ; seules les questions ouvertes restent à trancher.

## Corrigé pendant la passe

1. Pastille « Aucune photo » et numéros de position sous 14 px : relevés à 14 px.
2. Nom de catégorie du hub : zone cliquable 27 px de haut en mobile, passée à 44 px.
3. Nom de fichier tronqué (« d… ») dans les tuiles desktop : le nom passe sur sa propre ligne, les 4 boutons dessous.
4. Colonne de miniatures « Aucune photo » qui coupait le texte : grille à 1 colonne.
5. Dialogues en mobile : transformés en feuille basse (même contenu), au lieu d'une fenêtre centrée trop haute.
6. Texte atténué `#7a7a74` (admin actuel) à 4,2:1 sur `#141414` : remplacé par `--muted-aa #9b9b94` (> 7:1).

## Constats non bloquants (dettes de l'admin existant, à traiter au build)

- La barre de nav actuelle est en 0,58 rem (~9 px) : les maquettes la rendent à 12 px avec cibles de 44 px, comme le veut `admin-shell.css` en mobile.
- En mobile, « Voir le site » et « Déconnexion » s'affichent au-dessus de la nav (comportement réel de `admin-shell.css`, conservé).

## Questions ouvertes (3)

1. **Retirer ou supprimer depuis la page catégorie.** D-09 limite la page catégorie à « Retirer de la catégorie ». Si une photo n'a plus qu'une catégorie, la retirer la rend invisible partout (« Sans catégorie »). Faut-il un avertissement dans ce cas (« Cette photo ne sera plus visible sur le site »), ou le filtre « Sans catégorie » de la bibliothèque suffit-il ? La maquette ne l'affiche pas.
2. **Réordonner en mobile.** Le menu « ⋯ » (Monter, Descendre, Catégories, Retirer) remplace les flèches visibles pour tenir sur 390 px. Acceptable pour ~60 photos, mais lent pour déplacer une photo de 40 rangs. Faut-il ajouter « Mettre en premier » et « Mettre en dernier » dans ce menu ?
3. **Renommer.** Le renommage garde le slug (D-07) ; la maquette montre « Fixe après création ». Le champ « slug avancé » avec avertissement n'est pas dessiné : faut-il l'exposer au client final ou le réserver à un accès développeur ?
