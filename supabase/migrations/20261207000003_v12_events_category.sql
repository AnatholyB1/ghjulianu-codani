-- ============================================================
-- v1.2 phase 14 (1/2): per-category stats. NOT applied automatically (human action,
-- see .planning/DEPLOY-CHECKLIST-v1.2.md for the ORDER). Idempotent. Requires 20261207000001
-- (categories.is_default) and PostgreSQL 15+.
--
--   1. events.category_id / events_daily.category_id (uuid, no FK: append-only tables, D-01)
--   2. events_daily_key now (day, type, album_id, photo_id, is_day, category_id, device)
--      (is_day still exists until 20261207000004; nothing reads or writes it any more)
--   3. one-shot backfill (D-03), only on the first application:
--        rows with album_id            -> albums.category_id (current)
--        'view' of a portfolio photo   -> the default category (EVENTS)
--        everything else               -> NULL ("Sans catégorie")
--   4. purge_old_events: rolls up by category_id, no is_day
--   5. kpi_dashboard: key `categories` replaces `day_night`, no is_day read
--
-- The v1.2 app tolerates BOTH states of the database (before and after this file): it retries an
-- event insert without category_id when the column is missing and renders a missing `categories`
-- as "no data". The v1.1 stats page does NOT tolerate the new kpi_dashboard (no `day_night`):
-- deploy the v1.2 app first, then apply this file.
--
-- ROLLBACK (loses the category split recorded after this file; to get day_night back, re-apply
-- the kpi_dashboard of 20261107000004_v11_audit_batch2.sql and the purge of schema.sql):
--   ALTER TABLE public.events_daily DROP CONSTRAINT IF EXISTS events_daily_key;
--   -- merge rows that differ only by category_id, then:
--   ALTER TABLE public.events_daily DROP COLUMN IF EXISTS category_id;
--   ALTER TABLE public.events_daily ADD CONSTRAINT events_daily_key
--     UNIQUE NULLS NOT DISTINCT (day, type, album_id, photo_id, is_day, device);
--   DROP INDEX IF EXISTS public.events_category_created_idx;
--   ALTER TABLE public.events DROP COLUMN IF EXISTS category_id;
-- ============================================================

DO $$
BEGIN
  IF to_regclass('public.events') IS NULL OR to_regclass('public.events_daily') IS NULL THEN
    RAISE EXCEPTION 'events / events_daily are missing: apply 20261107000001_v11_email_downloads.sql first';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'categories' AND column_name = 'is_default') THEN
    RAISE EXCEPTION 'categories.is_default is missing: apply 20261207000001_v12_categories_portfolio.sql first';
  END IF;
END $$;

BEGIN;

-- First-run marker: the backfill must never replay once new events exist without a category.
CREATE TEMP TABLE _v12_p14_first_run ON COMMIT DROP AS
  SELECT NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'category_id') AS first_run;

-- 1. Columns + index -----------------------------------------------------
ALTER TABLE public.events       ADD COLUMN IF NOT EXISTS category_id uuid;
ALTER TABLE public.events_daily ADD COLUMN IF NOT EXISTS category_id uuid;
CREATE INDEX IF NOT EXISTS events_category_created_idx ON public.events (category_id, created_at);

-- 2. Rollup key: dropped here, re-created below with category_id --------------
ALTER TABLE public.events_daily DROP CONSTRAINT IF EXISTS events_daily_key;

-- 3. Backfill (D-03) -------------------------------------------------------
UPDATE public.events e
   SET category_id = a.category_id
  FROM public.albums a
 WHERE e.album_id = a.id AND e.category_id IS NULL AND a.category_id IS NOT NULL
   AND (SELECT first_run FROM _v12_p14_first_run);

UPDATE public.events e
   SET category_id = (SELECT id FROM public.categories WHERE is_default)
 WHERE e.type = 'view' AND e.album_id IS NULL AND e.category_id IS NULL
   AND EXISTS (SELECT 1 FROM public.portfolio_photos p WHERE p.id = e.photo_id)
   AND (SELECT first_run FROM _v12_p14_first_run);

