# Roadmap: v1.2 Portfolio par catégories & contacts pros

## Milestones

- v1.0 shipped : Phases 1-4 (archivée dans `.planning/milestones/v1.0-ROADMAP.md`)
- v1.1 shipped : Phases 5-10 (archivée dans `.planning/milestones/v1.1-ROADMAP.md`)
- v1.2 en cours : Phases 11-16

## Overview

v1.2 remplace le mode jour/nuit par des catégories libres, gérées en admin et partagées entre le portfolio, les albums et les stats. L'ordre suit la priorité du client (mail « MODIF SITE » du 17/11/2026) : d'abord le modèle de données, le retrait du jour/nuit et le portfolio par catégorie ; ensuite les albums ; puis les stats, la navigation et les contacts pros ; et en dernier les visuels optionnels de l'accueil et des transitions. La colonne `is_day` n'est retirée qu'une fois les stats basculées sur les catégories, pour ne casser aucun lecteur en cours de route.

## Phases

- [ ] **Phase 11: Catégories de portfolio & retrait du jour/nuit** - Photos rattachées à des catégories, une page admin par catégorie, plus aucun jour/nuit visible
- [ ] **Phase 12: Portfolio public par catégorie** - `/portfolio` (EVENTS) et `/portfolio/<slug>`, sélecteur de catégorie, SEO et sitemap
- [ ] **Phase 13: Albums par catégorie** - Une roue par catégorie, défilement plus visible, roue agrandie, albums récents en haut en admin
- [ ] **Phase 14: Stats par catégorie, retrait de `is_day` & barre du haut** - KPIs ventilés par catégorie, nettoyage de la base, barre du haut et sélecteur de langue
- [ ] **Phase 15: Contacts pros** - Table permanente des emails des téléchargements d'albums privés, liste, export CSV, effacement, politique de confidentialité
- [ ] **Phase 16: Accueil & transitions (optionnel)** - Transition 3 photos entre catégories, images de l'accueil et du « cube » modifiables en admin

## Phase Details

