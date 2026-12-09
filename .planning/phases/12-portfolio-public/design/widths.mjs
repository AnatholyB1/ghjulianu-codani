// Check P12-A07: no horizontal overflow and column count at intermediate widths. PW_DIR=<dir with node_modules/playwright> node widths.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(process.env.PW_DIR, 'package.json'))('playwright');
const b = await chromium.launch({ channel: 'chrome' });
let bad = 0;
for (const w of [360, 560, 561, 768, 1099, 1100, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  for (const f of ['01-selector-closed', '02-selector-open', '01-selector-closed-en']) {
    await p.goto(pathToFileURL(join(here, f + '.html')).href);
    const r = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, cols: getComputedStyle(document.querySelector('.ph-grid')).columnCount,
      overlap: (() => { const t = document.querySelector('.ph-title').getBoundingClientRect(), s = document.querySelector('.cs-btn').getBoundingClientRect(); return !(t.right <= s.left || s.right <= t.left || t.bottom <= s.top || s.bottom <= t.top) ? 1 : 0; })() }));
    const ok = r.o <= 0 && !r.overlap; if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', w, f, JSON.stringify(r));
  }
  await p.close();
}
await b.close(); process.exit(bad ? 1 : 0);
