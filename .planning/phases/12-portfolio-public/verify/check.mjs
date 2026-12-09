// Phase 12 browser verification against the running site (default http://localhost:3105).
// Usage: PW_DIR=<dir containing node_modules/playwright> node check.mjs <scenario> [outDir]
//   scenario = normal | single | none | error | nojs   (the server must run with the matching MOCK_SCENARIO,
//   see mock-supabase.cjs; nojs uses the normal fixture). Writes PNGs to <outDir>/shots and <scenario>-report.json.
// Measured per screen (scoped to the new .ph chrome; Navbar/Footer belong to phase 14): horizontal overflow,
// text >= 14px, tap targets >= 44px, WCAG AA contrast. Then behavioural checks (keyboard, focus, live region,
// reduced motion, persistence of the layout, widths 560..1100, lightbox).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const scenario = process.argv[2] || 'normal';
const out = resolve(process.argv[3] || '.');
const BASE = process.env.BASE || 'http://localhost:3105';
const require = createRequire(join(process.env.PW_DIR, 'package.json'));
const { chromium } = require('playwright');
mkdirSync(join(out, 'shots'), { recursive: true });

const VIEWS = {
  m: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  d: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const results = [];
const note = (id, ok, detail = '') => { results.push({ id, ok, detail }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}${detail ? ' :: ' + detail : ''}`); };

const measure = () => {
  const root = document.querySelector('.ph');
  const o = { overflow: document.documentElement.scrollWidth > window.innerWidth + 0.5, small: [], tap: [], contrast: [] };
  if (!root) return { ...o, noRoot: true };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = { r: 8, g: 8, b: 8, a: 1 }; for (const e of chain.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) bg = over(c, bg); } return bg; };
  const opacityOf = (el) => { let v = 1; for (let e = el; e; e = e.parentElement) v *= parseFloat(getComputedStyle(e).opacity); return v; };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (seen.has(el) || el.closest('.sr,[hidden],svg,noscript')) continue; seen.add(el);
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || !el.getClientRects().length) continue;
    const px = parseFloat(cs.fontSize); if (px < 14) o.small.push({ t: label(el), px });
    const fg = parse(cs.color); fg.a *= opacityOf(el);
    const bg = bgOf(el); const c = over(fg, bg); const L1 = lum(c), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const large = px >= 24 || (px >= 18.66 && parseInt(cs.fontWeight) >= 700); const need = large ? 3 : 4.5;
    if (ratio < need) o.contrast.push({ t: label(el), ratio: +ratio.toFixed(2), need });
  }
  for (const el of root.querySelectorAll('a[href],button')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue; if (getComputedStyle(el).visibility === 'hidden') continue;
    if (r.width < 43.5 || r.height < 43.5) o.tap.push({ t: label(el), w: Math.round(r.width), h: Math.round(r.height) });
  }
  return o;
};

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  // walk the page so lazy images load and the scroll reveal has fired for every tile, then back to top
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(1900); // reveal (<= 0.7s + 180ms) and chevron nudge (0.9s + 0.6s) are over
}

async function shoot(page, name, { lang, vk, measureToo = true }) {
  await settle(page);
  await page.screenshot({ path: join(out, 'shots', `${name}-${lang}-${vk}.png`), fullPage: true });
  if (!measureToo) return;
  const m = await page.evaluate(measure);
  const fail = m.overflow || m.noRoot || m.small.length || m.tap.length || m.contrast.length;
  note(`measure ${name}-${lang}-${vk}`, !fail, fail ? JSON.stringify({ o: m.overflow, root: !m.noRoot, s: m.small.slice(0, 3), t: m.tap.slice(0, 3), c: m.contrast.slice(0, 3) }) : '');
}

const browser = await chromium.launch(process.env.PW_EXE ? { executablePath: process.env.PW_EXE } : {}); // headless chromium (PW_EXE: path of the installed headless shell if the package build differs)
const errors = [];
const mk = async (vk, extra = {}) => {
  const lang = extra.lang || 'fr';
  const ctx = await browser.newContext({ ...VIEWS[vk], ...extra.ctx });
  await ctx.addInitScript((l) => { try { localStorage.setItem('lang', l); } catch {} }, lang);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${lang}-${vk} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${lang}-${vk} console: ${m.text().slice(0, 200)}`); });
  return { ctx, page };
};
const go = async (page, path) => { const r = await page.goto(BASE + path, { waitUntil: 'networkidle' }); return r; };

