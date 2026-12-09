# Phase 11 : contrat de design (admin catégories du portfolio)

Statut : maquettes statiques (aucun code applicatif). Source de vérité visuelle : `design/*.html` + `design/shots/*.png` (390x844 @2x et 1440x900). Décisions verrouillées : `11-CONTEXT.md` D-01 à D-16 ; non retouchées ici.
Reconstruire : `node design/_src/build.mjs` puis `node design/_src/shoot.mjs design <dossier playwright>`.

## 1. Écrans (11 fichiers, chacun en mobile et desktop = 22 PNG)

| Fichier | Contenu | Variante |
|---|---|---|
| `01-hub` | `/admin/portfolio` : liste des catégories, formulaire « Nouvelle catégorie », bibliothèque | avec contenu |
| `01-hub-empty` | EVENTS seule et vide, bibliothèque vide | vide |
| `01-hub-selection` | 3 photos sélectionnées, barre « Ajouter à… / Retirer de… » | sélection |
| `02-category-manual` | `/admin/portfolio/[id]` en mode Manuel (grille, poignées, flèches) | avec contenu |
| `02-category-random` | mode Aléatoire + rappel D-04 | avec contenu |
| `02-category-drag` | glisser en cours (carte soulevée, emplacement vide, annonce) | état |
| `02-category-empty` | catégorie sans photo | vide |
| `02-category-default` | EVENTS : verrou, suppression désactivée | protégée |
| `03-assign` | dialogue « Ajouter 3 photos à… » (cases cochée / partielle / vide) | multi-catégories |
| `03-assign-photo` | feuille « Catégories de <photo> » (une photo, plusieurs catégories) | multi-catégories |
| `04-add-from-library` | sélecteur « Ajouter depuis la bibliothèque » | feuille |
| `05-delete-confirm` / `-empty` / `-default` | confirmation avec compteurs (D-08) ; catégorie vide ; EVENTS refusée | suppression |
| `06-errors` | planche : nom pris, nom vide, EVENTS refusée, ordre non enregistré, import échoué, hors-ligne, session, succès | erreurs |

## 2. Tokens (extraits de l'admin réel, `design/tokens.css`)