### Phase 11: Catégories de portfolio & retrait du jour/nuit
**Goal**: L'admin organise le portfolio par catégories libres et le jour/nuit a disparu du site public comme de l'admin
**Depends on**: Rien (première phase de v1.2 ; s'appuie sur la table `categories` existante)
**Requirements**: DN-01, DN-02, PCAT-01, PCAT-06, PCAT-07, PCAT-08
**Success Criteria** (what must be TRUE):
  1. L'admin crée, renomme et supprime une catégorie ; la suppression de EVENTS est refusée avec un message clair
  2. L'admin rattache une photo du portfolio à une ou plusieurs catégories, et les photos existantes sont rattachées à EVENTS sans aucune perte
  3. Depuis la page Portfolio de l'admin, l'admin ouvre la page d'une catégorie et y choisit un ordre manuel (glisser-déposer) ou aléatoire, qui est conservé après rechargement
  4. Aucun toggle, overlay ni thème jour/nuit n'apparaît sur le site public, et aucun réglage jour/nuit n'apparaît dans l'admin (portfolio, albums, photos)
**Plans**: TBD
**UI hint**: yes

### Phase 12: Portfolio public par catégorie
**Goal**: Le visiteur parcourt le portfolio catégorie par catégorie, avec EVENTS par défaut et des URL propres et indexables
**Depends on**: Phase 11
**Requirements**: PCAT-02, PCAT-03, PCAT-04, PCAT-05, PCAT-09
**Success Criteria** (what must be TRUE):
  1. Le visiteur sur `/portfolio` voit les photos de EVENTS dans l'ordre choisi en admin ; sur `/portfolio/<slug>` il voit celles de la catégorie, et un slug inconnu affiche une 404
  2. Le visiteur change de catégorie via le sélecteur « PORTFOLIO | [ EVENTS ▾ ] », accompagné d'un court texte d'aide en FR et en EN
  3. L'ancienne animation du portfolio n'est plus jouée
  4. Chaque page `/portfolio/<slug>` a son propre titre, sa description et son URL canonique, et figure dans le sitemap
**Plans**: TBD
**UI hint**: yes

### Phase 13: Albums par catégorie
**Goal**: Le visiteur découvre les albums rangés par catégorie dans des roues plus vivantes, et l'admin retrouve vite ses albums récents
**Depends on**: Phase 11
**Requirements**: ALB-01, ALB-02, ALB-03, ALB-04, ALB-05
**Success Criteria** (what must be TRUE):
  1. Le visiteur voit une roue de défilement par catégorie ayant au moins un album, avec le nom de la catégorie en haut à gauche ; une catégorie vide n'apparaît pas
  2. Au défilement, l'image zoome et se déplace avec une amplitude nettement visible
  3. La roue s'agrandit au survol sur desktop, et quand elle est au centre de l'écran sur mobile
  4. Dans l'admin, les albums les plus récents apparaissent en haut de la liste
**Plans**: TBD
**UI hint**: yes

### Phase 14: Stats par catégorie, retrait de `is_day` & barre du haut
**Goal**: L'admin lit ses KPIs par catégorie, la base n'a plus de dépendance au jour/nuit, et la navigation est plus lisible
**Depends on**: Phase 12, Phase 13
**Requirements**: STAT-01, DN-03, NAV-01, NAV-02
**Success Criteria** (what must be TRUE):
  1. Dans les stats admin, l'admin voit les vues et téléchargements ventilés par catégorie ; la répartition jour/nuit a disparu
  2. Aucune requête, vue KPI ni code de l'app ne lit plus `is_day` ; la colonne et ses index sont retirés (ou dépréciés et documentés) sans perte de données historiques
  3. Sur desktop, la barre du haut est plus haute, avec le logo « Ghjulianu C » et les liens plus lisibles
  4. Le sélecteur de langue affiche « Français » / « English » en toutes lettres et se repère immédiatement (vérifier l'acquis du commit 1d39295)
**Plans**: TBD
**UI hint**: yes

### Phase 15: Contacts pros
**Goal**: L'admin dispose d'une liste permanente et conforme RGPD des pros qui téléchargent leur prestation depuis un album privé
**Depends on**: Rien dans v1.2 (s'appuie sur le flux de téléchargement de v1.1) ; placée après la phase 14 selon la priorité client
**Requirements**: PRO-01, PRO-02, PRO-03, PRO-04, PRO-05, PRO-06
**Success Criteria** (what must be TRUE):
  1. Après une demande de téléchargement depuis un album privé, l'email apparaît (ou est mis à jour) dans les contacts pros avec l'album, la date du premier et du dernier téléchargement et le nombre de demandes ; un album public n'ajoute rien
  2. L'admin consulte la liste, cherche un email ou un album et trie par date ; les contacts issus des `download_requests` encore présents y figurent dès la mise en service
  3. L'admin exporte les contacts en CSV qui s'ouvre correctement dans Excel, sans risque d'injection de formule
  4. L'admin supprime un contact, qui ne réapparaît pas dans la liste ni dans l'export ; aucune requête anonyme ou authentifiée hors admin serveur ne lit la table
  5. La politique de confidentialité FR/EN décrit la finalité, la base légale, la durée de conservation et le droit de suppression de ces contacts
**Plans**: TBD
**UI hint**: yes

### Phase 16: Accueil & transitions (optionnel)
**Goal**: L'admin personnalise les visuels de l'accueil et la transition entre catégories reprend l'effet d'entrée du site
**Depends on**: Phase 12
**Requirements**: HOME-01, HOME-02, HOME-03, HOME-04
**Success Criteria** (what must be TRUE):
  1. Au changement de catégorie du portfolio, le visiteur voit la transition à 3 photos (une monte, une descend) reprenant l'effet d'entrée
  2. L'admin choisit les photos de cette transition et peut la désactiver ; une fois désactivée, le changement de catégorie se fait sans transition
  3. L'admin remplace les images de la page d'accueil et le changement est visible sur le site public
  4. Les 4 images du « cube » de l'accueil s'affichent en grand dans une composition irrégulière, et l'admin peut les changer
**Plans**: TBD
**UI hint**: yes

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 11. Catégories de portfolio & retrait du jour/nuit | 0/? | Not started | - |
| 12. Portfolio public par catégorie | 0/? | Not started | - |
| 13. Albums par catégorie | 0/? | Not started | - |
| 14. Stats par catégorie, retrait de `is_day` & barre du haut | 0/? | Not started | - |
| 15. Contacts pros | 0/? | Not started | - |
| 16. Accueil & transitions (optionnel) | 0/? | Not started | - |
