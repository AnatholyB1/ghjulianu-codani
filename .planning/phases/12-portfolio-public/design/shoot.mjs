// Renders every NN-*.html of a design dir at 390x844@2x and 1440x900@1 (full page) and measures them.
// Usage: PW_DIR=<dir containing node_modules/playwright> node shoot.mjs <designDir> [filterRegex]
// Output: <designDir>/shots/*.png + <designDir>/measure-report.json. Exit 1 when a hard check fails.
// Hard checks: no horizontal overflow, NEW text >= 14px, tap targets >= 44px, AA contrast (4.5, large 3).
// Elements inside .ctx (site chrome owned by phase 14) and [data-mini] (storyboard thumbnails) are excluded.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = resolve(process.argv[2]);
const filter = process.argv[3] ? new RegExp(process.argv[3]) : /./;
const require = createRequire(join(process.env.PW_DIR, 'package.json'));
const { chromium } = require('playwright');
mkdirSync(join(dir, 'shots'), { recursive: true });
const VIEWS = { m: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, d: { width: 1440, height: 900, deviceScaleFactor: 1 } };

const measure = () => {
  const out = { overflow: document.documentElement.scrollWidth > window.innerWidth + 0.5, small: [], tap: [], contrast: [] };
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = { r: 8, g: 8, b: 8, a: 1 }; for (const e of chain.reverse()) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) bg = over(c, bg); } return bg; };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40);
  const skip = (el) => el.closest('.ctx,[data-mini],.sr,[hidden],svg');
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (seen.has(el) || skip(el)) continue; seen.add(el);
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || !el.getClientRects().length) continue;
    const px = parseFloat(cs.fontSize); if (px < 14) out.small.push({ t: label(el), px });
    const fg = parse(cs.color); fg.a *= opacityOf(el);
    // images behind text (overlays) are measured against the worst case: a flagged background colour via data-bg
    const bgEl = el.closest('[data-bg]'); const bg = bgEl ? parse(bgEl.dataset.bg) : bgOf(el);
    const c = over(fg, bg); const L1 = lum(c), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const large = px >= 24 || (px >= 18.66 && parseInt(cs.fontWeight) >= 700); const need = large ? 3 : 4.5;
    if (ratio < need) out.contrast.push({ t: label(el), ratio: +ratio.toFixed(2), need });
  }
  for (const el of document.querySelectorAll('a[href],button,[role=switch],input,select,summary')) {
    if (el.closest('.ctx,[data-mini]')) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden') continue;
    if (r.width < 43.5 || r.height < 43.5) out.tap.push({ t: label(el), w: Math.round(r.width), h: Math.round(r.height) });
  }
  return out;
};

const browser = await chromium.launch({ channel: 'chrome' });
const files = readdirSync(dir).filter((f) => /^\d\d-.*\.html$/.test(f) && filter.test(f));
const report = []; let bad = 0;
for (const [vk, vp] of Object.entries(VIEWS)) {
  const { width, height, ...rest } = vp;
  const ctx = await browser.newContext({ viewport: { width, height }, ...rest, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const f of files) {
    await page.goto(pathToFileURL(join(dir, f)).href);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    const name = f.replace('.html', '') + (vk === 'm' ? '-m' : '-d');
    await page.screenshot({ path: join(dir, 'shots', name + '.png'), fullPage: true });
    const m = await page.evaluate(measure);
    const fail = m.overflow || m.small.length || m.tap.length || m.contrast.length;
    if (fail) bad++;
    report.push({ screen: name, ...m, pass: !fail });
    console.log((fail ? 'FAIL ' : 'ok   ') + name + (fail ? ' ' + JSON.stringify({ o: m.overflow, s: m.small.slice(0, 3), t: m.tap.slice(0, 3), c: m.contrast.slice(0, 3) }) : ''));
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(dir, 'measure-report.json'), JSON.stringify(report, null, 1));
console.log(`${report.length - bad}/${report.length} pass`);
process.exit(bad ? 1 : 0);
