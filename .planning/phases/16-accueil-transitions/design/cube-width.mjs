// Check P16-A10/A13: cube width/height and overflow per viewport. PW_DIR=<dir with node_modules/playwright> node cube-width.mjs
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(process.env.PW_DIR, 'package.json'))('playwright');
const b = await chromium.launch({ channel: 'chrome' });
for (const w of [390, 760, 761, 900, 1100, 1440, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  for (const f of ['03-home-cube-A', '04-home-cube-B', '05-home-cube-C']) {
    await p.goto(pathToFileURL(join(here, f + '.html')).href);
    const r = await p.evaluate(() => { const c = document.querySelector('.cube').getBoundingClientRect(); return { w: Math.round(c.width), h: Math.round(c.height), overflow: document.documentElement.scrollWidth - innerWidth }; });
    console.log(w, f, JSON.stringify(r));
  }
  await p.close();
}
await b.close();
