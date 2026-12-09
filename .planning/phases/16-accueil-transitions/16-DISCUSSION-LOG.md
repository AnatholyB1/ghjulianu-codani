# Phase 16 : journal de discussion

Mode : décision par délégation. Date : 2026-12-07.

| # | Zone grise | Options envisagées | Choix | Pourquoi |
|---|---|---|---|---|
| 1 | Stockage des réglages | (a) table mono-ligne typée `site_settings` ; (b) clé/valeur JSON ; (c) variables d'environnement | (a) | Contraintes en base, pas de JSON non validé ; modifiable par l'admin |
| 2 | Images de l'accueil | colonnes dans `site_settings` / table `site_images` par emplacement | `site_images` | 8 emplacements avec dimensions et alt, repli sur les fichiers actuels |
| 3 | Bucket | réutiliser `portfolio-photos` / nouveau `site-assets` | nouveau `site-assets` | Les images d'accueil ne sont pas des photos de portfolio (ne doivent pas apparaître dans la bibliothèque) |
| 4 | Photos de la transition | (a) 3 photos globales ; (b) 3 par catégorie choisies parmi ses photos, repli automatique ; (c) automatique seulement | (b) | La transition annonce la catégorie d'arrivée ; HOME-02 (choix admin) respecté sans travail obligatoire |
| 5 | Mécanique | réutiliser `IntroAnimation` paramétré / nouvelle animation | réutiliser | « Même effet que l'entrée du site » |
| 6 | Images pas encore chargées | attendre / naviguer sans transition après 400 ms | naviguer sans transition | Ne jamais bloquer la navigation |
| 7 | Forme du cube | éditeur libre / 3 compositions prédéfinies au choix | 3 compositions | Fiable en responsive, réglable par l'admin ; référence « du début » demandée en Q2 |
| 8 | Taille du cube | garder 420 px / environ la moitié de la largeur | environ la moitié | « En grand et plus larges » |
| 9 | Rendu de l'accueil | client + fetch / Server Component + `HomeClient` | Server Component | Image hero disponible au premier octet (LCP) |
| 10 | Réduction des animations | transition jouée / supprimée | supprimée si `prefers-reduced-motion` | Accessibilité |
