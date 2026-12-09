# v1.2 : questions ouvertes pour l'utilisateur

Discuss des phases 11 à 16 fait le 2026-12-07. Toutes les autres zones grises ont été tranchées par l'option recommandée (voir les `NN-CONTEXT.md` / `NN-DISCUSSION-LOG.md`). Restent seulement les choix juridiques, commerciaux, ou sans référence côté client.

## Q1 (juridique, bloque la mise en ligne de la phase 15, pas son build) : base légale et durée de conservation des contacts pros
La table est « permanente » (hors purge 90 j), mais le RGPD impose une durée limitée et annoncée.
- **A. Intérêt légitime (art. 6.1.f), 3 ans après la dernière demande, puis suppression automatique** (recommandé : usage courant pour le suivi de clients professionnels)
- B. Intérêt légitime, 5 ans après la dernière demande
- C. Consentement explicite (case à cocher sur le formulaire des albums privés) : plus lourd, et le pro peut refuser
- D. Sans limite : non conforme, déconseillé

Le build part sur A (constante modifiable) ; le texte de la politique et la phrase du formulaire (« … garder une trace de votre prestation (3 ans) ») suivent la réponse.

## Q2 (client) : à quoi ressemblait le « cube » du tout début ?
Le client veut les 4 images « en grand, plus larges, dans une forme bizarre comme au tout début ». L'historique git ne contient pas de composition irrégulière distincte de la grille actuelle.
- **A. Le designer propose 3 compositions irrégulières au mockup (vague 0b), le client choisit, l'admin peut en changer ensuite** (recommandé si le client n'a pas de référence)
- B. Le client envoie une capture ou une date de la version qu'il a en tête, on la reproduit

## Q3 (commercial) : facturer et lancer la phase 16 (optionnelle) ?
Budget annoncé par le client : 240 € pour le mois ; le périmètre complet (transitions + accueil éditable + cube) le dépasse probablement (déjà noté dans `DEPLOY-CHECKLIST-v1.2.md`).
- A. Lancer la phase 16 dans ce milestone et la facturer en plus (devis à envoyer avant la vague 3)
- B. Livrer les phases 11 à 15, reporter la phase 16 au mois suivant
- C. Livrer seulement une partie de la 16 (par exemple images de l'accueil éditables, sans transition)

Pas de recommandation technique : décision commerciale. Le plan de vagues actuel suppose A.

## Réponses utilisateur (2026-12-07)
1. RGPD contacts pros : intérêt légitime, conservation 3 ans après la dernière demande, purge automatique + suppression à la demande.
2. Cube : 3 propositions irrégulières A/B/C en maquette ; le client choisit (et pourra changer en admin).
3. Phase 16 : construite maintenant dans v1.2.

## Décisions design 13/14 (par délégation, 2026-12-09)
- Effet de défilement albums : zoom 1,30 / ±15 % par défaut (valeurs en constantes faciles à monter à 1,5 / ±25 % si le client le juge encore trop discret).
- Début de piste : aligné sur la marge gauche (contrat).
- Barre desktop 88 px active dès 1180 px ; en dessous, barre mobile (contrat).
- Fond de barre : dégradé sombre sous la barre transparente (contrat).
- Stats : échelles séparées téléchargements / vues (ordres de grandeur différents).
- Glisser-déposer clavier admin albums : inclus seulement si la lib existante le supporte sans refonte, sinon différé.

## Décisions design 11/15 (par délégation, 2026-12-09)
- 11-Q1 : avertissement « Cette photo ne sera plus visible sur le site » quand on retire sa dernière catégorie ; filtre « Sans catégorie » conservé.
- 11-Q2 : « Mettre en premier » / « Mettre en dernier » ajoutés au menu ⋯ mobile.
- 11-Q3 : slug avancé non exposé au client (réservé développeur) ; renommer garde le slug.
- 15-Q1 : une ligne par (email, album) ; la maquette affiche les deux compteurs (contacts uniques / lignes).
- 15-Q2 : libellé « téléchargement » côté client (colonne « Dernier téléchargement »).
- 15-Q3 : bouton pour inverser l'ordre de tri (plus ancien d'abord) ajouté.

## Validation maquettes (utilisateur, 2026-12-09)
- Maquettes 11-16 : validées.
- Cube accueil : composition A « Éclat » par défaut (admin permet de changer).
- Texte d'aide du sélecteur portfolio : permanent.
- Apparition des photos au défilement : conservée.
- Transition : nom de la catégorie d'arrivée affiché ; non rejouée sur le bouton Retour du navigateur.