UPDATE public.events_daily e
   SET category_id = a.category_id
  FROM public.albums a
 WHERE e.album_id = a.id AND e.category_id IS NULL AND a.category_id IS NOT NULL
   AND (SELECT first_run FROM _v12_p14_first_run);

UPDATE public.events_daily e
   SET category_id = (SELECT id FROM public.categories WHERE is_default)
 WHERE e.type = 'view' AND e.album_id IS NULL AND e.category_id IS NULL
   AND EXISTS (SELECT 1 FROM public.portfolio_photos p WHERE p.id = e.photo_id)
   AND (SELECT first_run FROM _v12_p14_first_run);

ALTER TABLE public.events_daily ADD CONSTRAINT events_daily_key
  UNIQUE NULLS NOT DISTINCT (day, type, album_id, photo_id, is_day, category_id, device);

-- 4. purge_old_events: no is_day, rolls up by category ----------------------
CREATE OR REPLACE FUNCTION public.purge_old_events(p_months int DEFAULT 13)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_deleted int;
BEGIN
  IF p_months IS NULL OR p_months < 1 THEN
    RAISE EXCEPTION 'p_months must be >= 1';
  END IF;
  -- Single statement = single atomic unit: rows are rolled into events_daily and deleted together.
  WITH del AS (
    DELETE FROM public.events
     WHERE created_at < now() - make_interval(months => p_months)
    RETURNING type, album_id, photo_id, category_id, device, bytes, created_at
  ), agg AS (
    INSERT INTO public.events_daily AS d (day, type, album_id, photo_id, category_id, device, count, bytes)
    SELECT public.paris_day(created_at), type, album_id, photo_id, category_id, device,
           count(*), coalesce(sum(bytes), 0)
      FROM del
     GROUP BY 1, 2, 3, 4, 5, 6
    ON CONFLICT ON CONSTRAINT events_daily_key
    DO UPDATE SET count = d.count + EXCLUDED.count, bytes = d.bytes + EXCLUDED.bytes
    RETURNING 1
  )
  SELECT count(*)::int INTO v_deleted FROM del;
  RETURN v_deleted;
