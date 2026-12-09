-- ============================================================
-- v1.2 phase 14 (2/2): REMOVE the day/night flag (DN-03). IRREVERSIBLE once committed
-- (the archive below keeps the values, see ROLLBACK). NOT applied automatically.
--
-- APPLY ONLY AFTER 20261207000003 is applied, the v1.2 app is deployed and the stats page
-- was checked (see .planning/DEPLOY-CHECKLIST-v1.2.md). The v1.1 app writes events.is_day and
-- would fail its inserts afterwards, AND the v1.1 admin (admin/actions.ts, albums/[id]/page.tsx) reads and
-- writes albums.is_day: after this migration the app can NOT go back to v1.1 (point of no return for the app).
-- A lock_timeout makes the DROP COLUMN give up instead of queueing behind a long query (kpi_dashboard) and
-- freezing the whole site: if it fails with "canceling statement due to lock timeout", just re-run it.
--
--   1. archive is_day of albums / album_photos / portfolio_photos / photos (if it exists)
--      into public._archive_is_day_v11 (RLS on, no policy, no grant to anon/authenticated)
--   2. events_daily: rows that differ only by is_day are MERGED (sums of count and bytes) before
--      the unique key changes to (day, type, album_id, photo_id, category_id, device)
--   3. DROP the is_day indexes, then DROP COLUMN is_day on events, events_daily and the photo tables
--   (events.is_day is simply dropped: the rollups keep the totals)
--
-- Idempotent: a second run archives nothing new, merges nothing, drops nothing.
--
-- ROLLBACK (restores the columns and the archived values; the day/night split of events and of
-- events_daily is NOT recoverable, those columns come back NULL). Columns are added WITHOUT a default so
-- existing rows stay NULL ("visible both sides", the majority since 20240626000005); the archive only holds
-- non-NULL values and restores exactly those; the default is set last, for new rows only:
--   ALTER TABLE public.albums           ADD COLUMN IF NOT EXISTS is_day boolean;
--   ALTER TABLE public.album_photos     ADD COLUMN IF NOT EXISTS is_day boolean;
--   ALTER TABLE public.portfolio_photos ADD COLUMN IF NOT EXISTS is_day boolean;
--   ALTER TABLE public.photos           ADD COLUMN IF NOT EXISTS is_day boolean;   -- only if the table exists
--   ALTER TABLE public.events           ADD COLUMN IF NOT EXISTS is_day boolean;
--   ALTER TABLE public.events_daily     ADD COLUMN IF NOT EXISTS is_day boolean;
--   UPDATE public.albums a           SET is_day = x.is_day FROM public._archive_is_day_v11 x WHERE x.table_name = 'albums'           AND x.row_id = a.id;
--   UPDATE public.album_photos a     SET is_day = x.is_day FROM public._archive_is_day_v11 x WHERE x.table_name = 'album_photos'     AND x.row_id = a.id;
--   UPDATE public.portfolio_photos a SET is_day = x.is_day FROM public._archive_is_day_v11 x WHERE x.table_name = 'portfolio_photos' AND x.row_id = a.id;
--   ALTER TABLE public.albums           ALTER COLUMN is_day SET DEFAULT true;
--   ALTER TABLE public.album_photos     ALTER COLUMN is_day SET DEFAULT true;
--   ALTER TABLE public.portfolio_photos ALTER COLUMN is_day SET DEFAULT true;
--   ALTER TABLE public.events_daily DROP CONSTRAINT IF EXISTS events_daily_key;
--   ALTER TABLE public.events_daily ADD CONSTRAINT events_daily_key
--     UNIQUE NULLS NOT DISTINCT (day, type, album_id, photo_id, is_day, category_id, device);
--   CREATE INDEX IF NOT EXISTS idx_albums_is_day ON public.albums (is_day);
--   CREATE INDEX IF NOT EXISTS idx_portfolio_photos_is_day ON public.portfolio_photos (is_day);
--   (the v1.1 purge_old_events / kpi_dashboard must be re-applied to read is_day again)
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'category_id')
     OR NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'events_daily' AND column_name = 'category_id') THEN
    RAISE EXCEPTION 'events.category_id is missing: apply 20261207000003_v12_events_category.sql first';
  END IF;
  -- 20261207000003 replaced both functions; if the v1.1 text is still there they would break on DROP COLUMN.
  IF pg_get_functiondef('public.kpi_dashboard(int, date)'::regprocedure) ~ '\mis_day\M'
     OR pg_get_functiondef('public.purge_old_events(int)'::regprocedure) ~ '\mis_day\M' THEN
    RAISE EXCEPTION 'kpi_dashboard / purge_old_events still read is_day: apply 20261207000003 first';
  END IF;
