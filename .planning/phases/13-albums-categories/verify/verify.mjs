// Phase 13 browser verification (Playwright chromium headless) against the dev server on :3106 + the mock Supabase on :31061.
// Reproduce:
//   node .planning/phases/13-albums-categories/verify/mock-supabase.mjs 31061 &
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:31061 NEXT_PUBLIC_SUPABASE_ANON_KEY=mock-anon SUPABASE_SERVICE_ROLE_KEY=mock-service \
//     ADMIN_EMAILS=admin@test.local npx next dev -p 3106 &
//   PLAYWRIGHT_DIR=<dir containing node_modules/playwright> node .planning/phases/13-albums-categories/verify/verify.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(path.join(process.env.PLAYWRIGHT_DIR ?? process.cwd(), 'package.json'));
const { chromium } = req('playwright');

const BASE = process.env.BASE ?? 'http://localhost:3106';
const MOCK = process.env.MOCK ?? 'http://127.0.0.1:31061';
const SHOTS = path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`); };
const scenario = (name, failAlbums = false, failWrites = false) => fetch(`${MOCK}/__scenario`, { method: 'POST', body: JSON.stringify({ name, failAlbums, failWrites }) });
const state = async () => (await fetch(`${MOCK}/__state`)).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function adminCookie() {
  const jwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', exp: Math.floor(Date.now() / 1000) + 86400 })}.sig`;
  const session = { access_token: jwt, token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: 'r',
    user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
  return { name: 'sb-127-auth-token', value: `base64-${b64url(session)}`, url: BASE };
}

async function open(browser, opts, url, { lang = 'fr', admin = false, reduced = false } = {}) {
  const ctx = await browser.newContext({ ...opts, reducedMotion: reduced ? 'reduce' : 'no-preference', colorScheme: 'dark' });
  await ctx.addInitScript((l) => localStorage.setItem('lang', l), lang);
  if (admin) await ctx.addCookies([adminCookie()]);
  const page = await ctx.newPage();
  const resp = await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 120000 });
  return { ctx, page, resp };
}

const wheelVars = (page, i) => page.evaluate((i) => {
  const w = document.querySelectorAll('.wheel')[i];
  return { x: parseFloat(w.style.getPropertyValue('--x') || '0'), p: parseFloat(w.style.getPropertyValue('--p') || '0'), v: parseFloat(w.style.getPropertyValue('--v') || '0') };
}, i);
const imgTx = (page, wheel, card) => page.evaluate(([w, c]) => {
  const img = document.querySelectorAll('.wheel')[w].querySelectorAll('.card img')[c];
  const m = new DOMMatrix(getComputedStyle(img).transform);
  return { tx: m.e, scale: m.a };
}, [wheel, card]);

