-- ============================================================
-- v1.2 phase 11: portfolio categories.
-- NOT applied automatically: applying it in production is a human action
-- (see .planning/DEPLOY-CHECKLIST-v1.2.md).
--
--   1. categories: is_default, position, portfolio_order
--   2. protected default category EVENTS (reuses slug 'events' when it exists)
--   3. portfolio_photo_categories: photo <-> category link, per-category sort_order
--   4. backfill: every portfolio photo -> EVENTS, albums without category -> EVENTS
--   5. triggers: the default category cannot be deleted nor un-defaulted nor re-slugged
--   6. RLS: public read, writes for public.is_portfolio_admin()
--
-- is_day columns are NOT touched (removed by phase 14).
--
-- ROLLBACK (data in portfolio_photo_categories is lost, photos are kept):
--   DROP TRIGGER IF EXISTS categories_protect_default_del ON public.categories;
--   DROP TRIGGER IF EXISTS categories_protect_default_upd ON public.categories;
--   DROP FUNCTION IF EXISTS public.categories_protect_default_del();
--   DROP FUNCTION IF EXISTS public.categories_protect_default_upd();
--   DROP TABLE IF EXISTS public.portfolio_photo_categories;
--   DROP INDEX IF EXISTS public.categories_one_default;
--   ALTER TABLE public.categories DROP COLUMN IF EXISTS portfolio_order,
--     DROP COLUMN IF EXISTS position, DROP COLUMN IF EXISTS is_default;
-- ============================================================

-- 0. Guard: the admin RLS helper from 20261107000006 must exist.
DO $$
BEGIN
  IF to_regprocedure('public.is_portfolio_admin()') IS NULL THEN
    RAISE EXCEPTION 'public.is_portfolio_admin() is missing: apply 20261107000006_portfolio_admin_rls.sql first';
  END IF;
END $$;

BEGIN;

-- 1. Columns -----------------------------------------------------------
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS is_default      boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS position        integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS portfolio_order text    NOT NULL DEFAULT 'random';

ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_portfolio_order_check;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_portfolio_order_check CHECK (portfolio_order IN ('manual', 'random'));

-- 2. EVENTS default category -------------------------------------------
-- Reuse an existing 'events' category, otherwise create it.
INSERT INTO public.categories (name, slug)
SELECT 'EVENTS', 'events'
WHERE NOT EXISTS (SELECT 1 FROM public.categories WHERE slug = 'events');

UPDATE public.categories SET is_default = true, position = 0 WHERE slug = 'events';

CREATE UNIQUE INDEX IF NOT EXISTS categories_one_default
  ON public.categories (is_default) WHERE is_default;

-- Other categories: position = alphabetical rank + 1 (EVENTS stays first).
WITH ranked AS (
  SELECT id, row_number() OVER (ORDER BY name, id) AS rn
  FROM public.categories WHERE NOT is_default
)
UPDATE public.categories c SET position = ranked.rn FROM ranked WHERE c.id = ranked.id;

-- 3. Link table ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portfolio_photo_categories (
  photo_id    uuid        NOT NULL REFERENCES public.portfolio_photos (id) ON DELETE CASCADE,
  category_id uuid        NOT NULL REFERENCES public.categories (id)       ON DELETE CASCADE,
  sort_order  integer     NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (photo_id, category_id)
);

CREATE INDEX IF NOT EXISTS portfolio_photo_categories_cat_order
  ON public.portfolio_photo_categories (category_id, sort_order);

ALTER TABLE public.portfolio_photo_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS portfolio_photo_categories_public_read ON public.portfolio_photo_categories;
CREATE POLICY portfolio_photo_categories_public_read ON public.portfolio_photo_categories
  FOR SELECT USING (true);

DROP POLICY IF EXISTS portfolio_photo_categories_admin_all ON public.portfolio_photo_categories;
CREATE POLICY portfolio_photo_categories_admin_all ON public.portfolio_photo_categories
  FOR ALL TO authenticated
  USING (public.is_portfolio_admin()) WITH CHECK (public.is_portfolio_admin());

-- 4. Backfill (idempotent) ----------------------------------------------
-- sort_order = rank by the current (sort_order ASC, created_at DESC) display order.
INSERT INTO public.portfolio_photo_categories (photo_id, category_id, sort_order)
SELECT p.id,
       (SELECT id FROM public.categories WHERE is_default),
       (row_number() OVER (ORDER BY p.sort_order ASC, p.created_at DESC) - 1)::int
FROM public.portfolio_photos p
ON CONFLICT (photo_id, category_id) DO NOTHING;

UPDATE public.albums
SET category_id = (SELECT id FROM public.categories WHERE is_default)
WHERE category_id IS NULL;

-- 5. Protection triggers -------------------------------------------------
CREATE OR REPLACE FUNCTION public.categories_protect_default_del()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.is_default THEN
    RAISE EXCEPTION 'La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END $$;

CREATE OR REPLACE FUNCTION public.categories_protect_default_upd()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.is_default AND (NEW.is_default IS DISTINCT FROM true OR NEW.slug IS DISTINCT FROM OLD.slug) THEN
    RAISE EXCEPTION 'La catégorie EVENTS est la catégorie par défaut : elle ne peut ni perdre ce statut ni changer d''adresse.'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS categories_protect_default_del ON public.categories;
CREATE TRIGGER categories_protect_default_del
  BEFORE DELETE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.categories_protect_default_del();

DROP TRIGGER IF EXISTS categories_protect_default_upd ON public.categories;
CREATE TRIGGER categories_protect_default_upd
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.categories_protect_default_upd();

COMMIT;
