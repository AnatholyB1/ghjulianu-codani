# Phase 16 : Accueil & transitions (optionnel), Context

**Discuss :** 2026-12-07, décisions prises par délégation. Questions ouvertes : `.planning/phases/V12-OPEN-QUESTIONS.md` (Q2 référence de la composition « du début », Q3 budget).
**Vague de build :** 3 (en parallèle avec la phase 14). Dépend des phases 11 (C1, C4) et 12 (C3).

## Objectif de la phase
Au changement de catégorie du portfolio, le visiteur voit la transition à 3 photos de l'entrée du site ; l'admin choisit ces photos et peut couper la transition ; l'admin remplace les images de l'accueil et du « cube », qui s'affiche en grand dans une composition irrégulière.

## Exigences
HOME-01, HOME-02, HOME-03, HOME-04.

## Décisions

- **D-01 Stockage des réglages :** table mono-ligne `public.site_settings (id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1), category_transition_enabled boolean NOT NULL DEFAULT true, collage_layout text NOT NULL DEFAULT 'a' CHECK (collage_layout IN ('a','b','c')), updated_at timestamptz)`. Pourquoi : colonnes typées et contraintes plutôt qu'un clé/valeur JSON non validé. [recommandé, validé par délégation]
- **D-02 Images de l'accueil = emplacements nommés :** table `public.site_images (slot text PRIMARY KEY CHECK (slot IN ('hero','intro_left','intro_center','intro_right','collage_1','collage_2','collage_3','collage_4')), src text NOT NULL, width int, height int, alt text, updated_at timestamptz)`. Emplacement vide → repli sur le fichier statique actuel (`/furtive-109.jpg`, `/gauche.jpg`, `/milieu.jpg`, `/droite.jpg`, `/furtive-1.jpg`, `/IMG_1022-2.jpg`, `/IMG_1684.jpg`, `/oneshw_1.jpg`) : l'accueil ne casse jamais. [recommandé, validé par délégation]
- **D-03 Fichiers :** nouveau bucket public `site-assets` ; policies d'insertion/suppression `TO authenticated` avec `public.is_portfolio_admin()` (même motif que `20261107000006`), compression via `src/lib/compressImage.ts` comme les autres uploads. RLS des deux tables : lecture publique, écriture admin. [recommandé, validé par délégation]
- **D-04 Photos de la transition = par catégorie, choisies parmi les photos de la catégorie :** colonne `categories.transition_photo_ids uuid[]` (0 à 3 éléments, CHECK `cardinality <= 3`), éditée dans la section « Transition » de `/admin/portfolio/[id]` (slot C4). Moins de 3 choisies → complétées par les premières photos de la catégorie dans l'ordre d'affichage. Interrupteur global on/off dans `site_settings` (HOME-02). Pourquoi : la transition annonce la catégorie de destination (on voit des photos de DJs en allant vers DJS), sans travail obligatoire pour l'admin. [recommandé, validé par délégation]
- **D-05 Mécanique de la transition (HOME-01) :** `IntroAnimation` est refactorisé en composant paramétrable (`srcs`, `onCovered`, `onDone`) ; la phase 16 enveloppe `navigateToCategory()` (C3) : phase d'entrée (bandes qui couvrent l'écran : une monte, une descend, celle du centre), `router.push` au moment `onCovered`, puis sortie quand la nouvelle page est rendue (le `layout.tsx` du portfolio persiste, l'overlay n'est pas démonté). Durée totale visée ≤ 1,4 s ; préchargement des 3 images de chaque catégorie au survol/ouverture du sélecteur ; si les images ne sont pas prêtes en 400 ms, navigation sans transition. [recommandé, validé par délégation]
- **D-06 Accessibilité de la transition :** `prefers-reduced-motion` → pas de transition ; overlay `aria-hidden`, focus géré par la phase 12 (D-13) ; clics bloqués pendant l'animation ; Échap ou clic ne la cassent pas (elle se termine). [recommandé, validé par délégation]
- **D-07 Entrée du site (accueil) :** l'intro existante garde son comportement (une fois par session) mais lit ses 3 images dans `site_images` (`intro_*`). [recommandé, validé par délégation]
- **D-08 « Cube » (HOME-04) :** la colonne du collage passe de `minmax(0,420px)` (`src/app/page.tsx:280`) à environ la moitié de la largeur (`minmax(0,1fr) minmax(0,1.1fr)` desktop), hauteur `clamp(420px, 60vw, 720px)` ; 3 compositions irrégulières prédéfinies (`a`, `b`, `c` : chevauchements, décalages verticaux, tailles inégales), choisies par l'admin via `collage_layout` (pas d'éditeur libre de formes). Les compositions sont dessinées en vague 0b (mockups) à partir de la référence demandée en Q2 ; sans réponse, le designer propose les 3 à partir de l'esprit de la demande (« en grand, plus larges, forme bizarre »). Mobile : pile verticale décalée. [recommandé, validé par délégation]
- **D-09 Admin `/admin/accueil`** (entrée « ACCUEIL » ajoutée au `NAV` de l'admin) : 8 emplacements avec aperçu, bouton remplacer, texte alternatif, bouton « revenir à l'image d'origine » ; choix de la composition du cube avec vignette ; interrupteur de la transition entre catégories. Enregistrement → `revalidatePath('/')` et `/portfolio`. [recommandé, validé par délégation]
- **D-10 Rendu de l'accueil :** `src/app/page.tsx` reste client (animations) mais reçoit les URL via un petit wrapper serveur ou un fetch anon au montage ; recommandé : convertir `page.tsx` en Server Component qui lit `site_images`/`site_settings` et rend un `HomeClient` (meilleur LCP sur l'image hero). [recommandé, validé par délégation]

