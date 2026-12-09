// Phase 14 prototypes generator: node build.mjs  (SAMPLE DATA ONLY; photos = real files in /public)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteNav, page, PUB } from '../../13-albums-categories/design/shared.mjs';
const OUT = dirname(fileURLToPath(import.meta.url));
const w = (f, s) => writeFileSync(join(OUT, f), s);
const fr = (n) => n.toLocaleString('fr-FR').replace(/[  ]/g, ' ');

// ---------------- NAV ----------------
const hero = (lang) => `<main><section class="hero"><img src="${PUB}milieu.jpg" alt=""><div class="hero-in"><p class="hero-k">${lang === 'fr' ? 'PHOTOGRAPHE — PARIS || CORSE' : 'PHOTOGRAPHER — PARIS || CORSICA'}</p><h1>Ghjulianu Codani</h1></div></section>
<section class="below"><p>${lang === 'fr' ? 'Contenu de page (exemple) : la barre reste lisible sur la photo grâce au dégradé sombre en haut.' : 'Page content (sample): the bar stays legible over the photo thanks to the dark gradient at the top.'}</p></section></main>`;
const navPage = (file, title, opts, lang = 'fr') => w(file, page({ title, lang, css: ['nav-demo.css'], body: `${siteNav({ lang, ...opts })}${hero(lang)}` }));
navPage('nav-fr.html', 'Barre du haut, FR (Albums actif)', { active: '/albums' });
navPage('nav-en.html', 'Top bar, EN (Portfolio active)', { active: '/portfolio', lang: 'en' }, 'en');
navPage('nav-focus.html', 'Barre du haut, focus clavier sur English', { active: '/albums', focus: 'en' });
navPage('nav-scrolled.html', 'Barre du haut, après défilement', { active: '/albums', scrolled: true });
navPage('nav-menu-open.html', 'Menu mobile ouvert, FR', { active: '/albums', menuOpen: true });
navPage('nav-menu-open-en.html', 'Mobile menu open, EN', { active: '/portfolio', lang: 'en', menuOpen: true }, 'en');

