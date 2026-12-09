// Phase 14 browser verification (Playwright chromium headless): top bar (B1..B9), per-category stats (B10..B12),
// write-side category attribution through the REAL /api/track and the REAL ViewBeacon, failure paths.
//
// Reproduce (own ports: app 3108, mock Supabase 3110):
//   node .planning/phases/14-stats-nav-isday/verify/mock-supabase.mjs 3110 &
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3110 NEXT_PUBLIC_SUPABASE_ANON_KEY=mock-anon SUPABASE_SERVICE_ROLE_KEY=mock-service \
//     ADMIN_EMAILS=admin@test.local IP_HASH_SALT=phase14-test-salt-0123456789 npx next dev -p 3108 &     (or next start of a build made with the same env)
//   PW_DIR=<dir with node_modules/playwright> CHROME=<chrome.exe, optional> node .planning/phases/14-stats-nav-isday/verify/verify.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const req = createRequire(path.join(process.env.PW_DIR ?? process.cwd(), 'package.json'));
const { chromium } = req('playwright');
const BASE = `http://localhost:${process.env.APP_PORT ?? 3108}`;
const MOCK = `http://127.0.0.1:${process.env.MOCK_PORT ?? 3110}`;
const SHOTS = path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const IDS = {
  EVENTS: 'c1000000-0000-4000-8000-000000000001', PORTRAITS: 'c2000000-0000-4000-8000-000000000002',
  albumPhotoP: 'b1000000-0000-4000-8000-000000000001', albumPhotoN: 'b2000000-0000-4000-8000-000000000002',
  pfBoth: 'd1000000-0000-4000-8000-000000000001', pfEventsOnly: 'd2000000-0000-4000-8000-000000000002', pfNone: 'd3000000-0000-4000-8000-000000000003',
};
const results = [];
const check = (id, ok, detail = '') => { results.push({ id, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`); };
const scenario = (s) => fetch(`${MOCK}/__scenario`, { method: 'POST', body: JSON.stringify(s) });
const mockEvents = async () => (await fetch(`${MOCK}/__events`)).json();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function adminCookie() {
  const jwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', exp: Math.floor(Date.now() / 1000) + 86400 })}.sig`;
  const session = { access_token: jwt, token_type: 'bearer', expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: 'r',
    user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'admin@test.local', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
  return { name: 'sb-127-auth-token', value: `base64-${b64url(session)}`, url: BASE };
}

const launch = () => chromium.launch({ headless: true, ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
async function open(browser, width, height, url, { lang = 'fr', admin = false, mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme: 'dark',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
  await ctx.addInitScript((l) => { if (!sessionStorage.getItem('__init')) { localStorage.setItem('lang', l); sessionStorage.setItem('__init', '1'); } }, lang);
  if (admin) await ctx.addCookies([adminCookie()]);
  const page = await ctx.newPage();
  const resp = await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 180000 });
  return { ctx, page, resp };
}

// ───────────────────────────── TOP BAR ─────────────────────────────
const barInfo = (page) => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const bar = document.querySelector('.nb-bar');
  const blocks = [...bar.children].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { cls: el.className || el.tagName, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
  let overlap = false;
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) if (blocks[i].l < blocks[j].r - 0.5 && blocks[j].l < blocks[i].r - 0.5) overlap = true;
  const cs = (sel) => { const el = document.querySelector(sel); return el && vis(el) ? getComputedStyle(el) : null; };
  const logo = cs('.nb-logo');
  const link = cs('.nb-links a');
  const rects = (sel) => [...document.querySelectorAll(sel)].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  return {
    navH: getComputedStyle(document.documentElement).getPropertyValue('--navbar-h').trim(),
    barH: bar.getBoundingClientRect().height,
    docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    barOverflow: Math.max(0, ...blocks.map((b) => b.r)) - window.innerWidth,
    barLeftNeg: Math.min(0, ...blocks.map((b) => b.l)),
    overlap, blocks: blocks.map((b) => b.cls.toString().slice(0, 12)),
    logoPx: logo ? parseFloat(logo.fontSize) : null,
    linkPx: link ? parseFloat(link.fontSize) : null,
    linkOpacity: link ? link.opacity : null,
    langBtns: rects('.nb-lang button'),
    langBorder: cs('.nb-lang') ? getComputedStyle(document.querySelector('.nb-lang')).borderTopColor : null,
    otherBtn: rects('.nb-other'), burger: rects('.nb-burger'),
    linkHeights: rects('.nb-links a').map((r) => r.h),
    pressed: [...document.querySelectorAll('.nb-lang button')].filter(vis).map((b) => `${b.textContent}:${b.getAttribute('aria-pressed')}:${b.getAttribute('lang')}`),
    htmlLang: document.documentElement.lang,
  };
});

async function topBar(browser) {
  const widths = [320, 360, 390, 1024, 1179, 1180, 1181, 1280, 1440];
  for (const lang of ['fr', 'en']) {
    for (const w of widths) {
      const { ctx, page } = await open(browser, w, 900, '/contact', { lang, mobile: w < 700 });
      await page.waitForSelector('.nb-bar');
      const i = await barInfo(page);
      const desktop = w >= 1180;
      check(`B1 --navbar-h ${w}px ${lang}`, i.navH === (desktop ? '88px' : '64px') && Math.round(i.barH) === (desktop ? 88 : 64), `var=${i.navH} bar=${i.barH}`);
      check(`B2 no overflow / overlap ${w}px ${lang}`, i.docOverflow <= 0 && i.barOverflow <= 0.5 && i.barLeftNeg >= -0.5 && !i.overlap, `doc=${i.docOverflow} bar=${i.barOverflow.toFixed(1)} overlap=${i.overlap} blocks=${i.blocks}`);
      if (desktop) {
        check(`B3 logo >= 28px, links >= 14px ${w}px ${lang}`, i.logoPx >= 28 && i.linkPx >= 14 && Number(i.linkOpacity) >= 0.85, `logo=${i.logoPx} link=${i.linkPx} op=${i.linkOpacity}`);
        check(`B4 Français + English visible, exactly one pressed ${w}px ${lang}`, i.pressed.length === 2 && i.pressed.filter((p) => p.includes(':true:')).length === 1 && i.pressed[0].startsWith('Français') && i.pressed[1].startsWith('English') && i.pressed[0].endsWith(':fr') && i.pressed[1].endsWith(':en'), i.pressed.join(' | '));
        check(`B5 segment >= 44px high, border #74746e ${w}px ${lang}`, i.langBtns.every((b) => b.h >= 44) && i.langBorder === 'rgb(116, 116, 110)' && i.linkHeights.every((h) => h >= 44), `h=${i.langBtns.map((b) => b.h)} border=${i.langBorder} linkMin=${Math.min(...i.linkHeights)}`);
      } else {
        check(`B8 mobile: other-language button shows the opposite language ${w}px ${lang}`, i.otherBtn.length === 1 && i.otherBtn[0].h >= 44 && i.burger[0].w >= 44, '');
        const txt = await page.textContent('.nb-other');
        const attr = await page.getAttribute('.nb-other', 'lang');
        const al = await page.getAttribute('.nb-other', 'aria-label');
        // 14-REVIEW M4 (WCAG 2.5.3): no aria-label, the accessible name IS the visible text, read with its own language voice
        check(`B8b label ${w}px ${lang}`, lang === 'fr' ? txt === 'English' && attr === 'en' && al === null : txt === 'Français' && attr === 'fr' && al === null, `${txt}/${attr}/${al}`);
      }
      if (w === 390 || w === 1440 || w === 1180 || w === 1179) await page.screenshot({ path: path.join(SHOTS, `nav-${lang}-${w}.png`) });
      await ctx.close();
    }
  }
}

async function topBarBehaviour(browser) {
  // desktop: language switch (B7), no reload, scroll kept, announce, html lang, keyboard focus ring (B6), scrolled background
  {
    const { ctx, page } = await open(browser, 1440, 900, '/contact');
    await page.waitForSelector('.nb-lang');
    await page.evaluate(() => { window.__marker = 'same-document'; document.body.style.minHeight = '3000px'; });
    await page.evaluate(() => window.scrollTo(0, 400));
    await sleep(500);
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.nb-bar')).backgroundColor);
    check('NAV scrolled bar uses the scrolled background', bg === 'rgba(8, 8, 8, 0.92)', bg);
    await page.click('.nb-lang button[lang="en"]');
    await sleep(400);
    const r = await page.evaluate(() => ({ lang: document.documentElement.lang, ls: localStorage.getItem('lang'), marker: window.__marker, y: window.scrollY,
      about: [...document.querySelectorAll('.nb-links a')].map((a) => a.textContent).join(','), pressed: [...document.querySelectorAll('.nb-lang button')].map((b) => b.getAttribute('aria-pressed')).join(','),
      live: document.querySelector('.nb-sr').textContent }));
    check('B7 <html lang> follows the switch, no reload, scroll kept', r.lang === 'en' && r.ls === 'en' && r.marker === 'same-document' && Math.abs(r.y - 400) < 5, JSON.stringify({ lang: r.lang, y: r.y }));
    check('B7b labels translated + aria-pressed flipped + live announcement', r.about.includes('ABOUT') && r.about.includes('SUPPORT ME') && r.pressed === 'false,true' && r.live === 'Language: English', `${r.about} | ${r.pressed} | ${r.live}`);
    await page.click('.nb-lang button[lang="fr"]');
    await sleep(300);
    check('B7c back to French: <html lang>=fr, live text', (await page.evaluate(() => document.documentElement.lang)) === 'fr' && (await page.textContent('.nb-sr')) === 'Langue : Français', '');
    // active segment is not "clickable": clicking it again does not announce again
    // keyboard focus ring (B6)
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.focus('.nb-links li:last-child a');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { t: e.textContent, w: cs.outlineWidth, s: cs.outlineStyle, c: cs.outlineColor, lang: e.getAttribute('lang') }; });
    check('B6 Tab reaches « English » with a >= 2px visible ring', f.t === 'English' && parseFloat(f.w) >= 2 && f.s === 'solid', JSON.stringify(f));
    await page.screenshot({ path: path.join(SHOTS, 'nav-focus-1440.png'), clip: { x: 700, y: 0, width: 740, height: 100 } });
    const order = await page.evaluate(() => { const els = [...document.querySelectorAll('.nb-bar a, .nb-bar button')].filter((e) => e.getBoundingClientRect().width > 0); return els.map((e) => e.textContent.trim().slice(0, 12)).join('>'); });
    check('B6b tab order: logo, links, MON ALBUM, Français, English', order.startsWith('GHJULIANU C.>PORTFOLIO') && order.endsWith('MON ALBUM>Français>English'), order);
    await ctx.close();
  }
  // mobile: other-language button, menu with segmented control, trap, Escape, route change closes, menu stays open on language switch
  {
    const { ctx, page } = await open(browser, 390, 844, '/contact', { mobile: true });
    await page.waitForSelector('.nb-burger');
    check('NAV mobile desktop-links hidden, burger visible', (await page.locator('.nb-links a:visible').count()) === 0 && (await page.locator('.nb-burger:visible').count()) === 1, '');
    await page.click('.nb-burger');
    await sleep(600);
    const m = await page.evaluate(() => ({ open: document.querySelector('.nb-menu').classList.contains('is-open'), exp: document.querySelector('.nb-burger').getAttribute('aria-expanded'),
      lbl: document.querySelector('.nb-burger').getAttribute('aria-label'), big: [...document.querySelectorAll('.nb-lang-lg button')].map((b) => b.getBoundingClientRect().height),
      bigW: document.querySelector('.nb-lang-lg').getBoundingClientRect().width, active: document.activeElement.tagName + ':' + document.activeElement.textContent,
      links: [...document.querySelectorAll('.nb-menu a')].map((a) => a.getBoundingClientRect().height), overflowY: document.body.style.overflow, inert: document.querySelector('.nb-menu').inert }));
    check('NAV menu opens: dialog, aria-expanded, label, focus inside, scroll locked', m.open && m.exp === 'true' && m.lbl === 'Fermer le menu' && m.active.startsWith('A:') && m.overflowY === 'hidden' && !m.inert, JSON.stringify({ exp: m.exp, lbl: m.lbl, active: m.active }));
    check('NAV menu: large segmented control >= 56px high, <= 320px wide; links >= 44px', m.big.every((h) => h >= 56) && m.bigW <= 320.5 && m.links.every((h) => h >= 44), `big=${m.big} w=${m.bigW} minLink=${Math.min(...m.links)}`);
    await page.screenshot({ path: path.join(SHOTS, 'nav-menu-open-fr-390.png') });
    await page.click('.nb-lang-lg button[lang="en"]');
    await sleep(400);
    const afterSwitch = await page.evaluate(() => ({ open: document.querySelector('.nb-menu').classList.contains('is-open'), lang: document.documentElement.lang, other: document.querySelector('.nb-other').textContent,
      pressed: [...document.querySelectorAll('.nb-lang-lg button')].map((b) => b.getAttribute('aria-pressed')).join(','), item: document.querySelector('.nb-menu a').textContent }));
    check('B7/B8 menu stays open while the language changes; mobile button now shows Français', afterSwitch.open && afterSwitch.lang === 'en' && afterSwitch.other === 'Français' && afterSwitch.pressed === 'false,true' && afterSwitch.item === 'PORTFOLIO', JSON.stringify(afterSwitch));
    await page.screenshot({ path: path.join(SHOTS, 'nav-menu-open-en-390.png') });
    // focus trap: Tab from the last control wraps to the first
    const trapped = await page.evaluate(async () => {
      const seen = new Set();
      for (let i = 0; i < 25; i++) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        const a = document.activeElement; seen.add(a.closest('.nb-menu') ? 'menu' : a.closest('.nb-right') ? 'right' : 'OUT');
      }
      return [...seen].sort().join();
    });
    // real keyboard Tab presses
    await page.focus('.nb-lang-lg button[lang="en"]');
    await page.keyboard.press('Tab');
    const wrapped = await page.evaluate(() => ({ inMenuOrBar: !!(document.activeElement.closest('.nb-menu') || document.activeElement.closest('.nb-right')), tag: document.activeElement.className || document.activeElement.tagName }));
    check('NAV focus trap: Tab from the last menu control stays in menu/header controls', wrapped.inMenuOrBar && !trapped.includes('OUT'), `${wrapped.tag} ${trapped}`);
    await page.keyboard.press('Escape');
    await sleep(500);
    const esc = await page.evaluate(() => ({ open: document.querySelector('.nb-menu').classList.contains('is-open'), focus: document.activeElement.className, exp: document.querySelector('.nb-burger').getAttribute('aria-expanded'), ov: document.body.style.overflow }));
    check('NAV Escape closes the menu, focus back on the burger, scroll unlocked', !esc.open && esc.focus === 'nb-burger' && esc.exp === 'false' && esc.ov !== 'hidden', JSON.stringify(esc));
    // route change closes
    await page.click('.nb-burger');
    await sleep(500);
    await page.click('.nb-menu a[href="/tarifs"]');
    await page.waitForURL('**/tarifs');
    await sleep(600);
    check('NAV a route change closes the menu', !(await page.evaluate(() => document.querySelector('.nb-menu').classList.contains('is-open'))), '');
    // 14-REVIEW low 7: closing through a link gives the focus back to the burger (not <body>)
    check('NAV focus returns to the burger after a link closes the menu', await page.evaluate(() => document.activeElement === document.querySelector('.nb-burger')), await page.evaluate(() => document.activeElement.className || document.activeElement.tagName));
    // other-language button, closed menu
    await page.click('.nb-other');
    await sleep(300);
    check('B8c tapping the other-language button switches the site back', (await page.evaluate(() => document.documentElement.lang)) === 'fr' && (await page.textContent('.nb-other')) === 'English', '');
    await ctx.close();
  }
  // resize: open menu then go wide -> menu closes
  {
    const { ctx, page } = await open(browser, 1000, 800, '/contact');
    await page.click('.nb-burger');
    await sleep(400);
    await page.setViewportSize({ width: 1300, height: 800 });
    await sleep(400);
    check('NAV menu closes when the viewport becomes desktop', !(await page.evaluate(() => document.querySelector('.nb-menu').classList.contains('is-open'))) && (await page.evaluate(() => document.body.style.overflow)) !== 'hidden', '');
    await ctx.close();
  }
  // home hero: gradient behind the bar (screenshot for the by-eye comparison)
  {
    const { ctx, page } = await open(browser, 1440, 900, '/');
    await page.click('text=PASSER', { timeout: 8000 }).catch(() => {}); // skip the intro animation
    await sleep(2500);
    await page.screenshot({ path: path.join(SHOTS, 'home-1440.png'), clip: { x: 0, y: 0, width: 1440, height: 200 } });
    const bgi = await page.evaluate(() => getComputedStyle(document.querySelector('.nb-bar')).backgroundImage);
    check('NAV resting bar has the dark gradient', /linear-gradient/.test(bgi) && /rgba\(8, 8, 8, 0\.74\)/.test(bgi), bgi.slice(0, 80));
    await ctx.close();
  }
}

