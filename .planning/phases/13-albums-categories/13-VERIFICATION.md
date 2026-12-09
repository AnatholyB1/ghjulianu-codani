# Phase 13 : Vérification goal-backward (audit/phase-13)

Sources : ROADMAP.md (critères 1-4), REQUIREMENTS.md (ALB-01..05), 13-CONTEXT.md (D-01..D-13), design/13-DESIGN-CONTRACT.md, 13-01-SUMMARY.md.
Méthode : harnais du builder rejoué à l'identique sur un `next build` + `next start` (port 3115, mock Supabase en mémoire sur 31151, chromium headless), puis mesures complémentaires (clavier seul, zoom 200 %/400 %, contraste, écritures). Aucune base réelle.

## Rejeu du rapport du builder
`verify.mjs` : **75/75 PASS, 0 FAIL** (affirmation confirmée). Gate : `tsc` OK, ESLint périmètre 0 erreur (2 warnings préexistants hors phase), `next build` OK.

## Verdict par exigence
| Exigence | Verdict | Preuve |
|---|---|---|
| ALB-01 une roue par catégorie non vide, vides masquées | VERIFIED | scénarios `two` (EVENTS, PORTRAITS), `four`, `emptycat` (pas de roue), `nocat` (orphelin -> EVENTS), `empty` (état vide FR+EN) : PASS ; code `page.tsx:22-34` |
| ALB-02 nom de catégorie en haut à gauche | VERIFIED | `<h2>` en tête de roue (harnais ALB-01/02 desktop + mobile) ; à 200 %/400 % le titre n'est ni rogné ni débordant (mesuré) |
| ALB-03 effet de défilement nettement visible | PARTIAL | Mécanique vérifiée : zoom de base 1,30, parallaxe +/-15 % (limite exacte sans bande vide), boost 0,08, glisser x1,5, inertie 0,88, neutralisé sous `prefers-reduced-motion`. « Nettement » est un jugement visuel sur vraies photos : HUMAN_NEEDED (constantes 1,5 / 25 % prévues dans `effect.ts`) |
| ALB-04 roue agrandie au survol / au centre mobile | PARTIAL | Desktop VERIFIED (survol et `focus-within` -> `scale` 1,15, mesuré au focus clavier). Mobile : une seule `.is-active` vérifiée en émulation Playwright ; geste tactile réel, Safari/Firefox non testés : HUMAN_NEEDED |
| ALB-05 albums récents en haut en admin | VERIFIED (contre mock) | `createAlbum` -> `sort_order = max+1` (A12 : nouvel album = 1re ligne) ; `sortAlbumsByDate` réécrit selon `created_at DESC` (corps des écritures vérifiés) ; annulation sans écriture. Non exercé contre Postgres réel ; N `UPDATE` non transactionnels et `max+1` sans verrou (REVIEW M1, bas 2/4) |

## Critères de succès ROADMAP
1. Roue par catégorie + nom en haut à gauche + vide masquée : VERIFIED. 2. Zoom/amplitude visibles : PARTIAL (ALB-03). 3. Agrandissement desktop/mobile : VERIFIED desktop, PARTIAL mobile. 4. Récents en haut en admin : VERIFIED (mock).

## Mesures hors harnais (non couvertes par le builder)
- **Clavier seul** (public) : Tab atteint les cartes ; contour de focus 2 px visible ; flèche droite x2 -> piste à -416 px, flèche gauche -> -208 px ; Tab jusqu'à la dernière carte la laisse entièrement visible (1207-1397 sur 1440) ; roue agrandie au focus. La molette verticale fait défiler la page (+300 px). Navbar : 8 arrêts avant la 1re carte, pas de lien d'évitement (hors périmètre, phase 14).
- **Zoom 200 % / 400 %** (équivalents 720 et 360 px CSS) : aucun défilement horizontal de page, roue 260 px, carte 89 x 158, titre non rogné. OK.
- **A4 contraste** : texte `#E8E4DC` sur `#080808` ; compteur `#9b9b94` sur `#080808` = 7,16:1 (OK). Titre de carte sur photo blanche : 5,33:1 (1 ligne desktop), **3,69:1 (1re ligne d'un titre sur 2 lignes)**, 4,66:1 (1 ligne mobile) : non conforme AA dans ce cas extrême (REVIEW M3). Sur photo grise 180 : >= 6:1.
- **Admin cibles 44 px** : poignée 44 x 44, puce 44 de haut. OK.
- **Poignée clavier** : fonctionne (focus conservé, annonce `aria-live`) mais 4 appuis = 84 écritures (REVIEW M1) ; écart à la décision « seulement si la lib le supporte sans refonte, sinon différé » (REVIEW M2).
- **Performance** : au repos aucune mise à jour de variables CSS ni rAF actif (état stable) ; 26 éléments `will-change` (4 roues, 21 cartes) ; 4 images `eager`, le reste `lazy`.
- **Reliquats** : aucune référence restante à `AlbumsDragTrack`, `nightTrack/dayTrack`, `NUIT/JOUR`, « CHARGEMENT » ; clés i18n `all`/`drag` supprimées ; parité FR/EN complète (10 clés).

## Reste à valider par un humain
Vraies photos Supabase (amplitude et lisibilité), geste tactile réel iOS/Android, Safari/Firefox, RLS réelle en production (migration `20261107000006` appliquée ?), tri par date et création concurrente sur Postgres.
