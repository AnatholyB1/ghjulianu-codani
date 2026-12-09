\set ON_ERROR_STOP on
CREATE ROLE authenticated NOLOGIN; CREATE ROLE anon NOLOGIN; CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt', true), ''), '{}')::jsonb $$;
CREATE TABLE categories (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE TABLE albums (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, title TEXT NOT NULL, category_id UUID REFERENCES categories(id) ON DELETE SET NULL);
CREATE TABLE portfolio_photos (id UUID DEFAULT gen_random_uuid() PRIMARY KEY, src TEXT NOT NULL, is_day BOOLEAN DEFAULT TRUE, sort_order INTEGER DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW());
-- migration must fail cleanly without the guard function
\echo === guard test (expect error)
\set ON_ERROR_STOP off
\i supabase/migrations/20261207000001_v12_categories_portfolio.sql
\set ON_ERROR_STOP on
\echo === create guard function and fixtures
CREATE FUNCTION public.is_portfolio_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(auth.jwt() ->> 'email','') = 'admin@x.test' $$;
INSERT INTO categories (name, slug) VALUES ('Djs','djs'),('Corporate','corporate');
INSERT INTO portfolio_photos (src, sort_order, created_at) VALUES ('a',2,now()-interval '3 day'),('b',1,now()-interval '2 day'),('c',1,now()-interval '1 day');
INSERT INTO albums (title, category_id) SELECT 'A1', id FROM categories WHERE slug='djs';
INSERT INTO albums (title, category_id) VALUES ('A2', NULL);
\i supabase/migrations/20261207000001_v12_categories_portfolio.sql
\echo === idempotent re-run
\i supabase/migrations/20261207000001_v12_categories_portfolio.sql
\echo === state
SELECT name, slug, is_default, position, portfolio_order FROM categories ORDER BY is_default DESC, position;
SELECT p.src, l.sort_order, c.slug FROM portfolio_photo_categories l JOIN portfolio_photos p ON p.id=l.photo_id JOIN categories c ON c.id=l.category_id ORDER BY l.sort_order;
SELECT title, (SELECT slug FROM categories c WHERE c.id=category_id) AS cat FROM albums ORDER BY title;
\echo === delete EVENTS must fail
\set ON_ERROR_STOP off
DELETE FROM categories WHERE is_default;
UPDATE categories SET is_default=false WHERE slug='events';
UPDATE categories SET slug='ev' WHERE is_default;
INSERT INTO categories (name, slug, is_default) VALUES ('X','x',true);
INSERT INTO categories (name, slug, portfolio_order) VALUES ('Y','y','weird');
\set ON_ERROR_STOP on
\echo === rename keeps ok, delete non-default cascades links
UPDATE categories SET name='EVENTS PARIS' WHERE is_default;
INSERT INTO portfolio_photo_categories (photo_id, category_id, sort_order) SELECT id, (SELECT id FROM categories WHERE slug='djs'), 0 FROM portfolio_photos LIMIT 2;
DELETE FROM categories WHERE slug='djs';
SELECT count(*) AS links_left FROM portfolio_photo_categories;
SELECT count(*) AS photos_left FROM portfolio_photos;
\echo === RLS: anon cannot write, authenticated non-admin cannot, admin can
GRANT USAGE ON SCHEMA public, auth TO authenticated; GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated; GRANT EXECUTE ON FUNCTION auth.jwt() TO authenticated;
SET ROLE authenticated;
SELECT set_config('request.jwt','{"email":"nobody@x.test"}',false);
\set ON_ERROR_STOP off
INSERT INTO portfolio_photo_categories (photo_id, category_id) SELECT id, (SELECT id FROM categories WHERE is_default) FROM portfolio_photos LIMIT 1;
\set ON_ERROR_STOP on
SELECT set_config('request.jwt','{"email":"admin@x.test"}',false);
DELETE FROM portfolio_photo_categories WHERE photo_id = (SELECT id FROM portfolio_photos WHERE src='a');
SELECT count(*) AS admin_deleted_visible FROM portfolio_photo_categories;
RESET ROLE;
\echo === re-run after use must NOT replay backfill/positions
INSERT INTO categories (name, slug, position) VALUES ('Zed','zed',7), ('Alpha','alpha',3);
DELETE FROM portfolio_photo_categories WHERE photo_id = (SELECT id FROM portfolio_photos WHERE src='b');
\i supabase/migrations/20261207000001_v12_categories_portfolio.sql
SELECT slug, position FROM categories ORDER BY position, slug;
SELECT count(*) AS links_after_rerun_expect_1 FROM portfolio_photo_categories;
\echo === atomic delete RPC
INSERT INTO albums (title, category_id) SELECT 'A3', id FROM categories WHERE slug='zed';
SELECT delete_category_checked((SELECT id FROM categories WHERE slug='zed'));
SELECT title, (SELECT slug FROM categories c WHERE c.id=category_id) AS cat FROM albums WHERE title='A3';
\set ON_ERROR_STOP off
SELECT delete_category_checked((SELECT id FROM categories WHERE is_default));
\set ON_ERROR_STOP on
\echo === guard: legacy policy present must abort
CREATE POLICY categories_auth_all ON categories FOR ALL TO authenticated USING (true);
\set ON_ERROR_STOP off
\i supabase/migrations/20261207000001_v12_categories_portfolio.sql
\set ON_ERROR_STOP on
