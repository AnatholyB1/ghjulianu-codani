# Phase 12 : journal de discussion

Mode : décision par délégation. Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Routage | (a) `/portfolio` + `/portfolio/[slug]`, `/portfolio/events` → 308 vers `/portfolio` ; (b) `?cat=` en paramètre ; (c) `/portfolio/events` canonique et `/portfolio` redirige | (a) | Demande du client (`/portfolio/djs`, `/portfolio` reste l'adresse publique) ; une URL canonique par contenu |
| 2 | Rendu | (a) Server Component ; (b) fetch client actuel | (a) | SEO (PCAT-09), plus de fondu ni d'écran vide |
| 3 | Composant du sélecteur | (a) `<select>` natif ; (b) listbox ARIA personnalisée ; (c) bouton de divulgation + liste de liens | (c) | Navigation réelle entre URL, crawlable, accessible au clavier ; le `<select>` ne permet pas la « boîte » demandée et naviguer sur `change` gêne les lecteurs d'écran ; listbox = mauvais rôle pour de la navigation |
| 4 | Catégories listées | toutes / celles qui ont des photos | celles qui ont des photos | Pas de lien vers une page vide |
| 5 | Catégorie vide en accès direct | 404 / état vide `noindex` | état vide `noindex` | Prévisualisation possible pour l'admin |
| 6 | « L'animation » à retirer | (a) modale vidéo JOUR/NUIT + vidéos + fondu ; (b) aussi l'apparition des photos au défilement | (a), apparition conservée mais montrée au mockup | La demande est dans le paragraphe jour/nuit ; l'apparition est discrète et se retire sans coût si le client la vise |
| 7 | Texte d'aide | statique générique / liste dynamique des catégories | statique générique FR/EN | Ne vieillit pas quand le client crée des catégories |
| 8 | Métadonnées | gabarit par nom / description saisie en admin | gabarit | Suffisant pour PCAT-09, saisie reportée |
| 9 | hreflang | oui / non | non | La langue n'a pas d'URL dédiée (localStorage) |
| 10 | Point d'accroche pour la transition (phase 16) | (a) `layout.tsx` persistant + `navigateToCategory()` ; (b) la phase 16 réécrit le sélecteur | (a) | Évite que 16 réécrive le travail de 12 |
| 11 | Catégorie dans la mesure d'audience | (a) attribut `data-track-category` posé ici, consommé en 14 ; (b) 14 déduit la catégorie seule | (a) | Seule la page sait quelle catégorie est vue (photo multi-catégories) |
