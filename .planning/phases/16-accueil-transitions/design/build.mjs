// Generates the phase 16 screens. Run: node build.mjs   (tokens.css + photos are shared with phase 12)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const P = '../../12-portfolio-public/design/';
const FILE = { hero: 'furtive-109', f1: 'furtive-1', f108: 'furtive-108', i1022: 'IMG_1022-2', i1684: 'IMG_1684', onesh: 'oneshw_1', i8028: 'IMG_8028' };
const img = (f, alt = '') => `<img src="${P}assets/${FILE[f] ?? f}.jpg" alt="${alt}">`;
const pages = {};
const shell = (title, body, { admin = false, extra = '' } = {}) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="${P}tokens.css"><link rel="stylesheet" href="design.css">${extra}</head><body${admin ? ' class="admin"' : ''}>${body}</body></html>`;
const siteNav = `<header class="nav ctx"><a class="logo" href="#">Ghjulianu Codani</a><nav class="links" aria-label="Navigation principale"><a class="on" href="#" aria-current="page">PORTFOLIO</a><a href="#">ALBUMS</a><a href="#">À PROPOS</a><a href="#">TARIFS</a><a href="#">CONTACT</a></nav><button class="burger" aria-label="Ouvrir le menu"><i></i><i></i></button></header>`;
const adminNav = (cur) => `<header class="top"><div class="top-l"><div class="top-row"><span class="brand">Admin</span><div><a class="btn-ghost hide-sm" href="#">Voir le site ↗</a></div></div>
<nav class="anav" aria-label="Administration">${['Dashboard', 'Albums', 'Portfolio', 'Catégories', 'Contacts', 'Accueil', 'Stats'].map((n) => `<a href="#"${n === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav></div></header>`;

// ---------- 01 storyboard ----------
const stripImgs = ['milieu', 'f108', 'gauche']; // DJS destination photos (3 chosen)
const miniGrid = (list) => `<div class="mp" aria-hidden="true" data-mini><div class="bar"></div><div class="tt"></div><div class="g">${list.map((f) => img(f)).join('')}</div></div>`;
const strips = (tf, name) => `<div class="strips" aria-hidden="true" data-mini>${tf.map((t, i) => `<div class="strip" style="transform:translateY(${t})">${img(stripImgs[i])}</div>`).join('')}</div>${name ? `<div class="dest" aria-hidden="true" data-mini>${name}</div>` : ''}`;
const src = ['hero', 'gauche', 'i1022', 'milieu', 'f1', 'i1684', 'droite', 'onesh'];
const dst = ['milieu', 'f108', 'gauche', 'hero', 'droite', 'i1684', 'f1', 'milieu'];
const fig = (n, t, title, cap, inner) => `<figure class="fig"><div class="frame" role="img" aria-label="Image ${n} de 3, à ${t} : ${title}">${inner}</div><figcaption><b>${n}. t = ${t} — ${title}</b>${cap}</figcaption></figure>`;
pages['01-transition-storyboard'] = shell('Transition — storyboard', `${siteNav}<main class="wrap" id="main">
<p class="eyebrow">Phase 16 · HOME-01</p><h1 class="pg">Transition entre catégories</h1>
<p class="lead" style="margin-top:12px">Au clic sur une catégorie du sélecteur, trois bandes montrent trois photos de la catégorie d'arrivée : la première monte, la deuxième descend, la troisième monte. Elles couvrent la page, la route change, puis elles poursuivent leur course et découvrent la nouvelle grille. C'est l'effet de l'entrée du site, en plus court (1,28 s).</p>
<div class="frames">
${fig(1, '300 ms', 'les bandes arrivent', 'Bande 1 monte, bande 2 descend, bande 3 monte (décalage de 70 ms). La page de départ (EVENTS) est encore visible.', miniGrid(src) + strips(['38%', '-52%', '66%']))}
${fig(2, '640 ms', 'page couverte, la route change', 'Les 3 photos couvrent tout l’écran, le nom de la catégorie d’arrivée apparaît. C’est ici que la navigation a lieu.', miniGrid(dst) + strips(['0%', '0%', '0%'], 'DJS'))}
${fig(3, '1000 ms', 'les bandes repartent', 'Chaque bande continue dans son sens (haut, bas, haut) et découvre la grille DJS, déjà rendue dessous.', miniGrid(dst) + strips(['-58%', '55%', '-34%']))}
</div>
<h2 class="sec">Chronologie</h2>
<div class="rule" role="img" aria-label="Entrée 0 à 580 millisecondes, maintien 580 à 700, sortie 700 à 1280"><span class="in">Entrée 580 ms</span><span class="hold">120</span><span class="out">Sortie 580 ms</span></div>
<div class="rticks"><span>0</span><span>580</span><span>700</span><span>1 280 ms</span></div>
<div class="tblwrap"><table class="spec"><thead><tr><th>Élément</th><th>Départ</th><th>Durée</th><th>Courbe</th></tr></thead><tbody>
<tr><td>Bande 1 / 2 / 3 : entrée (monte / descend / monte)</td><td class="n">0 / 70 / 140 ms</td><td class="n">440 ms</td><td>cubic-bezier(0.16, 1, 0.3, 1)</td></tr>
<tr><td>Nom de la catégorie d'arrivée</td><td class="n">580 ms</td><td class="n">180 ms</td><td>cubic-bezier(0.22, 1, 0.36, 1)</td></tr>
<tr><td>onCovered : navigateToCategory pousse la route</td><td class="n">580 ms</td><td class="n">attente max 600 ms du rendu</td><td>—</td></tr>
<tr><td>Nom : disparition</td><td class="n">700 ms</td><td class="n">120 ms</td><td>linéaire</td></tr>
<tr><td>Bande 1 / 2 / 3 : sortie (même sens qu'à l'entrée)</td><td class="n">700 / 770 / 840 ms</td><td class="n">440 ms</td><td>cubic-bezier(0.7, 0, 0.84, 0)</td></tr>
<tr><td>Total nominal / garde-fou</td><td class="n">—</td><td class="n">1 280 ms / 1 800 ms</td><td>au-delà : overlay retiré de force</td></tr></tbody></table></div>
</main><footer class="foot ctx">© 2026 Ghjulianu Codani</footer>`);

// ---------- 02 states ----------
const trio = (list, autoFrom = 3) => `<div class="trio" aria-hidden="true" data-mini>${list.map((f, i) => `<div class="strip${i >= autoFrom ? ' auto' : ''}">${img(f)}</div>`).join('')}</div>`;
pages['02-transition-states'] = shell('Transition — états et cas limites', `${siteNav}<main class="wrap" id="main">
<p class="eyebrow">Phase 16 · HOME-01 / HOME-02</p><h1 class="pg">États et cas limites</h1>
<p class="lead" style="margin-top:12px">La transition est un confort, jamais un obstacle : dans tous les cas ci-dessous, la navigation aboutit et le focus arrive sur le titre.</p>
<div class="cards">
<section class="card"><span class="tag">NOMINAL</span><h3>3 photos choisies par l'admin</h3>${trio(['milieu', 'f108', 'gauche'])}<p>Les 3 photos choisies, dans l'ordre 1, 2, 3 (bande de gauche à droite).</p></section>
<section class="card"><span class="tag">COMPLÉTÉ</span><h3>Moins de 3 choisies</h3>${trio(['milieu', 'f108', 'gauche'], 2)}<p>Les emplacements libres sont complétés par les premières photos de la catégorie, dans l'ordre d'affichage. L'admin le voit marqué « Auto ».</p></section>
<section class="card"><span class="tag">PEU DE PHOTOS</span><h3>Catégorie de 1 ou 2 photos</h3>${trio(['milieu', 'f108', 'milieu'])}<p>Les photos sont répétées cycliquement pour remplir les 3 bandes. Catégorie sans photo : pas de transition (elle n'apparaît pas dans le sélecteur).</p></section>
<section class="card"><span class="tag">DÉSACTIVÉE</span><h3>Interrupteur admin sur « Désactivée »</h3><div class="trio" data-mini aria-hidden="true"><div class="none">Aucune transition</div></div><p>Le changement de catégorie est instantané : navigation normale, focus sur le titre, annonce « DJS : 7 photos ».</p></section>
<section class="card"><span class="tag">MOUVEMENT RÉDUIT</span><h3>prefers-reduced-motion: reduce</h3><div class="trio" data-mini aria-hidden="true"><div class="none">Aucune transition, aucun fondu</div></div><p>Comportement identique à « Désactivée », sans réglage visiteur. Les photos de la grille n'ont plus leur apparition au défilement (affichage direct).</p></section>
<section class="card"><span class="tag">IMAGES NON PRÊTES</span><h3>Pré-chargement incomplet après 400 ms</h3><div class="trio" data-mini aria-hidden="true"><div class="none">Navigation immédiate, sans transition</div></div><p>Les 3 images sont pré-chargées à l'ouverture du sélecteur. Si elles ne sont pas décodées 400 ms après le clic, on navigue sans transition plutôt que d'attendre.</p></section>
<section class="card"><span class="tag">PENDANT L'ANIMATION</span><h3>Clics, Échap, Retour</h3><div class="trio" data-mini aria-hidden="true"><div class="none">Entrées ignorées 1,28 s</div></div><p>Overlay en aria-hidden, clics bloqués (pointer-events), Échap sans effet : l'animation se termine. Le bouton Retour du navigateur déclenche la même transition vers la catégorie précédente.</p></section>
<section class="card"><span class="tag">SANS JAVASCRIPT</span><h3>Liens du sélecteur</h3><div class="trio" data-mini aria-hidden="true"><div class="none">Navigation normale</div></div><p>Les liens gardent leur href : clic milieu, nouvel onglet et navigation sans JS fonctionnent, sans transition.</p></section>
</div></main><footer class="foot ctx">© 2026 Ghjulianu Codani</footer>`);

// ---------- 03-05 home cube A/B/C ----------
const LAY = { a: ['Éclat', 'Rectangles de tailles inégales qui se chevauchent, décalés en hauteur.'], b: ['Faille', 'Quatre parallélogrammes sur une même diagonale, deux colonnes décalées.'], c: ['Arche', 'Formes mêlées : arche, ellipse, cercle et un grand coin arrondi.'] };
const slots = [['f1', 'Photographie de club'], ['i1022', 'Ambiance de festival'], ['i1684', 'Moment capturé'], ['onesh', 'Soirée ONESH']];
const cube = (l, cls = '') => `<div class="cube cube-${l} static ${cls}" role="group" aria-label="Sélection de photos">${slots.map(([f, a], i) => `<div class="cp t${i + 1}">${img(f, a)}</div>`).join('')}</div>`;
const home = (l) => `${siteNav}<main id="main"><section class="prest" aria-labelledby="pr-h"><div class="prest-in"><div>
<p class="eyebrow" id="pr-h">PRESTATIONS</p>
<p class="d">Photographe spécialisé dans l'univers nightlife et musique électronique, je travaille au cœur des clubs, des événements et des scènes artistiques afin de capturer l'atmosphère émotionnelle unique de chaque moment.</p>
<p class="d">Mon approche se concentre sur l'énergie des lieux, la présence des artistes et les interactions qui donnent vie à la nuit. Chaque projet est pour moi l'occasion de créer des images à la fois immersives, sensibles et visuellement fortes.</p>
<p class="av">DISPONIBLE POUR</p>
<ul><li>Couverture d'événements : clubs, soirées, festivals et événements culturels</li><li>DJ et artistes : coverage de set, portraits, visuels promotionnels</li><li>Labels et marques : création de contenu visuel et image de marque</li><li>Shootings portrait : solo ou groupe, dans un univers artistique ou éditorial</li></ul>
<a class="more" href="#">VOIR LES TARIFS →</a></div>
${cube(l)}</div></section></main><footer class="foot ctx">© 2026 Ghjulianu Codani</footer>`;
for (const l of ['a', 'b', 'c']) pages[`03-home-cube-${l.toUpperCase()}`] = shell(`Accueil — cube ${l.toUpperCase()} ${LAY[l][0]}`, home(l));
pages['03-home-cube-A'] = pages['03-home-cube-A'];
// rename to ordered numbering
pages['04-home-cube-B'] = pages['03-home-cube-B']; delete pages['03-home-cube-B'];
pages['05-home-cube-C'] = pages['03-home-cube-C']; delete pages['03-home-cube-C'];

// ---------- 06 board (client choice) ----------
pages['06-cube-choix-client'] = shell('Cube — choix de la composition', `${siteNav}<main class="wrap" id="main"><p class="eyebrow">Phase 16 · HOME-04 · Q2</p><h1 class="pg">Trois compositions pour le cube</h1>
<p class="lead" style="margin-top:12px">Les quatre mêmes photos, plus grandes (environ la moitié de la largeur de l'écran), dans trois formes irrégulières. Le client choisit ; l'admin pourra en changer ensuite dans Accueil.</p>
<div class="board">${['a', 'b', 'c'].map((l) => `<div class="opt"><h3>${l.toUpperCase()} — ${LAY[l][0]}</h3>${cube(l)}<p>${LAY[l][1]}</p></div>`).join('')}</div></main><footer class="foot ctx">© 2026 Ghjulianu Codani</footer>`);

// ---------- 07/08 admin accueil ----------
const cats = [['EVENTS', 'events', ['hero', 'gauche', 'i1022'], 0], ['DJS', 'djs', ['milieu', 'f108', 'gauche'], 2], ['CORPORATE', 'corporate', ['i1684', 'droite', 'f1'], 3], ['PORTRAITS', 'portraits', ['onesh', 'gauche', 'milieu'], 3]];
const catRow = (n, auto, list, custom) => `<div class="catrow"><div class="cn">${n}<small>${custom > 0 ? custom + ' photo' + (custom > 1 ? 's' : '') + ' choisie' + (custom > 1 ? 's' : '') + (custom < 3 ? ', ' + (3 - custom) + ' auto' : '') : 'Automatique : premières photos'}</small></div><div class="tr">${trio(list, custom)}</div><a class="btn sec b" href="#">Modifier<span class="sr"> la transition de ${n}</span></a></div>`;
const slotDefs = [['hero', 'Image principale', 'Fond du haut de la page', 'furtive-109'], ['intro_left', 'Intro, gauche', 'Entrée du site', 'gauche'], ['intro_center', 'Intro, centre', 'Entrée du site', 'milieu'], ['intro_right', 'Intro, droite', 'Entrée du site', 'droite'], ['collage_1', 'Cube, photo 1', 'Grande photo', 'furtive-1'], ['collage_2', 'Cube, photo 2', '', 'IMG_1022-2'], ['collage_3', 'Cube, photo 3', '', 'IMG_1684'], ['collage_4', 'Cube, photo 4', '', 'oneshw_1']];
const slotCard = (s, custom) => `<div class="slot"><div class="pv"><img src="${P}assets/${s[3]}.jpg" alt="Aperçu : ${s[1]}"><span class="bd${custom ? '' : ' o'}">${custom ? 'Personnalisée' : 'Origine'}</span></div><div class="in"><div class="nm">${s[1]}<small>${s[2] || 'Accueil'}</small></div>
<div class="fld"><label for="alt-${s[0]}">Texte alternatif</label><input id="alt-${s[0]}" value="${custom ? 'Photographie de ' + s[1].toLowerCase() : ''}" placeholder="Décrire la photo"></div>
<div class="acts"><a class="btn" href="#">Remplacer<span class="sr"> : ${s[1]}</span></a><button class="btn sec"${custom ? '' : ' disabled'}>Image d'origine<span class="sr"> : ${s[1]}</span></button></div></div></div>`;
const pick = (sel) => `<fieldset style="border:0"><legend class="sr">Composition du cube</legend><div class="pick">${['a', 'b', 'c'].map((l) => `<label><input type="radio" name="lay" value="${l}"${l === sel ? ' checked' : ''}><div class="th" aria-hidden="true" data-mini>${cube(l).replace('static', 'static th')}</div><span class="nm"><i></i>${l.toUpperCase()} — ${LAY[l][0]}</span><small>${LAY[l][1]}</small></label>`).join('')}</div></fieldset>`;
const adminPage = (variant) => {
  const on = variant === 'content';
  return `${adminNav('Accueil')}<main class="amain" id="main"><p class="eyebrow">Accueil</p><h1 class="pg">Page d'accueil et transitions</h1>
<section class="acard" aria-labelledby="a1"><h2 id="a1">Transition entre catégories</h2><p class="help">Quand elle est active, passer d'une catégorie du portfolio à une autre joue l'effet des 3 photos (1,3 s). Les visiteurs qui ont réduit les animations sur leur appareil ne la voient jamais.</p>
<div class="sw"><button role="switch" aria-checked="${on}" aria-labelledby="swl"><span class="sr">${on ? 'Activée' : 'Désactivée'}</span></button><label id="swl">Transition active</label><span class="st${on ? '' : ' off'}">${on ? 'Activée' : 'Désactivée : changement instantané'}</span></div>
<div class="catrows" role="list" aria-label="Photos de la transition par catégorie">${cats.map(([n, , l, c]) => `<div role="listitem" style="display:contents">${catRow(n, 0, l, on ? c : 0)}</div>`).join('')}</div></section>
<section class="acard" aria-labelledby="a2"><h2 id="a2">Images de l'accueil</h2><p class="help">${on ? '2 images personnalisées sur 8. « Image d’origine » remet le fichier d’origine du site.' : 'Aucune image personnalisée : l’accueil utilise les 8 images d’origine du site.'} Formats JPEG, PNG ou WebP, compressés automatiquement.</p>
<div class="slots">${slotDefs.map((s, i) => slotCard(s, on && (i === 0 || i === 6))).join('')}</div></section>
<section class="acard" aria-labelledby="a3"><h2 id="a3">Composition du cube</h2><p class="help">Les 4 photos du cube s'affichent en grand dans la composition choisie. Sur mobile, elles s'empilent en quinconce.</p>${pick(on ? 'b' : 'a')}</section></main>
<div class="savebar" role="region" aria-label="Enregistrement"><p role="status">${on ? 'Modifications non enregistrées' : 'Aucune modification'}</p><button class="btn"${on ? '' : ' disabled'}>Enregistrer</button></div>`;
};
pages['07-admin-accueil'] = shell('Admin — Accueil', adminPage('content'), { admin: true });
pages['08-admin-accueil-defaut'] = shell('Admin — Accueil (réglages par défaut)', adminPage('empty'), { admin: true });

// ---------- 09 admin category transition slot (C4) ----------
const catPhotos = ['milieu', 'f108', 'gauche', 'hero', 'droite', 'i1684', 'f1', 'i1022'];
pages['09-admin-categorie-transition'] = shell('Admin — Catégorie DJS, transition', `${adminNav('Portfolio')}<main class="amain" id="main"><p class="eyebrow">Portfolio · DJS</p><h1 class="pg">Transition de la catégorie</h1>
<section class="acard" aria-labelledby="c1"><h2 id="c1">Photos de la transition</h2><p class="help">Choisissez jusqu'à 3 photos de cette catégorie, dans l'ordre : elles s'affichent en bandes quand un visiteur arrive sur DJS. Moins de 3 choisies : les premières photos de la catégorie complètent.</p>
<div class="picker" role="group" aria-label="Photos de la catégorie DJS">${catPhotos.map((f, i) => { const n = { 0: 1, 1: 2 }[i]; return `<button type="button" class="pk" aria-pressed="${n ? 'true' : 'false'}" aria-label="Photo ${i + 1}${n ? ', choisie en position ' + n : ''}">${img(f)}${n ? `<span class="no" aria-hidden="true">${n}</span>` : ''}</button>`; }).join('')}</div>
<h2 class="sec" style="font-size:1.25rem;margin-top:var(--s6)">Aperçu des 3 bandes</h2><div class="order">${trio(['milieu', 'f108', 'gauche'], 2)}</div>
<p class="help">Position 3 complétée automatiquement. Pour la retirer, choisissez une photo.</p>
<div style="display:flex;gap:var(--s3);margin-top:var(--s5);flex-wrap:wrap"><button class="btn sec">Tout remettre en automatique</button><a class="btn sec" href="#">Réglage global de la transition</a></div></section></main>
<div class="savebar" role="region" aria-label="Enregistrement"><p role="status">2 photos choisies sur 3</p><button class="btn">Enregistrer</button></div>`, { admin: true });

for (const [n, h] of Object.entries(pages)) writeFileSync(join(root, n + '.html'), h);
console.log(Object.keys(pages).length, 'screens');

// ---------- live demo (not screenshotted: no NN- prefix) ----------
writeFileSync(join(root, 'demo-transition.html'), shell('Démo — transition (rejouable)', `<style>
.stage{position:relative;height:100vh;overflow:hidden}.stage .mp{position:absolute;inset:0;padding:40px}.mp .g{columns:4;column-gap:8px}.mp .g img{width:100%;margin-bottom:8px}
.s{position:absolute;inset:0;display:flex;pointer-events:none}.s .strip{transform:translateY(var(--from))}
.play .strip{animation:in 440ms var(--ease-expo-out) both,out 440ms var(--ease-expo-in) both;animation-delay:calc(var(--i)*70ms),calc(700ms + var(--i)*70ms)}
@keyframes in{from{transform:translateY(var(--from))}to{transform:translateY(0)}}
@keyframes out{from{transform:translateY(0)}to{transform:translateY(var(--to))}}
.dest{opacity:0}.play .dest{animation:nm 700ms linear 580ms both}@keyframes nm{0%{opacity:0;transform:translateY(8px)}26%{opacity:1;transform:none}83%{opacity:1}100%{opacity:0}}
.rp{position:fixed;right:16px;bottom:16px;z-index:9}@media(prefers-reduced-motion:reduce){.play .strip,.play .dest{animation:none}}
</style><div class="stage" id="st">${miniGrid(dst)}<div class="s" aria-hidden="true">${stripImgs.map((f, i) => `<div class="strip" style="--i:${i};--from:${i === 1 ? '-104%' : '104%'};--to:${i === 1 ? '104%' : '-104%'}">${img(f)}</div>`).join('')}</div><div class="dest" aria-hidden="true">DJS</div></div>
<button class="btn rp" onclick="var s=document.getElementById('st');s.classList.remove('play');void s.offsetWidth;s.classList.add('play')">Rejouer</button><script>document.getElementById('st').classList.add('play')</script>`, { admin: true }));