if (scenario === 'normal') {
  for (const lang of ['fr', 'en']) {
    for (const vk of ['m', 'd']) {
      const { ctx, page } = await mk(vk, { lang });
      await go(page, '/portfolio');
      await shoot(page, 's1-selector-closed', { lang, vk });
      const cols = await page.evaluate(() => getComputedStyle(document.querySelector('[data-track-category]')).columnCount);
      note(`A17 columns ${lang}-${vk}`, cols === (vk === 'm' ? '2' : '4'), `columnCount=${cols}`);
      // S2: open with keyboard, focus lands on a link
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.focus('#cs-btn'); await page.keyboard.press('Enter'); await page.waitForTimeout(450);
      await page.screenshot({ path: join(out, 'shots', `s2-selector-open-${lang}-${vk}.png`) });
      await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
      await page.screenshot({ path: join(out, 'shots', `s2-selector-open-${lang}-${vk}.png`) });
      const m2 = await page.evaluate(measure);
      note(`measure s2-open-${lang}-${vk}`, !(m2.overflow || m2.small.length || m2.tap.length || m2.contrast.length), JSON.stringify({ s: m2.small.slice(0, 3), t: m2.tap.slice(0, 3), c: m2.contrast.slice(0, 3) }));
      await go(page, '/portfolio/djs'); await shoot(page, 's3-category-grid', { lang, vk });
      await go(page, '/portfolio/mariages'); await shoot(page, 's4-category-empty', { lang, vk });
      const r5 = await go(page, '/portfolio/zzz'); note(`A06 404 status ${lang}-${vk}`, r5.status() === 404, `status ${r5.status()}`);
      await shoot(page, 's5-not-found', { lang, vk });
      await ctx.close();
    }
  }

  // ---- behaviour (desktop, FR) ----
  {
    const { ctx, page } = await mk('d');
    await go(page, '/portfolio');
    await page.evaluate(() => { window.__h1 = document.getElementById('portfolio-title'); });
    const exp = () => page.getAttribute('#cs-btn', 'aria-expanded');
    const active = () => page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, href: a?.getAttribute('href'), id: a?.id }; });
    await page.focus('#cs-btn'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    const a1 = await active();
    note('A09 Enter opens + focus on current link', (await exp()) === 'true' && a1.href === '/portfolio', JSON.stringify(a1));
    await page.keyboard.press('ArrowDown');
    const a2 = await active(); note('A09 ArrowDown moves to next link', a2.href === '/portfolio/djs', JSON.stringify(a2));
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp');
    const a3 = await active(); note('A09 ArrowUp wraps to last link', a3.href === '/portfolio/portraits', JSON.stringify(a3));
    await page.keyboard.press('Escape'); await page.waitForTimeout(50);
    const a4 = await active(); note('A09 Escape closes and returns focus to button', (await exp()) === 'false' && a4.id === 'cs-btn', JSON.stringify(a4));
    await page.keyboard.press('Space'); await page.waitForTimeout(50);
    note('A09 Space opens', (await exp()) === 'true');
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    await page.waitForTimeout(50);
    note('A09 Tab out closes', (await exp()) === 'false');
    await page.click('#cs-btn'); await page.waitForTimeout(50);
    const opened = (await exp()) === 'true'; await page.mouse.click(700, 600); await page.waitForTimeout(50);
    note('A09 outside click closes', opened && (await exp()) === 'false');
    // keyboard navigation: Enter on the DJS link
    await page.focus('#cs-btn'); await page.keyboard.press('Enter'); await page.waitForTimeout(150); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(50); await page.keyboard.press('Enter');
    await page.waitForURL('**/portfolio/djs'); await page.waitForTimeout(400);
    const a5 = await active();
    note('A10 focus on H1 after navigation', a5.tag === 'H1', JSON.stringify(a5));
    const live = await page.textContent('[role=status]');
    note('A11 live region announces', live.trim() === 'DJS : 7 photos', JSON.stringify(live));
    const same = await page.evaluate(() => window.__h1 === document.getElementById('portfolio-title'));
    note('C3 layout persists (same <h1> node across navigation)', same);
    note('A16 data-track-category', (await page.getAttribute('[data-track-category]', 'data-track-category')) === 'djs');
    const cur = await page.evaluate(() => document.querySelector('#cs-list a[aria-current=page]')?.getAttribute('href'));
    note('aria-current follows the route', cur === '/portfolio/djs', cur);
    // back to EVENTS through the list (default category -> /portfolio)
    await page.click('#cs-btn'); await page.click('#cs-list a[href="/portfolio"]'); await page.waitForURL(BASE + '/portfolio');
    note('default category link goes to /portfolio', true);
    // lightbox
    await page.click('.ph-tile >> nth=0'); await page.waitForTimeout(300);
    const lb = await page.evaluate(() => document.body.classList.contains('no-scroll'));
    await page.screenshot({ path: join(out, 'shots', 'lightbox-d.png') });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    note('lightbox opens (no-scroll) and closes with Escape', lb && !(await page.evaluate(() => document.body.classList.contains('no-scroll'))));
    // fix-12: lightbox focus management (open on a tile via keyboard, focus Close, trap Tab, restore opener)
    {
      await go(page, '/portfolio');
      await page.focus('.ph-tile >> nth=1'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
      const f0 = await page.evaluate(() => ({ lbl: document.activeElement?.getAttribute('aria-label'), dlg: document.querySelector('[role=dialog]')?.getAttribute('aria-label') }));
      note('FIX focus: Close focused on open + dialog has aria-label', f0.lbl === 'Fermer' && !!f0.dlg, JSON.stringify(f0));
      let escaped = false;
      for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')))) { escaped = true; break; } }
      for (let i = 0; i < 12; i++) { await page.keyboard.press('Shift+Tab'); if (!(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]')))) { escaped = true; break; } }
      note('FIX focus trap: 12 Tab + 12 Shift+Tab never leave the dialog', !escaped);
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
      note('FIX focus restored to the opening tile after Escape', /photo 2 sur/.test(back || ''), String(back));
    }
    // fix-12: og:image stable across requests in random mode; invalid percent-escape slug is a 404; one redirect hop
    {
      const og = [];
      for (let i = 0; i < 3; i++) { const h = await (await fetch(BASE + '/portfolio')).text(); og.push((h.match(/property="og:image" content="([^"]+)"/) || [])[1]); }
      note('FIX og:image identical on 3 curls (random mode)', !!og[0] && og[0] === og[1] && og[1] === og[2], og.join(' | '));
      const bad = await fetch(BASE + '/portfolio/%E0%A4%A', { redirect: 'manual' });
      note('FIX /portfolio/%E0%A4%A is 404 (not 500)', bad.status === 404, `status ${bad.status}`);
      const slash = await fetch(BASE + '/portfolio/events/', { redirect: 'manual' });
      note('INFO /portfolio/events/ redirect hops', true, `${slash.status} ${slash.headers.get('location')}`);
    }
    // random order: two loads give different first photos at least once in 6 tries
    const firsts = new Set();
    for (let i = 0; i < 6; i++) { await go(page, '/portfolio'); firsts.add(await page.getAttribute('.ph-tile img >> nth=0', 'src')); }
    note('random mode reshuffles per request (EVENTS)', firsts.size > 1, `${firsts.size} distinct first photos in 6 loads`);
    await go(page, '/portfolio/djs'); const d1 = await page.$$eval('.ph-tile img', (n) => n.map((i) => i.getAttribute('alt')).join('|'));
    await go(page, '/portfolio/djs'); const d2 = await page.$$eval('.ph-tile img', (n) => n.map((i) => i.getAttribute('alt')).join('|'));
    note('manual mode is stable (DJs)', d1 === d2);
    // alt fallback
    const altFallback = await page.$$eval('.ph-tile img', (n) => n.some((i) => /^DJS, photo \d+$/.test(i.getAttribute('alt') || '')));
    note('alt fallback "<CATEGORY>, photo i"', altFallback);
    await ctx.close();
  }

  // ---- widths (A07) ----
  {
    const { ctx, page } = await mk('d');
    for (const w of [360, 560, 561, 768, 1099, 1100, 1920]) {
      await page.setViewportSize({ width: w, height: 900 });
      for (const path of ['/portfolio', '/portfolio/djs']) {
        await go(page, path); await page.waitForTimeout(250);
        const r = await page.evaluate(() => {
          const rect = (s) => document.querySelector(s)?.getBoundingClientRect();
          const a = rect('#portfolio-title'), b = rect('.cs');
          const overlap = a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
          return { overflow: document.documentElement.scrollWidth > window.innerWidth + 0.5, overlap };
        });
        note(`A07 width ${w} ${path}`, !r.overflow && !r.overlap, JSON.stringify(r));
      }
      if (w === 560 || w === 561 || w === 1100) await page.screenshot({ path: join(out, 'shots', `w${w}-d.png`) });
    }
    await ctx.close();
  }

  // ---- reduced motion (A12) ----
  {
    const { ctx, page } = await mk('d', { ctx: { reducedMotion: 'reduce' } });
    await go(page, '/portfolio'); await settle(page);
    const n = await page.evaluate(() => document.getAnimations().length);
    const hiddenTiles = await page.evaluate(() => [...document.querySelectorAll('.ph-tile')].filter((t) => getComputedStyle(t).opacity !== '1').length);
    note('A12 reduced motion: 0 running animations, no hidden tile', n === 0 && hiddenTiles === 0, `animations=${n} hiddenTiles=${hiddenTiles}`);
    await ctx.close();
    const { ctx: c2, page: p2 } = await mk('d', { ctx: { reducedMotion: 'no-preference' } });
    await go(p2, '/portfolio');
    const waiting = await p2.evaluate(() => document.querySelectorAll('.ph-tile[data-waiting=true]').length);
    note('scroll reveal armed for off-screen tiles (motion allowed, >= 1100px)', waiting > 0, `${waiting} waiting tiles before scroll`);
    await c2.close();
  }

  // ---- mobile: tap + grid ----
  {
    const { ctx, page } = await mk('m');
    await go(page, '/portfolio');
    const waiting = await page.evaluate(() => document.querySelectorAll('.ph-tile[data-waiting=true]').length);
    const op = await page.evaluate(() => [...document.querySelectorAll('.ph-tile')].every((t) => getComputedStyle(t).opacity === '1'));
    note('mobile: no reveal hiding (all tiles opaque)', op, `waiting attr on ${waiting}`);
    await ctx.close();
  }
}

if (scenario === 'single') {
  for (const lang of ['fr', 'en']) for (const vk of ['m', 'd']) {
    const { ctx, page } = await mk(vk, { lang });
    await go(page, '/portfolio');
    const inert = await page.evaluate(() => ({ btn: !!document.querySelector('button.cs-btn'), p: !!document.querySelector('p.cs-btn'), help: !!document.getElementById('cs-help'), chev: !!document.querySelector('.cs .chev') }));
    note(`S6 single category inert box ${lang}-${vk}`, !inert.btn && inert.p && !inert.help && !inert.chev, JSON.stringify(inert));
    await shoot(page, 's6-single-category', { lang, vk });
    await ctx.close();
  }
  const smSingle = await (await fetch(BASE + '/sitemap.xml')).text();
  note('FIX sitemap keeps /portfolio when the default category has photos', /<loc>[^<]*\/portfolio<\/loc>/.test(smSingle));
}

if (scenario === 'none') {
  for (const lang of ['fr', 'en']) for (const vk of ['m', 'd']) {
    const { ctx, page } = await mk(vk, { lang });
    const r = await go(page, '/portfolio'); note(`S7 status ${lang}-${vk}`, r.status() === 200, `${r.status()}`);
    await shoot(page, 's7-portfolio-empty', { lang, vk });
    await ctx.close();
  }
  const smNone = await (await fetch(BASE + '/sitemap.xml')).text();
  note('FIX sitemap omits /portfolio when the default category is empty', !/<loc>[^<]*\/portfolio<\/loc>/.test(smNone));
}

if (scenario === 'nojs') {
  for (const lang of ['fr']) for (const vk of ['m', 'd']) {
    const { ctx, page } = await mk(vk, { lang, ctx: { javaScriptEnabled: false } });
    await go(page, '/portfolio/djs');
    const r = await page.evaluate(() => {
      const links = [...document.querySelectorAll('ul.nojs a')].map((a) => ({ href: a.getAttribute('href'), h: Math.round(a.getBoundingClientRect().height), cur: a.getAttribute('aria-current') }));
      return { links, csVisible: getComputedStyle(document.querySelector('.cs')).display !== 'none', help: !!document.getElementById('cs-help'), tiles: document.querySelectorAll('.ph-tile').length, hiddenTiles: [...document.querySelectorAll('.ph-tile')].filter((t) => getComputedStyle(t).opacity !== '1').length };
    });
    note(`A08/S8 no-JS inline list ${vk}`, r.links.length === 4 && r.links.every((l) => l.h >= 44) && !r.csVisible && r.tiles === 7 && r.hiddenTiles === 0 && r.links.find((l) => l.cur)?.href === '/portfolio/djs', JSON.stringify(r));
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, 'shots', `s8-no-js-${lang}-${vk}.png`), fullPage: true });
    const m = await page.evaluate(measure);
    note(`measure s8-no-js-${vk}`, !(m.overflow || m.small.length || m.tap.length || m.contrast.length), JSON.stringify({ o: m.overflow, s: m.small.slice(0, 3), t: m.tap.slice(0, 3), c: m.contrast.slice(0, 3) }));
    await ctx.close();
  }
}

if (scenario === 'error') {
  for (const path of ['/portfolio', '/portfolio/djs', '/portfolio/zzz']) {
    const { ctx, page } = await mk('d');
    const r = await go(page, path);
    await page.waitForTimeout(800);
    const txt = (await page.textContent('main')) || '';
    note(`error scenario ${path}: 500 (never 404/200-empty) + unavailable message`, r.status() === 500 && /momentanément indisponible/.test(txt), `status ${r.status()} text="${txt.slice(0, 90).replace(/\s+/g, ' ')}"`);
    if (path === '/portfolio') { await page.screenshot({ path: join(out, 'shots', 'error-d.png'), fullPage: true }); }
    await ctx.close();
  }
  const sm = await (await fetch(BASE + '/sitemap.xml')).text();
  note('sitemap survives the read error (static routes only, 200)', sm.includes('/portfolio</loc>') && !sm.includes('/portfolio/djs'));
}

await browser.close();
const ok = results.filter((r) => r.ok).length;
console.log(`\n${ok}/${results.length} pass; js errors: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 12).join('\n'));
writeFileSync(join(out, `${scenario}-report.json`), JSON.stringify({ results, errors: [...new Set(errors)] }, null, 1));
process.exit(ok === results.length ? 0 : 1);
