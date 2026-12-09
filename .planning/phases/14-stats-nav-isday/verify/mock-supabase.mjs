// In-memory PostgREST + GoTrue stand-in for the phase 14 browser checks. NEVER talks to a real database.
// The real database has none of the v1.2 migrations, so category_id / kpi_dashboard(categories) cannot be exercised there.
//
//   node mock-supabase.mjs [port]     (default 3110)
//   POST /__scenario {kpi, legacyEvents}   kpi: normal | empty | legacy | error | onlyNull | zeroDownloads
//   GET  /__events                          events inserted through POST /rest/v1/events (with the attempt log)
//
// legacyEvents=true simulates a database WITHOUT events.category_id (insert with that key -> 400 / 42703).
import http from 'node:http';

const PORT = Number(process.argv[2] ?? 3110);

export const IDS = {
  EVENTS: 'c1000000-0000-4000-8000-000000000001',
  PORTRAITS: 'c2000000-0000-4000-8000-000000000002',
  VOYAGES: 'c3000000-0000-4000-8000-000000000003',
  ARCHI: 'c4000000-0000-4000-8000-000000000004',
  GONE: 'c9000000-0000-4000-8000-000000000009',
  albumPortraits: 'a1000000-0000-4000-8000-000000000001',
  albumNoCat: 'a2000000-0000-4000-8000-000000000002',
  albumPhotoP: 'b1000000-0000-4000-8000-000000000001', // photo of the PORTRAITS album
  albumPhotoN: 'b2000000-0000-4000-8000-000000000002', // photo of the album without category
  pfBoth: 'd1000000-0000-4000-8000-000000000001', // portfolio photo linked to EVENTS and PORTRAITS
  pfEventsOnly: 'd2000000-0000-4000-8000-000000000002', // linked to EVENTS only
  pfNone: 'd3000000-0000-4000-8000-000000000003', // linked to nothing
};
const cat = (id, name, slug, position, is_default = false) => ({ id, name, slug, position, is_default, portfolio_order: 'manual', created_at: '2026-01-01T00:00:00Z' });
const db = {
  categories: [cat(IDS.EVENTS, 'EVENTS', 'events', 0, true), cat(IDS.PORTRAITS, 'PORTRAITS', 'portraits', 1), cat(IDS.VOYAGES, 'VOYAGES', 'voyages', 2), cat(IDS.ARCHI, 'ARCHITECTURE', 'architecture', 3)],
  albums: [
    { id: IDS.albumPortraits, title: 'Album portraits', slug: 'alb-p', category_id: IDS.PORTRAITS, is_public: true, access_key: null, sort_order: 1, created_at: '2026-01-02T00:00:00Z' },
    { id: IDS.albumNoCat, title: 'Album sans categorie', slug: 'alb-n', category_id: null, is_public: true, access_key: null, sort_order: 2, created_at: '2026-01-03T00:00:00Z' },
  ],
  album_photos: [
    { id: IDS.albumPhotoP, album_id: IDS.albumPortraits, src: 'https://mock.test/ap1.jpg' },
    { id: IDS.albumPhotoN, album_id: IDS.albumNoCat, src: 'https://mock.test/an1.jpg' },
  ],
  portfolio_photos: [
    { id: IDS.pfBoth, src: 'https://mock.test/p1.jpg' },
    { id: IDS.pfEventsOnly, src: 'https://mock.test/p2.jpg' },
    { id: IDS.pfNone, src: 'https://mock.test/p3.jpg' },
  ],
  portfolio_photo_categories: [
    { photo_id: IDS.pfBoth, category_id: IDS.EVENTS, sort_order: 0 },
    { photo_id: IDS.pfBoth, category_id: IDS.PORTRAITS, sort_order: 0 },
    { photo_id: IDS.pfEventsOnly, category_id: IDS.EVENTS, sort_order: 1 },
  ],
};

