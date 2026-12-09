-- ============================================================
-- v1.2 phase 16: home page images, cube composition and category transition.
-- NOT applied automatically: applying it in production is a human action
-- (see .planning/DEPLOY-CHECKLIST-v1.2.md). Phase 16 is optional (billed on top).
--
--   1. site_settings: single row (id = 1): transition on/off + cube composition ('a' | 'b' | 'c')
--   2. site_images: 8 named slots of the home page (an empty slot falls back to the static file)
--   3. categories.transition_photo_ids: 0 to 3 portfolio photo ids chosen for the category transition
--   4. RLS: public read, writes for public.is_portfolio_admin()
--   5. bucket site-assets (public) + admin-only insert / delete policies
--
-- Safe to re-run (IF NOT EXISTS / DROP ... IF EXISTS / ON CONFLICT DO NOTHING). Numbered 000008:
-- 000006 and 000007 are reserved to phase 13.
--
-- ROLLBACK (home images and settings are lost; the site falls back to the static files):
--   DROP POLICY IF EXISTS "admin upload site-assets" ON storage.objects;
--   DROP POLICY IF EXISTS "admin delete site-assets" ON storage.objects;
--   DROP POLICY IF EXISTS "public read site-assets"  ON storage.objects;
--   DELETE FROM storage.buckets WHERE id = 'site-assets';   -- only once the bucket is empty
--   ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_transition_photo_ids_max3;
--   ALTER TABLE public.categories DROP COLUMN IF EXISTS transition_photo_ids;
--   DROP TABLE IF EXISTS public.site_images;
--   DROP TABLE IF EXISTS public.site_settings;
-- ============================================================

-- 0. Guard: the admin RLS helper from 20261107000006 must exist.
DO $$
BEGIN
  IF to_regprocedure('public.is_portfolio_admin()') IS NULL THEN
    RAISE EXCEPTION 'public.is_portfolio_admin() is missing: apply 20261107000006_portfolio_admin_rls.sql first';
  END IF;
  IF to_regclass('public.categories') IS NULL THEN
    RAISE EXCEPTION 'public.categories is missing: apply 20261207000001_v12_categories_portfolio.sql first';
  END IF;
END $$;

BEGIN;

-- 1. site_settings (single row) -----------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id                          smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  category_transition_enabled boolean     NOT NULL DEFAULT true,
  collage_layout              text        NOT NULL DEFAULT 'a' CHECK (collage_layout IN ('a', 'b', 'c')),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. site_images (one row per customised slot) ---------------------------
CREATE TABLE IF NOT EXISTS public.site_images (
  slot       text        PRIMARY KEY CHECK (slot IN
               ('hero', 'intro_left', 'intro_center', 'intro_right', 'collage_1', 'collage_2', 'collage_3', 'collage_4')),
  src        text        NOT NULL CHECK (length(src) BETWEEN 1 AND 2048),
  width      int         CHECK (width  IS NULL OR width  > 0),
  height     int         CHECK (height IS NULL OR height > 0),
  alt        text        CHECK (alt IS NULL OR length(alt) <= 300),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Transition photos per category (D-04) --------------------------------
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS transition_photo_ids uuid[] NOT NULL DEFAULT '{}';

ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_transition_photo_ids_max3;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_transition_photo_ids_max3 CHECK (cardinality(transition_photo_ids) <= 3);

-- 4. RLS: public read, admin write ----------------------------------------
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_images   ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_settings_public_read ON public.site_settings;
CREATE POLICY site_settings_public_read ON public.site_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS site_settings_admin_write ON public.site_settings;
CREATE POLICY site_settings_admin_write ON public.site_settings
  FOR ALL TO authenticated
  USING (public.is_portfolio_admin()) WITH CHECK (public.is_portfolio_admin());

DROP POLICY IF EXISTS site_images_public_read ON public.site_images;
CREATE POLICY site_images_public_read ON public.site_images FOR SELECT USING (true);

DROP POLICY IF EXISTS site_images_admin_write ON public.site_images;
CREATE POLICY site_images_admin_write ON public.site_images
  FOR ALL TO authenticated
  USING (public.is_portfolio_admin()) WITH CHECK (public.is_portfolio_admin());

-- 5. Storage bucket site-assets ----------------------------------------------
-- Server-side limits (phase 16 audit): 10 MB and image types only, whatever the browser sends.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('site-assets', 'site-assets', true, 10485760, ARRAY['image/jpeg','image/png','image/webp','image/avif'])
ON CONFLICT (id) DO UPDATE
  SET file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "public read site-assets" ON storage.objects;
CREATE POLICY "public read site-assets" ON storage.objects
  FOR SELECT USING (bucket_id = 'site-assets');

DROP POLICY IF EXISTS "admin upload site-assets" ON storage.objects;
CREATE POLICY "admin upload site-assets" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'site-assets' AND public.is_portfolio_admin());

DROP POLICY IF EXISTS "admin delete site-assets" ON storage.objects;
CREATE POLICY "admin delete site-assets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'site-assets' AND public.is_portfolio_admin());

COMMIT;