async function dragWheel(page, i, dx, steps = 12) {
  const box = await page.locator('.wheel').nth(i).locator('.viewport').boundingBox();
  const y = box.y + box.height / 2; const x0 = box.x + box.width * 0.7;
  await page.mouse.move(x0, y); await page.mouse.down();
  for (let s = 1; s <= steps; s++) await page.mouse.move(x0 + (dx * s) / steps, y);
  return { up: () => page.mouse.up() };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  /* ───────── public /albums, 2 categories ───────── */
  await scenario('two');
  for (const [label, opts] of [['desktop', DESKTOP], ['mobile', MOBILE]]) {
    const { ctx, page, resp } = await open(browser, opts, '/albums');
    const tag = `[${label}]`;
    check(`${tag} status 200`, resp.status() === 200, String(resp.status()));
    const names = await page.locator('.wheel h2').allTextContents();
    check(`${tag} ALB-01/02 one wheel per category, names`, names.join() === 'EVENTS,PORTRAITS', names.join());
    check(`${tag} ALB-02 h2 is top-left of its wheel`, await page.evaluate(() => {
      const w = document.querySelector('.wheel'); const h = document.querySelector('.wheel h2'); const wr = w.getBoundingClientRect(); const hr = h.getBoundingClientRect();
      return hr.left - wr.left < 120 && hr.top - wr.top < 40;
    }));
    const counts = await page.locator('.wheel .count').allTextContents();
    check(`${tag} counts`, counts.join() === '12 albums,7 albums', counts.join());
    await sleep(600); await page.screenshot({ path: path.join(SHOTS, `albums-2cat-${label}-rest.png`), fullPage: label === 'mobile' });
    check(`${tag} h1 sr-only present`, (await page.locator('h1.sr-only').textContent()) === 'Albums');
    check(`${tag} A1 no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) === 0);
    check(`${tag} A2 no text < 14px in wheels`, await page.evaluate(() => {
      let bad = 0; for (const el of document.querySelectorAll('.albums *')) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        if (getComputedStyle(el).position === 'absolute' && el.className === 'sr-only') continue;
        if (parseFloat(getComputedStyle(el).fontSize) < 14) bad++;
      } return bad;
    }) === 0);
    check(`${tag} A13 no NUIT/JOUR/CHARGEMENT text`, !/NUIT|JOUR|CHARGEMENT/.test(await page.locator('.albums').innerText()));
    if (label === 'desktop') {
      const h = await page.evaluate(() => ({ nav: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navbar-h')), wheels: [...document.querySelectorAll('.wheel')].map((w) => w.getBoundingClientRect().height) }));
      check(`${tag} A5 2 wheels + navbar = 900px`, Math.abs(h.nav + h.wheels[0] + h.wheels[1] - 900) <= 2, JSON.stringify(h));
      // A8/A9 hover enlargement
      const rest = await page.locator('.wheel').nth(0).locator('.card').first().boundingBox();
      const dur = await page.locator('.wheel').nth(0).locator('.track').evaluate((e) => getComputedStyle(e).transitionDuration);
      await page.locator('.wheel').nth(0).hover(); await sleep(700);
      const big = await page.locator('.wheel').nth(0).locator('.card').first().boundingBox();
      const other = await page.locator('.wheel').nth(1).locator('.card').first().boundingBox();
      check(`${tag} A8 hover ratio 1.15`, Math.abs(big.height / rest.height - 1.15) <= 0.01, (big.height / rest.height).toFixed(3));
      check(`${tag} A9 transition 400ms`, dur === '0.4s', dur);
      check(`${tag} D-07 other wheel unchanged`, Math.abs(other.height - rest.height) < 1);
      await page.mouse.move(5, 5);
      // drag + parallax (A10)
      await page.locator('.wheel').nth(0).hover();
      const before = await wheelVars(page, 0); const txStart = await imgTx(page, 0, 0);
      const drag = await dragWheel(page, 0, -1400, 20); await drag.up(); await sleep(2500);
      const after = await wheelVars(page, 0); const txEnd = await imgTx(page, 0, 0);
      check(`${tag} drag moves track (--x)`, after.x < before.x - 100, `${before.x} -> ${after.x}`);
      check(`${tag} progress reaches end (p~1)`, after.p > 0.95, String(after.p));
      const cardW = (await page.locator('.wheel').nth(0).locator('.card').first().boundingBox()).width / 1.15;
      check(`${tag} A10 image travel >= 40px`, Math.abs(txEnd.tx - txStart.tx) >= 40, `${(txStart.tx).toFixed(1)} -> ${(txEnd.tx).toFixed(1)} (card ${cardW.toFixed(0)}px)`);
      check(`${tag} no empty strip: travel <= zoom margin`, Math.abs(txEnd.tx) <= cardW * 0.15 + 1, `|tx|=${Math.abs(txEnd.tx).toFixed(1)}`);
      // last card reachable
      const lastRight = await page.locator('.wheel').nth(0).locator('.card').last().boundingBox();
      const vp = await page.locator('.wheel').nth(0).locator('.viewport').boundingBox();
      check(`${tag} last card fully reachable`, lastRight.x + lastRight.width <= vp.x + vp.width + 1, `${(lastRight.x + lastRight.width).toFixed(0)} <= ${(vp.x + vp.width).toFixed(0)}`);
      // click suppressed after drag, wheel horizontal, vertical wheel = page
      const urlBefore = page.url();
      const d2 = await dragWheel(page, 1, -150, 6); await d2.up(); await sleep(300);
      check(`${tag} click after drag does not navigate`, page.url() === urlBefore);
      const vBefore = await wheelVars(page, 1);
      await page.locator('.wheel').nth(1).hover(); await page.mouse.wheel(0, 300); await sleep(200);
      check(`${tag} D-06 vertical wheel leaves the wheel alone`, (await wheelVars(page, 1)).x === vBefore.x);
      await page.mouse.wheel(-400, 0); await sleep(300);
      const vLeft = await wheelVars(page, 1);
      await page.mouse.wheel(40, 0); await sleep(300);
      const vHor = await wheelVars(page, 1);
      check(`${tag} D-06 horizontal wheel moves the wheel (both ways, clamped)`, vLeft.x === 0 && Math.abs(vHor.x + 40) < 1, `${vBefore.x} -> ${vLeft.x} -> ${vHor.x}`);
      // keyboard
      await page.mouse.move(5, 5);
      const k0 = await wheelVars(page, 0);
      await page.locator('.wheel').nth(0).locator('.card a').nth(1).focus();
      await page.keyboard.press('ArrowLeft'); await sleep(900);
      const k1 = await wheelVars(page, 0);
      check(`${tag} D-06 arrow keys move the wheel`, k1.x !== k0.x, `${k0.x} -> ${k1.x}`);
      const kz = await page.locator('.wheel').nth(0).locator('.card').first().boundingBox();
      check(`${tag} D-07 focus-within enlarges`, kz.height > rest.height * 1.14, kz.height.toFixed(0));
      const ring = await page.locator('.wheel').nth(0).locator('.card a').nth(1).evaluate((e) => getComputedStyle(e).outlineStyle);
      check(`${tag} focus ring visible`, ring === 'solid');
      await page.screenshot({ path: path.join(SHOTS, 'albums-2cat-desktop-focus.png') });
      await page.mouse.move(5, 5); await page.keyboard.press('Tab');
    }
    if (label === 'mobile') {
      const active = async () => page.evaluate(() => document.querySelectorAll('.wheel.is-active').length);
      await sleep(400);
      check(`${tag} A6 exactly 1 active wheel (top)`, (await active()) === 1, String(await active()));
      // active wheel is enlarged 1.15, the other not
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(800);
      const hs = await page.evaluate(() => [...document.querySelectorAll('.wheel')].map((w) => ({ a: w.classList.contains('is-active'), h: w.querySelector('.card').getBoundingClientRect().height })));
      const act = hs.find((x) => x.a); const idle = hs.find((x) => !x.a);
      check(`${tag} A8 active/idle ratio 1.15`, act && idle && Math.abs(act.h / idle.h - 1.15) <= 0.01, act && idle ? (act.h / idle.h).toFixed(3) : 'n/a');
      // touch swipe horizontally moves the wheel, vertical swipe is left to the page (touch-action pan-y)
      check(`${tag} touch-action pan-y`, (await page.locator('.viewport').first().evaluate((e) => getComputedStyle(e).touchAction)) === 'pan-y');
    }
    await page.screenshot({ path: path.join(SHOTS, `albums-2cat-${label}.png`), fullPage: true });
    await ctx.close();
  }

  /* ───────── 4 categories, mobile centre + desktop scroll ───────── */
  await scenario('four');
  {
    const { ctx, page } = await open(browser, MOBILE, '/albums');
    check('[mobile 4cat] 4 wheels (one has a single album)', (await page.locator('.wheel').count()) === 4);
    check('[mobile 4cat] 1-album wheel: count text + no progress bar', (await page.locator('.wheel').nth(3).locator('.count').textContent()) === '1 album' && (await page.locator('.wheel').nth(3).locator('.foot i').count()) === 0);
    check('[mobile 4cat] page scrolls vertically (not locked to 100vh)', await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight * 1.5));
    check('[mobile 4cat] A1 no overflow', (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) === 0);
    let always = true; const seen = new Set();
    for (const y of [0, 120, 300, 480, 620, 760, 900, 1100]) {
      await page.evaluate((y) => window.scrollTo(0, y), y); await sleep(400);
      if ((await page.locator('.wheel.is-active').count()) !== 1) always = false;
      seen.add(await page.evaluate(() => document.querySelector('.wheel.is-active')?.getAttribute('data-wheel')));
    }
    check('[mobile 4cat] A6 exactly 1 active at every scroll position, >= 3 wheels take their turn', always && seen.size >= 3, `${seen.size} distinct`);
    await page.screenshot({ path: path.join(SHOTS, 'albums-4cat-mobile.png'), fullPage: true });
    await ctx.close();
    const d = await open(browser, DESKTOP, '/albums');
    await d.page.screenshot({ path: path.join(SHOTS, 'albums-4cat-desktop.png'), fullPage: true });
    check('[desktop 4cat] page scrolls vertically', await d.page.evaluate(() => document.documentElement.scrollHeight > 900));
    await d.ctx.close();
  }

  /* ───────── failure paths ───────── */
  await scenario('emptycat');
  {
    const { ctx, page } = await open(browser, DESKTOP, '/albums');
    const names = await page.locator('.wheel h2').allTextContents();
    check('A7 category without album has no wheel', names.join() === 'EVENTS,PORTRAITS' && (await page.locator('section.wheel').count()) === 2, names.join());
    await ctx.close();
  }
  await scenario('nocat');
  {
    const { ctx, page } = await open(browser, DESKTOP, '/albums');
    const names = await page.locator('.wheel h2').allTextContents();
    const counts = await page.locator('.wheel .count').allTextContents();
    check('albums without (or with unknown) category fall back to EVENTS', names.join() === 'EVENTS,PORTRAITS' && counts[0] === '2 albums', `${names.join()} / ${counts.join()}`);
    await ctx.close();
  }
  await scenario('private');
  {
    const { ctx, page } = await open(browser, DESKTOP, '/albums');
    check('D-12 anon: private album filtered out in code (is_public=true), no lock', (await page.locator('.lock').count()) === 0 && (await page.locator('.card').count()) === 2);
    await ctx.close();
    const adm = await open(browser, DESKTOP, '/albums', { admin: true });
    check('D-12 admin: private album still shown with lock + accessible name', (await adm.page.locator('.lock[aria-label="Album privé"]').count()) === 1 && (await adm.page.locator('.card').count()) === 3);
    await adm.ctx.close();
  }
  await scenario('empty');
  for (const lang of ['fr', 'en']) {
    const { ctx, page } = await open(browser, DESKTOP, '/albums', { lang });
    const txt = await page.locator('.albums-empty').innerText();
    const ok = lang === 'fr' ? /Aucun album pour le moment/i.test(txt) && /Voir le portfolio/i.test(txt) : /No albums yet/i.test(txt) && /View portfolio/i.test(txt);
    check(`empty state ${lang}`, ok && (await page.locator('.wheel').count()) === 0 && (await page.locator('.albums-empty a[href="/portfolio"]').count()) === 1);
    if (lang === 'fr') await page.screenshot({ path: path.join(SHOTS, 'albums-empty-desktop.png') });
    await ctx.close();
  }
  await scenario('two', true);
  {
    const { ctx, page, resp } = await open(browser, DESKTOP, '/albums');
    const body = await page.content();
    check('Supabase error: no silent empty page (error response, no "Aucun album")', (resp.status() >= 500 || /Application error|Internal Server Error|simulated Supabase failure/i.test(body)) && !/Aucun album pour le moment/.test(body), `status ${resp.status()}`);
    await ctx.close();
  }
  await scenario('two');
  {   // EN microcopy on wheels
    const { ctx, page } = await open(browser, DESKTOP, '/albums', { lang: 'en' });
    const aria = await page.locator('.viewport').first().getAttribute('aria-label');
    check('EN microcopy (region label, count)', aria === 'EVENTS albums, horizontal scroll' && (await page.locator('.count').first().textContent()) === '12 albums', aria);
    await ctx.close();
  }
  {   // reduced motion
    const { ctx, page } = await open(browser, DESKTOP, '/albums', { reduced: true });
    const dur = await page.locator('.track').first().evaluate((e) => getComputedStyle(e).transitionDuration);
    check('A9 reduced motion: transition ~0 (global rule 1e-5s)', parseFloat(dur) <= 0.001, dur);
    await page.locator('.wheel').first().hover(); await sleep(100);
    const big = await page.locator('.wheel').first().locator('.card').first().boundingBox();
    const idle = await page.locator('.wheel').nth(1).locator('.card').first().boundingBox();
    check('reduced motion: enlargement is instant (1.15 after 100ms)', Math.abs(big.height / idle.height - 1.15) <= 0.01, (big.height / idle.height).toFixed(3));
    const t0 = await imgTx(page, 0, 0);
    const drag = await dragWheel(page, 0, -900, 20);
    await drag.up();
    const a = await wheelVars(page, 0); await sleep(500); const b = await wheelVars(page, 0);
    const t1 = await imgTx(page, 0, 0);
    check('reduced motion: drag still works', a.x < -50, String(a.x));
    check('reduced motion: no inertia (position stable after release)', Math.abs(a.x - b.x) < 1, `${a.x} -> ${b.x}`);
    check('reduced motion: no parallax / no zoom boost', Math.abs(t1.tx - t0.tx) < 0.5 && Math.abs(t1.scale - 1.3) < 0.001, `tx ${t0.tx}->${t1.tx} scale ${t1.scale}`);
    await ctx.close();
  }
  {   // normal motion: inertia
    const { ctx, page } = await open(browser, DESKTOP, '/albums');
    const drag = await dragWheel(page, 0, -200, 4);
    const mid = await wheelVars(page, 0); await drag.up();
    await sleep(80); const a = await wheelVars(page, 0); await sleep(700); const b = await wheelVars(page, 0);
    check('D-05 inertia continues after release', b.x < mid.x - 20 && Math.abs(b.x - a.x) > 5, `${mid.x} -> ${a.x} -> ${b.x}`);
    await ctx.close();
  }

  /* ───────── admin ───────── */
  await scenario('two');
  for (const [label, opts] of [['desktop', DESKTOP], ['mobile', MOBILE]]) {
    const { ctx, page, resp } = await open(browser, opts, '/admin/albums', { admin: true });
    const tag = `[admin ${label}]`;
    check(`${tag} page loads (admin session)`, resp.status() === 200 && (await page.locator('.aa-row').count()) === 19, `${resp.status()} rows=${await page.locator('.aa-row').count()}`);
    const first = await page.locator('.aa-row').first().innerText();
    check(`${tag} category pill replaces day/night badges`, /EVENTS|PORTRAITS/.test(first) && !/JOUR|NUIT/.test(first));
    check(`${tag} A1 no overflow`, (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
    check(`${tag} A2 no text < 14px`, (await page.evaluate(() => [...document.querySelectorAll('.aa *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13.99).length)) === 0);
    check(`${tag} A3 targets >= 44px`, (await page.evaluate(() => [...document.querySelectorAll('.aa button, .aa a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5); }).length)) === 0);
    await page.screenshot({ path: path.join(SHOTS, `admin-albums-list-${label}.png`), fullPage: true });
    if (label === 'desktop') {
      // filter
      await page.getByRole('button', { name: /^PORTRAITS/ }).click();
      check(`${tag} filter shows only that category, no handle, no sort button`, (await page.locator('.aa-row').count()) === 7 && (await page.locator('.aa-handle').count()) === 0 && (await page.getByRole('button', { name: /Trier par date/ }).count()) === 0);
      check(`${tag} filtered note`, /uniquement dans la vue « Toutes »/.test(await page.locator('.aa-hint').first().innerText()));
      await page.screenshot({ path: path.join(SHOTS, 'admin-albums-filtered-desktop.png'), fullPage: true });
      await page.getByRole('button', { name: /^Toutes/ }).click();
      // sort by date with confirmation
      await page.getByRole('button', { name: /Trier par date \(récents en haut\)/ }).click();
      check(`${tag} confirmation inline (alertdialog), focus on Annuler`, (await page.locator('[role=alertdialog]').count()) === 1 && (await page.evaluate(() => document.activeElement?.textContent)) === 'Annuler');
      await page.screenshot({ path: path.join(SHOTS, 'admin-albums-sort-confirm-desktop.png'), fullPage: true });
      await page.getByRole('button', { name: 'Annuler' }).click();
      check(`${tag} cancel writes nothing`, (await state()).writes.length === 0);
      await page.getByRole('button', { name: /Trier par date \(récents en haut\)/ }).click();
      await page.getByRole('button', { name: /^Trier par date$/ }).click();
      await page.locator('.aa-st-sorted').waitFor({ timeout: 15000 });
      const st = await state();
      const byOrder = [...st.albums].sort((x, y) => y.sort_order - x.sort_order);
      const newest = [...st.albums].sort((x, y) => (x.created_at < y.created_at ? 1 : -1))[0];
      check('A11 after sort, first album (sort_order DESC) = most recent created_at', byOrder[0].id === newest.id, `${byOrder[0].created_at} vs ${newest.created_at}`);
      const firstTitle = await page.locator('.aa-row .aa-t').first().textContent();
      check(`${tag} A11 UI first row = most recent, success status`, firstTitle === newest.title && /triés par date/.test(await page.locator('.aa-status').innerText()), firstTitle);
      await page.screenshot({ path: path.join(SHOTS, 'admin-albums-sorted-desktop.png'), fullPage: true });
      // keyboard handle removed (decision: deferred, no DnD library). Native mouse DnD stays, with rollback on error.
      await scenario('two');
      await page.reload({ waitUntil: 'networkidle' });
      check(`${tag} no keyboard handle button (deferred), decorative grip only`, (await page.locator('button.aa-handle').count()) === 0 && (await page.locator('span.aa-handle[aria-hidden="true"]').count()) === 19);
      const titles0 = await page.locator('.aa-row .aa-t').allTextContents();
      const rows = page.locator('.aa-row');
      await rows.nth(1).dragTo(rows.nth(0)); await sleep(1500);
      const titles1 = await page.locator('.aa-row .aa-t').allTextContents();
      const w = (await state()).writes.filter((x) => x.table === 'albums' && x.op === 'update');
      check(`${tag} mouse DnD moves the row up and persists`, titles1[0] === titles0[1] && titles1[1] === titles0[0] && w.length >= 19, `writes=${w.length}`);
      // failing save: the list rolls back to the stored order and says so
      await scenario('two', false, true);
      await page.reload({ waitUntil: 'networkidle' });
      const t2 = await page.locator('.aa-row .aa-t').allTextContents();
      await rows.nth(1).dragTo(rows.nth(0)); await sleep(1500);
      const t3 = await page.locator('.aa-row .aa-t').allTextContents();
      check(`${tag} failed DnD save restores the previous order + error status`, JSON.stringify(t2) === JSON.stringify(t3) && /rétabli/.test(await page.locator('.aa-status').innerText()), (await page.locator('.aa-status').innerText()).slice(0, 60));
      await scenario('two');
    }
    await ctx.close();
  }
  // create: sort_order = max + 1, category fallback
  await scenario('two');
  {
    const { ctx, page } = await open(browser, DESKTOP, '/admin/albums/new', { admin: true });
    const maxBefore = Math.max(...(await state()).albums.map((a) => a.sort_order));
    await page.fill('input[name=title]', 'Album de test');
    await page.evaluate(() => { const s = document.querySelector('select[name=category_id]'); s.innerHTML = '<option value="not-a-uuid" selected>bogus</option>'; });
    await page.getByRole('button', { name: /CRÉER|Créer/i }).first().click();
    await sleep(3000);
    const st = await state();
    const ins = st.writes.find((x) => x.op === 'insert' && x.table === 'albums');
    check('A12 createAlbum: sort_order = max + 1', ins?.body.sort_order === maxBefore + 1, `${ins?.body.sort_order} vs ${maxBefore + 1}`);
    check('D-11 unknown category falls back to EVENTS', ins?.body.category_id === 'c1000000-0000-4000-8000-000000000001', String(ins?.body.category_id));
    await ctx.close();
    const l = await open(browser, DESKTOP, '/admin/albums', { admin: true });
    check('A12 new album is the first row of the admin list', (await l.page.locator('.aa-row .aa-t').first().textContent()) === 'Album de test');
    await l.ctx.close();
  }
  await scenario('empty');
  {
    const { ctx, page } = await open(browser, DESKTOP, '/admin/albums', { admin: true });
    check('admin empty state', /Aucun album pour le moment/.test(await page.locator('.aa-empty').innerText()) && (await page.getByRole('link', { name: /Créer le premier album/ }).count()) === 1);
    await page.screenshot({ path: path.join(SHOTS, 'admin-albums-empty-desktop.png') });
    await ctx.close();
  }
} finally {
  await browser.close();
  fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exitCode = failed.length ? 1 : 0;
}