END;
$$;
REVOKE ALL ON FUNCTION public.purge_old_events(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_events(int) TO service_role;

-- 5. kpi_dashboard: `categories` replaces `day_night` ------------------------
CREATE OR REPLACE FUNCTION public.kpi_dashboard(p_days int DEFAULT 30, p_end date DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET work_mem = '64MB'
AS $$
DECLARE
  v_end     date;
  v_start   date;
  v_pend    date;
  v_pstart  date;
  v_lo      timestamptz;
  v_plo     timestamptz;
  v_hi      timestamptz;
  v_base    bigint;
  v_result  jsonb;
BEGIN
  IF p_days IS NULL OR p_days < 1 OR p_days > 366 THEN
    RAISE EXCEPTION 'p_days must be between 1 and 366';
  END IF;

  v_end    := coalesce(p_end, public.paris_day(now()) - 1);
  v_start  := v_end - (p_days - 1);
  v_pend   := v_start - 1;
  v_pstart := v_pend - (p_days - 1);
  v_plo    := v_pstart::timestamp AT TIME ZONE 'Europe/Paris';
  v_lo     := v_start::timestamp  AT TIME ZONE 'Europe/Paris';
  v_hi     := (v_end + 1)::timestamp AT TIME ZONE 'Europe/Paris';

  -- confirmed subscribers at the start of the window (growth baseline)
  SELECT
    (SELECT count(*) FROM public.subscribers
      WHERE confirmed_at IS NOT NULL AND public.paris_day(confirmed_at) < v_start)
  - (SELECT count(*) FROM public.subscribers
      WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NOT NULL
        AND public.paris_day(unsubscribed_at) < v_start)
  INTO v_base;

  WITH g AS MATERIALIZED (
    -- ONE streaming pass over raw events + rollup of both windows, pre-aggregated to a few
    -- thousand rows (no photo_id / visitor_hash: those are handled by narrower queries below).
    -- link_open is only needed by the funnel cohort.
    SELECT day, type, album_id, category_id, device, sum(cnt)::bigint AS cnt, sum(bytes)::bigint AS bytes
      FROM (
        SELECT (created_at AT TIME ZONE 'Europe/Paris')::date AS day, type, album_id, category_id, device,
               1::bigint AS cnt, coalesce(bytes, 0)::bigint AS bytes
          FROM public.events
         WHERE created_at >= v_plo AND created_at < v_hi
           AND type IN ('view', 'select_add', 'request', 'download')
        UNION ALL
        SELECT day, type, album_id, category_id, device, count, bytes
          FROM public.events_daily
         WHERE day BETWEEN v_pstart AND v_end
           AND type IN ('view', 'select_add', 'request', 'download')
      ) u
     GROUP BY day, type, album_id, category_id, device
  ),
  -- visitor-days (raw rows only: the rollup has no visitor_hash), counted ONCE per window with a
  -- scalar text key (hash-aggregated), never a record constructor DISTINCT.
  vd AS (
    SELECT count(*) FILTER (WHERE d >= v_start) AS cur,
           count(*) FILTER (WHERE d <  v_start) AS prev
      FROM (
        SELECT min((created_at AT TIME ZONE 'Europe/Paris')::date) AS d
          FROM public.events
         WHERE type = 'view' AND visitor_hash IS NOT NULL
           AND created_at >= v_plo AND created_at < v_hi
         GROUP BY visitor_hash || (created_at AT TIME ZONE 'Europe/Paris')::date::text
      ) k
  ),
  tot AS (
    SELECT
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'view'), 0)     AS views_cur,
      coalesce(sum(cnt) FILTER (WHERE day <  v_start AND type = 'view'), 0)     AS views_prev,
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'download'), 0) AS dl_cur,
      coalesce(sum(cnt) FILTER (WHERE day <  v_start AND type = 'download'), 0) AS dl_prev,
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'request'), 0)  AS req_cur,
      coalesce(sum(cnt) FILTER (WHERE day <  v_start AND type = 'request'), 0)  AS req_prev,
      coalesce(sum(bytes) FILTER (WHERE day >= v_start AND type = 'download'), 0) AS bytes_cur,
      coalesce(sum(bytes) FILTER (WHERE day <  v_start AND type = 'download'), 0) AS bytes_prev,
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'view' AND device = 'mobile'), 0) AS dev_mobile,
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'view' AND device = 'tablet'), 0) AS dev_tablet,
      coalesce(sum(cnt) FILTER (WHERE day >= v_start AND type = 'view'
                                  AND (device = 'desktop' OR device IS NULL OR device NOT IN ('mobile', 'tablet'))), 0) AS dev_desktop
      FROM g
  ),
  -- funnel cohort (M3): requests CREATED in the window, and what became of exactly those requests
  cohort AS MATERIALIZED (
    SELECT DISTINCT request_id
      FROM public.events
     WHERE type = 'request' AND request_id IS NOT NULL
       AND created_at >= v_lo AND created_at < v_hi
  ),
  fl AS (
    SELECT count(DISTINCT e.request_id) FILTER (WHERE e.type = 'link_open') AS links_opened,
           count(DISTINCT e.request_id) FILTER (WHERE e.type = 'download')  AS downloaded
      FROM public.events e
      JOIN cohort k ON k.request_id = e.request_id
     WHERE e.type IN ('link_open', 'download') AND e.created_at >= v_lo
  ),
  days AS (SELECT (v_start + g)::date AS dd FROM generate_series(0, p_days - 1) AS g),
  dly AS (
    SELECT day,
           sum(cnt) FILTER (WHERE type = 'view')     AS views,
           sum(cnt) FILTER (WHERE type = 'download') AS downloads
      FROM g WHERE day >= v_start AND type IN ('view', 'download')
     GROUP BY day
  ),
  daily AS (
    SELECT dd.dd AS day, coalesce(d.views, 0)::bigint AS views, coalesce(d.downloads, 0)::bigint AS downloads
      FROM days dd LEFT JOIN dly d ON d.day = dd.dd
  ),
  sub_ev AS (
    SELECT public.paris_day(confirmed_at) AS dd, 1 AS delta
      FROM public.subscribers
     WHERE confirmed_at IS NOT NULL AND public.paris_day(confirmed_at) BETWEEN v_start AND v_end
    UNION ALL
    SELECT public.paris_day(unsubscribed_at), -1
      FROM public.subscribers
     WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NOT NULL
       AND public.paris_day(unsubscribed_at) BETWEEN v_start AND v_end
  ),
  sub_series AS (
    SELECT dd.dd AS day,
           v_base + (SELECT coalesce(sum(e.delta), 0) FROM sub_ev e WHERE e.dd <= dd.dd) AS total
      FROM days dd
  ),
  fav AS (
    SELECT photo_id, sum(cnt)::bigint AS n, max(day) AS last_day
      FROM (
        SELECT photo_id, (created_at AT TIME ZONE 'Europe/Paris')::date AS day, 1::bigint AS cnt
          FROM public.events
         WHERE type = 'select_add' AND photo_id IS NOT NULL AND created_at >= v_lo AND created_at < v_hi
        UNION ALL
        SELECT photo_id, day, count FROM public.events_daily
         WHERE type = 'select_add' AND photo_id IS NOT NULL AND day BETWEEN v_start AND v_end
      ) u
     GROUP BY photo_id ORDER BY n DESC, last_day DESC, photo_id LIMIT 5
  ),
  dl AS (
    SELECT photo_id, sum(cnt)::bigint AS n, max(day) AS last_day
      FROM (
        SELECT photo_id, (created_at AT TIME ZONE 'Europe/Paris')::date AS day, 1::bigint AS cnt
          FROM public.events
         WHERE type = 'download' AND photo_id IS NOT NULL AND created_at >= v_lo AND created_at < v_hi
        UNION ALL
        SELECT photo_id, day, count FROM public.events_daily
         WHERE type = 'download' AND photo_id IS NOT NULL AND day BETWEEN v_start AND v_end
      ) u
     GROUP BY photo_id ORDER BY n DESC, last_day DESC, photo_id LIMIT 5
  ),
  -- per-category split of the CURRENT window (D-04): category_id is frozen on each event at write
  -- time; names are joined here so a rename shows immediately. Sum of views over all rows = totals.views.cur.
  cat AS (
    SELECT category_id,
           coalesce(sum(cnt) FILTER (WHERE type = 'view'), 0)::bigint     AS views,
           coalesce(sum(cnt) FILTER (WHERE type = 'download'), 0)::bigint AS downloads
      FROM g WHERE day >= v_start AND type IN ('view', 'download')
     GROUP BY category_id
  ),
  alb AS (
    SELECT album_id,
           coalesce(sum(cnt) FILTER (WHERE type = 'view'), 0)::bigint     AS views,
           coalesce(sum(cnt) FILTER (WHERE type = 'download'), 0)::bigint AS downloads
      FROM g WHERE day >= v_start AND album_id IS NOT NULL AND type IN ('view', 'download')
     GROUP BY album_id ORDER BY views DESC, downloads DESC, album_id LIMIT 5
  )
  SELECT jsonb_build_object(
    'range', jsonb_build_object('start', v_start, 'end', v_end, 'prev_start', v_pstart, 'prev_end', v_pend, 'days', p_days),
    'has_data', (EXISTS (SELECT 1 FROM public.events) OR EXISTS (SELECT 1 FROM public.events_daily)
                 OR EXISTS (SELECT 1 FROM public.subscribers)),
    'totals', jsonb_build_object(
      'views',     jsonb_build_object('cur', t.views_cur, 'prev', t.views_prev),
      'downloads', jsonb_build_object('cur', t.dl_cur,    'prev', t.dl_prev),
      'requests',  jsonb_build_object('cur', t.req_cur,   'prev', t.req_prev),
      'bytes',     jsonb_build_object('cur', t.bytes_cur, 'prev', t.bytes_prev),
      'visitor_days', jsonb_build_object('cur', v.cur, 'prev', v.prev),
      'signups', jsonb_build_object(
        'cur',  (SELECT count(*) FROM public.subscribers
                  WHERE consent_at IS NOT NULL AND public.paris_day(consent_at) BETWEEN v_start AND v_end),
        'prev', (SELECT count(*) FROM public.subscribers
                  WHERE consent_at IS NOT NULL AND public.paris_day(consent_at) BETWEEN v_pstart AND v_pend),
        'confirmed', (SELECT count(*) FROM public.subscribers
                  WHERE consent_at IS NOT NULL AND status = 'confirmed'
                    AND public.paris_day(consent_at) BETWEEN v_start AND v_end))
    ),
    'subscribers', jsonb_build_object(
      'now',    (SELECT count(*) FROM public.subscribers WHERE status = 'confirmed'),
      'base',   v_base,
      'gained', (SELECT count(*) FROM sub_ev WHERE delta = 1),
      'lost',   (SELECT count(*) FROM sub_ev WHERE delta = -1)),
    'daily', coalesce((SELECT jsonb_agg(jsonb_build_object('day', day, 'views', views, 'downloads', downloads) ORDER BY day)
                         FROM daily), '[]'::jsonb),
    'sub_series', coalesce((SELECT jsonb_agg(jsonb_build_object('day', day, 'total', total) ORDER BY day)
                              FROM sub_series), '[]'::jsonb),
    'funnel', jsonb_build_object(
      'visitor_days', v.cur,
      'requests',     (SELECT count(*) FROM cohort),
      'links_opened', f.links_opened,
      'downloaded',   f.downloaded),
    'top_favorites', coalesce((
      SELECT jsonb_agg(jsonb_build_object('photo_id', x.photo_id, 'count', x.n, 'src', m.src, 'alt', m.alt,
                                          'album_title', m.album_title) ORDER BY x.n DESC, x.last_day DESC, x.photo_id)
        FROM fav x
        LEFT JOIN LATERAL (
          SELECT * FROM (
            SELECT ap.src, ap.alt, al.title AS album_title
              FROM public.album_photos ap LEFT JOIN public.albums al ON al.id = ap.album_id
             WHERE ap.id = x.photo_id
            UNION ALL
            SELECT pp.src, pp.alt, NULL::text FROM public.portfolio_photos pp WHERE pp.id = x.photo_id
          ) u LIMIT 1) m ON true), '[]'::jsonb),
    'top_downloads', coalesce((
      SELECT jsonb_agg(jsonb_build_object('photo_id', x.photo_id, 'count', x.n, 'src', m.src, 'alt', m.alt,
                                          'album_title', m.album_title) ORDER BY x.n DESC, x.last_day DESC, x.photo_id)
        FROM dl x
        LEFT JOIN LATERAL (
          SELECT * FROM (
            SELECT ap.src, ap.alt, al.title AS album_title
              FROM public.album_photos ap LEFT JOIN public.albums al ON al.id = ap.album_id
             WHERE ap.id = x.photo_id
            UNION ALL
            SELECT pp.src, pp.alt, NULL::text FROM public.portfolio_photos pp WHERE pp.id = x.photo_id
          ) u LIMIT 1) m ON true), '[]'::jsonb),
    'top_albums', coalesce((
      SELECT jsonb_agg(jsonb_build_object('album_id', a.album_id, 'title', al.title, 'is_public', coalesce(al.is_public, true),
                                          'views', a.views, 'downloads', a.downloads)
                       ORDER BY a.views DESC, a.downloads DESC, a.album_id)
        FROM alb a LEFT JOIN public.albums al ON al.id = a.album_id), '[]'::jsonb),
    -- category_id NULL = no category ("Sans catégorie"); name NULL with a category_id = category deleted since.
    'categories', coalesce((
      SELECT jsonb_agg(jsonb_build_object('category_id', x.category_id, 'name', c.name,
                                          'views', x.views, 'downloads', x.downloads)
                       ORDER BY x.views DESC, x.downloads DESC, c.name NULLS LAST, x.category_id NULLS LAST)
        FROM cat x LEFT JOIN public.categories c ON c.id = x.category_id), '[]'::jsonb),
    'devices', jsonb_build_object('mobile', t.dev_mobile, 'tablet', t.dev_tablet, 'desktop', t.dev_desktop)
  )
  INTO v_result
  FROM tot t, fl f, vd v;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.kpi_dashboard(int, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kpi_dashboard(int, date) TO service_role;

COMMIT;
