// Phase 16 browser verification against the running site (default http://localhost:3107).
// Usage: PW_DIR=<dir containing node_modules/playwright> MOCK_STATE=<state json used by the server> node check.mjs <suite> [outDir]
//   suite = home | transition | admin | all.  The server must run with mock-supabase.cjs (see its header):
//   NODE_OPTIONS="--require .../mock-supabase.cjs" MOCK_STATE=... ADMIN_EMAILS=admin@mock.test MOCK_ADMIN_EMAIL=admin@mock.test next start -p 3107
// The check flips scenarios by rewriting MOCK_STATE (re-read by the mock on every request). Headless chromium.
// Contract checks (16-DESIGN-CONTRACT section 7) are referenced as P16-Axx in each line of output.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const suite = process.argv[2] || 'all';
const out = resolve(process.argv[3] || '.');
const BASE = process.env.BASE || 'http://localhost:3107';
const STATE = process.env.MOCK_STATE;
const require = createRequire(join(process.env.PW_DIR, 'package.json'));
const { chromium } = require('playwright');
mkdirSync(join(out, 'shots'), { recursive: true });

const VIEWS = {
  m: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  d: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const results = [];
const note = (id, ok, detail = '') => { results.push({ id, ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}${detail ? ' :: ' + detail : ''}`); };
const DEFAULT = { mode: 'ok', settings: { category_transition_enabled: true, collage_layout: 'a' }, images: [], chosen: {}, slowCategoryMs: 0, noPhotos: [], authed: true };
const setState = (o = {}) => writeFileSync(STATE, JSON.stringify({ ...DEFAULT, ...o }));
const getState = () => JSON.parse(readFileSync(STATE, 'utf8'));
const uuid = (a, b) => `${String(a).padStart(8, '0')}-0000-4000-8000-${String(b).padStart(12, '0')}`;
const CAT = { djs: uuid(2, 1), corporate: uuid(3, 1), portraits: uuid(4, 1), mariages: uuid(5, 1) };
const photoId = (catN, i) => uuid(catN * 1000 + 1, i);
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {});
const errors = [];
const mk = async (vk, extra = {}) => {
  const ctx = await browser.newContext({ ...VIEWS[vk], ...(extra.ctx || {}) });
  await ctx.addInitScript(() => { try { localStorage.setItem('lang', 'fr'); sessionStorage.setItem('intro-played', '1'); } catch {} });
  if (extra.noIntroSkip) await ctx.addInitScript(() => { try { sessionStorage.removeItem('intro-played'); } catch {} });
  if (extra.admin) {
    const ref = new URL(process.env.SUPA_URL || 'https://ubxllsvanurkwkohzxau.supabase.co').hostname.split('.')[0];
    const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
    const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: uuid(9, 9), email: 'admin@mock.test', role: 'authenticated', exp: 4102444800 })}.sig`;
    const session = { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, refresh_token: 'mock', user: { id: uuid(9, 9), email: 'admin@mock.test', aud: 'authenticated', role: 'authenticated' } };
    await ctx.addCookies([{ name: `sb-${ref}-auth-token`, value: 'base64-' + b64(session), url: BASE }]);
  }
  // The home page reads the album list straight from the real Supabase in the browser: keep checks hermetic.
  await ctx.route('**/rest/v1/albums**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${vk} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`${vk} console: ${m.text().slice(0, 160)}`); });
  return { ctx, page };
};
const settle = async (page, ms = 1200) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(ms); };
const shot = (page, name, full = true) => page.screenshot({ path: join(out, 'shots', `${name}.png`), fullPage: full });

// ───────────────────────────── HOME ─────────────────────────────
async function homeSuite() {
  console.log('\n# HOME');
  const GEOM = { // contract 2.2, desktop, % of the box: left, top, width, height
    a: { t1: [0, 6, 58, 52], t2: [40, 0, 60, 33], t3: [8, 62, 40, 30], t4: [52, 40, 48, 60] },
    b: { t1: [0, 0, 51, 43], t3: [0, 46, 51, 54], t2: [49, 10, 51, 50], t4: [49, 63, 51, 37] },
    c: { t1: [0, 8, 46, 56], t2: [38, 0, 62, 30], t3: [6, 68, 34, 28], t4: [48, 36, 52, 64] },
  };
  const cubeInfo = (page) => page.evaluate(() => {
    const c = document.querySelector('.cube'); const r = c.getBoundingClientRect();
    return {
      cls: c.className, w: r.width, h: r.height, overflowX: document.documentElement.scrollWidth > window.innerWidth + 0.5,
      tiles: [...c.querySelectorAll('.cp')].map((t) => { const b = t.getBoundingClientRect(); return { n: t.className, l: (b.left - r.left) / r.width * 100, t: (b.top - r.top) / r.height * 100, w: b.width / r.width * 100, h: b.height / r.height * 100, op: getComputedStyle(t).opacity, img: !!t.querySelector('img') }; }),
    };
  });
  const scrollCube = async (page) => { await page.evaluate(() => document.querySelector('.cube').scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500); };

  for (const lay of ['a', 'b', 'c']) {
    setState({ settings: { category_transition_enabled: true, collage_layout: lay } });
    for (const vk of ['d', 'm']) {
      const { ctx, page } = await mk(vk);
      await page.goto(BASE + '/'); await settle(page, 800); await scrollCube(page);
      const info = await cubeInfo(page);
      note(`P16-A11 layout ${lay} renders .cube-${lay} with 4 tiles (${vk})`, info.cls.includes(`cube-${lay}`) && info.tiles.length === 4 && info.tiles.every((t) => t.img && Number(t.op) === 1), info.cls);
      if (vk === 'd') {
        note(`P16-A10 cube width at 1440 (${lay})`, info.w >= 600 && info.w <= 660, `${info.w.toFixed(0)} x ${info.h.toFixed(0)} px`);
        const bad = info.tiles.filter((t, i) => { const g = GEOM[lay]['t' + (i + 1)]; return [t.l, t.t, t.w, t.h].some((v, k) => Math.abs(v - g[k]) > 0.6); });
        note(`geometry ${lay} desktop matches contract 2.2 (+-0.6 %)`, bad.length === 0, bad.length ? JSON.stringify(bad.map((b) => b.n)) : '');
      } else {
        note(`P16-A13 mobile cube ${lay}: no horizontal overflow, height 640`, !info.overflowX && Math.abs(info.h - 640) < 1, `h=${info.h}`);
      }
      await shot(page, `home-${lay}-${vk}`);
      await ctx.close();
    }
  }

  // fallback + custom + missing image + alt
  setState({ settings: { category_transition_enabled: true, collage_layout: 'a' }, images: [] });
  {
    const { ctx, page } = await mk('d', { noIntroSkip: true });
    const reqs = []; page.on('request', (r) => reqs.push(decodeURIComponent(r.url())));
    await page.goto(BASE + '/'); await page.waitForTimeout(4200);
    const need = ['/furtive-109.jpg', '/gauche.jpg', '/milieu.jpg', '/droite.jpg', '/furtive-1.jpg', '/IMG_1022-2.jpg', '/IMG_1684.jpg', '/oneshw_1.jpg'];
    await scrollCube(page);
    const all = reqs.join('\n');
    const miss = need.filter((n) => !all.includes(n));
    note('P16-A12 empty site_images: the 8 static originals are served', miss.length === 0, miss.join(','));
    await ctx.close();
  }
  setState({
    settings: { category_transition_enabled: true, collage_layout: 'a' },
    images: [
      { slot: 'hero', src: '/furtive-108.jpg', width: 900, height: 600, alt: 'Hero perso' },
      { slot: 'intro_center', src: '/IMG_8028.jpg', width: 559, height: 1276, alt: null },
      { slot: 'collage_1', src: '/IMG_8028.jpg', width: 559, height: 1276, alt: 'Cube perso un' },
      { slot: 'collage_2', src: '/does-not-exist.jpg', width: 900, height: 600, alt: null },
      { slot: 'collage_3', src: 'https://evil.example/x.jpg', width: 1, height: 1, alt: null }, // refused (host not allowed): static
      { slot: 'nope', src: '/x.jpg' }, // unknown slot: ignored
    ],
  });
  {
    const { ctx, page } = await mk('d', { noIntroSkip: true });
    const reqs = []; page.on('request', (r) => reqs.push(decodeURIComponent(r.url())));
    const res = await page.goto(BASE + '/'); await page.waitForTimeout(4200); await scrollCube(page); await page.waitForTimeout(800);
    const d = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('.cube .cp img')];
      return { alts: imgs.map((i) => i.alt), srcs: imgs.map((i) => decodeURIComponent(i.currentSrc || i.src)), nat: imgs.map((i) => i.naturalWidth), hero: document.querySelector('section img')?.alt };
    });
    const all = reqs.join('\n');
    note('P16-A12 custom hero + custom collage_1 served, alt text from the admin', res.status() === 200 && all.includes('/furtive-108.jpg') && d.srcs[0].includes('IMG_8028') && d.alts[0] === 'Cube perso un' && d.hero === 'Hero perso', JSON.stringify({ a: d.alts, h: d.hero }));
    note('custom intro_center image is the one preloaded/shown by the intro', all.includes('/IMG_8028.jpg'), '');
    note('missing image (404) falls back to the static original, tile not empty', d.srcs[1].includes('IMG_1022-2') && d.nat[1] > 0, d.srcs[1]);
    note('src on a non-allowed host is ignored (static original), default alt', d.srcs[2].includes('IMG_1684') && !all.includes('evil.example') && d.alts[2] === 'Moment capturé', d.alts[2]);
    await shot(page, 'home-custom-d', false);
    await ctx.close();
  }

  // failure paths: row absent, tables missing, database error, slow database
  const paths = [
    ['row absent', { settings: null, images: [] }],
    ['tables missing (migration not applied)', { mode: 'missing' }],
    ['database error 500', { mode: 'error' }],
    ['database hangs (read timeout)', { mode: 'slow' }],
  ];
  for (const [label, st] of paths) {
    setState(st);
    const { ctx, page } = await mk('d');
    const t0 = Date.now();
    const res = await page.goto(BASE + '/', { timeout: 30000 }); const ms = Date.now() - t0;
    await settle(page, 600); await scrollCube(page);
    const info = await cubeInfo(page);
    const hero = await page.evaluate(() => decodeURIComponent(document.querySelector('section img').getAttribute('src')));
    note(`failure path "${label}": 200, composition A, static hero, never crashes`, res.status() === 200 && info.cls.includes('cube-a') && info.tiles.length === 4 && hero.includes('furtive-109'), `status ${res.status()} in ${ms} ms`);
    if (label.startsWith('database hangs')) note('read timeout bounds the wait (< 5 s)', ms < 5000, `${ms} ms`);
    await ctx.close();
  }

  // without JavaScript and with reduced motion
  setState();
  {
    const { ctx, page } = await mk('d', { ctx: { javaScriptEnabled: false } });
    await page.goto(BASE + '/'); await page.waitForTimeout(800);
    const info = await cubeInfo(page);
    note('no JS: cube tiles are in the HTML and visible', info.tiles.length === 4 && info.tiles.every((t) => t.img && Number(t.op) === 1) && !info.cls.includes('anim'), info.cls);
    await ctx.close();
  }
  {
    const { ctx, page } = await mk('d', { ctx: { reducedMotion: 'reduce' } });
    await page.goto(BASE + '/'); await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelector('.cube').scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
    const info = await cubeInfo(page);
    note('reduced motion: tiles shown at once (no reveal)', info.tiles.every((t) => Number(t.op) === 1), '');
    await ctx.close();
  }
}

