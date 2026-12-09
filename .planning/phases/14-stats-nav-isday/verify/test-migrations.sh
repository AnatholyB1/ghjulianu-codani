#!/usr/bin/env bash
# Phase 14: test migrations 20261207000003 / 20261207000004 on a THROWAWAY local PostgreSQL (>= 15).
# Never touches a real database. One instance at a time, own port (default 3109), data dir in a temp folder.
#
#   bash .planning/phases/14-stats-nav-isday/verify/test-migrations.sh
#
# Needs initdb / pg_ctl / psql on PATH (or PGBIN=/path/to/bin). Exit code 0 = all assertions passed.
set -u
PORT="${PGPORT_TEST:-3109}"
ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
MIG="$ROOT/supabase/migrations"
[ -n "${PGBIN:-}" ] && export PATH="$PGBIN:$PATH"
DATA="$(mktemp -d)/pgdata"
FAIL=0
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$PORT" -U postgres -d t14)

cleanup() { pg_ctl -D "$DATA" -m immediate stop >/dev/null 2>&1; rm -rf "$(dirname "$DATA")"; }
trap cleanup EXIT

initdb -D "$DATA" -U postgres -A trust --no-locale -E UTF8 >/dev/null || exit 2
pg_ctl -D "$DATA" -o "-p $PORT -c listen_addresses=127.0.0.1 -c fsync=off" -l "$DATA/log" -w start >/dev/null || { cat "$DATA/log"; exit 2; }
psql -X -q -h 127.0.0.1 -p "$PORT" -U postgres -d postgres -c "CREATE DATABASE t14" || exit 2

# --- Supabase stand-ins -------------------------------------------------------
"${PSQL[@]}" <<'SQL' || exit 2
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role'::text $$;
CREATE TABLE storage.objects (id uuid DEFAULT gen_random_uuid(), bucket_id text, name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
SQL

run_file() { "${PSQL[@]}" -f "$1" >/dev/null 2>"$DATA/err" || { echo "FAIL applying $(basename "$1")"; cat "$DATA/err"; exit 3; }; }

# --- v1.1 state (what production has today) + phase 11 --------------------------
# supabase/schema.sql has a pre-existing typo (photos.created_at DEFAULT NOW without parentheses, line 36): patched in a temp copy.
sed -E 's/DEFAULT NOW$/DEFAULT NOW()/' "$ROOT/supabase/schema.sql" > "$DATA/../schema.patched.sql"
run_file "$DATA/../schema.patched.sql"
for f in 20240626000001 20240626000002 20240626000003 20240626000006 20240626000007 20261107000001 20261107000002 20261107000004 20261107000006 20261207000001; do
  run_file "$(ls "$MIG"/${f}_*.sql)"
done

check() { # check "label" "sql returning t/f"
  local r; r="$("${PSQL[@]}" -At -c "$2" 2>&1)"
  if [ "$r" = "t" ]; then echo "  ok   $1"; else echo "  FAIL $1 (got: $r)"; FAIL=1; fi
}

# --- seed: v1.1 data with is_day, duplicates on the old key ---------------------
"${PSQL[@]}" <<'SQL' || exit 2
INSERT INTO public.categories (id, name, slug) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'PORTRAITS', 'portraits'),
  ('c0000000-0000-0000-0000-000000000002', 'ARCHI', 'archi');
INSERT INTO public.albums (id, title, slug, category_id, is_day) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'Alb portraits', 'alb-p', 'c0000000-0000-0000-0000-000000000001', true),
  ('a0000000-0000-0000-0000-000000000002', 'Alb sans cat',  'alb-n', NULL, false);
UPDATE public.albums SET category_id = NULL WHERE id = 'a0000000-0000-0000-0000-000000000002';
INSERT INTO public.album_photos (id, album_id, src, is_day) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'x', true);
INSERT INTO public.portfolio_photos (id, src, is_day) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'p', false),
  ('d0000000-0000-0000-0000-000000000002', 'p2', NULL);