// ---------------- STATS ----------------
const CATS = [
  { n: 'EVENTS', v: 2140, d: 318 }, { n: 'PORTRAITS', v: 1120, d: 96 }, { n: 'VOYAGES', v: 640, d: 41 },
  { n: 'ARCHITECTURE', v: 210, d: 7 }, { n: 'Sans catégorie', v: 88, d: 0, kind: 'none' }, { n: 'Catégorie supprimée', v: 36, d: 2, kind: 'gone' },
];
const totalV = CATS.reduce((a, c) => a + c.v, 0), maxV = Math.max(...CATS.map((c) => c.v));
const pct = (x) => x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
const catRow = (c) => `<li class="catrow"><div class="catname ${c.kind ? 'is-' + c.kind : ''}"><b>${c.n}</b>${c.kind === 'gone' ? '<span class="badge">Supprimée</span>' : ''}<span class="share">${pct((c.v / totalV) * 100)} des vues</span></div>
<div class="bars"><div class="bar-line"><span class="bar-track"><i style="width:${(c.v / maxV) * 100}%;background:var(--c-views)"></i></span><span class="v">${fr(c.v)}<span class="sr-only"> vues</span></span></div>
<div class="bar-line${c.d === 0 ? ' is-zero' : ''}"><span class="bar-track"><i class="tex-stripe" style="width:${(c.d / maxV) * 100}%;background-color:var(--c-downloads)"></i></span><span class="v">${fr(c.d)}<span class="sr-only"> téléchargements</span></span></div></div></li>`;
const table = (open) => `<details class="data"${open ? ' open' : ''}><summary>Voir les données (tableau)</summary><div class="tbl-wrap" tabindex="0" role="region" aria-label="Vues et téléchargements par catégorie, 30 derniers jours"><table><caption>Vues et téléchargements par catégorie, 30 derniers jours</caption><thead><tr><th scope="col">Catégorie</th><th scope="col">Vues</th><th scope="col">Part des vues</th><th scope="col">Téléchargements</th></tr></thead><tbody>${CATS.map((c) => `<tr><th scope="row">${c.n}</th><td>${fr(c.v)}</td><td>${pct((c.v / totalV) * 100)}</td><td>${fr(c.d)}</td></tr>`).join('')}</tbody></table></div></details>`;
const catCard = (open) => `<section class="card" aria-labelledby="h-cat"><div class="card-head"><h2 id="h-cat">Par catégorie</h2><span class="sub">Catégorie de l’album ou de la photo consultée</span></div>
<ul class="legend tight" aria-label="Légende"><li><span class="sw" style="background:var(--c-views)"></span>Vues</li><li><span class="sw tex-stripe" style="background:var(--c-downloads)"></span>Téléchargements</li></ul>
<ul class="catlist">${CATS.map(catRow).join('')}</ul>
<p class="legend-note">Classées par vues décroissantes. « Sans catégorie » regroupe les événements qui ne sont rattachés à aucune catégorie (historique avant la v1.2 comprise).</p>${table(open)}</section>`;
const emptyCard = `<section class="card" aria-labelledby="h-cat"><div class="card-head"><h2 id="h-cat">Par catégorie</h2><span class="sub">Catégorie de l’album ou de la photo consultée</span></div>
<div class="empty-note"><p>Aucune vue ni aucun téléchargement sur cette période.</p><p class="sub">Les vues sont rattachées à la catégorie de l’album ou de la photo consultée. Essayez une période plus longue (90 jours).</p><a class="btn secondary" href="?p=90" style="align-self:flex-start">Afficher 90 jours</a></div></section>`;
const devCard = `<section class="card" aria-labelledby="h-dv"><div class="card-head"><h2 id="h-dv">Appareils</h2><span class="sub">Classe d’appareil</span></div>
<div class="stack" role="img" aria-label="Mobile 58 %, Ordinateur 36 %, Tablette 6 %"><i style="width:58%;background:var(--c-aqua)"></i><i class="tex-stripe" style="width:36%;background:var(--c-downloads)"></i><i class="tex-dot" style="width:6%;background:var(--c-views)"></i></div>
<ul class="split-list"><li><span class="sw" style="background-color:var(--c-aqua)"></span><span class="k">Mobile</span><span class="p">58 %</span><span class="c">2 983</span></li><li><span class="sw tex-stripe" style="background-color:var(--c-downloads)"></span><span class="k">Ordinateur</span><span class="p">36 %</span><span class="c">1 851</span></li><li><span class="sw tex-dot" style="background-color:var(--c-views)"></span><span class="k">Tablette</span><span class="p">6 %</span><span class="c">309</span></li></ul></section>`;
const chrome = `<header class="top"><div class="top-left"><div class="top-row"><span class="brand">Admin</span><div class="top-actions"><a class="btn-ghost hide-sm" href="#">Voir le site ↗</a><button class="btn-ghost">Déconnexion</button></div></div>
<nav class="nav" aria-label="Administration"><a href="#">Dashboard</a><a href="#">Albums</a><a href="#">Portfolio</a><a href="#">Catégories</a><a href="#">Newsletter</a><a href="#" aria-current="page">Stats</a></nav></div></header>`;
const seg = `<div class="period"><nav class="seg" aria-label="Période d’analyse"><a href="?p=7">7&nbsp;jours</a><a href="?p=30" aria-current="true">30&nbsp;jours</a><a href="?p=90">90&nbsp;jours</a></nav><p class="range">9 oct. – 7 nov. 2026 <span aria-hidden="true">·</span> comparée au 9 sept. – 8 oct. 2026</p></div>`;
const sampleB = `<div class="sample" role="note"><strong>Données d’exemple</strong><span>Valeurs fictives pour la maquette. Elles ne reflètent aucune activité réelle.</span></div>`;
const statsPage = (title, card) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="../../10-kpis-admin/design/stats.css"><link rel="stylesheet" href="stats-cat.css"></head><body>${chrome}<main>${sampleB}<div class="page-head"><div><p class="eyebrow">Statistiques</p><h1>Suivi des téléchargements</h1></div>${seg}</div>
<div class="cat-grid">${card}${devCard}</div></main></body></html>`;
w('stats-categories.html', statsPage('Stats, par catégorie', catCard(false)));
w('stats-categories-tables.html', statsPage('Stats, par catégorie, tableau ouvert', catCard(true)));
w('stats-categories-empty.html', statsPage('Stats, par catégorie, vide', emptyCard));
console.log('phase 14 built');
