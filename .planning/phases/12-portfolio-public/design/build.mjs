// Generates the phase 12 screens into ./screens. Run: node build.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { head, chrome, footer, heading, grid, COPY } from './lib.mjs';
const root = dirname(fileURLToPath(import.meta.url));
const out = root; // screens live next to tokens.css / design.css / assets/

// Category names are ILLUSTRATIVE (admin-defined, phase 11). Photos are the real files of the repo, reused across categories.
const CATS = [['EVENTS', '/portfolio'], ['DJS', '/portfolio/djs'], ['CORPORATE', '/portfolio/corporate'], ['PORTRAITS', '/portfolio/portraits']];
const EVENTS = ['hero', 'gauche', 'i1022', 'milieu', 'f1', 'i1684', 'droite', 'onesh', 'f108', 'i8028'];
const DJS = ['milieu', 'f108', 'gauche', 'hero', 'droite', 'i1684', 'f1'];

const pages = {};
const page = (name, title, lang, body) => { pages[name] = head(title, lang, ['tokens.css', 'design.css']) + chrome(lang) + '<main id="main">' + body + '</main>' + footer() + '</body></html>'; };

for (const lang of ['fr', 'en']) {
  const c = COPY[lang];
  const sfx = lang === 'fr' ? '' : '-en';
  page(`01-selector-closed${sfx}`, 'Portfolio — sélecteur fermé', lang,
    heading({ lang, current: 'EVENTS', cats: CATS }) + grid({ lang, photos: EVENTS, slug: 'events' }));
  page(`02-selector-open${sfx}`, 'Portfolio — sélecteur ouvert', lang,
    heading({ lang, current: 'EVENTS', cats: CATS, state: 'open', kbd: 1 }) + grid({ lang, photos: EVENTS, slug: 'events' }));
  page(`03-category-grid${sfx}`, 'Portfolio — catégorie DJS', lang,
    heading({ lang, current: 'DJS', cats: CATS }) + grid({ lang, photos: DJS, slug: 'djs' }));
  page(`04-category-empty${sfx}`, 'Portfolio — catégorie vide', lang,
    heading({ lang, current: 'EVENTS', cats: CATS, state: 'closed' }).replace('aria-expanded="false"', 'aria-expanded="false"') +
    `<section class="state" role="status"><h2>${c.empty}</h2><p>${c.emptyHint}</p><a class="go" href="/portfolio">${c.back('EVENTS')}</a></section>`.replace('EVENTS', 'EVENTS'));
  page(`05-not-found${sfx}`, 'Portfolio — slug inconnu (404)', lang,
    heading({ lang, current: '—', cats: CATS }).replace('<span class="sr">' + c.catLabel + ' </span>—', `<span class="sr">${c.catLabel} </span>${lang === 'fr' ? 'AUCUNE' : 'NONE'}`) +
    `<section class="nf"><p class="code">404</p><h2>${c.nf}</h2><p>${c.nfText}</p><a class="go" href="/portfolio">${c.nfBack}</a></section>`);
  page(`06-single-category${sfx}`, 'Portfolio — une seule catégorie', lang,
    heading({ lang, current: 'EVENTS', cats: CATS.slice(0, 1), state: 'single' }) + grid({ lang, photos: EVENTS, slug: 'events' }));
  page(`07-portfolio-empty${sfx}`, 'Portfolio — aucune photo du tout', lang,
    heading({ lang, current: 'EVENTS', cats: CATS.slice(0, 1), state: 'single' }) +
    `<section class="state" role="status"><h2>${c.emptyAll}</h2><p>${c.emptyAllHint}</p></section>`);
  page(`08-no-js${sfx}`, 'Portfolio — sans JavaScript', lang,
    heading({ lang, current: 'DJS', cats: CATS, state: 'nojs' }) + grid({ lang, photos: DJS, slug: 'djs' }));
}
// 04: the empty category is a NON-default category (current = MARIAGES, absent from the list is normal: D-07 hides it)
pages['04-category-empty'] = pages['04-category-empty'].replace(/<span class="sr">Catégorie : <\/span>EVENTS/, '<span class="sr">Catégorie : </span>MARIAGES');
pages['04-category-empty-en'] = pages['04-category-empty-en'].replace(/<span class="sr">Category: <\/span>EVENTS/, '<span class="sr">Category: </span>WEDDINGS');
pages['04-category-empty'] = pages['04-category-empty'].replace('<span class="sr">Catégorie : </span>MARIAGES</span>', '<span class="sr">Catégorie : </span>MARIAGES</span>');

for (const [n, h] of Object.entries(pages)) writeFileSync(join(out, n + '.html'), h);
console.log(Object.keys(pages).length, 'screens');
