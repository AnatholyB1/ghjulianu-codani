# Phase 15 : contrat de design (admin contacts pros)

Statut : maquettes statiques (aucun code applicatif). Source de vérité visuelle : `design/*.html` + `design/shots/*.png` (390x844 @2x et 1440x900). Décisions verrouillées : `15-CONTEXT.md` D-01 à D-12 ; non retouchées ici. Analogue réel : `admin/newsletter` (tableau, recherche, confirmation en ligne, export).
Reconstruire : `node design/_src/build.mjs` puis `node design/_src/shoot.mjs design <dossier playwright>`. Emails factices `@exemple.fr`.

## 1. Écrans (7 fichiers, chacun en mobile et desktop = 14 PNG)

| Fichier | Contenu | Variante |
|---|---|---|
| `01-list` | `/admin/contacts` : titre, export CSV, chiffres, recherche, tri, tableau, pagination 50 | avec contenu |
| `01-list-empty` | aucun contact : explication en 3 étapes + lien vers les albums, export grisé | vide |
| `02-search-results` | recherche « studio » : occurrences surlignées, compteur de résultats | recherche |
| `02-search-none` | aucun résultat : conseil + « Effacer la recherche » | recherche vide |
| `03-delete-confirm` | confirmation en ligne : « cette ligne » ou « ce contact partout » (D-08) | suppression |
| `03-delete-busy-error` | suppression en cours puis échec avec message de reprise | erreur |
| `04-states` | planche : chargement, échec de chargement, export (échec / en cours), session expirée, introuvable, succès | états |

Mobile : le tableau devient une liste de fiches (email, album, première / dernière demande, nombre, bouton Supprimer à droite), comme la newsletter ; la colonne Langue y est masquée (elle reste dans le CSV).

## 2. Tokens

Identiques à la phase 11 (`design/tokens.css` est la même copie). Spécifique : chiffres alignés `font-variant-numeric: tabular-nums` ; nombre de demandes en pastille bordée ; surlignage de recherche `rgba(200,169,126,.28)` ; email en `overflow-wrap:anywhere` sans ligatures.

## 3. Microcopy FR