-- raw events (the v1.1 app wrote is_day)
INSERT INTO public.events (type, photo_id, album_id, is_day, device, visitor_hash, created_at) VALUES
  ('view', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', true,  'mobile',  'v1', now() - interval '2 days'),
  ('view', 'd0000000-0000-0000-0000-000000000001', NULL,                                   false, 'desktop', 'v2', now() - interval '2 days'),
  ('view', 'd0000000-0000-0000-0000-000000000002', NULL,                                   NULL,  'desktop', 'v3', now() - interval '2 days'),
  ('view', 'ffffffff-0000-0000-0000-000000000001', NULL,                                   NULL,  'desktop', 'v4', now() - interval '2 days'),
  ('download', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', NULL, 'desktop', 'v5', now() - interval '2 days'),
  ('view', NULL, 'a0000000-0000-0000-0000-000000000002', false, 'tablet', 'v6', now() - interval '3 days'),
  ('view', 'd0000000-0000-0000-0000-000000000001', NULL, true, 'desktop', 'old', now() - interval '20 months');
-- rollups: two rows that differ ONLY by is_day (must be merged by 000004)
INSERT INTO public.events_daily (day, type, album_id, photo_id, is_day, device, count, bytes) VALUES
  (current_date - 10, 'view', 'a0000000-0000-0000-0000-000000000001', NULL, true,  'mobile', 5, 0),
  (current_date - 10, 'view', 'a0000000-0000-0000-0000-000000000001', NULL, false, 'mobile', 7, 0),
  (current_date - 10, 'view', 'a0000000-0000-0000-0000-000000000001', NULL, NULL,  'mobile', 1, 0),
  (current_date - 10, 'view', NULL, 'd0000000-0000-0000-0000-000000000001', true,  'desktop', 4, 0),
  (current_date - 10, 'download', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', NULL, 'desktop', 2, 900);
SQL

echo "== migration 20261207000003 =="
run_file "$MIG/20261207000003_v12_events_category.sql"
check "events.category_id exists"          "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='events' AND column_name='category_id')"
check "events_daily.category_id exists"    "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='events_daily' AND column_name='category_id')"
check "backfill: album event -> album category" "SELECT category_id = 'c0000000-0000-0000-0000-000000000001' FROM events WHERE visitor_hash='v1'"
check "backfill: portfolio view -> EVENTS"  "SELECT category_id = (SELECT id FROM categories WHERE is_default) FROM events WHERE visitor_hash='v2'"
check "backfill: unknown photo view -> NULL" "SELECT category_id IS NULL FROM events WHERE visitor_hash='v4'"
check "backfill: album without category -> NULL" "SELECT category_id IS NULL FROM events WHERE visitor_hash='v6'"
check "backfill: download event -> album category" "SELECT category_id = 'c0000000-0000-0000-0000-000000000001' FROM events WHERE visitor_hash='v5'"
check "backfill events_daily album rows"    "SELECT count(*) = 4 FROM events_daily WHERE category_id = 'c0000000-0000-0000-0000-000000000001'"
check "backfill events_daily portfolio view -> EVENTS" "SELECT category_id = (SELECT id FROM categories WHERE is_default) FROM events_daily WHERE photo_id='d0000000-0000-0000-0000-000000000001' AND album_id IS NULL"

# New event written by the v1.2 app (no is_day) + a real purge
"${PSQL[@]}" -c "INSERT INTO events (type, photo_id, album_id, category_id, device, visitor_hash, created_at) VALUES ('view', 'd0000000-0000-0000-0000-000000000001', NULL, 'c0000000-0000-0000-0000-000000000002', 'desktop', 'new1', now() - interval '2 days')" || FAIL=1
check "purge_old_events returns 1 (the 20-month row)" "SELECT public.purge_old_events(13) = 1"
check "purge keeps category_id in the rollup"  "SELECT count(*) = 1 FROM events_daily WHERE day = (now() - interval '20 months')::date AND category_id = (SELECT id FROM categories WHERE is_default)"
check "purge function no longer reads is_day"  "SELECT pg_get_functiondef('public.purge_old_events(int)'::regprocedure) !~ '\mis_day\M'"
check "kpi_dashboard no longer reads is_day"   "SELECT pg_get_functiondef('public.kpi_dashboard(int,date)'::regprocedure) !~ '\mis_day\M'"
check "kpi_dashboard has categories, no day_night" "WITH k AS (SELECT public.kpi_dashboard(30) j) SELECT j ? 'categories' AND NOT (j ? 'day_night') FROM k"
check "B10: sum of category views = total views" "WITH k AS (SELECT public.kpi_dashboard(30) j) SELECT (SELECT sum((c->>'views')::bigint) FROM k, jsonb_array_elements(j->'categories') c) = (j->'totals'->'views'->>'cur')::bigint FROM k"
check "B10b: total views is not trivially 0"  "SELECT (public.kpi_dashboard(30)->'totals'->'views'->>'cur')::bigint >= 6"
check "B11: NULL category row has null id and name" "SELECT EXISTS (SELECT 1 FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') c WHERE c->>'category_id' IS NULL AND c->>'name' IS NULL)"
check "sorted by views desc" "WITH v AS (SELECT (c->>'views')::bigint v, ordinality o FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') WITH ORDINALITY AS t(c, ordinality)) SELECT NOT EXISTS (SELECT 1 FROM v a JOIN v b ON b.o = a.o + 1 WHERE b.v > a.v)"
# deleted category: events keep the id, name becomes null
"${PSQL[@]}" -c "DELETE FROM categories WHERE id='c0000000-0000-0000-0000-000000000002'" || FAIL=1
check "B11: deleted category -> category_id kept, name null" "SELECT EXISTS (SELECT 1 FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') c WHERE c->>'category_id' = 'c0000000-0000-0000-0000-000000000002' AND c->>'name' IS NULL)"
"${PSQL[@]}" -c "UPDATE categories SET name='PORTRAITS-RENAMED' WHERE id='c0000000-0000-0000-0000-000000000001'" || FAIL=1
check "rename is reflected at read time" "SELECT EXISTS (SELECT 1 FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') c WHERE c->>'name' = 'PORTRAITS-RENAMED')"
# 14-REVIEW H1: a v1.2 app `download` (album_id + category_id set by logDownloads) is counted under the album category
DLB="$("${PSQL[@]}" -At -c "SELECT coalesce((SELECT (c->>'downloads')::bigint FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') c WHERE c->>'category_id' = 'c0000000-0000-0000-0000-000000000001'), 0)")"
"${PSQL[@]}" -c "INSERT INTO events (type, album_id, category_id, bytes, device, visitor_hash, request_id, session_key, created_at) VALUES ('download', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 1000, 'desktop', 'dl-new', gen_random_uuid(), 'photo', now() - interval '2 days'), ('download', 'a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 2000, 'desktop', 'dl-new', gen_random_uuid(), 'zip:1', now() - interval '2 days')" || FAIL=1
check "H1: new downloads are counted in their category (+2)" "SELECT coalesce((SELECT (c->>'downloads')::bigint FROM jsonb_array_elements(public.kpi_dashboard(30)->'categories') c WHERE c->>'category_id' = 'c0000000-0000-0000-0000-000000000001'), 0) = $DLB + 2"
check "kpi/purge still service_role only" "SELECT NOT has_function_privilege('anon','public.kpi_dashboard(int,date)','EXECUTE') AND NOT has_function_privilege('authenticated','public.purge_old_events(int)','EXECUTE') AND has_function_privilege('service_role','public.kpi_dashboard(int,date)','EXECUTE')"
echo "== 20261207000003 re-run (idempotent, no second backfill) =="
"${PSQL[@]}" -c "INSERT INTO events (type, photo_id, device, visitor_hash) VALUES ('view', 'd0000000-0000-0000-0000-000000000001', 'desktop', 'late-null')" || FAIL=1
run_file "$MIG/20261207000003_v12_events_category.sql"
check "re-run did not re-backfill a later NULL" "SELECT category_id IS NULL FROM events WHERE visitor_hash='late-null'"

echo "== migration 20261207000004 =="
BEFORE="$("${PSQL[@]}" -At -c "SELECT sum(count) FROM events_daily")"
run_file "$MIG/20261207000004_v12_drop_is_day.sql"
check "is_day gone from all tables" "SELECT NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND column_name='is_day' AND table_name <> '_archive_is_day_v11')"
check "events_daily totals preserved (sum count $BEFORE)" "SELECT sum(count) = $BEFORE FROM events_daily"
check "events_daily merged the is_day twins (5+7+1 = 13)" "SELECT count = 13 FROM events_daily WHERE type='view' AND album_id='a0000000-0000-0000-0000-000000000001' AND device='mobile'"
check "events_daily key without is_day" "SELECT pg_get_constraintdef(oid) ~ 'category_id' AND pg_get_constraintdef(oid) !~ '\mis_day\M' FROM pg_constraint WHERE conname='events_daily_key'"
check "archive holds albums is_day (true + false)" "SELECT count(*) = 2 FROM _archive_is_day_v11 WHERE table_name='albums'"
check "archive holds portfolio_photos is_day (NULLs skipped)" "SELECT count(*) = 1 FROM _archive_is_day_v11 WHERE table_name='portfolio_photos' AND is_day = false"
check "archive: RLS on, no anon/authenticated grant" "SELECT relrowsecurity AND NOT has_table_privilege('anon','public._archive_is_day_v11','SELECT') AND NOT has_table_privilege('authenticated','public._archive_is_day_v11','SELECT') FROM pg_class WHERE oid='public._archive_is_day_v11'::regclass"
check "is_day indexes gone" "SELECT NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexdef ~ '\mis_day\M' AND tablename <> '_archive_is_day_v11')"
check "kpi_dashboard still works after the drop" "SELECT (public.kpi_dashboard(30)->'totals'->'views'->>'cur')::bigint >= 6"
check "purge still works after the drop" "SELECT public.purge_old_events(13) >= 0"
echo "== 20261207000004 re-run (idempotent) =="
run_file "$MIG/20261207000004_v12_drop_is_day.sql"
check "archive unchanged by the second run" "SELECT count(*) = 4 FROM _archive_is_day_v11"
check "events_daily totals still preserved" "SELECT sum(count) = $BEFORE FROM events_daily"

if [ "$FAIL" = 0 ]; then echo "ALL PASSED"; else echo "SOME CHECKS FAILED"; fi
exit "$FAIL"