// ───────────────────────────── STATS ─────────────────────────────
async function stats(browser) {
  await scenario({ kpi: 'normal', legacyEvents: false });
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const { ctx, page, resp } = await open(browser, w, h, '/admin/stats?p=30', { admin: true, mobile });
    check(`STAT page loads ${w}`, resp?.status() === 200, `status ${resp?.status()}`);
    const d = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.catrow')].map((r) => ({
        name: r.querySelector('.catname b').textContent, share: r.querySelector('.share').textContent, badge: r.querySelector('.badge')?.textContent ?? null,
        cls: r.querySelector('.catname').className,
        views: r.querySelectorAll('.bar-line')[0].querySelector('.v').textContent, dls: r.querySelectorAll('.bar-line')[1].querySelector('.v').textContent,
        vw: parseFloat(r.querySelectorAll('.bar-track i')[0].style.width), dw: parseFloat(r.querySelectorAll('.bar-track i')[1].style.width),
        zero: r.querySelectorAll('.bar-line')[1].classList.contains('is-zero'),
        dBarShown: getComputedStyle(r.querySelectorAll('.bar-track i')[1]).display !== 'none',
        vPx: r.querySelectorAll('.bar-track i')[0].getBoundingClientRect().width,
      }));
      const tbl = [...document.querySelectorAll('#h-cat')][0].closest('section').querySelectorAll('table tbody tr');
      const table = [...tbl].map((tr) => [...tr.children].map((c) => c.textContent));
      const panel = document.querySelector('#h-cat').closest('section');
      const dev = document.querySelector('#h-dv').closest('section');
      return { rows, table, text: document.body.innerText, panelW: panel.getBoundingClientRect().width, devW: dev.getBoundingClientRect().width,
        panelTop: panel.getBoundingClientRect().top, devTop: dev.getBoundingClientRect().top, docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        legend: [...panel.querySelectorAll('.legend li')].map((l) => l.textContent), css: [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => /--c-day|--c-night/.test(r.cssText)); } catch { return false; } }) };
    });
    const names = d.rows.map((r) => r.name);
    check(`STAT rows sorted by views desc, 6 rows ${w}`, JSON.stringify(names) === JSON.stringify(['EVENTS', 'PORTRAITS', 'VOYAGES', 'ARCHITECTURE', 'Sans catégorie', 'Catégorie supprimée']), names.join(','));
    check(`STAT shares ${w}`, d.rows[0].share.replace(/\s/g, ' ').startsWith('50,5') && d.rows[4].share.startsWith('2,1') && d.rows[5].share.startsWith('0,9'), d.rows.map((r) => r.share).join(' | '));
    check(`B11 NULL -> « Sans catégorie », deleted -> « Catégorie supprimée » + badge ${w}`, d.rows[4].cls.includes('is-none') && d.rows[5].cls.includes('is-gone') && d.rows[5].badge === 'Supprimée' && d.rows[4].badge === null, `${d.rows[4].cls} / ${d.rows[5].cls} / ${d.rows[5].badge}`);
    check(`STAT separate scales: top views 100%, top downloads 100%, PORTRAITS downloads 30,2% (96/318) ${w}`,
      d.rows[0].vw === 100 && d.rows[0].dw === 100 && Math.abs(d.rows[1].dw - (96 / 318) * 100) < 0.1 && Math.abs(d.rows[1].vw - (1120 / 2140) * 100) < 0.1, `${d.rows[1].vw.toFixed(1)} / ${d.rows[1].dw.toFixed(1)}`);
    check(`STAT zero downloads: no bar, muted value ${w}`, d.rows[4].zero && !d.rows[4].dBarShown && d.rows[4].dls.startsWith('0'), '');
    const nb = (t) => t.replace(/[\s  ]/g, '').replace(/vues|téléchargements/g, '');
    const bars = d.rows.map((r) => [r.name, nb(r.views), nb(r.dls)]);
    const tab = d.table.map((r) => [r[0], nb(r[1]), nb(r[3])]);
    check(`B12 alternative table has the same values as the bars ${w}`, JSON.stringify(bars) === JSON.stringify(tab), JSON.stringify(tab[0]));
    const sum = d.rows.reduce((a, r) => a + Number(nb(r.views)), 0);
    check(`B10 sum of category views = KPI total views ${w}`, sum === 4234 && /4\s?234/.test(d.text.replace(/[  ]/g, ' ')), `sum=${sum}`);
    check(`STAT legend (2 series) + no day/night panel + no --c-day tokens ${w}`, d.legend.length === 2 && !/Jour \/ nuit|Mode du site à la vue/.test(d.text) && !d.css, d.legend.join('|'));
    if (!mobile) check('STAT desktop grid: category panel ~2x the devices panel, same row', d.panelW > d.devW * 1.7 && Math.abs(d.panelTop - d.devTop) < 4, `${d.panelW.toFixed(0)} vs ${d.devW.toFixed(0)}`);
    else check('STAT mobile: single column, no overflow', d.devTop > d.panelTop + 100 && d.docOverflow <= 0 && Math.abs(d.panelW - d.devW) < 4, `overflow ${d.docOverflow}`);
    // text size >= 14 for the new panel
    const small = await page.evaluate(() => [...document.querySelectorAll('#h-cat ~ *, #h-cat, .catlist *, .legend-note')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14 && getComputedStyle(e).position !== 'absolute').map((e) => e.textContent.trim().slice(0, 20)));
    check(`STAT panel text >= 14px ${w}`, small.length === 0, small.join(','));
    await page.locator('#h-cat').scrollIntoViewIfNeeded();
    await page.locator('#h-cat').evaluate((e) => e.closest('section').scrollIntoView());
    await sleep(300);
    await page.screenshot({ path: path.join(SHOTS, `stats-categories-${w}.png`) });
    await page.locator('#h-cat').evaluate((e) => e.closest('section').querySelector('details').setAttribute('open', ''));
    await sleep(200);
    await page.locator('#h-cat').evaluate((e) => e.closest('section').scrollIntoView());
    await page.screenshot({ path: path.join(SHOTS, `stats-categories-tables-${w}.png`) });
    await ctx.close();
  }
  // empty (90 jours button only when not already on 90)
  await scenario({ kpi: 'empty' });
  {
    const { ctx, page } = await open(browser, 1440, 900, '/admin/stats?p=30', { admin: true });
    const t = await page.evaluate(() => { const s = document.querySelector('#h-cat')?.closest('section'); return s ? s.innerText : null; });
    const btn = await page.locator('a:has-text("Afficher 90 jours")').count();
    check('STAT empty period: message + hint + « Afficher 90 jours »', !!t && /Aucune vue ni aucun téléchargement sur cette période/.test(t) && /Essayez une période plus longue/.test(t) && btn === 1, (t ?? 'no panel').slice(0, 60).replace(/s+/g, ' '));
    await page.screenshot({ path: path.join(SHOTS, 'stats-empty-1440.png') });
    await ctx.close();
    const o = await open(browser, 1440, 900, '/admin/stats?p=90', { admin: true });
    check('STAT empty on 90 days: no useless 90 button', (await o.page.locator('a:has-text("Afficher 90 jours")').count()) === 0, '');
    await o.ctx.close();
  }
  // legacy database: no `categories` key (and day_night present): page renders, panel explains
  await scenario({ kpi: 'legacy' });
  {
    const { ctx, page, resp } = await open(browser, 1440, 900, '/admin/stats?p=30', { admin: true });
    const t = await page.evaluate(() => document.querySelector('#h-cat')?.closest('section')?.innerText ?? '');
    check('STAT tolerant to a database without `categories`: 200, panel says it is not available yet, other panels intact', resp?.status() === 200 && /pas encore disponible/.test(t) && (await page.locator('#h-dv').count()) === 1, t.slice(0, 80));
    await page.screenshot({ path: path.join(SHOTS, 'stats-legacy-1440.png') });
    await ctx.close();
  }
  // RPC error
  await scenario({ kpi: 'error' });
  {
    const { ctx, page, resp } = await open(browser, 1440, 900, '/admin/stats?p=30', { admin: true });
    const alert = await page.locator('.alert').innerText().catch(() => '');
    check('STAT kpi_dashboard RPC error: error alert + retry, no crash', resp?.status() === 200 && /Impossible de charger les statistiques/.test(alert), alert.slice(0, 60));
    await page.screenshot({ path: path.join(SHOTS, 'stats-error-1440.png') });
    await ctx.close();
  }
  // only "Sans catégorie"
  await scenario({ kpi: 'onlyNull' });
  {
    const { ctx, page } = await open(browser, 1440, 900, '/admin/stats?p=30', { admin: true });
    const rows = await page.locator('.catrow .catname b').allInnerTexts();
    const share = await page.locator('.catrow .share').first().innerText();
    check('STAT only uncategorised events -> a single « Sans catégorie » row at 100 %', rows.length === 1 && rows[0] === 'Sans catégorie' && share.startsWith('100'), `${rows} ${share}`);
    await ctx.close();
  }
  await scenario({ kpi: 'normal' });
}