END $$;

BEGIN;
SET LOCAL lock_timeout = '5s';   -- DROP COLUMN needs ACCESS EXCLUSIVE: fail fast instead of blocking the site

-- 1. Archive --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public._archive_is_day_v11 (
  table_name  text        NOT NULL,
  row_id      uuid        NOT NULL,
  is_day      boolean     NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (table_name, row_id)
);
ALTER TABLE public._archive_is_day_v11 ENABLE ROW LEVEL SECURITY;  -- no policy: nobody but the owner / service_role
REVOKE ALL ON public._archive_is_day_v11 FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['albums', 'album_photos', 'portfolio_photos', 'photos'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL
       AND EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = t AND column_name = 'is_day') THEN
      EXECUTE format(
        'INSERT INTO public._archive_is_day_v11 (table_name, row_id, is_day)
           SELECT %L, id, is_day FROM public.%I WHERE is_day IS NOT NULL
         ON CONFLICT (table_name, row_id) DO NOTHING', t, t);
    END IF;
  END LOOP;
END $$;

-- 2. events_daily: merge rows that differ only by is_day, then change the key ------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'events_daily' AND column_name = 'is_day') THEN
    LOCK TABLE public.events_daily IN EXCLUSIVE MODE;   -- the purge cron writes here
    CREATE TEMP TABLE _eds_merged ON COMMIT DROP AS
      SELECT day, type, album_id, photo_id, category_id, device,
             sum(count)::bigint AS count, sum(bytes)::bigint AS bytes
        FROM public.events_daily
       GROUP BY day, type, album_id, photo_id, category_id, device;   -- GROUP BY treats NULLs as equal
    DELETE FROM public.events_daily;
    ALTER TABLE public.events_daily DROP CONSTRAINT IF EXISTS events_daily_key;
    ALTER TABLE public.events_daily DROP COLUMN is_day;
    INSERT INTO public.events_daily (day, type, album_id, photo_id, category_id, device, count, bytes)
      SELECT day, type, album_id, photo_id, category_id, device, count, bytes FROM _eds_merged;
  END IF;
END $$;

ALTER TABLE public.events_daily DROP CONSTRAINT IF EXISTS events_daily_key;
ALTER TABLE public.events_daily ADD CONSTRAINT events_daily_key
  UNIQUE NULLS NOT DISTINCT (day, type, album_id, photo_id, category_id, device);

-- 3. Indexes, then columns -------------------------------------------------------
DROP INDEX IF EXISTS public.idx_photos_is_day;
DROP INDEX IF EXISTS public.idx_albums_is_day;
DROP INDEX IF EXISTS public.idx_portfolio_photos_is_day;

ALTER TABLE public.events           DROP COLUMN IF EXISTS is_day;
ALTER TABLE public.albums           DROP COLUMN IF EXISTS is_day;
ALTER TABLE public.album_photos     DROP COLUMN IF EXISTS is_day;
ALTER TABLE public.portfolio_photos DROP COLUMN IF EXISTS is_day;
DO $$
BEGIN
  IF to_regclass('public.photos') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.photos DROP COLUMN IF EXISTS is_day';
  END IF;
END $$;

COMMIT;