| Rôle | Valeur | Origine |
|---|---|---|
| Fond page / panneau / ligne | `#0a0a0a` / `#0e0e0e` / `#141414` | `layout.tsx`, `categories/page.tsx` |
| Texte | `#E8E4DC` | idem |
| Texte atténué | `#9b9b94` | `--muted-aa` (`globals.css:211`) ; l'ancien `#7a7a74` donne 4,2:1 sur `#141414`, sous AA |
| Accent / danger / ok | `#c8a97e` / `#e69a90` / `#93cfa6` | `newsletter-admin.css` |
| Bordures | `rgba(255,255,255,.07)` ; fortes `.22` | idem |
| Titres | Cormorant Garamond italique (`--font-cormorant`) ; UI Space Grotesk (`--font-space`) | layout racine |
| Espacement | 4, 8, 12, 16, 24, 32, 48 px | échelle 4/8 |
| Typo | 12 (étiquettes, puces), 14 (secondaire), 16 (corps), 18, 24 (h2), 33,6 (h1) | ratio ~1,25 à 1,4 |
| Cible tactile | 44 px | WCAG 2.5.5 |
| Rayon | 0 (angles droits, comme l'admin existant) | |

Composants : bouton plein / `ghost` / `danger` (existants `.nl-btn`) ; bouton icône 44x44 ; puce 12 px ; panneau ; callout (info, warn, bad, good) ; état vide (cadre pointillé) ; toast ; confirmation en ligne.
Choix assumé : le hub n'est pas une grille de cartes identiques mais une liste de rangées denses (bande de 3 vignettes, nom en Cormorant, méta, flèches, « Ouvrir »). EVENTS se distingue par son cadre accent et sa puce « Par défaut, protégée ».

## 3. Microcopy FR (tout est dans les maquettes ; extraits normatifs)

- Titres : « Catégories du portfolio », « Nouvelle catégorie », « Bibliothèque », « Ordre d'affichage sur le site », « Supprimer cette catégorie ».
- Mode Manuel : « Les visiteurs voient les photos dans l'ordre ci-dessous, de la première à la dernière. Glissez une photo, ou utilisez les flèches, pour la déplacer. »
- Mode Aléatoire : « L'ordre change à chaque visite : chaque visiteur voit un mélange différent. Vous pouvez quand même ranger les photos ici ; cet ordre est gardé et s'appliquera si vous repassez en Manuel. » (D-04)
- Vide hub : « Le portfolio est vide » ; vide catégorie : « Aucune photo dans X. Tant qu'elle est vide, cette catégorie n'apparaît pas sur le site. »
- Suppression : « Supprimer la catégorie X ? », « N photos sont détachées de X. Elles restent dans la bibliothèque et dans leurs autres catégories. », « N albums sont déplacés vers EVENTS. », « L'adresse /portfolio/x ne répond plus. Action irréversible. »
- EVENTS : « La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée. » (texte serveur D-05, repris à l'identique)
- Erreurs : « Une catégorie X existe déjà (adresse /portfolio/x). Choisissez un autre nom. » ; « L'ordre n'a pas été enregistré. Les photos sont revenues à leur place. » [Réessayer] ; « Connexion perdue… » ; « Session expirée. Reconnectez-vous… ».
- Verbes constants : Créer, Renommer, Ouvrir, Importer, Ajouter, Retirer (de la catégorie), Supprimer (définitivement, bibliothèque seulement), Annuler.
- Pas de tiret cadratin. Noms de catégories en majuscules sans traduction (D-14).

## 4. Comportements (couvre tous les états)

| Zone | États |
|---|---|
| Hub, rangée | normale, EVENTS (verrou, flèches « Monter » désactivées, « Descendre » désactivée), vide (« Masquée sur le site »), focus, survol |
| Position | flèches haut/bas = `position` ; la 2e catégorie ne peut pas monter au-dessus d'EVENTS |
| Création | repos, saisie, erreur (nom pris / vide), envoi (`aria-busy`), succès (toast + rangée apparaît, focus sur sa rangée) |
| Bibliothèque | normale, filtre « Sans catégorie », sélection (barre collante), vide |
| Page catégorie | Manuel, Aléatoire, glisser (soulevée / emplacement / annonce), vide, EVENTS protégée, renommage (champ en ligne + Enregistrer/Annuler), enregistrement (« Enregistré », `role=status`), échec (rollback + Réessayer) |
| Dialogues | ouverture (focus sur le 1er contrôle), Échap = annuler, piège de focus, retour du focus au déclencheur |
| Suppression | confirmation en ligne avec compteurs réels, occupée (« Suppression… »), refus EVENTS, erreur serveur |
| Mobile, grille | devient une liste : poignée 44, vignette 72, nom, menu « ⋯ » (Monter, Descendre, Catégories…, Retirer) |
| Emplacement C4 | zone réservée « Transition » : ne rend rien en phase 11 (note visible dans la maquette seulement) |

## 5. Points de rupture

- ≥1101 : hub en 2 colonnes (liste + aside 320 px collant) ; grille photos auto-fill 188 px.
- 821 à 1100 : hub en 1 colonne, formulaire « Nouvelle catégorie » passe avant la liste.
- ≤820 : shell mobile existant (en-tête qui se replie, nav défilante) ; rangées de catégories empilées (3 vignettes pleine largeur, nom + actions dessous) ; grille photos en liste ; boutons d'action pleine largeur ; dialogues en feuille basse.

## 6. Mouvement

Transitions couleur/bordure 200-250 ms, courbe `cubic-bezier(.16,1,.3,1)` ; appui bouton 1 px ; carte soulevée = ombre + rotation 1,2° (propriétés `transform`/`opacity` uniquement, jamais de largeur/hauteur) ; toast : entrée 400 ms. `prefers-reduced-motion: reduce` : toutes durées à 0,01 ms, la carte soulevée perd la rotation, le réordonnancement est instantané. Aucun mouvement non déclenché par l'utilisateur.

## 7. Accessibilité

- Glisser-déposer jamais seul : poignée focalisable (Espace saisit, flèches déplacent, Échap annule, annonce `aria-live=polite` « Photo 3 déplacée vers la position 4 sur 12 ») + boutons Monter/Descendre (desktop) ou menu « ⋯ » (mobile).
- Mode d'ordre : `role=radiogroup` / `radio` ; case de dialogue `role=checkbox` avec `aria-checked="mixed"` pour « partiel ».
- Dialogues `role=dialog` + `aria-modal` + titre ; confirmation `alertdialog` avec description ; erreurs `role=alert` près du champ, `aria-invalid`, `aria-describedby`.
- Boutons icône : `aria-label` explicite incluant le nom (« Monter DJS »). Information jamais portée par la couleur seule (icône + texte : verrou, avertissements).
- Contraste AA mesuré (4,5:1 texte courant, 3:1 grand texte). Focus visible 2 px accent, décalage 3 px.
- Placeholders photo : `role=img` + `aria-label` ; vraies photos : `alt` = nom de fichier lisible ou vide si décoratif.

## 8. Critères d'acceptation mesurables

Mesurés par `design/_src/shoot.mjs` sur les 11 pages x 2 viewports (22 mesures), résultat `design/measure-report.json`.

| # | Critère | Seuil | Résultat maquette |
|---|---|---|---|
| M1 | Aucun défilement horizontal à 390 et 1440 | `scrollWidth <= innerWidth` | 22/22 ok |
| M2 | Taille du texte | >= 14 px ; >= 12 px pour puces, placeholders, nav, barre haute | 22/22 ok |
| M3 | Cibles tactiles mobile | >= 44x44 px (liens, boutons, champs, cases) | 11/11 ok |
| M4 | Contraste AA | 4,5:1 (3:1 si >= 24 px) | 22/22 ok |
| M5 | Mouvement | `prefers-reduced-motion` neutralise transitions | revue manuelle |
| M6 | Réalisation (à vérifier en build) | tab-order = ordre visuel ; Espace + flèches réordonnent sans souris ; Échap ferme chaque dialogue | test e2e à écrire |
| M7 | Réalisation | tester une suppression d'EVENTS par l'UI et par appel direct : refus avec le texte D-05 ; compteur de la confirmation = valeurs réelles (D-08) | test |
| M8 | Réalisation | une photo cochée dans 2 catégories apparaît dans les 2 pages et son rang est indépendant (D-02) | test |

## 9. Exigence -> écran -> vérification

| Exigence | Écrans | Vérification |
|---|---|---|
| PCAT-01 (photo dans une ou plusieurs catégories) | `01-hub-selection`, `03-assign`, `03-assign-photo`, `04-add-from-library` | M8 ; case « partiel » présente ; ajout en tête (D-10) |
| PCAT-06 (page par catégorie depuis le hub) | `01-hub` (bouton « Ouvrir »), `02-category-*` | lien par `id` (D-09) ; M1 à M4 sur les 5 variantes |
| PCAT-07 (créer, renommer, supprimer ; EVENTS protégée) | `01-hub` (création), `02-category-manual` (renommer), `05-*`, `06-errors` | M7 ; slug fixe affiché (D-07) ; compteurs avant suppression |
| PCAT-08 (ordre manuel ou aléatoire par catégorie) | `02-category-manual`, `02-category-random`, `02-category-drag` | explication des deux modes présente ; ordre gardé en Aléatoire (D-04) ; M6 |
| DN-02 (retrait jour/nuit admin) | tous | aucune occurrence de « jour », « nuit », `is_day` dans les écrans (vérifié par recherche textuelle) |