// ───────────────────────────── WRITE SIDE ─────────────────────────────
async function post(body, headers = {}) {
  return fetch(`${BASE}/api/track`, { method: 'POST', body: JSON.stringify(body), headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', 'content-type': 'text/plain', ...headers } });
}
async function track() {
  await scenario({ legacyEvents: false });
  const last = async () => { await sleep(350); const e = (await mockEvents()).events; return e[e.length - 1]; };
  let r = await post({ type: 'view', photo_id: IDS.pfBoth, category: 'portraits' });
  let ev = await last();
  check('TRACK portfolio view: claimed slug valid + photo linked -> that category', r.status === 204 && ev?.category_id === IDS.PORTRAITS && ev.photo_id === IDS.pfBoth && !('is_day' in ev), JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.pfBoth, category: 'zzz-forged' });
  ev = await last();
  check('TRACK unknown category slug -> 204, falls back to the default category (photo linked to it)', r.status === 204 && ev?.category_id === IDS.EVENTS, JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.pfEventsOnly, category: 'portraits' });
  ev = await last();
  check('TRACK existing slug but photo NOT linked to it -> default category, never the forged one', r.status === 204 && ev?.category_id === IDS.EVENTS, JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.pfNone, category: 'portraits' });
  ev = await last();
  check('TRACK photo linked to nothing -> category NULL (Sans catégorie)', r.status === 204 && ev?.category_id === null, JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.pfBoth, category: "x'; DROP TABLE categories;--" });
  ev = await last();
  check('TRACK malformed slug (injection attempt) -> 204, default category', r.status === 204 && ev?.category_id === IDS.EVENTS, JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.pfBoth, category: { $ne: 1 } });
  ev = await last();
  check('TRACK non-string category -> ignored', r.status === 204 && ev?.category_id === IDS.EVENTS, JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.albumPhotoP, category: 'events' });
  ev = await last();
  check('TRACK album photo: the album category wins over any client hint', r.status === 204 && ev?.category_id === IDS.PORTRAITS && ev.album_id === 'a1000000-0000-4000-8000-000000000001', JSON.stringify(ev));
  r = await post({ type: 'view', photo_id: IDS.albumPhotoN });
  ev = await last();
  check('TRACK album photo, album without category -> NULL', r.status === 204 && ev?.category_id === null && ev.album_id === 'a2000000-0000-4000-8000-000000000002', JSON.stringify(ev));
  const before = (await mockEvents()).events.length;
  r = await post({ type: 'view', photo_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', category: 'portraits' });
  await sleep(300);
  check('TRACK unknown photo -> 204 and nothing written', r.status === 204 && (await mockEvents()).events.length === before, '');
  r = await post({ type: 'download', photo_id: IDS.pfBoth });
  check('TRACK only `view` is accepted from the client (400)', r.status === 400, `${r.status}`);

  // legacy database: events.category_id does not exist yet -> event kept, written without it
  await scenario({ legacyEvents: true });
  r = await post({ type: 'view', photo_id: IDS.pfBoth, category: 'portraits' });
  await sleep(500);
  const s = await mockEvents();
  check('TRACK database without events.category_id: first insert rejected, retried without it, event kept', r.status === 204 && s.attempts.length === 2 && 'category_id' in s.attempts[0] && !('category_id' in s.attempts[1]) && s.events.length === 1 && s.events[0].photo_id === IDS.pfBoth, JSON.stringify(s.attempts.map((a) => Object.keys(a).includes('category_id'))));
  await scenario({ legacyEvents: false });
}

// 14-REVIEW M1: the lightbox must live INSIDE [data-track-category] so a view first seen there carries the page category.
async function lightboxScope(browser) {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const { ctx, page, resp } = await open(browser, 1440, 900, '/portfolio/portraits');
  await ctx.route('https://mock.test/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
  const tile = page.locator('.ph-grid button').first();
  if (resp?.status() !== 200 || (await tile.count()) === 0) { check('LIGHTBOX scope: /portfolio/portraits renders a grid with the mock', false, `status ${resp?.status()}`); await ctx.close(); return; }
  await tile.click();
  await sleep(600);
  const r = await page.evaluate(() => {
    const box = document.querySelector('[data-track-category]');
    const img = document.querySelector('[role="dialog"] img');
    return { cat: box?.getAttribute('data-track-category'), grid: !!box?.querySelector('.ph-grid'), imgInside: !!(img && img.closest('[data-track-category]')), dlg: !!img };
  });
  check('LIGHTBOX scope: the open lightbox image sits inside [data-track-category=portraits]', r.cat === 'portraits' && r.grid && r.dlg && r.imgInside, JSON.stringify(r));
  await ctx.close();
}

async function beacon(browser) {
  // The REAL ViewBeacon in a real browser: an <img> inside [data-track-category] is injected, the browser loads it (routed to a local PNG),
  // the beacon posts to the REAL /api/track which writes to the mock.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const { ctx, page } = await open(browser, 1440, 900, '/contact');
  await ctx.route('https://mock.test/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', body: png }));
  await scenario({ legacyEvents: false });
  await page.evaluate(() => {
    const wrap = document.createElement('div');
    wrap.setAttribute('data-track-category', 'portraits');
    wrap.style.cssText = 'position:fixed;top:200px;left:200px;width:300px;height:300px;z-index:5';
    const img = new Image(); img.src = 'https://mock.test/p1.jpg'; img.style.cssText = 'width:300px;height:300px;display:block';
    wrap.appendChild(img); document.body.appendChild(wrap);
    const plain = document.createElement('div');
    plain.style.cssText = 'position:fixed;top:200px;left:600px;width:300px;height:300px;z-index:5';
    const img2 = new Image(); img2.src = 'https://mock.test/p2.jpg'; img2.style.cssText = 'width:300px;height:300px;display:block';
    plain.appendChild(img2); document.body.appendChild(plain);
  });
  await sleep(2800); // dwell 1000 ms + IO + network
  const e = (await mockEvents()).events;
  const a = e.find((x) => x.photo_id === IDS.pfBoth);
  const b = e.find((x) => x.photo_id === IDS.pfEventsOnly);
  check('BEACON image inside [data-track-category=portraits] -> view attributed to PORTRAITS (validated server-side)', a?.category_id === IDS.PORTRAITS && a.type === 'view', JSON.stringify(a));
  check('BEACON image outside any container -> default category fallback (no hint sent)', b?.category_id === IDS.EVENTS, JSON.stringify(b));
  await ctx.close();
}

const browser = await launch();
try {
  await topBar(browser);
  await topBarBehaviour(browser);
  await stats(browser);
  await track();
  await beacon(browser);
  await lightboxScope(browser);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify(results, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
