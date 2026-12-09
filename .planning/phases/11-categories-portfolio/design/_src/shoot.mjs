// usage: node shoot.mjs <designDir> <playwrightModuleDir>
// Produit shots/<nom>-<mobile|desktop>.png et measure-report.json (overflow, taille texte, cibles tactiles, contraste AA).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [dir, pw] = process.argv.slice(2);
const { chromium } = createRequire(path.join(pw, 'x.js'))('playwright');
const files = fs.readdirSync(dir).filter((f) => /^\d\d.*\.html$/.test(f)).sort();
fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
const VPS = { mobile: { width: 390, height: 844, dpr: 2, mobile: true }, desktop: { width: 1440, height: 900, dpr: 1, mobile: false } };

const measure = () => {
  const out = { overflow: null, smallText: [], smallTap: [], lowContrast: [] };
  const de = document.documentElement;
  out.overflow = de.scrollWidth > innerWidth ? `scrollWidth ${de.scrollWidth} > ${innerWidth}` : null;
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [0, 0, 0, 0]; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; };
  const over = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const bgOf = (el) => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(getComputedStyle(e).backgroundColor); let base = [10, 10, 10, 1]; for (let i = chain.length - 1; i >= 0; i--) { const c = parse(chain[i]); if (c[3] > 0) base = over(c, base); } return base; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const label = (el) => (el.tagName + '.' + [...el.classList].join('.') + ' "' + (el.textContent || '').trim().slice(0, 30) + '"');
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walker.nextNode());) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || seen.has(el) || !visible(el) || el.closest('.sr-only')) continue; seen.add(el);
    const s = getComputedStyle(el); const fs = parseFloat(s.fontSize);
    const isLabel = el.closest('.chip,.ph,.adm-nav,.adm-right,.lbl12,.cnt');
    if (fs < (isLabel ? 12 : 14) - 0.01) out.smallText.push(label(el) + ' ' + fs + 'px');
    const fg = parse(s.color); const bg = bgOf(el); const fgc = over(fg, bg); const need = (fs >= 24 || (fs >= 18.66 && +s.fontWeight >= 700)) ? 3 : 4.5;
    const r = ratio(fgc, bg); if (r < need) out.lowContrast.push(label(el) + ' ' + r.toFixed(2) + ' < ' + need);
  }
  if (innerWidth <= 820) {
    for (const el of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=switch],[role=radio],[role=checkbox]')) {
      if (!visible(el) || el.closest('.sr-only') || el.classList.contains('inline')) continue;
      const r = el.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.smallTap.push(label(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    }
  }
  return out;
};

const browser = await chromium.launch();
const report = {};
for (const [vpName, vp] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, isMobile: vp.mobile, hasTouch: vp.mobile });
  const page = await ctx.newPage();
  for (const f of files) {
    await page.goto(pathToFileURL(path.resolve(dir, f)).href); await page.waitForLoadState('load');
    await page.screenshot({ path: path.join(dir, 'shots', f.replace('.html', '') + '-' + vpName + '.png'), fullPage: true });
    const m = await page.evaluate(measure);
    report[f + ' @' + vpName] = m;
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(dir, 'measure-report.json'), JSON.stringify(report, null, 1));
let bad = 0;
for (const [k, v] of Object.entries(report)) { const n = (v.overflow ? 1 : 0) + v.smallText.length + v.smallTap.length + v.lowContrast.length; bad += n; console.log((n ? 'FAIL ' : 'ok   ') + k + (n ? ' ' + JSON.stringify(v) : '')); }
console.log('TOTAL violations:', bad);
