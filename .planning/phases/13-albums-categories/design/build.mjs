// Phase 13 prototypes generator: node build.mjs   (SAMPLE DATA ONLY; photos = real files in /public)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteNav, page, PUB } from './shared.mjs';
const OUT = dirname(fileURLToPath(import.meta.url));
const w = (f, s) => writeFileSync(join(OUT, f), s);
const PH = ['milieu', 'gauche', 'droite', 'furtive-1', 'oneshw_1', 'IMG_8028'].map((n) => `${PUB}${n}.${n === 'IMG_8028' || true ? 'jpg' : ''}`);

const T = {
  fr: { h1: 'Albums', count: (n) => `${n} album${n > 1 ? 's' : ''}`, region: (c) => `Albums ${c}, défilement horizontal`, help: 'Faites glisser, ou utilisez les flèches gauche et droite, pour parcourir ces albums.',
    empty: 'Aucun album pour le moment.', emptySub: 'De nouveaux albums arrivent bientôt. En attendant, le portfolio rassemble une sélection récente.', emptyCta: 'Voir le portfolio', sample: 'Données d’exemple', sampleTxt: 'Titres, compteurs et catégories fictifs. Photos : fichiers réels du dépôt, réutilisés pour l’exemple.' },
  en: { h1: 'Albums', count: (n) => `${n} album${n > 1 ? 's' : ''}`, region: (c) => `${c} albums, horizontal scroll`, help: 'Drag, or use the left and right arrow keys, to browse these albums.',
    empty: 'No albums yet.', emptySub: 'New albums are on their way. In the meantime, the portfolio holds a recent selection.', emptyCta: 'View portfolio', sample: 'Sample data', sampleTxt: 'Fictional titles, counts and categories. Photos: real repo files, reused for the example.' },
};

function wheel({ id, name, n, offset = 0, p = -1, v = 0, x = 0, active = false, focusCard = -1, lang = 'fr' }) {
  const t = T[lang];
  const cards = Array.from({ length: Math.min(n, 9) }, (_, i) => {
    const src = PH[(i + offset) % PH.length];
    const title = `${lang === 'fr' ? 'Album exemple' : 'Sample album'} ${n - i}`;
    return `<li class="card"><a href="#a${i}"${focusCard === i ? ' class="force-focus"' : ''}><img src="${src}" alt="${title}" loading="eager"><span class="scrim"></span><span class="ttl">${title}</span></a></li>`;
  }).join('');
  return `<section class="wheel${active ? ' is-active' : ''}" aria-labelledby="${id}" style="--p:${p};--v:${v}">
<div class="wheel-head"><h2 id="${id}">${name}</h2><p class="count">${t.count(n)}</p></div>
<div class="viewport" role="region" aria-label="${t.region(name)}" aria-describedby="${id}-h"><span id="${id}-h" class="sr-only">${t.help}</span>
<ul class="track" style="--x:${x}px">${cards}</ul></div>
${n > 3 ? '<div class="foot" aria-hidden="true"><i></i></div>' : '<div class="foot"></div>'}</section>`;
}
const sample = (lang) => `<p class="sample"><strong>${T[lang].sample}</strong>${T[lang].sampleTxt}</p>`;
const albumsPage = ({ title, lang = 'fr', wheels, nav = {}, extra = '' }) => page({
  title, lang, css: ['albums.css'],
  body: `${siteNav({ lang, active: '/albums', ...nav })}<main class="albums"><h1 class="sr-only">${T[lang].h1}</h1>${wheels}</main>${extra}${sample(lang)}`,
});

// ---- 2 categories (desktop shows exactly both; wheel 1 enlarged = hover/focus; on touch = centred wheel)
const two = (lang, focusCard = -1) => [
  wheel({ id: 'w1', name: 'EVENTS', n: 12, offset: 0, p: -0.2, v: 0, x: -34, active: true, focusCard, lang }),
  wheel({ id: 'w2', name: lang === 'fr' ? 'PORTRAITS' : 'PORTRAITS', n: 7, offset: 3, p: -1, x: 0, lang }),
].join('');
w('albums-2cat.html', albumsPage({ title: 'Albums, 2 catégories (roue 1 agrandie)', wheels: two('fr') }));
w('albums-2cat-focus.html', albumsPage({ title: 'Albums, focus clavier', wheels: two('fr', 1) }));
w('albums-2cat-en.html', albumsPage({ title: 'Albums, 2 categories (EN)', lang: 'en', wheels: two('en') }));
// ---- 4 categories (page scrolls; wheel 2 is the centred / hovered one)
w('albums-4cat.html', albumsPage({ title: 'Albums, 4 catégories (roue 2 agrandie)', wheels: [
  wheel({ id: 'w1', name: 'EVENTS', n: 12, offset: 0, p: -1 }),
  wheel({ id: 'w2', name: 'PORTRAITS', n: 7, offset: 2, p: 0.1, v: 0.5, x: -52, active: true }),
  wheel({ id: 'w3', name: 'VOYAGES', n: 4, offset: 4, p: -1 }),
  wheel({ id: 'w4', name: 'ARCHITECTURE', n: 1, offset: 1, p: -1 }),
].join('') }));
// ---- no album at all
const empty = (lang) => page({ title: 'Albums, vide', lang, css: ['albums.css'], body: `${siteNav({ lang, active: '/albums' })}<main class="albums"><h1 class="sr-only">${T[lang].h1}</h1>
<div class="empty"><h2>${T[lang].empty}</h2><p>${T[lang].emptySub}</p><a href="#/portfolio">${T[lang].emptyCta}</a></div></main>` });
w('albums-empty.html', empty('fr'));
w('albums-empty-en.html', empty('en'));

