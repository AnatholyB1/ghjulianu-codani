// Reproducible Supabase stand-in for phase 12 checks (server-side only, no network, no port).
// Usage: MOCK_SCENARIO=normal|single|none|error|slow NODE_OPTIONS="--require <abs path to this file>" next start -p 3105
// The real database has no phase 11 migration applied, so category data cannot be read from it: this fixture
// answers the 3 PostgREST reads the public portfolio performs and nothing else. Photos are real files of public/.
const scenario = process.env.MOCK_SCENARIO || 'normal';
const realFetch = globalThis.fetch;

const P = (id, src, w, h, alt) => ({ id, src, width: w, height: h, alt, is_day: null, sort_order: 0, created_at: '2026-01-01T00:00:00Z' });
const pool = [
  ['/furtive-109.jpg', 900, 600, 'Photographie de club, vue large'], ['/gauche.jpg', 900, 1350, 'Portrait en soirée'],
  ['/IMG_1022-2.jpg', 900, 600, null], ['/milieu.jpg', 900, 1350, 'DJ en cabine'], ['/furtive-1.jpg', 900, 1350, null],
  ['/IMG_1684.jpg', 900, 600, 'Moment capturé'], ['/droite.jpg', 900, 1350, 'Foule sous les lumières'],
  ['/oneshw_1.jpg', 900, 1351, 'Soirée ONESH'], ['/furtive-108.jpg', 900, 600, null], ['/IMG_8028.jpg', 559, 1276, 'Silhouette en contre-jour'],
];
const photo = (cat, i) => { const p = pool[i % pool.length]; return P(`${cat}-${i}`, p[0], p[1], p[2], p[3]); };
const cat = (id, name, slug, def, pos, order) => ({ id, name, slug, created_at: '2026-01-01T00:00:00Z', is_default: def, position: pos, portfolio_order: order });
const cats = [
  cat('c-events', 'Events', 'events', true, 0, 'random'),
  cat('c-djs', 'DJs', 'djs', false, 1, 'manual'),
  cat('c-corp', 'Corporate', 'corporate', false, 2, 'manual'),
  cat('c-port', 'Portraits', 'portraits', false, 3, 'manual'),
  cat('c-mar', 'Mariages', 'mariages', false, 4, 'manual'),
];
const counts = { 'c-events': 16, 'c-djs': 7, 'c-corp': 5, 'c-port': 3, 'c-mar': 0 };
if (scenario === 'single') Object.keys(counts).forEach((k) => { if (k !== 'c-events') counts[k] = 0; });
if (scenario === 'none') Object.keys(counts).forEach((k) => { counts[k] = 0; });
const links = (id) => Array.from({ length: counts[id] || 0 }, (_, i) => ({ sort_order: i, photo: photo(id, i) }));

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL || ''; // read late: Next loads .env.local after this file
  if (!base || !url.startsWith(base)) return realFetch(input, init);
  if (scenario === 'error') return json({ message: 'mock: upstream failure' }, 500);
  if (scenario === 'slow') await new Promise((r) => setTimeout(r, 1500));
  const u = new URL(url);
  if (u.pathname.endsWith('/rest/v1/categories')) return json(cats);
  if (u.pathname.endsWith('/rest/v1/portfolio_photo_categories')) {
    const sel = u.searchParams.get('select') || '';
    if (sel === 'category_id') return json(Object.keys(counts).flatMap((id) => Array.from({ length: counts[id] }, () => ({ category_id: id }))));
    const eq = (u.searchParams.get('category_id') || '').replace('eq.', '');
    return json(links(eq));
  }
  return json({ message: 'mock: not handled' }, 404);
};