## Références canoniques
- `src/components/IntroAnimation.tsx` (entier ; constantes `:24-38`), `src/app/page.tsx` (préchargement `:42-84`, hero `:205-222`, collage `:350-440`, CSS `:555-565`)
- `.planning/phases/12-portfolio-public/12-CONTEXT.md` (C3 : `layout.tsx`, `categoryNav.ts`) ; `.planning/phases/11-categories-portfolio/11-CONTEXT.md` (C1, C4)
- `supabase/migrations/20261107000006_portfolio_admin_rls.sql` (policies bucket), `src/lib/compressImage.ts`, `src/app/admin/_components/ImageUploadField.tsx`
- Historique : `git show 88d7f09^:src/app/page.tsx` (version antérieure de l'accueil, utile au designer pour Q2)

## Contexte du code
- `src/app/page.tsx:6` (import des constantes d'intro), `:53` (liste de préchargement en dur), `:216` (hero en dur), `:279-284` (grille prestations), `:367-440` (grille `44% 30% 1fr`, 4 `<Image>` en dur `:386,401,415,429`)
- `src/components/IntroAnimation.tsx:24-26` (`INTRO_*_SRC` en dur), `:51` (signature `onDone` seule), `:125-173` (3 bandes)
- `src/app/portfolio/categoryNav.ts` et `src/app/portfolio/layout.tsx` (créés en phase 12) : enveloppe de la transition
- `src/app/admin/portfolio/[id]/page.tsx` (créé en phase 11) : remplir `CategoryTransitionSlot`
- `src/app/admin/layout.tsx:8-15` : ajout `ACCUEIL`
- Nouveaux fichiers : `src/lib/siteSettings.ts` (types + lecture), `src/app/admin/accueil/page.tsx`, `src/app/admin/accueil/actions.ts`, `src/components/CategoryTransition.tsx`, `src/app/home.css`

## Modèle de données
`supabase/migrations/20261207000005_v12_site_settings.sql` : `site_settings` (+ ligne `id = 1`), `site_images`, `ALTER TABLE categories ADD COLUMN transition_photo_ids uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(transition_photo_ids) <= 3)`, RLS (lecture publique, écriture admin), bucket `site-assets` + policies, rollback commenté.

## Contrats
- Consomme **C1**, **C3**, **C4**. N'écrit ni `db.types.ts` ni `globals.css`.

## Propriété des fichiers partagés
Tableau commun à toutes les phases v1.2 (source : 11-CONTEXT.md).

| Fichier / structure | Propriétaire | Règle pour les autres |
|---|---|---|
| `src/components/Navbar.tsx` | 14 | personne d'autre |
| `src/lib/i18n.ts` | par namespace : `portfolio` = 11 (retire les clés jour/nuit) puis 12 ; `albums` = 13 ; `nav` = 14 ; `home` = 16 | n'ajouter/retirer que dans son namespace, FR **et** EN dans le même commit |
| `src/lib/db.types.ts` | 11 (ajouts Category, PortfolioPhotoCategory) ; 14 (retrait `is_day`) | 15 met ses types dans `src/lib/server/proContacts.ts`, 16 dans `src/lib/siteSettings.ts` |
| `src/app/admin/layout.tsx` (tableau `NAV`) | 15 ajoute CONTACTS (vague 1), 16 ajoute ACCUEIL (vague 3) | 11, 12, 13, 14 n'y touchent pas |
| `src/app/admin/actions.ts` | 11 (catégories, portfolio, retrait jour/nuit) ; 13 (`createAlbum`, tri) | 15 → `src/app/admin/contacts/actions.ts` ; 16 → `src/app/admin/accueil/actions.ts` |
| `src/app/globals.css` | 11 (retrait `.day`) ; 14 (`--navbar-h` desktop) | les autres : CSS co-localisé (`portfolio.css`, `albums.css`, `home.css`, `contacts.css`) |
| `src/app/portfolio/**` | 11 (patch D-12) puis 12 ; 16 se branche sur le point d'accroche C3 | |
| `src/app/albums/AlbumsDragTrack.tsx` | 11 (patch D-12) puis 13 | |
| `src/app/page.tsx`, `src/components/IntroAnimation.tsx` | 11 (retrait `useDayNight`) puis 16 | |
| `src/app/admin/portfolio/**` | 11 ; 16 remplit le slot C4 | |
| `src/app/api/track/route.ts`, `src/lib/server/events.ts`, `src/components/ViewBeacon.tsx`, `src/app/admin/stats/**`, `src/lib/server/stats.ts` | 14 | |
| `src/app/telechargement/actions.ts`, `PrivacyContent.tsx`, `src/lib/requestCopy.ts`, `src/components/cart/RequestStep.tsx` | 15 | |
| `src/app/sitemap.ts` | 12 | |
| `supabase/schema.sql` | orchestrateur, une fois en fin de milestone | aucune phase n'y touche |
| Migrations | numéros réservés : `…000001` (11), `…000002` (15), `…000003` + `…000004` (14), `…000005` (16), `…000006` (réserve 12/13 si besoin) | préfixe `20261207` |

## Reporté
- Éditeur libre de la forme du cube (glisser/redimensionner) : remplacé par 3 compositions prédéfinies.
- Transition sur d'autres pages que le portfolio.
- Vidéo dans les emplacements de l'accueil.