// ---- effect strip: 3 frames, before (v1.1, from code) and after (v1.2)
const frame = (src, i, kind, t) => {
  const slide = 0;
  const img = (s, k) => k === 'optB' ? `transform:translateX(${((1 - 2 * t) * 25).toFixed(1)}%) scale(1.5)` : k === 'before'
    ? `transform:translateX(${(t * -25).toFixed(1)}%)`
    : `transform:translateX(${((1 - 2 * t) * 15).toFixed(1)}%) scale(${(1.3 + (i === 1 ? 0.08 : 0)).toFixed(2)})`;
  const cards = [0, 1, 2].map((c) => `<div class="c"><img src="${PH[(c + 1) % PH.length]}" alt="" style="${img(0, kind)}"></div>`).join('');
  const lbl = ['Début de piste (0 %)', 'Milieu (50 %)', 'Fin de piste (100 %)'][i];
  const cap = kind === 'optB' ? ['zoom 1,50, décalée de +25 %', 'zoom 1,50, centrée', 'zoom 1,50, décalée de −25 %'][i] : kind === 'before' ? [`image décalée de 0 %`, `décalée de ${(t * 25).toFixed(1)} % vers la gauche, sans zoom`, `décalée de 25 %, bande vide visible à droite`][i]
    : [`zoom 1,30, image décalée de +15 % (bord gauche)`, `zoom 1,38 en mouvement, centrée`, `zoom 1,30, décalée de −15 % (bord droit)`][i];
  return `<figure class="frame"><div class="vp" style="padding-left:${12 + slide}px">${cards}</div><figcaption><b>${lbl}</b>${cap}</figcaption></figure>`;
};
const row = (kind) => `<div class="frames">${[0, 0.5, 1].map((t, i) => frame(PH[1], i, kind, t)).join('')}</div>`;
w('albums-effect.html', page({ title: 'Effet de défilement, avant / après', css: ['albums.css'], body: `${siteNav({ active: '/albums' })}
<main class="doc" style="padding-top:calc(var(--navbar-h) + var(--s5))"><p class="eyebrow">ALB-03 · décision D-05</p><h1>Effet de défilement : avant et après</h1>
<p>Trois instants du même glisser (début, milieu, fin de piste), même photo dans les trois cartes. Seul le comportement de l’image dans sa carte change ; les cartes sont volontairement immobiles pour isoler le mouvement de l’image ; le trait pointillé est un repère fixe.</p>
<h2>Avant (v1.1, reconstruit depuis <code>AlbumsDragTrack.tsx:100-131</code>, non capturé)</h2>
<div class="tagrow"><span class="tag bad">pas de zoom</span><span class="tag bad">image translatée de 0 à −25 % de sa propre largeur</span><span class="tag bad">laisse une bande vide en bord de carte</span></div>${row('before')}
<h2>Après (v1.2, D-05 : zoom 1,30, ±15 %)</h2>
<div class="tagrow"><span class="tag good">zoom de base 1,30</span><span class="tag good">parallaxe ±15 % (marge exacte du zoom : jamais de bande vide)</span><span class="tag good">+0,08 de zoom en mouvement</span><span class="tag good">inertie 0,88</span></div>${row('after')}
<h2>Option B (zoom 1,50, ±25 %) : à trancher, voir la question 1 de la critique</h2>
<div class="tagrow"><span class="tag">recadrage plus serré</span><span class="tag">déplacement de 50 % de la largeur de carte (≈ 80 px)</span></div>${row('optB')}
<p style="margin-top:var(--s5)"><b>Lecture.</b> Le déplacement de l’image dans la carte passe de 0 px au repos à une amplitude totale de 30 % de la largeur de carte (≈ 48 px sur une carte de 160 px) entre le début et la fin de la piste, avec un cadrage déjà resserré par le zoom. Reduced motion : zoom fixe 1,30, parallaxe et zoom animé coupés.</p>
<p>Décision ouverte : une amplitude plus forte demande un zoom de base plus grand (zoom 1,5 donne ±25 %). Voir NN-DESIGN-CRITIQUE.</p></main>` }));