- Titre : « Contacts pros ». Chapô : « Personnes qui ont demandé le téléchargement d'un album privé. Conservés 3 ans après la dernière demande, puis supprimés automatiquement. » (durée = constante `PRO_CONTACT_RETENTION_YEARS`, réponse Q1 : 3 ans)
- Colonnes : Email, Album, Première demande, Dernière demande, Demandes, Langue. Tri : « Dernière demande » (défaut), « Première demande ».
- Export : « Exporter en CSV » + « Respecte la recherche en cours. » Aucun envoi d'email possible depuis la page (D-12), rappelé en pied : « Aucun envoi n'est possible depuis cette page : ces contacts ne reçoivent pas d'email marketing sans consentement. »
- Compteurs : « 1 à 50 sur 128 », « N résultats pour « studio » ».
- Album supprimé : « Album supprimé (titre conservé) » (D-02 : `album_title` survit).
- Vide : « Aucun contact pro pour l'instant » + « Un contact apparaît ici quand quelqu'un demande le téléchargement d'une photo d'un album privé. »
- Confirmation : « Supprimer ce contact ? », « <email>, album « <titre> » : la ligne est effacée définitivement (droit à l'effacement). Cette adresse reste dans la liste pour N autre(s) album(s). Les liens de téléchargement déjà envoyés restent actifs jusqu'à leur expiration. » ; boutons « Annuler », « Supprimer cette ligne », « Supprimer <email> partout (N albums) ». Le 3e bouton n'apparaît que si l'adresse a plus d'une ligne ; sinon un seul « Supprimer ».
- Erreurs : « La suppression a échoué. Rien n'a été effacé : réessayez. » ; « Impossible de charger les contacts. Vos données ne sont pas touchées. » [Réessayer] ; « L'export CSV a échoué. » ; « Ce contact n'existe plus. La liste a été mise à jour. » ; toast « Contact supprimé : <email> ».
- Pas de tiret cadratin.

## 4. Comportements (tous les états)

| Zone | États |
|---|---|
| Liste | chargée, chargement (skeleton après 300 ms), échec (callout + Réessayer), vide, page n sur m |
| Recherche | saisie (envoi par Entrée ou après 300 ms, `?q=`), effacer (croix 44 px), résultats surlignés, aucun résultat |
| Tri | segment à 2 choix, `aria-current=true` ; `?sort=` ; persiste à travers recherche et pagination |
| Export | repos, occupé (`aria-busy`), échec ; désactivé s'il n'y a aucune ligne (`aria-disabled`) ; téléchargement natif (GET), pas de modale |
| Suppression | repos, confirmation en ligne (focus sur « Annuler », Échap annule, focus rendu au bouton), occupée, échec (message, rien n'est retiré), succès (ligne retirée + toast 6 s + `router.refresh`) |
| Ligne multi-albums | une ligne par (email, album) ; mêmes emails regroupés visuellement par tri uniquement (pas de fusion) |

## 5. Points de rupture

- >=1101 : tableau complet 7 colonnes.
- 821 à 1100 : même tableau, la colonne Langue peut se masquer si l'email dépasse (`overflow-wrap`), pas de défilement horizontal.
- <=820 : fiches ; recherche et tri pleine largeur ; bouton d'export pleine largeur ; boutons de confirmation empilés pleine largeur ; pagination : 2 boutons égaux.

## 6. Mouvement

Transitions 200 ms (couleur, bordure) ; skeleton : dégradé animé 1,4 s, uniquement tant que ça charge ; toast 400 ms. `prefers-reduced-motion: reduce` : transitions et skeleton figés (fond uni), aucun effet résiduel.

## 7. Accessibilité

- Tableau sémantique : `<caption class=sr-only>`, `<th scope=col>`, colonne Actions nommée pour lecteur d'écran ; sur mobile, l'en-tête reste dans le DOM (masqué visuellement) et chaque fiche garde email en premier.
- Recherche : `role=search`, `<label class=sr-only>`, `type=search`, résultat annoncé par `role=status`.
- Confirmation : `role=alertdialog`, titre et description liés ; bouton Supprimer avec `aria-label` complet (« Supprimer <email>, <album> »).
- Aucune information par la couleur seule (icônes + texte pour erreurs et avertissements). Contraste AA mesuré. Focus 2 px accent.
- Cibles >= 44 px (champs, boutons, segments, croix, pagination).

## 8. Critères d'acceptation mesurables

Mesure par `design/_src/shoot.mjs`, 7 pages x 2 viewports (14 mesures), `design/measure-report.json`.

| # | Critère | Seuil | Résultat maquette |
|---|---|---|---|
| M1 | Aucun défilement horizontal (390 et 1440) | `scrollWidth <= innerWidth` | 14/14 ok |
| M2 | Taille du texte | >= 14 px ; >= 12 px puces, nav, barre haute | 14/14 ok |
| M3 | Cibles tactiles mobile | >= 44x44 px | 7/7 ok |
| M4 | Contraste AA | 4,5:1 (3:1 grand texte) | 14/14 ok |
| M5 | Réalisation : 50 lignes / page, recherche `ilike` échappée (`%`, `_` littéraux) | test unitaire | à écrire |
| M6 | Réalisation : CSV identique à la liste filtrée, UTF-8 BOM, `;`, CRLF, cellule `=cmd` neutralisée, dates Paris | test | à écrire |
| M7 | Réalisation : après « Supprimer », la ligne disparaît de la liste ET du CSV ; requête anon et authentifiée non admin sur `pro_contacts` = 0 ligne ou erreur de droits (D-04) | test e2e + SQL | à écrire |
| M8 | Réalisation : tab-order logique ; Échap annule ; focus rendu au déclencheur | e2e | à écrire |

## 9. Exigence -> écran -> vérification

| Exigence | Écrans | Vérification |
|---|---|---|
| PRO-01 (enregistrement à la demande) | hors admin ; visible via `01-list` (première, dernière, nombre) | M5 ; test d'upsert (D-03) |
| PRO-02 (liste, recherche, tri par date) | `01-list`, `02-search-results`, `02-search-none`, `01-list-empty`, mobile fiches | M1 à M5 ; tri défaut = dernière demande décroissante |
| PRO-03 (export CSV) | `01-list` (bouton), `04-states` (échec, occupé) | M6 |
| PRO-04 (suppression RGPD) | `03-delete-confirm`, `03-delete-busy-error` | M7 ; deux portées (ligne / partout) |
| PRO-05 (politique de confidentialité) | hors admin ; la durée affichée dans le chapô doit rester égale au texte de la politique | relecture croisée, même constante |
| PRO-06 (RLS fermée) | aucun écran ; l'admin lit côté serveur | M7 (volet SQL) |
