// Minimal in-memory PostgREST + GoTrue mock for the phase 13 browser checks. NEVER talks to a real database.
// Usage: node mock-supabase.mjs [port]   (default 31061)
// Control: POST /__scenario {name}  /  GET /__state  (writes received by the mock are recorded in memory).
import http from 'node:http';

const PORT = Number(process.argv[2] ?? 31061);
const IMGS = ['/milieu.jpg', '/gauche.jpg', '/droite.jpg', '/furtive-1.jpg', '/oneshw_1.jpg', '/IMG_8028.jpg'];
const CAT = (id, name, pos, def = false) => ({ id, name, slug: name.toLowerCase(), position: pos, is_default: def, portfolio_order: 'manual', created_at: '2026-01-01T00:00:00Z' });
const CATS = [CAT('c1000000-0000-4000-8000-000000000001', 'EVENTS', 0, true), CAT('c2000000-0000-4000-8000-000000000002', 'PORTRAITS', 1), CAT('c3000000-0000-4000-8000-000000000003', 'MARIAGES', 2), CAT('c4000000-0000-4000-8000-000000000004', 'LIVE', 3)];

let n = 0;
function album(cat, i, extra = {}) {
  n++;
  const id = `a${String(n).padStart(7, '0')}-0000-4000-8000-000000000000`;
  return { id, title: `Album ${cat?.name ?? 'X'} ${i}`, slug: `album-${n}`, year: '2025', category_id: cat?.id ?? null, description: null, location: null,
    cover_url: IMGS[n % IMGS.length], background_url: null, is_public: true, access_key: null, sort_order: n, created_at: new Date(Date.UTC(2026, 0, 1 + n * 3, 10)).toISOString(), updated_at: '2026-01-01T00:00:00Z', ...extra };
}
function build(name) {
  n = 0;
  const [ev, po, ma, li] = CATS;
  switch (name) {
    case 'two': return { categories: [ev, po], albums: [...Array.from({ length: 12 }, (_, i) => album(ev, i + 1)), ...Array.from({ length: 7 }, (_, i) => album(po, i + 1))] };
    case 'four': return { categories: CATS, albums: [...Array.from({ length: 9 }, (_, i) => album(ev, i + 1)), ...Array.from({ length: 6 }, (_, i) => album(po, i + 1)), ...Array.from({ length: 5 }, (_, i) => album(ma, i + 1)), album(li, 1)] };
    // category MARIAGES exists but has no album: no wheel for it (ALB-01)
    case 'emptycat': return { categories: [ev, po, ma], albums: [...Array.from({ length: 5 }, (_, i) => album(ev, i + 1)), ...Array.from({ length: 4 }, (_, i) => album(po, i + 1))] };
    // albums without category (null / unknown id) fall back to EVENTS
    case 'nocat': return { categories: [ev, po], albums: [album(null, 1), album({ id: 'deadbeef-0000-4000-8000-000000000000', name: 'GHOST' }, 2), album(po, 3)] };
    case 'empty': return { categories: [ev, po], albums: [] };
    case 'private': return { categories: [ev], albums: [album(ev, 1), album(ev, 2, { is_public: false, access_key: 'k' }), album(ev, 3)] };
    default: return { categories: [ev, po], albums: [] };
  }
}

let scenario = 'two';
let db = build(scenario);
let failAlbums = false;
let failWrites = false;
const writes = [];

function embed(row) {
  return { ...row, category: db.categories.find((c) => c.id === row.category_id) ?? null };
}
function applyFilters(rows, q) {
  let out = rows;
  for (const [k, v] of q.entries()) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    const m = /^eq\.(.*)$/.exec(v);
    if (m) out = out.filter((r) => String(r[k]) === m[1]);
    const inm = /^in\.\((.*)\)$/.exec(v);
    if (inm) { const set = new Set(inm[1].split(',').map((x) => x.replace(/^"|"$/g, ''))); out = out.filter((r) => set.has(String(r[k]))); }
  }
  const order = q.get('order');
  if (order) {
    const keys = order.split(',').map((o) => { const [c, d = 'asc'] = o.split('.'); return [c, d === 'desc' ? -1 : 1]; });
    out = [...out].sort((a, b) => { for (const [c, d] of keys) { if (a[c] < b[c]) return -1 * d; if (a[c] > b[c]) return 1 * d; } return 0; });
  }
  const lim = q.get('limit'); if (lim) out = out.slice(0, Number(lim));
  return out;
}
const readBody = (req) => new Promise((res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => res(b ? JSON.parse(b) : null)); });
const json = (res, code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(body)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;
  if (p === '/__scenario') { const b = await readBody(req); scenario = b.name; failAlbums = !!b.failAlbums; failWrites = !!b.failWrites; db = build(scenario); writes.length = 0; return json(res, 200, { scenario, failAlbums }); }
  if (p === '/__state') return json(res, 200, { scenario, albums: db.albums, writes });
  if (p === '/auth/v1/user') return json(res, 200, { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' });
  const m = /^\/rest\/v1\/(\w+)$/.exec(p);
  if (!m) return json(res, 404, { message: 'mock: not found' });
  const table = m[1];
  const rows = table === 'albums' ? db.albums : table === 'categories' ? db.categories : null;
  if (!rows) return json(res, 200, []);
  const single = /pgrst\.object/.test(req.headers.accept ?? '');
  const reply = (list) => {
    if (single) return list.length === 1 ? json(res, 200, list[0]) : json(res, 406, { code: 'PGRST116', details: `The result contains ${list.length} rows`, hint: null, message: 'Cannot coerce' });
    return json(res, 200, list);
  };
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (table === 'albums' && failAlbums) return json(res, 500, { code: 'XX000', message: 'mock: simulated Supabase failure', details: null, hint: null });
    let list = applyFilters(rows, url.searchParams);
    if (table === 'albums') list = list.map(embed);
    return reply(list);
  }
  if (req.method === 'POST') {
    const body = await readBody(req);
    const row = table === 'albums' ? { id: `n${Date.now()}-0000-4000-8000-000000000000`, sort_order: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...body } : body;
    rows.push(row); writes.push({ op: 'insert', table, body });
    return reply([row]);
  }
  if (req.method === 'PATCH') {
    if (table === 'albums' && failWrites) return json(res, 500, { code: 'XX000', message: 'mock: simulated write failure', details: null, hint: null });
    const body = await readBody(req);
    const hit = applyFilters(rows, url.searchParams);
    for (const r of hit) Object.assign(r, body);
    writes.push({ op: 'update', table, filter: Object.fromEntries(url.searchParams), body });
    return reply(hit);
  }
  if (req.method === 'DELETE') { writes.push({ op: 'delete', table }); return json(res, 204, {}); }
  return json(res, 405, {});
}).listen(PORT, '127.0.0.1', () => console.log(`mock supabase on ${PORT}`));