// ---- admin list
const ALB = [
  ['Mariage exemple Ajaccio', 'EVENTS', 2026, true, '3 déc. 2026', 12, 0],
  ['Portrait exemple atelier', 'PORTRAITS', 2026, false, '27 nov. 2026', 11, 4],
  ['Voyage exemple Corse', 'VOYAGES', 2026, true, '19 nov. 2026', 10, 2],
  ['Soirée exemple Bastia', 'EVENTS', 2026, true, '2 nov. 2026', 9, 1],
  ['Architecture exemple', 'ARCHITECTURE', 2025, true, '14 oct. 2026', 8, 3],
  ['Séance exemple en extérieur', 'PORTRAITS', 2025, false, '30 sept. 2026', 7, 5],
];
const admChrome = `<header class="adm-top"><b>Admin</b><nav aria-label="Administration"><ul class="adm-nav"><li><a href="#">Dashboard</a></li><li><a href="#" aria-current="page">Albums</a></li><li><a href="#">Portfolio</a></li><li><a href="#">Catégories</a></li><li><a href="#">Stats</a></li></ul></nav></header>`;
const rows = (list, { handle = true, newest = true } = {}) => `<ol class="rows" aria-label="Albums, du plus récent au plus ancien">${list.map((a, i) => `<li class="row${handle ? '' : ' no-handle'}${newest && i === 0 ? ' new' : ''}">
${handle ? `<button class="handle" type="button" aria-label="Déplacer « ${a[0]} » (flèches haut et bas)">⠿</button>` : ''}
<img class="thumb" src="${PH[a[6]]}" alt=""><div class="info"><span class="t">${a[0]}</span>
<div class="meta"><span class="pill">${a[1]}</span><span>${a[2]}</span><span class="${a[3] ? 'pub' : 'priv'}">${a[3] ? '● Public' : '🔒 Privé'}</span><span>Créé le ${a[4]}</span><span>Ordre #${a[5]}</span></div></div>
<div class="ops"><a class="btn" href="#">Modifier</a><button class="btn danger" type="button">Supprimer</button></div></li>`).join('')}</ol>`;
const filters = (sel) => `<ul class="filters" role="group" aria-label="Filtrer par catégorie">${[['Toutes', 12], ['EVENTS', 2], ['PORTRAITS', 2], ['VOYAGES', 1], ['ARCHITECTURE', 1]].map(([n, c]) => `<li><button type="button" class="chip" aria-pressed="${n === sel}">${n} <small>${c}</small></button></li>`).join('')}</ul>`;
const admHead = (sortBtn = true) => `<div class="adm-head"><div><p class="eyebrow">Albums</p><h1>Gérer les albums</h1></div><div class="actions">${sortBtn ? '<button class="btn" type="button" aria-describedby="sort-h">Trier par date (récents en haut)</button>' : ''}<a class="btn primary" href="#">+ Nouvel album</a></div></div><p id="sort-h" class="sr-only">Réécrit l’ordre manuel selon la date de création, après confirmation.</p>`;
const admPage = (title, inner) => page({ title, css: ['admin-albums.css'], body: `<div class="adm">${admChrome}${inner}</div>` });
w('admin-albums-list.html', admPage('Admin, liste des albums', `${admHead()}${filters('Toutes')}<p class="save" role="status">✓ Ordre sauvegardé</p>${rows(ALB)}<p class="hint">Glissez une ligne, ou utilisez le bouton de déplacement puis les flèches haut et bas. Les nouveaux albums arrivent en haut.</p>${sample('fr')}`));
w('admin-albums-sort-confirm.html', admPage('Admin, confirmation du tri par date', `${admHead()}${filters('Toutes')}
<div class="confirm" role="alertdialog" aria-labelledby="cf-t" aria-describedby="cf-d"><p><b id="cf-t">Trier par date de création ?</b><span id="cf-d">Les récents passent en haut. L’ordre manuel actuel de 12 albums sera remplacé et ne pourra pas être rétabli.</span></p><div class="actions"><button class="btn" type="button">Annuler</button><button class="btn accent" type="button">Trier par date</button></div></div>${rows(ALB)}${sample('fr')}`));
w('admin-albums-sorted.html', admPage('Admin, tri effectué', `${admHead()}${filters('Toutes')}<p class="toast" role="status">✓ Albums triés par date : les plus récents sont en haut.</p>${rows(ALB)}${sample('fr')}`));
w('admin-albums-filtered.html', admPage('Admin, vue filtrée', `${admHead(false)}${filters('PORTRAITS')}<p class="hint" role="note">Réorganisation disponible uniquement dans la vue « Toutes » : l’ordre est global. Choisissez « Toutes » pour glisser les albums.</p>${rows(ALB.filter((a) => a[1] === 'PORTRAITS'), { handle: false })}${sample('fr')}`));
w('admin-albums-empty.html', admPage('Admin, aucun album', `${admHead(false)}<div class="empty-list"><h2>Aucun album pour le moment</h2><p>Créez le premier album : il apparaîtra en haut de cette liste et sur le site dans sa catégorie.</p><a class="btn primary" href="#">+ Créer le premier album</a></div>`));
console.log('phase 13 built');
