// Render + measure prototypes. usage: node measure.mjs <dir> <file-regex> [report-name]
// Playwright is resolved from a sibling worktree install (no install in this worktree); Chrome channel is used.
import { createRequire } from 'node:module';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire('C:/ghjulianu-codani/.claude/worktrees/agent-a78a357cf21834f00/package.json');
const { chromium } = require('playwright');
const DIR = process.argv[2], RE = new RegExp(process.argv[3] || '.*'), NAME = process.argv[4] || 'measure-report.json';
const pages = readdirSync(DIR).filter((f) => f.endsWith('.html') && RE.test(f) && f !== 'gallery.html');
const shots = join(DIR, 'shots'); mkdirSync(shots, { recursive: true });
const VPS = [['mobile', { width: 390, height: 844 }, 2], ['desktop', { width: 1440, height: 900 }, 1], ...(process.env.EXTRA ? [['w1024', { width: 1024, height: 768 }, 1], ['w1180', { width: 1180, height: 800 }, 1], ['w1181', { width: 1181, height: 800 }, 1], ['w1280', { width: 1280, height: 800 }, 1], ['w360', { width: 360, height: 740 }, 1], ['w320', { width: 320, height: 640 }, 1]] : [])];
const SHOOT = new Set(['mobile', 'desktop']);
const browser = await chromium.launch({ channel: 'chrome' });
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const report = [];
for (const [vn, vp, dpr] of VPS) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dpr, hasTouch: vn === 'mobile', isMobile: vn === 'mobile' });
  for (const f of pages) {
    const page = await ctx.newPage();
    await page.goto(pathToFileURL(join(DIR, f)).href);
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
    await page.waitForLoadState('load');
    await page.waitForTimeout(250);
    if (SHOOT.has(vn)) await page.screenshot({ path: join(shots, `${f.replace('.html', '')}-${vn}.png`), fullPage: true });
    const m = await page.evaluate(() => {
      const out = { overflowX: document.documentElement.scrollWidth - innerWidth, docH: document.documentElement.scrollHeight, small: [], tap: [], contrast: [], navFit: null };
      const parse = (s) => s.match(/[\d.]+/g).map(Number);
      const bgOf = (el) => { let e = el; const layers = []; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) { layers.push(c); if (c.length === 3 || c[3] === 1) break; } e = e.parentElement; } let base = [8, 8, 8]; for (const l of layers.reverse()) { const a = l.length === 4 ? l[3] : 1; base = base.map((b, i) => Math.round(l[i] * a + b * (1 - a))); } return base; };
      const vis = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
      while (w.nextNode()) {
        const n = w.currentNode; if (!n.textContent.trim()) continue; const el = n.parentElement;
        if (!vis(el) || el.closest('.sr-only') || el.closest('svg') || el.closest('script,style')) continue;
        const cs = getComputedStyle(el); const fs = parseFloat(cs.fontSize);
        if (fs < 13.99 && !seen.has(el)) { seen.add(el); out.small.push(`${fs}px "${n.textContent.trim().slice(0, 30)}"`); }
        // text over photos is excluded from the flat-background contrast check (scrim guarantees it; see contract)
        if (el.closest('.card')) continue;
        out.contrast.push([parse(cs.color).slice(0, 3), bgOf(el), fs, cs.fontWeight, n.textContent.trim().slice(0, 24)]);
      }
      for (const el of document.querySelectorAll('a,button,summary,[role=button],input,[tabindex="0"]')) {
        if (el.closest('.sr-only') || !vis(el)) continue; const r = el.getBoundingClientRect();
        if (r.height < 43.5 || r.width < 43.5) out.tap.push(`${el.tagName} ${Math.round(r.width)}x${Math.round(r.height)} "${el.textContent.trim().slice(0, 20)}"`);
      }
      const nav = document.querySelector('.nav');
      if (nav) { const kids = [...nav.querySelectorAll('.nav-logo,.nav-links,.lang,.nav-right')].filter(vis); const r = nav.getBoundingClientRect(); const rects = kids.map((k) => k.getBoundingClientRect()); let overlap = false; rects.forEach((a, i) => rects.forEach((b, j) => { if (j > i && a.right > b.left + 0.5 && a.left < b.right - 0.5) overlap = true; })); out.navFit = { h: Math.round(r.height), overflow: nav.scrollWidth - nav.clientWidth, overlap, rightEdge: Math.round(Math.max(...rects.map((x) => x.right))), vw: innerWidth }; }
      const wheels = [...document.querySelectorAll('.wheel')].map((e) => Math.round(e.getBoundingClientRect().height));
      if (wheels.length) out.wheels = wheels;
      const act = document.querySelectorAll('.wheel.is-active').length; if (document.querySelector('.wheel')) out.activeWheels = act;
      return out;
    });
    const bad = [];
    for (const [fg, bg, fs, fw, t] of m.contrast) { const a = lum(fg), b = lum(bg); const cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); const large = fs >= 24 || (fs >= 18.66 && +fw >= 700); if (cr < (large ? 3 : 4.5)) bad.push(`${cr.toFixed(2)} "${t}" fg=${fg} bg=${bg}`); }
    report.push({ page: f, vp: vn, overflowX: m.overflowX, docH: m.docH, smallText: [...new Set(m.small)], smallTap: [...new Set(m.tap)], lowContrast: [...new Set(bad)], navFit: m.navFit, wheels: m.wheels, activeWheels: m.activeWheels });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(DIR, NAME), JSON.stringify(report, null, 1));
for (const r of report) console.log(`${r.vp.padEnd(7)} ${r.page.padEnd(34)} ovX=${r.overflowX} small=${r.smallText.length} tap=${r.smallTap.length} contrast=${r.lowContrast.length} docH=${r.docH}${r.navFit ? ` nav(h=${r.navFit.h},ovf=${r.navFit.overflow},overlap=${r.navFit.overlap})` : ''}${r.wheels ? ` wheels=${r.wheels} active=${r.activeWheels}` : ''}`);