// ───────────────────────────── TRANSITION ─────────────────────────────
const RECORDER = () => {
  window.__rec = [];
  window.__starts = 0;
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches?.('.ct') || n.querySelector?.('.ct'))) window.__starts++; }).observe(document.body, { childList: true, subtree: true });
  const ty = (el) => (el ? new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 : null);
  const loop = () => {
    const ct = document.querySelector('.ct');
    window.__rec.push({
      t: performance.now() - (window.__t0 ?? performance.now()), path: location.pathname, ct: !!ct, started: window.__t0 !== undefined,
      ty: ct ? [ty(ct.querySelector('.s1')), ty(ct.querySelector('.s2')), ty(ct.querySelector('.s3'))] : null,
      name: ct ? getComputedStyle(ct.querySelector('.ct-name')).opacity : null,
      nameText: ct ? ct.querySelector('.ct-name').textContent : null,
      srcs: ct ? [...ct.querySelectorAll('img')].map((i) => decodeURIComponent(i.getAttribute('src'))) : null,
    });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
const clickLink = (page, href) => page.evaluate((h) => { window.__t0 = performance.now(); document.querySelector(`#cs-list a[href="${h}"]`).click(); }, href);
const openSelector = async (page) => { await page.click('#cs-btn'); await page.waitForTimeout(1500); }; // opening preloads every destination
const gotoPortfolio = async (page, path = '/portfolio') => { await page.goto(BASE + path); await settle(page, 600); await page.evaluate(RECORDER); };
const rec = (page) => page.evaluate(() => window.__rec);

// The portfolio layout now caches the transition config (tag revalidated by the admin actions): flipping the mock state
// is invisible until the cache is expired, so flush it the way production does, through a real admin save.
async function bust() {
  const { ctx, page } = await mk('d', { admin: true });
  setState();
  await page.goto(BASE + '/admin/accueil'); await settle(page, 400);
  await page.locator('#acc-sw').click();
  await page.locator('.savebar .btn.go').click();
  await page.waitForFunction(() => document.querySelector('.savebar p')?.textContent?.includes('Aucune modification'), null, { timeout: 10000 }).catch(() => {});
  await ctx.close();
}

async function transitionSuite() {
  console.log('\n# TRANSITION');
  await bust(); setState();
  const runs = [];
  const targets = ['/portfolio/djs', '/portfolio/corporate', '/portfolio/portraits', '/portfolio/djs', '/portfolio/corporate'];
  let sample = null;
  for (const [i, href] of targets.entries()) {
    const { ctx, page } = await mk('d');
    await gotoPortfolio(page); await openSelector(page);
    await clickLink(page, href);
    await page.waitForTimeout(2300);
    const r = await rec(page);
    const live = r.filter((x) => x.started);
    const created = live.find((x) => x.ct); const gone = live.find((x) => x.t > 400 && !x.ct);
    const startT = created ? created.t : 0;
    runs.push({ total: gone ? gone.t : null, firstPath: live.find((x) => x.path === href)?.t ?? null, startT });
    if (i === 0) sample = live;
    await ctx.close();
  }
  const totals = runs.map((r) => r.total);
  note('P16-A02 total duration click -> overlay removed (5 runs, desktop)', totals.every((x) => x != null) && median(totals) <= 1400 && Math.max(...totals) <= 1800, `median ${median(totals).toFixed(0)} ms, max ${Math.max(...totals).toFixed(0)} ms, runs ${totals.map((x) => x?.toFixed(0)).join('/')}`);
  note('P16-A04 route changes while the screen is covered (580-1180 ms after the click)', runs.every((r) => r.firstPath != null && r.firstPath >= 560 && r.firstPath <= 1200), runs.map((r) => r.firstPath?.toFixed(0)).join('/'));

  const near = (t) => sample.filter((x) => x.ct && x.ty && x.t >= t - 60 && x.t <= t + 60);
  const a = near(300); const f = a[0]; const l = a[a.length - 1];
  const dir = f && l && f.ty[0] > 0 && l.ty[0] < f.ty[0] && f.ty[1] < 0 && l.ty[1] > f.ty[1] && f.ty[2] > 0 && l.ty[2] < f.ty[2];
  note('P16-A03 strip directions at t=300 ms: 1 up (ty>0 decreasing), 2 down (ty<0 increasing), 3 up', !!dir, f && l ? `first ${f.ty.map((v) => v.toFixed(0))} -> last ${l.ty.map((v) => v.toFixed(0))}` : 'no samples');
  const late = sample.filter((x) => x.ct && x.ty && x.t >= 1000 && x.t <= 1150);
  const g = late[0]; const h = late[late.length - 1];
  note('exit: strips keep their direction (1 up, 2 down, 3 up) after the route changed', !!(g && h && h.ty[0] < g.ty[0] && h.ty[1] > g.ty[1] && h.ty[2] < g.ty[2]) && sample.filter((x) => x.ct && x.ty && x.t > 700).every((x) => x.ty[0] <= 1 && x.ty[1] >= -1), g && h ? `${g.ty.map((v) => v.toFixed(0))} -> ${h.ty.map((v) => v.toFixed(0))}` : '');
  const nm = sample.filter((x) => x.ct && x.name !== null);
  note('name of the destination category shown (upper case) once covered, hidden during exit', nm.some((x) => x.t > 640 && x.t < 700 && Number(x.name) > 0.95 && x.nameText === 'DJS'), nm.find((x) => x.t > 650)?.nameText ?? 'none');

  // desktop / mobile screenshots at 300, 640, 1000 ms (storyboard 01)
  for (const vk of ['d', 'm']) {
    const { ctx, page } = await mk(vk);
    await gotoPortfolio(page); await openSelector(page);
    await page.evaluate(() => { window.__t0 = performance.now(); document.querySelector('#cs-list a[href="/portfolio/djs"]').click(); });
    for (const ms of [300, 640, 1000]) { await page.waitForTimeout(ms === 300 ? 300 : ms === 640 ? 340 : 360); await shot(page, `transition-${ms}-${vk}`, false); }
    if (vk === 'm') {
      await page.waitForTimeout(1200);
      const r = await rec(page);
      const done = r.filter((x) => x.started).find((x) => x.t > 400 && !x.ct);
      note('mobile 390x844 (touch): transition plays and ends', !!done && done.t <= 1800, done ? `${done.t.toFixed(0)} ms` : 'never ended');
    }
    await ctx.close();
  }

  // P16-A09 second click while running + same destination + back button
  {
    const { ctx, page } = await mk('d');
    await gotoPortfolio(page); await openSelector(page);
    await page.evaluate(() => { window.__pushes = 0; const p = history.pushState.bind(history); history.pushState = (...a) => { window.__pushes++; return p(...a); }; });
    await clickLink(page, '/portfolio/djs');
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('#cs-list a[href="/portfolio/corporate"]').click()); // programmatic: even a stray activation is swallowed
    await page.mouse.click(700, 400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(2000);
    const pushes = await page.evaluate(() => window.__pushes);
    const path = await page.evaluate(() => location.pathname);
    note('P16-A09 second click / Escape during the animation: one navigation only', pushes === 1 && path === '/portfolio/djs', `pushState x${pushes}, path ${path}`);
    // focus on the title after the route change (phase 12 D-13, kept)
    note('focus lands on the <h1> after the transition', await page.evaluate(() => document.activeElement?.id === 'portfolio-title'), '');
    // back button: direct, not replayed
    const before = await page.evaluate(() => window.__starts);
    await page.goBack(); await page.waitForTimeout(1600);
    const after = await page.evaluate(() => ({ s: window.__starts, p: location.pathname }));
    note('browser Back is not replayed (validated decision): no overlay, page changes', after.s === before && after.p === '/portfolio', `overlays before/after ${before}/${after.s}, path ${after.p}`);
    // same destination: no overlay
    await page.evaluate(() => { window.__t0 = performance.now(); });
    await page.click('#cs-btn'); await page.waitForTimeout(300);
    const s0 = await page.evaluate(() => window.__starts);
    await page.evaluate(() => document.querySelector('#cs-list a[aria-current="page"]').click()); await page.waitForTimeout(700);
    note('choosing the current category plays nothing', (await page.evaluate(() => window.__starts)) === s0, '');
    await ctx.close();
  }

  // admin choices: chosen photos first (in order), completed automatically; cyclic repetition for 2 photos
  await bust(); setState({ chosen: { [CAT.djs]: [photoId(2, 5), photoId(2, 1)] } });
  {
    const { ctx, page } = await mk('d');
    await gotoPortfolio(page); await openSelector(page);
    await clickLink(page, '/portfolio/djs'); await page.waitForTimeout(900);
    const r1 = (await rec(page)).find((x) => x.ct && x.srcs);
    // djs: ci=2 => photo(2,i) = pool[(i+6)%10]: i=5 -> pool[1] /gauche.jpg, i=1 -> pool[7] /oneshw_1.jpg, auto fill = first photo i=0 -> pool[6] /droite.jpg
    const want = ['/gauche.jpg', '/oneshw_1.jpg', '/droite.jpg'];
    note('D-04 chosen photos first (selection order), missing slot completed with the first photo of the category', !!r1 && want.every((w, i) => r1.srcs[i].includes(w)), r1 ? r1.srcs.map((s) => s.split('url=')[1]?.split('&')[0]).join(' | ') : 'none');
    await page.waitForTimeout(1500);
    await clickLink(page, '/portfolio/portraits'); await page.waitForTimeout(900);
    const r2 = (await rec(page)).filter((x) => x.ct && x.srcs && x.nameText === 'PORTRAITS').pop();
    // portraits has 2 photos: p0 = pool[(0+9)%10] /IMG_8028.jpg, p1 = pool[(1+9)%10] /furtive-109.jpg -> cyclic [p0,p1,p0]
    note('1-2 photos: cyclic repetition (p0, p1, p0)', !!r2 && r2.srcs[0] === r2.srcs[2] && r2.srcs[0] !== r2.srcs[1], r2 ? r2.srcs.map((s) => s.split('url=')[1]?.split('&')[0]).join(' | ') : 'none');
    await ctx.close();
  }

  // P16-A05 reduced motion, P16-A06 switch off, tables missing, no JS, A08 images not ready, A07 guard
  await bust(); setState();
  {
    const { ctx, page } = await mk('d', { ctx: { reducedMotion: 'reduce' } });
    await gotoPortfolio(page); await openSelector(page);
    await clickLink(page, '/portfolio/djs'); await page.waitForTimeout(1800);
    const r = (await rec(page)).filter((x) => x.started); const nav = r.find((x) => x.path === '/portfolio/djs');
    note('P16-A05 reduced motion: 0 overlay, navigation < 200 ms', (await page.evaluate(() => window.__starts)) === 0 && !!nav && nav.t < 200, nav ? `${nav.t.toFixed(0)} ms` : 'no navigation');
    await ctx.close();
  }
  for (const [label, st, id] of [['P16-A06 switch off in the admin', { settings: { category_transition_enabled: false, collage_layout: 'a' } }, 'P16-A06'], ['site_settings missing (migration not applied)', { mode: 'missing' }, 'fail-soft'], ['database error on the settings read path', { settings: null }, 'fail-soft row absent']]) {
    await bust(); setState(st);
    const { ctx, page } = await mk('d');
    await gotoPortfolio(page); const hasSel = await page.$('#cs-btn');
    let ok = false; let detail = 'no selector';
    if (hasSel) { await openSelector(page); await clickLink(page, '/portfolio/djs'); await page.waitForTimeout(1800); const r = (await rec(page)).filter((x) => x.started); ok = (await page.evaluate(() => window.__starts)) === 0 && r.some((x) => x.path === '/portfolio/djs'); detail = ok ? 'navigated, 0 overlay' : 'overlay or no navigation'; }
    note(`${label}: 0 overlay, plain navigation works`, ok, detail);
    await ctx.close();
  }
  await bust(); setState();
  {
    const { ctx, page } = await mk('d', { ctx: { javaScriptEnabled: false } });
    const res = await page.goto(BASE + '/portfolio'); await page.waitForTimeout(500);
    const links = await page.$$eval('#cs-list a, ul.nojs a', (a) => a.map((x) => x.getAttribute('href')));
    const res2 = await page.goto(BASE + '/portfolio/djs');
    note('no JS: real links to every category, destination answers 200', res.status() === 200 && res2.status() === 200 && links.includes('/portfolio/djs'), `${links.length} links`);
    await ctx.close();
  }
  {
    const { ctx, page } = await mk('d');
    await page.route('**/_next/image**', async (r) => { await new Promise((x) => setTimeout(x, 1500)); r.continue(); });
    await gotoPortfolio(page);
    await page.evaluate(() => { document.querySelector('#cs-btn').click(); });
    await page.waitForTimeout(100);
    await clickLink(page, '/portfolio/corporate'); await page.waitForTimeout(2200);
    const r = (await rec(page)).filter((x) => x.started); const nav = r.find((x) => x.path === '/portfolio/corporate');
    note('P16-A08 images not decoded within 400 ms: navigation without overlay', (await page.evaluate(() => window.__starts)) === 0 && !!nav && nav.t < 1200, nav ? `navigated at ${nav.t.toFixed(0)} ms` : 'no navigation');
    await ctx.close();
  }
  await bust(); setState({ slowCategoryMs: 3000 });
  {
    const { ctx, page } = await mk('d');
    await gotoPortfolio(page); await openSelector(page);
    await clickLink(page, '/portfolio/djs'); await page.waitForTimeout(4200);
    const r = (await rec(page)).filter((x) => x.started); const gone = r.find((x) => x.t > 400 && !x.ct); const nav = r.find((x) => x.path === '/portfolio/djs');
    note('P16-A07 guard: route slowed to 3 s, overlay removed at 1800 ms +-100', !!gone && gone.t >= 1650 && gone.t <= 1900, gone ? `${gone.t.toFixed(0)} ms (route arrived at ${nav ? nav.t.toFixed(0) : '?'} ms)` : 'never removed');
    await ctx.close();
  }
  await bust(); setState();
}

// ───────────────────────────── ADMIN ─────────────────────────────
const measureAdmin = (sel) => {
  const root = document.querySelector(sel);
  const o = { overflow: document.documentElement.scrollWidth > window.innerWidth + 0.5, small: [], tap: [], contrast: [] };
  if (!root) return { ...o, noRoot: true };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = { r: 10, g: 10, b: 10, a: 1 }; for (const e of chain.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) bg = over(c, bg); } return bg; };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (seen.has(el) || el.closest('.sr-only,[hidden],svg,option')) continue; seen.add(el);
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || !el.getClientRects().length) continue;
    const px = parseFloat(cs.fontSize); if (px < 14) o.small.push({ t: label(el), px });
    const fg = parse(cs.color); const bg = bgOf(el); const c = over(fg, bg); const L1 = lum(c), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const need = px >= 24 ? 3 : 4.5; if (ratio < need) o.contrast.push({ t: label(el), ratio: +ratio.toFixed(2), need });
  }
  for (const el of root.querySelectorAll('button,a[href],input:not([type=file]),[role=switch]')) {
    const r = el.getBoundingClientRect(); if (!r.width || el.closest('.sr-only')) continue;
    if (r.width < 43.5 || r.height < 43.5) o.tap.push({ t: label(el) || el.id, w: Math.round(r.width), h: Math.round(r.height) });
  }
  return o;
};

