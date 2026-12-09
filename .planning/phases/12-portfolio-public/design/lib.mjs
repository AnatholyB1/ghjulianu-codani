// Shared helpers for the v1.2 public mockups (phases 12 + 16).
export const A = (n) => `assets/${n}.jpg`;           // relative to a design dir that has its own assets/ (16 uses ../../12-.../assets via prefix)
export const PHOTOS = {
  hero:   { f: 'furtive-109', w: 900, h: 600,  alt: 'Photographie de club, vue large' },
  gauche: { f: 'gauche',      w: 900, h: 1350, alt: 'Portrait en soirée' },
  milieu: { f: 'milieu',      w: 900, h: 1350, alt: 'DJ en cabine' },
  droite: { f: 'droite',      w: 900, h: 1350, alt: 'Foule sous les lumières' },
  f1:     { f: 'furtive-1',   w: 900, h: 1350, alt: 'Photographie de club' },
  i1022:  { f: 'IMG_1022-2',  w: 900, h: 600,  alt: 'Ambiance de festival' },
  i1684:  { f: 'IMG_1684',    w: 900, h: 600,  alt: 'Moment capturé' },
  onesh:  { f: 'oneshw_1',    w: 900, h: 1351, alt: 'Soirée ONESH' },
  f108:   { f: 'furtive-108', w: 900, h: 600,  alt: 'Photographie de club, plan large' },
  i8028:  { f: 'IMG_8028',    w: 559, h: 1276, alt: 'Silhouette en contre-jour' },
};

export const head = (title, lang = 'fr', css = ['tokens.css', 'design.css']) =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>${css.map((c) => `<link rel="stylesheet" href="${c}">`).join('')}</head><body>`;

export const chrome = (lang = 'fr') => `<header class="nav ctx"><a class="logo" href="#">Ghjulianu Codani</a>
<nav class="links" aria-label="${lang === 'fr' ? 'Navigation principale' : 'Main navigation'}"><a class="on" href="#" aria-current="page">PORTFOLIO</a><a href="#">${lang === 'fr' ? 'ALBUMS' : 'ALBUMS'}</a><a href="#">${lang === 'fr' ? 'À PROPOS' : 'ABOUT'}</a><a href="#">${lang === 'fr' ? 'TARIFS' : 'PRICING'}</a><a href="#">CONTACT</a></nav>
<button class="burger" aria-label="${lang === 'fr' ? 'Ouvrir le menu' : 'Open menu'}"><i></i><i></i></button></header>`;

export const footer = () => `<footer class="foot ctx">© 2026 Ghjulianu Codani</footer>`;

const chev = `<svg class="chev" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 5l5 5 5-5"/></svg>`;

export const COPY = {
  fr: {
    label: 'PHOTOGRAPHIE', title: 'Portfolio',
    help: 'Cliquez sur la catégorie pour changer de portfolio.',
    catLabel: 'Catégorie :', list: 'Catégories du portfolio',
    live: (n, name) => `${name} : ${n} photos`,
    open: (i, n) => `Ouvrir la photo ${i} sur ${n}`,
    empty: "Aucune photo dans cette catégorie pour l'instant", emptyHint: 'Revenez bientôt : de nouvelles photos arrivent régulièrement.',
    back: (n) => `VOIR ${n}`,
    nf: 'Catégorie introuvable', nfText: "Cette catégorie n'existe pas ou n'existe plus. Choisissez-en une dans la liste ci-dessus.",
    nfBack: 'VOIR LE PORTFOLIO', emptyAll: "Le portfolio est en cours de préparation", emptyAllHint: 'Les premières photos arrivent bientôt.',
    nojs: 'Catégories',
  },
  en: {
    label: 'PHOTOGRAPHY', title: 'Portfolio',
    help: 'Click the category to switch portfolio.',
    catLabel: 'Category:', list: 'Portfolio categories',
    live: (n, name) => `${name}: ${n} photos`,
    open: (i, n) => `Open photo ${i} of ${n}`,
    empty: 'No photos in this category yet', emptyHint: 'Check back soon: new photos are added regularly.',
    back: (n) => `VIEW ${n}`,
    nf: 'Category not found', nfText: 'This category does not exist (any more). Pick one from the list above.',
    nfBack: 'VIEW PORTFOLIO', emptyAll: 'The portfolio is being prepared', emptyAllHint: 'The first photos are coming soon.',
    nojs: 'Categories',
  },
};

/** Heading + selector. state: closed | open | single | nojs. current = name. cats = list of [name, href]. */
export function heading({ lang = 'fr', current, cats, state = 'closed', kbd = null }) {
  const c = COPY[lang];
  const open = state === 'open', single = state === 'single';
  const btn = single ? `<p class="cs-btn"><span class="sr">${c.catLabel} </span>${current}</p>` : `<button class="cs-btn${kbd === 'btn' ? ' kbd' : ''}" type="button" aria-expanded="${open}" aria-controls="cs-list" aria-describedby="cs-help"><span><span class="sr">${c.catLabel} </span>${current}</span>${single ? '' : chev}</button>`;
  const list = `<ul id="cs-list" class="cs-list" aria-label="${c.list}">${cats.map(([n, h], i) => `<li><a href="${h}"${n === current ? ' aria-current="page"' : ''}${kbd === i ? ' class="kbd"' : ''}>${n}</a></li>`).join('')}</ul>`;
  const sel = state === 'nojs'
    ? `<ul class="nojs" aria-label="${c.nojs}">${cats.map(([n, h]) => `<li><a href="${h}"${n === current ? ' aria-current="page"' : ''}>${n}</a></li>`).join('')}</ul>`
    : `<div class="cs${open ? ' open' : ''}${single ? ' single' : ''}">${btn}${single ? '' : list}</div>`;
  return `<section class="ph-head" aria-labelledby="ph-h1"><p class="ph-label">${c.label}</p>
<div class="ph-row"><h1 id="ph-h1" class="ph-title" tabindex="-1">${c.title}</h1>${state === 'nojs' ? '' : '<span class="ph-sep" aria-hidden="true"></span>'}${state === 'nojs' ? '' : sel}</div>
${state === 'nojs' ? sel : ''}${single ? '' : `<p id="cs-help" class="ph-help">${c.help}</p>`}</section>`;
}

export function grid({ lang = 'fr', photos, slug }) {
  const c = COPY[lang];
  return `<div class="sr" role="status" aria-live="polite" aria-atomic="true">${c.live(photos.length, slug.toUpperCase())}</div>
<section class="ph-grid" data-track-category="${slug}" aria-label="${slug.toUpperCase()}">${photos.map((k, i) => {
    const p = PHOTOS[k];
    return `<button class="tile" type="button" aria-label="${c.open(i + 1, photos.length)}"><img src="${A(p.f)}" width="${p.w}" height="${p.h}" alt="${p.alt}"></button>`;
  }).join('')}</section>`;
}
