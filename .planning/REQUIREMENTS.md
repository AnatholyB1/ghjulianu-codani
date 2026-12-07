# Requirements: v1.2 Portfolio par catégories & contacts pros

Source : mail client « MODIF SITE » (17/11/2026) + demande interne (contacts pros).
Archive v1.1 : `.planning/milestones/v1.1-REQUIREMENTS.md`

## v1.2 Requirements

### Suppression jour/nuit (DN)
- [ ] **DN-01**: Le visiteur ne voit plus aucun mode jour/nuit (toggle, overlay, thème) sur le site public
- [ ] **DN-02**: L'admin ne propose plus aucun réglage jour/nuit (portfolio, albums, photos)
- [ ] **DN-03**: Les colonnes et index `is_day` ne sont plus lus par l'app (migration de retrait ou dépréciation documentée, sans perte de données pendant la transition)

### Portfolio par catégories (PCAT)
- [ ] **PCAT-01**: L'admin peut rattacher chaque photo du portfolio à une catégorie (une photo peut appartenir à une ou plusieurs catégories)
- [ ] **PCAT-02**: Le visiteur sur `/portfolio` voit le portfolio de la catégorie par défaut EVENTS
- [ ] **PCAT-03**: Le visiteur sur `/portfolio/<slug>` voit le portfolio de cette catégorie ; un slug inconnu renvoie une 404
- [ ] **PCAT-04**: Le visiteur peut changer de catégorie via le sélecteur « PORTFOLIO | [ EVENTS ▾ ] » accompagné d'un court texte expliquant qu'on peut changer de portfolio (FR/EN)
- [ ] **PCAT-05**: L'animation actuelle du portfolio est supprimée
- [ ] **PCAT-06**: L'admin dispose d'une page par catégorie de portfolio, accessible depuis la page Portfolio de l'admin
- [ ] **PCAT-07**: L'admin peut créer, renommer et supprimer une catégorie ; la catégorie par défaut EVENTS ne peut pas être supprimée
- [ ] **PCAT-08**: L'admin peut choisir, par catégorie, un ordre manuel (glisser-déposer) ou aléatoire de l'affichage
- [ ] **PCAT-09**: Les pages `/portfolio/<slug>` ont des métadonnées SEO propres et apparaissent dans le sitemap

### Albums (ALB)
- [ ] **ALB-01**: Le visiteur voit une roue de défilement par catégorie d'albums (N catégories ⇒ N roues), les catégories vides sont masquées
- [ ] **ALB-02**: Le nom de la catégorie s'affiche en haut à gauche de chaque roue
- [ ] **ALB-03**: L'effet de défilement est nettement visible (zoom dans l'image + amplitude de défilement accrue)
- [ ] **ALB-04**: La roue s'agrandit au survol (desktop) ou quand elle est au centre de l'écran (mobile)
- [ ] **ALB-05**: Dans l'admin, les albums les plus récents apparaissent en haut de la liste

### Navigation (NAV)
- [ ] **NAV-01**: La barre du haut est plus haute sur desktop (logo « Ghjulianu C » et liens plus lisibles)
- [ ] **NAV-02**: Le sélecteur de langue affiche « Français » / « English » en toutes lettres, en évidence

### Stats (STAT)
- [ ] **STAT-01**: L'admin voit les KPIs ventilés par catégorie au lieu de jour/nuit

### Accueil & transitions (HOME)
- [ ] **HOME-01**: Au changement de catégorie du portfolio, le visiteur voit la transition reprenant l'effet d'entrée du site (3 photos, une monte, une descend)
- [ ] **HOME-02**: L'admin peut choisir les photos utilisées par cette transition et l'activer/désactiver
- [ ] **HOME-03**: L'admin peut modifier les images de la page d'accueil
- [ ] **HOME-04**: Les 4 images du « cube » de l'accueil s'affichent en grand, dans une composition irrégulière (comme la version d'origine), et l'admin peut changer ces images

### Contacts pros (PRO)
- [ ] **PRO-01**: Quand un visiteur demande un téléchargement depuis un album privé, son email est enregistré (ou mis à jour) dans une table permanente de contacts pros avec l'album, la date du premier et du dernier téléchargement et le nombre de demandes
- [ ] **PRO-02**: L'admin voit la liste des contacts pros (email, album/prestation, dates, nombre) avec recherche et tri par date
- [ ] **PRO-03**: L'admin peut exporter les contacts pros en CSV
- [ ] **PRO-04**: L'admin peut supprimer un contact pro (droit à l'effacement RGPD)
- [ ] **PRO-05**: La politique de confidentialité (FR/EN) décrit cette conservation : finalité, base légale, durée, droit de suppression
- [ ] **PRO-06**: La table est fermée par RLS (aucun accès anon/authenticated), lue uniquement côté serveur par l'admin ; les contacts existants issus des download_requests encore présents sont importés une fois

## Future Requirements

(aucune : le client a demandé l'intégralité du mail pour ce milestone)

## Out of Scope

- Filigrane / protection supplémentaire des images : hors demande client
- Envoi d'emails marketing aux contacts pros : la table sert au suivi, pas à la prospection (aucun consentement newsletter implicite)
- Contacts issus des téléchargements d'albums publics ou du portfolio : seuls les albums privés (prestations) comptent

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| DN-01 | Phase 11 | Pending |
| DN-02 | Phase 11 | Pending |
| DN-03 | Phase 14 | Pending |
| PCAT-01 | Phase 11 | Pending |
| PCAT-02 | Phase 12 | Pending |
| PCAT-03 | Phase 12 | Pending |
| PCAT-04 | Phase 12 | Pending |
| PCAT-05 | Phase 12 | Pending |
| PCAT-06 | Phase 11 | Pending |
| PCAT-07 | Phase 11 | Pending |
| PCAT-08 | Phase 11 | Pending |
| PCAT-09 | Phase 12 | Pending |
| ALB-01 | Phase 13 | Pending |
| ALB-02 | Phase 13 | Pending |
| ALB-03 | Phase 13 | Pending |
| ALB-04 | Phase 13 | Pending |
| ALB-05 | Phase 13 | Pending |
| NAV-01 | Phase 14 | Pending |
| NAV-02 | Phase 14 | Pending |
| STAT-01 | Phase 14 | Pending |
| HOME-01 | Phase 16 | Pending |
| HOME-02 | Phase 16 | Pending |
| HOME-03 | Phase 16 | Pending |
| HOME-04 | Phase 16 | Pending |
| PRO-01 | Phase 15 | Pending |
| PRO-02 | Phase 15 | Pending |
| PRO-03 | Phase 15 | Pending |
| PRO-04 | Phase 15 | Pending |
| PRO-05 | Phase 15 | Pending |
| PRO-06 | Phase 15 | Pending |

**Coverage:** 30/30 v1.2 requirements mapped, no orphans, no duplicates.