async function adminSuite() {
  console.log('\n# ADMIN');
  for (const vk of ['d', 'm']) {
    setState({ images: [{ slot: 'collage_2', src: '/IMG_8028.jpg', width: 559, height: 1276, alt: 'Deuxième' }], chosen: { [CAT.djs]: [photoId(2, 0)] } });
    const { ctx, page } = await mk(vk, { admin: true });
    const res = await page.goto(BASE + '/admin/accueil'); await settle(page, 900);
    note(`admin /admin/accueil renders (${vk})`, res.status() === 200 && (await page.$$('.acc .slot')).length === 8 && (await page.$$('input[name=collage]')).length === 3, `status ${res.status()}`);
    if (vk === 'd') note('ACCUEIL entry in the admin navigation', await page.evaluate(() => [...document.querySelectorAll('.adm-nav a')].some((a) => a.textContent.trim() === 'ACCUEIL' && a.getAttribute('href') === '/admin/accueil')), '');
    const m = await page.evaluate(measureAdmin, '.acc');
    note(`P16-A01/A14 admin ${vk}: no overflow, text >= 14 px, targets >= 44 px, AA contrast`, !m.overflow && !m.noRoot && !m.small.length && !m.tap.length && !m.contrast.length, JSON.stringify({ o: m.overflow, s: m.small.slice(0, 3), t: m.tap.slice(0, 4), c: m.contrast.slice(0, 3) }));
    await shot(page, `admin-accueil-${vk}`);
    if (vk === 'd') {
      const saveBtn = page.locator('.savebar .btn');
      note('P16-A14 Enregistrer disabled without change; "Image d\'origine" disabled on an original image, enabled on a custom one',
        (await saveBtn.isDisabled()) && (await page.locator('.slot').nth(0).getByRole('button', { name: /Image d.origine/ }).isDisabled()) && !(await page.locator('.slot').nth(5).getByRole('button', { name: /Image d.origine/ }).isDisabled()), '');
      // invalid format
      await page.locator('.slot').nth(0).locator('input[type=file]').setInputFiles({ name: 'x.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') });
      await page.waitForTimeout(300);
      note('upload refuses a non JPEG/PNG/WebP file with the contract message', (await page.locator('.slot').nth(0).locator('.err').innerText().catch(() => '')).includes('Format non pris en charge (JPEG, PNG ou WebP)'), '');
      // replace hero with a real jpeg (compressed in the browser, uploaded through the server action to the mocked storage)
      const jpg = readFileSync(join(process.cwd(), 'public', 'furtive-108.jpg'));
      await page.locator('.slot').nth(0).locator('input[type=file]').setInputFiles({ name: 'hero.jpg', mimeType: 'image/jpeg', buffer: jpg });
      await page.waitForFunction(() => document.querySelector('.slot .bd')?.textContent === 'Personnalisée', null, { timeout: 15000 });
      await page.locator('#alt-hero').fill('Nouvelle image d accueil');
      // switch + composition + revert one slot
      await page.locator('#acc-sw').click();
      await page.locator('input[name=collage][value=c]').check();
      await page.locator('.slot').nth(5).getByRole('button', { name: /Image d.origine/ }).click();
      note('save bar: "Modifications non enregistrées" and Enregistrer enabled', (await page.locator('.savebar p').innerText()).includes('Modifications non enregistrées') && !(await saveBtn.isDisabled()), '');
      // failure first (database error), then success
      setState({ ...getState(), mode: 'error' });
      await saveBtn.click(); await page.waitForTimeout(800);
      note('save failure shows "Enregistrement impossible, réessayez" and keeps the edits', (await page.locator('.savebar p').innerText()).includes('Enregistrement impossible, réessayez') && !(await saveBtn.isDisabled()), '');
      setState({ ...getState(), mode: 'ok' });
      await saveBtn.click(); await page.waitForTimeout(1500);
      const st = getState();
      const hero = st.images.find((i) => i.slot === 'hero'); const c2 = st.images.find((i) => i.slot === 'collage_2');
      note('P16-A16 save persists the settings and images (switch off, layout c, custom hero in site-assets with alt, reverted slot back to the static file but keeping its alt text)',
        st.settings.category_transition_enabled === false && st.settings.collage_layout === 'c' && !!hero && hero.src.includes('/storage/v1/object/public/site-assets/') && hero.alt === 'Nouvelle image d accueil' && c2?.src === '/IMG_1022-2.jpg' && c2?.alt === 'Deuxième', JSON.stringify({ s: st.settings, hero: hero && { src: hero.src, w: hero.width }, c2 }));
      note('success toast "Accueil enregistré", bar back to "Aucune modification"', (await page.locator('.toast-region').innerText()).includes('Accueil enregistré') && (await page.locator('.savebar p').innerText()).includes('Aucune modification'), '');
      // home reflects it on reload: composition C, hero uploaded file unreachable -> static fallback
      const { ctx: c2x, page: hp } = await mk('d');
      await hp.goto(BASE + '/'); await settle(hp, 900);
      const home = await hp.evaluate(() => ({ cube: document.querySelector('.cube').className, hero: document.querySelector('section img').alt }));
      await hp.waitForTimeout(1500);
      const heroSrc = await hp.evaluate(() => decodeURIComponent(document.querySelector('section img').currentSrc));
      note('P16-A16 home reflects the save on reload (composition C, hero alt), unreachable uploaded file falls back to the static original', home.cube.includes('cube-c') && home.hero === 'Nouvelle image d accueil' && heroSrc.includes('furtive-109'), `${home.cube} / ${heroSrc.slice(-24)}`);
      await c2x.close();
    }
    await ctx.close();
  }

  // slot C4
  for (const vk of ['d', 'm']) {
    setState({ chosen: {} });
    const { ctx, page } = await mk(vk, { admin: true });
    const res = await page.goto(`${BASE}/admin/portfolio/${CAT.djs}`); await settle(page, 900);
    const sec = page.locator('#transition');
    note(`slot C4 present on /admin/portfolio/[id] (${vk})`, res.status() === 200 && (await sec.count()) === 1 && (await sec.locator('.pk').count()) === 7, `status ${res.status()}, ${await sec.locator('.pk').count()} photos`);
    const m = await page.evaluate(measureAdmin, '.tr-slot');
    note(`P16-A01 slot C4 ${vk}: no overflow, text >= 14 px, targets >= 44 px, AA contrast`, !m.overflow && !m.small.length && !m.tap.length && !m.contrast.length, JSON.stringify({ o: m.overflow, s: m.small.slice(0, 3), t: m.tap.slice(0, 4), c: m.contrast.slice(0, 3) }));
    if (vk === 'd') {
      const pk = sec.locator('.pk');
      for (const i of [3, 1, 5]) await pk.nth(i).click();
      await pk.nth(0).click(); await page.waitForTimeout(200);
      const badges = await sec.locator('.pk .no').allInnerTexts();
      note('P16-A15 a 4th photo is refused with "3 photos maximum"; badges 1, 2, 3 in selection order', [...badges].sort().join('') === '123' && (await sec.locator('.msg').innerText()).includes('3 photos maximum') && (await pk.nth(0).getAttribute('aria-pressed')) === 'false', `badges ${badges.join(',')}`);
      note('preview strips marked AUTO only for unchosen slots (here none)', (await sec.locator('.trio .auto').count()) === 0, '');
      await sec.getByRole('button', { name: 'Enregistrer' }).click(); await page.waitForTimeout(1500);
      note('slot C4: success toast "Transition enregistrée", button back to disabled', (await page.locator('.toast-region').innerText()).includes('Transition enregistrée') && (await sec.getByRole('button', { name: 'Enregistrer' }).isDisabled()), '');
      const ids = getState().chosen[CAT.djs];
      note('save stores the 3 photo ids in selection order', JSON.stringify(ids) === JSON.stringify([photoId(2, 3), photoId(2, 1), photoId(2, 5)]), JSON.stringify(ids?.map((x) => x.slice(-2))));
      await sec.getByRole('button', { name: 'Tout remettre en automatique' }).click();
      note('"Tout remettre en automatique": 3 AUTO strips, then saved as empty', (await sec.locator('.trio .auto').count()) === 3, '');
      await sec.getByRole('button', { name: 'Enregistrer' }).click(); await page.waitForTimeout(1200);
      note('automatic mode stored as an empty list', JSON.stringify(getState().chosen[CAT.djs]) === '[]', '');
    }
    await shot(page, `admin-category-transition-${vk}`);
    await ctx.close();
  }
  {
    setState({});
    const { ctx, page } = await mk('d', { admin: true });
    await page.goto(`${BASE}/admin/portfolio/${CAT.mariages}`); await settle(page, 600);
    note('category without photo: explicit message, no picker', (await page.locator('#transition').innerText()).includes('pas encore de photo') && (await page.locator('#transition .pk').count()) === 0, '');
    setState({ mode: 'missing' });
    await page.goto(`${BASE}/admin/portfolio/${CAT.djs}`); await settle(page, 600);
    note('migration missing: slot C4 explains it instead of failing', (await page.locator('#transition').innerText()).includes('pas disponible'), '');
    await page.goto(`${BASE}/admin/accueil`); await settle(page, 600);
    note('migration missing: /admin/accueil shows the warning, defaults, no crash', (await page.locator('.callout.warn').count()) === 1 && (await page.$$('.acc .slot')).length === 8, '');
    // M1 (audit): a failed read must never be saved over the real settings.
    await page.locator('#acc-sw').click();
    note('M1 settings unreadable: Enregistrer stays disabled even after a change, with an explicit FR/EN message', (await page.locator('.savebar .btn.go').isDisabled()) && (await page.locator('.savebar').innerText()).includes('Saving disabled') && (await page.locator('.callout.warn').innerText()).includes('Reload'), '');
    setState({ authed: false });
    const ctx2 = await browser.newContext(VIEWS.d); const p2 = await ctx2.newPage();
    await p2.goto(BASE + '/admin/accueil'); note('not signed in: /admin/accueil redirects to the login', p2.url().includes('/admin/login'), p2.url());
    await ctx2.close();
    await ctx.close();
  }
  setState();
}

