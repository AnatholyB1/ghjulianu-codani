// Reproducible Supabase stand-in for the phase 16 checks (server side only, no network, no port, no real write).
// Usage: MOCK_STATE=<abs path of a json file> NODE_OPTIONS="--require <abs path to this file>" next start -p 3107
// The real database has neither the phase 11 migration nor 20261207000008, so the settings, the images and the
// categories cannot be read from it: this fixture answers the PostgREST / auth / storage calls the home page, the
// portfolio and the two admin screens make. Photos are real files of public/.
// The behaviour is driven by the JSON state file, re-read on every request, so a check can flip a scenario without
// restarting the server. Writes made by the admin server actions (upsert / patch / delete) are written back to it.
//   mode: 'ok' | 'missing' (tables absent: 404) | 'error' (500) | 'slow' (hangs 6 s: tests the read timeout)
//   settings: { category_transition_enabled, collage_layout } | null (row absent)
//   images: [{slot, src, width, height, alt}]    chosen: { <categoryId>: [photoId...] }
//   slowCategoryMs: delay of the per-category photo read of non-default categories (slow route, P16-A07)
//   noPhotos: [categoryId...] categories without photo   authed: true => /auth/v1/user answers an admin
const fs = require('node:fs');
const realFetch = globalThis.fetch;
const STATE = process.env.MOCK_STATE;

const read = () => {
  const d = { mode: 'ok', settings: { category_transition_enabled: true, collage_layout: 'a' }, images: [], chosen: {}, slowCategoryMs: 0, noPhotos: [], authed: true };
  try { return { ...d, ...JSON.parse(fs.readFileSync(STATE, 'utf8')) }; } catch { return d; }
};
const write = (s) => { try { fs.writeFileSync(STATE, JSON.stringify(s, null, 1)); } catch { /* read-only: ignore */ } };

const uuid = (a, b) => `${String(a).padStart(8, '0')}-0000-4000-8000-${String(b).padStart(12, '0')}`;
const pool = [
  ['/furtive-109.jpg', 900, 600, 'Photographie de club, vue large'], ['/gauche.jpg', 900, 1350, 'Portrait en soirée'],
  ['/IMG_1022-2.jpg', 900, 600, null], ['/milieu.jpg', 900, 1350, 'DJ en cabine'], ['/furtive-1.jpg', 900, 1350, null],
  ['/IMG_1684.jpg', 900, 600, 'Moment capturé'], ['/droite.jpg', 900, 1350, 'Foule sous les lumières'],
  ['/oneshw_1.jpg', 900, 1351, 'Soirée ONESH'], ['/furtive-108.jpg', 900, 600, null], ['/IMG_8028.jpg', 559, 1276, 'Silhouette en contre-jour'],
];
const photo = (ci, i) => { const p = pool[(i + ci * 3) % pool.length]; return { id: uuid(ci * 1000 + 1, i), src: p[0], width: p[1], height: p[2], alt: p[3], is_day: null, sort_order: 0, created_at: '2026-01-01T00:00:00Z' }; };
const CATS = [
  { n: 1, name: 'Events', slug: 'events', def: true, order: 'random', count: 16 },
  { n: 2, name: 'DJs', slug: 'djs', def: false, order: 'manual', count: 7 },
  { n: 3, name: 'Corporate', slug: 'corporate', def: false, order: 'manual', count: 5 },
  { n: 4, name: 'Portraits', slug: 'portraits', def: false, order: 'manual', count: 2 },
  { n: 5, name: 'Mariages', slug: 'mariages', def: false, order: 'manual', count: 0 },
];
const catId = (n) => uuid(n, 1);
const catRow = (c, st) => ({ id: catId(c.n), name: c.name, slug: c.slug, created_at: '2026-01-01T00:00:00Z', is_default: c.def, position: c.n - 1, portfolio_order: c.order, transition_photo_ids: st.chosen[catId(c.n)] || [] });
const countOf = (c, st) => (st.noPhotos.includes(catId(c.n)) ? 0 : c.count);
const photosOf = (c, st) => Array.from({ length: countOf(c, st) }, (_, i) => photo(c.n, i));
const allPhotos = (st) => CATS.flatMap((c) => photosOf(c, st));

const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...extra } });
const inList = (v) => (v || '').replace(/^in\.\(/, '').replace(/\)$/, '').split(',').map((x) => x.replace(/^"|"$/g, '')).filter(Boolean);
const eq = (v) => (v || '').replace(/^eq\./, '');
const body = async (input, init) => {
  try {
    if (init && init.body) return JSON.parse(typeof init.body === 'string' ? init.body : Buffer.from(init.body).toString());
    if (input && typeof input !== 'string' && !(input instanceof URL) && input.json) return await input.clone().json();
  } catch { /* none */ }
  return null;
};

globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || ''; // read late: Next loads .env.local after this file
  if (!base || !url.startsWith(base)) return realFetch(input, init);
  const method = ((init && init.method) || (typeof input !== 'string' && !(input instanceof URL) && input.method) || 'GET').toUpperCase();
  const st = read();
  const u = new URL(url);
  const p = u.pathname;
  const q = u.searchParams;

  if (p.includes('/auth/v1/')) {
    if (!st.authed) return json({ message: 'no session' }, 401);
    return json({ id: uuid(9, 9), aud: 'authenticated', role: 'authenticated', email: process.env.MOCK_ADMIN_EMAIL || 'admin@mock.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
  }
  if (p.includes('/storage/v1/')) {
    if (method === 'DELETE') return json([]);
    return json({ Key: 'site-assets/mock-upload', Id: 'mock' });
  }
  if (!p.includes('/rest/v1/')) return json({ message: 'mock: not handled' }, 404);
  const table = p.split('/rest/v1/')[1];

  const mine = table === 'site_settings' || table === 'site_images';
  if (st.mode === 'error') return json({ message: 'mock: upstream failure' }, 500);
  if (st.mode === 'missing' && (mine || (table === 'categories' && (q.get('select') || '').includes('transition')))) {
    return json({ code: '42P01', message: `relation "public.${table}" does not exist` }, 404);
  }
  if (st.mode === 'slow') { // like a real fetch: the caller's AbortSignal ends the wait
    const sig = (init && init.signal) || (typeof input !== 'string' && !(input instanceof URL) ? input.signal : undefined);
    await new Promise((res, rej) => {
      const t = setTimeout(res, 6000);
      if (sig) { const stop = () => { clearTimeout(t); rej(new DOMException('The operation was aborted.', 'AbortError')); }; if (sig.aborted) stop(); else sig.addEventListener('abort', stop, { once: true }); }
    });
  }

  // ── tables of the phase ─────────────────────────────────────────────
  if (table === 'site_settings') {
    if (method === 'GET') return json(st.settings ? [{ id: 1, ...st.settings }] : []);
    const b = await body(input, init);
    if (b) { st.settings = { category_transition_enabled: b.category_transition_enabled, collage_layout: b.collage_layout }; write(st); }
    return json([], 201);
  }
  if (table === 'site_images') {
    if (method === 'GET') return json(st.images);
    if (method === 'DELETE') { const slots = inList(q.get('slot')); st.images = st.images.filter((i) => !slots.includes(i.slot)); write(st); return json([]); }
    const b = await body(input, init);
    if (b) { for (const r of [].concat(b)) { st.images = st.images.filter((i) => i.slot !== r.slot).concat([r]); } write(st); }
    return json([], 201);
  }
  if (table === 'categories') {
    if (method === 'PATCH') {
      const b = await body(input, init); const id = eq(q.get('id'));
      if (b && Array.isArray(b.transition_photo_ids)) { st.chosen[id] = b.transition_photo_ids; write(st); }
      return new Response(null, { status: 204 });
    }
    const id = q.get('id');
    const rows = CATS.map((c) => catRow(c, st)).filter((c) => !id || c.id === eq(id));
    const sel = (q.get('select') || '*').replace(/\s/g, '');
    if (sel === '*') return json(rows);
    const cols = sel.split(',');
    return json(rows.map((r) => Object.fromEntries(cols.filter((c) => c in r).map((c) => [c, r[c]]))));
  }
  if (table === 'portfolio_photo_categories') {
    const sel = (q.get('select') || '').replace(/\s/g, '');
    const cid = q.get('category_id');
    if (sel === 'category_id') return json(CATS.flatMap((c) => Array.from({ length: countOf(c, st) }, () => ({ category_id: catId(c.n) }))));
    if (sel.includes('photo:portfolio_photos')) { // public per-category read (slow route simulation)
      const c = CATS.find((x) => catId(x.n) === eq(cid));
      if (st.slowCategoryMs && c && !c.def) await new Promise((r) => setTimeout(r, st.slowCategoryMs));
      return json(c ? photosOf(c, st).map((ph, i) => ({ sort_order: i, photo: ph })) : []);
    }
    let rows = CATS.flatMap((c) => photosOf(c, st).map((ph, i) => ({ photo_id: ph.id, category_id: catId(c.n), sort_order: i })));
    if (cid) rows = rows.filter((r) => r.category_id === eq(cid));
    if (q.get('photo_id')) { const ids = inList(q.get('photo_id')); rows = rows.filter((r) => ids.includes(r.photo_id)); }
    const cols = sel.split(',').filter(Boolean);
    return json(cols.length ? rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))) : rows);
  }
  if (table === 'portfolio_photos') {
    let rows = allPhotos(st);
    if (q.get('id')) { const ids = inList(q.get('id')); rows = rows.filter((r) => ids.includes(r.id)); }
    const seen = new Set(); rows = rows.filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
    const sel = (q.get('select') || '*').replace(/\s/g, '');
    if (sel === '*') return json(rows);
    const cols = sel.split(',');
    return json(rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]]))));
  }
  return json([]); // anything else (albums, ...): empty
};