const range = { start: '2026-11-09', end: '2026-12-08', prev_start: '2026-10-10', prev_end: '2026-11-08', days: 30 };
const pair = (cur, prev) => ({ cur, prev });
function kpi(categories, { views = 4234, downloads = 464 } = {}) {
  const daily = Array.from({ length: 30 }, (_, i) => ({ day: `2026-11-${String(9 + (i % 20)).padStart(2, '0')}`, views: 100 + i, downloads: 10 + (i % 5) }));
  return {
    range, has_data: true,
    totals: { views: pair(views, 3900), downloads: pair(downloads, 410), requests: pair(120, 100), bytes: pair(5e9, 4e9), visitor_days: pair(900, 800), signups: { cur: 30, prev: 20, confirmed: 25 } },
    subscribers: { now: 210, base: 190, gained: 25, lost: 5 },
    daily, sub_series: daily.map((d, i) => ({ day: d.day, total: 190 + i })),
    funnel: { visitor_days: 900, requests: 120, links_opened: 90, downloaded: 70 },
    top_favorites: [], top_downloads: [], top_albums: [],
    ...(categories === undefined ? { day_night: { day: 10, night: 5 } } : { categories }),
    devices: { mobile: 2400, tablet: 300, desktop: 1534 },
  };
}
const KPI = {
  normal: () => kpi([
    { category_id: IDS.EVENTS, name: 'EVENTS', views: 2140, downloads: 318 },
    { category_id: IDS.PORTRAITS, name: 'PORTRAITS', views: 1120, downloads: 96 },
    { category_id: IDS.VOYAGES, name: 'VOYAGES', views: 640, downloads: 41 },
    { category_id: IDS.ARCHI, name: 'ARCHITECTURE', views: 210, downloads: 7 },
    { category_id: null, name: null, views: 88, downloads: 0 },
    { category_id: IDS.GONE, name: null, views: 36, downloads: 2 },
  ], { views: 4234, downloads: 464 }),
  empty: () => kpi([], { views: 0, downloads: 0 }),
  legacy: () => kpi(undefined), // database before 20261207000003: day_night, no categories
  onlyNull: () => kpi([{ category_id: null, name: null, views: 50, downloads: 3 }], { views: 50, downloads: 3 }),
  zeroDownloads: () => kpi([{ category_id: IDS.EVENTS, name: 'EVENTS', views: 10, downloads: 0 }], { views: 10, downloads: 0 }),
};

let scenario = { kpi: 'normal', legacyEvents: false };
const events = [];
const attempts = [];

const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { try { res(b ? JSON.parse(b) : null); } catch { res(null); } }); });
const json = (res, code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(body)); };

function filter(rows, q) {
  let out = rows;
  for (const [k, v] of q.entries()) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    const m = /^eq\.(.*)$/.exec(v);
    if (m) out = out.filter((r) => String(r[k]) === m[1]);
  }
  const lim = q.get('limit');
  return lim ? out.slice(0, Number(lim)) : out;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;
  if (p === '/__scenario') { scenario = { ...scenario, ...(await readBody(req)) }; events.length = 0; attempts.length = 0; return json(res, 200, scenario); }
  if (p === '/__events') return json(res, 200, { events, attempts });
  if (p === '/auth/v1/user') return json(res, 200, { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });

  let m = /^\/rest\/v1\/rpc\/(\w+)$/.exec(p);
  if (m) {
    await readBody(req);
    if (m[1] === 'rate_limit_hit') return json(res, 200, true);
    if (m[1] === 'kpi_dashboard') {
      if (scenario.kpi === 'error') return json(res, 500, { code: 'XX000', message: 'mock: simulated kpi_dashboard failure', details: null, hint: null });
      return json(res, 200, KPI[scenario.kpi]());
    }
    return json(res, 200, null);
  }
  m = /^\/rest\/v1\/(\w+)$/.exec(p);
  if (!m) return json(res, 404, { message: 'mock: not found' });
  const table = m[1];

  if (req.method === 'POST' && table === 'events') {
    const raw = await readBody(req);
    const rows = Array.isArray(raw) ? raw : [raw]; // logEvent inserts one object, logDownloads inserts an array
    attempts.push(...rows);
    if (scenario.legacyEvents && rows.some((r) => r && 'category_id' in r)) {
      return json(res, 400, { code: '42703', message: 'column "category_id" of relation "events" does not exist', details: null, hint: null });
    }
    events.push(...rows);
    return json(res, 201, []);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 201, []);

  const rows = db[table];
  if (!rows) return json(res, 200, []);
  let list = filter(rows, url.searchParams);
  // PostgREST embed used by the portfolio grid: select=sort_order,photo:portfolio_photos(*)
  if (table === 'portfolio_photo_categories' && /photo:portfolio_photos/.test(url.searchParams.get('select') ?? '')) {
    list = list.map((r) => ({ ...r, photo: { ...db.portfolio_photos.find((p) => p.id === r.photo_id), width: 800, height: 600, alt: null, created_at: '2026-01-01T00:00:00Z' } }));
  }
  if (/pgrst\.object/.test(req.headers.accept ?? '')) {
    return list.length === 1 ? json(res, 200, list[0]) : json(res, 406, { code: 'PGRST116', details: `The result contains ${list.length} rows`, hint: null, message: 'Cannot coerce' });
  }
  return json(res, 200, list);
}).listen(PORT, '127.0.0.1', () => console.log(`mock supabase on ${PORT}`));
