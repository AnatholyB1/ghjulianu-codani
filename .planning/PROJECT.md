# Photo Portfolio Application

## Current State

v1.2 « Portfolio par catégories & contacts pros » est livré en production (2026-12-10). Catégories libres partagées portfolio/albums/stats, jour/nuit et `is_day` supprimés, contacts pros en admin, accueil et transition éditables. Archive : `.planning/milestones/v1.2-ROADMAP.md`, `.planning/milestones/v1.2-REQUIREMENTS.md`.

## Next Milestone Goals

À définir avec `/gsd:new-milestone`. Candidats : confirmer avec le client la transition active par défaut, relecture juridique RGPD, unifier `is_portfolio_admin()` et `ADMIN_EMAILS`, poignée clavier de réordonnancement des albums, optimiser `/api/track` (~7-9 allers-retours base par vue).

<details>
<summary>v1.2 (cadrage initial)</summary>

### v1.2 Portfolio par catégories & contacts pros

**Goal:** Remplacer le mode jour/nuit par des catégories libres (portfolio, albums, stats), appliquer les retouches demandées par le client (mail « MODIF SITE » du 17/11/2026) et lister en admin les contacts pros qui téléchargent leur prestation.

**Target features:**
- Portfolio multi-catégories : /portfolio = EVENTS (défaut), /portfolio/<catégorie> pour chaque catégorie créée en admin ; sélecteur « PORTFOLIO | [ EVENTS ▾ ] » avec texte d'aide
- Suppression complète du mode jour/nuit (site public, admin, stats) et de l'animation actuelle
- Admin : une page par catégorie de portfolio, accessible depuis Portfolio ; ordre aléatoire ou manuel
- Albums : une roue de défilement par catégorie (nom en haut à gauche), défilement plus visible, roue agrandie au survol / au centre sur mobile ; nouveaux albums en haut de la liste admin
- Stats admin ventilées par catégorie au lieu de jour/nuit
- Barre du haut plus haute sur desktop, sélecteur FR/EN en toutes lettres et bien visible
- Transition entre catégories reprenant l'effet d'entrée (3 photos), réglable en admin ; images de l'accueil et forme des 4 images du « cube » modifiables en admin
- Admin : table permanente des contacts pros (emails des téléchargements depuis un album privé), liste + export CSV

**Decisions:**
- Scope : tout le mail client est inclus, optionnels compris (budget client annoncé 240 € pour le mois)
- Contacts pros = téléchargements depuis un album privé uniquement
- Contacts pros stockés dans une table permanente, hors purge 90 j de download_requests ⇒ mise à jour obligatoire de la politique de confidentialité (base légale, durée de conservation, droit de suppression)
- Réutiliser la table `categories` existante (albums ont déjà `category_id`) ; les photos de portfolio doivent être rattachées à une catégorie
- Pas de recherche pour ce milestone ; numérotation des phases continue (v1.1 = phases 5-10 ⇒ v1.2 démarre à 11)

</details>

## Previous Milestone: v1.1 Téléchargement par email, newsletter & KPIs admin (shipped, merged 2026-11)

Archived: `.planning/milestones/v1.1-ROADMAP.md`, `.planning/milestones/v1.1-REQUIREMENTS.md`

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

*Last updated: 2026-12-07 — milestone v1.2 started*