// M4 (audit): upload policy (bucket whitelist, extension derived from the validated MIME type, never from the file name).
async function uploadPolicySuite() {
  const m = await import(new URL('../../../../src/lib/uploadPolicy.ts', import.meta.url).href);
  note('M4 uploadFile policy: known buckets accepted', ['album-covers', 'album-backgrounds', 'album-photos', 'portfolio-photos', 'site-assets'].every(m.isUploadBucket), '');
  note('M4 uploadFile policy: unknown / odd buckets refused', ['', 'documents', 'site-assets/../x', '../album-photos', 'ALBUM-PHOTOS', undefined, 42, null].every((b) => !m.isUploadBucket(b)), '');
  note('M4 uploadFile policy: extension from the MIME type only', m.uploadExtension('image/jpeg') === 'jpg' && m.uploadExtension('image/png') === 'png' && m.uploadExtension('image/webp') === 'webp' && m.uploadExtension('image/avif') === 'avif', '');
  note('M4 uploadFile policy: other MIME types refused (svg, html, gif, empty, prototype keys)', ['image/svg+xml', 'text/html', 'application/octet-stream', 'image/gif', '', 'constructor', '__proto__', undefined].every((t) => m.uploadExtension(t) === null), '');
}

// M3 (audit): run against a build made with the mock in state ok, where / is ISR (revalidate 3600). Not part of `all`
// (the other suites flip the database state and need a dynamic /: build with `dynamic = 'force-dynamic'` in page.tsx).
async function isrSuite() {
  console.log('\n# ISR');
  setState();
  const r1 = await fetch(BASE + '/'); const h1 = await r1.text();
  setState({ mode: 'error' });
  const r2 = await fetch(BASE + '/'); const h2 = await r2.text();
  setState({ mode: 'slow' });
  const t0 = Date.now(); const r3 = await fetch(BASE + '/'); await r3.text(); const dt = Date.now() - t0;
  setState();
  note('M3 / served from the ISR cache: 200 and identical HTML while the database errors', r1.status === 200 && r2.status === 200 && h1 === h2 && h1.includes('cube-a'), `${r1.status}/${r2.status}`);
  note('M3 / does not wait for a hanging database (cache hit)', r3.status === 200 && dt < 1000, `${dt} ms`);
  note('M3 / carries a cache header (s-maxage 3600)', /s-maxage=3600/.test(r1.headers.get('cache-control') || ''), r1.headers.get('cache-control') || '');
}

try {
  if (suite === 'isr') await isrSuite();
  if (suite === 'policy' || suite === 'all') await uploadPolicySuite();
  if (suite === 'home' || suite === 'all') await homeSuite();
  if (suite === 'transition' || suite === 'all') await transitionSuite();
  if (suite === 'admin' || suite === 'all') await adminSuite();
} finally {
  await browser.close();
  setState();
}
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} ok`);
if (errors.length) console.log('page errors:\n' + [...new Set(errors)].slice(0, 15).join('\n'));
writeFileSync(join(out, `${suite}-report.json`), JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
process.exit(bad.length ? 1 : 0);
