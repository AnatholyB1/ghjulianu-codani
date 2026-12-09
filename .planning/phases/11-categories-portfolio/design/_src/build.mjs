// node build.mjs  -> ecrit les .html du dossier design/ (donnees factices, placeholders uniquement)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ic, ph, shell } from './ui.mjs';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = ['portfolio.css'];
const write = (name, html) => fs.writeFileSync(path.join(out, name + '.html'), html);
const page = (main, extra = '') => shell('Portfolio', main, { extra, css: CSS });

const CATS = [
  { n: 'EVENTS', c: 42, def: true, mode: 'random' },
  { n: 'DJS', c: 18, mode: 'manual' },
  { n: 'CORPORATE', c: 9, mode: 'random' },
  { n: 'MARIAGE', c: 0, mode: 'random' },
];
const modeChip = (m) => (m === 'manual' ? `<span class="chip">${ic('grip')} Ordre manuel</span>` : `<span class="chip rand">${ic('shuffle')} Aléatoire</span>`);

function catRow(c, i, { confirm = false } = {}) {
  const thumbs = c.c ? `<div class="thumbs" aria-hidden="true">${ph('1:1', '', '1:1').repeat(Math.min(3, c.c))}</div>` : `<div class="thumbs none">Aucune photo</div>`;
  return `<li class="cat ${c.def ? 'default' : ''}">${thumbs}
  <div class="cat-body"><h3 class="cat-name"><a href="#">${c.n}</a></h3>
   <div class="cat-meta"><span>${c.c} photo${c.c > 1 ? 's' : ''}</span>${modeChip(c.mode)}${c.def ? `<span class="chip lock">${ic('lock')} Par défaut, protégée</span>` : ''}${c.c === 0 ? '<span class="chip">Masquée sur le site</span>' : ''}</div></div>
  <div class="cat-act">
   <button class="ibtn" type="button" aria-label="Monter ${c.n}" ${i <= 1 ? 'disabled' : ''}>${ic('up')}</button>
   <button class="ibtn" type="button" aria-label="Descendre ${c.n}" ${c.def || i === CATS.length - 1 ? 'disabled' : ''}>${ic('down')}</button>
   <a class="btn ghost" href="#">Ouvrir</a></div></li>`;
}
const createForm = (err = '') => `<section class="panel" aria-labelledby="nc"><p class="panel-t" id="nc">Nouvelle catégorie</p>
 <form><label class="lbl" for="cn">Nom</label><input class="in" id="cn" name="name" placeholder="ex : Mariage" ${err ? 'aria-invalid="true" aria-describedby="cn-e" value="DJS"' : ''} autocomplete="off">
 ${err ? `<p class="err" id="cn-e" role="alert">${ic('alert')} ${err}</p>` : '<p class="hint">Le nom devient l’adresse publique (/portfolio/mariage). Elle ne change plus ensuite.</p>'}
 <div style="margin-top:var(--s4)"><button class="btn" type="submit">Créer la catégorie</button></div></form></section>
 <section class="panel"><p class="panel-t">Bon à savoir</p><p class="hint" style="margin:0">Une catégorie sans photo n’apparaît pas sur le site. Les catégories des albums se gèrent dans <a href="#" class="inline" style="color:var(--accent)">Catégories</a>.</p></section>`;

const libTile = (i, sel, cats) => `<li class="tile ${sel ? 'sel' : ''}" style="list-style:none"><a class="pick" href="#" role="checkbox" aria-checked="${sel}" aria-label="Sélectionner photo ${i}"><i>${sel ? ic('check') : ''}</i></a>
 ${ph('4:3', '', '4:3')}<div class="tile-body"><span class="t">photo-${String(i).padStart(3, '0')}.jpg</span><div class="chips">${cats.length ? cats.map((c) => `<span class="chip">${c}</span>`).join('') : '<span class="chip" style="color:var(--accent);border-color:var(--accent)">Sans catégorie</span>'}</div></div></li>`;

function library({ selected = 0 } = {}) {
  const t = [['EVENTS'], ['EVENTS', 'DJS'], ['DJS'], [], ['EVENTS'], ['EVENTS', 'CORPORATE'], [], ['EVENTS']];
  return `<section aria-labelledby="lib"><div class="lib-head"><div><h2 class="h2" id="lib">Bibliothèque</h2><p class="hint" style="margin-top:var(--s1)">64 photos. La suppression définitive se fait ici uniquement.</p></div>
 <div style="display:flex;gap:var(--s3);flex-wrap:wrap"><div class="seg" role="group" aria-label="Filtre"><a href="#" aria-current="true">Toutes 64</a><a href="#">Sans catégorie 3</a></div><button class="btn ghost" type="button">${ic('upload')} Importer</button></div></div>
 <ul class="lib" style="margin:0;padding:0">${t.map((c, i) => libTile(i + 1, i < selected, c)).join('')}</ul>
 ${selected ? `<div class="bulk" role="region" aria-label="Actions sur la sélection"><span class="cnt">${selected} photos sélectionnées</span><button class="btn" type="button">${ic('plus')} Ajouter à…</button><button class="btn ghost" type="button">Retirer de…</button><button class="btn ghost" type="button">Annuler</button></div>` : ''}</section>`;
}

// ---- 01 hub
const hubHead = `<div class="head"><div><p class="eyebrow">Portfolio</p><h1 class="h1">Catégories du portfolio</h1><p class="lede">Chaque catégorie a sa page sur le site et son propre ordre d’affichage. EVENTS est toujours la première.</p></div></div>`;
write('01-hub', page(`${hubHead}<div class="hub"><div><ul class="cats">${CATS.map((c, i) => catRow(c, i)).join('')}</ul></div><aside class="aside">${createForm()}</aside></div>${library()}`));
write('01-hub-empty', page(`${hubHead}<div class="hub"><div><ul class="cats">${catRow({ n: 'EVENTS', c: 0, def: true, mode: 'random' }, 0)}</ul>
 <div class="empty" style="margin-top:var(--s4)"><h2 class="h2">Le portfolio est vide</h2><p>EVENTS existe déjà. Importez vos premières photos dans la bibliothèque, elles seront rangées dans EVENTS, puis créez d’autres catégories si besoin.</p><button class="btn" type="button">${ic('upload')} Importer des photos</button></div></div><aside class="aside">${createForm()}</aside></div>
 <section><div class="lib-head"><h2 class="h2">Bibliothèque</h2></div><p class="muted">Aucune photo pour l’instant.</p></section>`));
write('01-hub-selection', page(`${hubHead}<div class="hub"><div><ul class="cats">${CATS.map((c, i) => catRow(c, i)).join('')}</ul></div><aside class="aside">${createForm()}</aside></div>${library({ selected: 3 })}`));

// ---- 02 page categorie
const cards = (n, { drag = false, random = false } = {}) => `<ul class="grid" aria-label="Photos de la catégorie, dans l’ordre d’affichage">${Array.from({ length: n }, (_, i) => `
 <li class="card ${drag && i === 2 ? 'drag' : ''} ${drag && i === 3 ? 'gap' : ''}">
  <button class="ibtn grip" type="button" aria-label="Déplacer la photo ${i + 1}, position ${i + 1} sur ${n}. Espace pour saisir, flèches pour déplacer" aria-roledescription="élément déplaçable">${ic('grip')}</button>
  ${ph('3:2', '', '3:2')}<span class="n" aria-hidden="true">${i + 1}</span>
  <div class="foot"><span class="t">dj-set-${String(i + 1).padStart(2, '0')}.jpg${i % 3 === 1 ? ' · aussi EVENTS' : ''}</span>
   <span class="ctl"><button class="ibtn desk" type="button" aria-label="Monter" ${i === 0 ? 'disabled' : ''}>${ic('up')}</button><button class="ibtn desk" type="button" aria-label="Descendre" ${i === n - 1 ? 'disabled' : ''}>${ic('down')}</button><button class="ibtn desk" type="button" aria-label="Catégories de la photo">${ic('tag')}</button><button class="ibtn desk danger" type="button" aria-label="Retirer de la catégorie">${ic('x')}</button>
   <button class="ibtn mob" type="button" aria-label="Actions de la photo ${i + 1}" aria-haspopup="menu">${ic('more')}</button></span></div></li>`).join('')}</ul>`;

const orderPanel = (mode) => `<section class="panel" aria-labelledby="ord"><p class="panel-t" id="ord">Ordre d’affichage sur le site</p><div class="order">
 <div role="radiogroup" aria-labelledby="ord" class="seg"><button type="button" role="radio" aria-checked="${mode === 'manual'}">${ic('grip')} Manuel</button><button type="button" role="radio" aria-checked="${mode === 'random'}">${ic('shuffle')} Aléatoire</button></div>
 <div><p class="why">${mode === 'manual'
    ? '<b>Manuel.</b> Les visiteurs voient les photos dans l’ordre ci-dessous, de la première à la dernière. Glissez une photo, ou utilisez les flèches, pour la déplacer.'
    : '<b>Aléatoire.</b> L’ordre change à chaque visite : chaque visiteur voit un mélange différent. Vous pouvez quand même ranger les photos ici ; cet ordre est gardé et s’appliquera si vous repassez en Manuel.'}</p>
 <p class="saved" role="status" style="margin:var(--s3) 0 0">${ic('check')} Enregistré</p></div></div></section>`;

const catHead = (name, extra = '') => `<a class="back" href="#">${ic('back')} Portfolio</a>
 <div class="head" style="margin-top:var(--s2)"><div><p class="eyebrow">Catégorie</p><div class="title-row"><h1 class="h1">${name}</h1><button class="btn ghost" type="button">${ic('pen')} Renommer</button>${extra}</div>
 <div class="slugline"><span>Adresse publique</span><code>/portfolio/${name.toLowerCase()}</code><span class="chip">Fixe après création</span></div></div></div>`;
const tools = (n) => `<div class="tools"><h2 class="h2 grow">Photos <span class="muted" style="font-size:var(--t-body);font-style:normal;font-family:var(--font-ui)">(${n})</span></h2><button class="btn" type="button">${ic('upload')} Importer ici</button><button class="btn ghost" type="button">${ic('plus')} Ajouter depuis la bibliothèque</button></div>`;
const slot = `<div class="annot" style="margin-top:var(--s7)" role="note">Emplacement réservé à la phase 16 (contrat C4, « Transition »). Dans l’admin livrée par la phase 11, cette zone ne rend rien.</div>`;
const dz = (protectedCat) => `<section class="danger-zone" aria-labelledby="dz"><h2 class="h2" id="dz">Supprimer cette catégorie</h2>
 ${protectedCat ? `<p class="muted" style="margin:0;max-width:62ch">EVENTS est la catégorie par défaut : elle reçoit les albums des catégories supprimées et ne peut pas être supprimée ni renommée en slug.</p><div><button class="btn danger" type="button" aria-disabled="true" disabled>${ic('lock')} Suppression impossible</button></div>`
 : `<p class="muted" style="margin:0;max-width:62ch">Les photos restent dans la bibliothèque et dans leurs autres catégories. Les albums de cette catégorie passent dans EVENTS.</p><div><button class="btn danger" type="button">${ic('trash')} Supprimer la catégorie</button></div>`}</section>`;

write('02-category-manual', page(`${catHead('DJS')}${orderPanel('manual')}${tools(12)}${cards(8)}${slot}${dz(false)}`));
write('02-category-random', page(`${catHead('CORPORATE')}${orderPanel('random')}
 <div class="callout warn" style="margin-top:var(--s4)" role="note">${ic('info')}<p>Mode aléatoire actif : vous pouvez ranger les photos, mais les visiteurs voient un ordre mélangé. Passez en Manuel pour appliquer cet ordre.</p></div>${tools(9)}${cards(8)}${slot}${dz(false)}`));
write('02-category-drag', page(`${catHead('DJS')}${orderPanel('manual')}${tools(12)}${cards(8, { drag: true })}<p class="muted" role="status" style="margin-top:var(--s3)">Photo 3 déplacée vers la position 4 sur 12. Relâchez pour enregistrer.</p>`));
write('02-category-empty', page(`${catHead('MARIAGE')}${orderPanel('random')}
 <div class="empty" style="margin-top:var(--s6)"><h2 class="h2">Aucune photo dans MARIAGE</h2><p>Tant qu’elle est vide, cette catégorie n’apparaît pas sur le site. Importez des photos directement ici, ou ajoutez-en depuis la bibliothèque.</p><div style="display:flex;gap:var(--s3);flex-wrap:wrap"><button class="btn" type="button">${ic('upload')} Importer ici</button><button class="btn ghost" type="button">${ic('plus')} Ajouter depuis la bibliothèque</button></div></div>${dz(false)}`));
write('02-category-default', page(`${catHead('EVENTS', `<span class="chip lock">${ic('lock')} Par défaut, protégée</span>`)}${orderPanel('random')}${tools(42)}${cards(4)}${dz(true)}`));

// ---- 03 assigner a plusieurs categories
const ck = (name, cnt, st) => `<li role="checkbox" aria-checked="${st === 'on' ? 'true' : st === 'mix' ? 'mixed' : 'false'}" tabindex="0"><span class="box ${st}">${st === 'on' ? ic('check') : st === 'mix' ? ic('plus') : ''}</span><span>${name}</span><span class="cnt">${cnt} photos</span></li>`;
const dlgAssign = (sheet) => `<div class="scrim"></div><div class="modal-wrap ${sheet ? 'sheet' : ''}"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="ad">
 <div><h2 class="h2" id="ad">Ajouter 3 photos à…</h2><p class="hint">Une photo peut être dans plusieurs catégories. « Partiel » : seules certaines des 3 photos y sont déjà.</p></div>
 <ul class="cklist">${ck('EVENTS', 42, 'on')}${ck('DJS', 18, 'mix')}${ck('CORPORATE', 9, 'off')}${ck('MARIAGE', 0, 'off')}</ul>
 <p class="hint" role="status">Sera ajouté : DJS (2 photos), CORPORATE (3 photos). Ajoutées en tête de catégorie.</p>
 <div class="btns"><button class="btn ghost" type="button">Annuler</button><button class="btn" type="button">Appliquer</button></div></div></div>`;
write('03-assign', page(`${hubHead}${library({ selected: 3 })}`, dlgAssign(false)));
write('03-assign-photo', page(`${catHead('DJS')}${tools(12)}${cards(4)}`, `<div class="scrim"></div><div class="modal-wrap sheet"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="ad2">
 <div><h2 class="h2" id="ad2">Catégories de dj-set-02.jpg</h2><p class="hint">Cochez toutes les catégories où cette photo doit apparaître.</p></div>
 <ul class="cklist">${ck('EVENTS', 42, 'on')}${ck('DJS', 18, 'on')}${ck('CORPORATE', 9, 'off')}${ck('MARIAGE', 0, 'off')}</ul>
 <div class="btns"><button class="btn ghost" type="button">Annuler</button><button class="btn" type="button">Enregistrer</button></div></div></div>`));

// ---- 04 ajouter depuis la bibliothèque
write('04-add-from-library', page(`${catHead('DJS')}${tools(12)}${cards(4)}`, `<div class="scrim"></div><div class="modal-wrap sheet"><div class="dlg" role="dialog" aria-modal="true" aria-labelledby="al" style="max-width:760px">
 <div><h2 class="h2" id="al">Ajouter à DJS</h2><p class="hint">Photos de la bibliothèque qui ne sont pas encore dans DJS.</p></div>
 <ul class="lib" style="margin:0;padding:0;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));max-height:340px;overflow:auto">${[1, 2, 3, 4, 5, 6].map((i) => libTile(i, i < 4, i % 2 ? ['EVENTS'] : [])).join('')}</ul>
 <div class="btns"><button class="btn ghost" type="button">Annuler</button><button class="btn" type="button">Ajouter 3 photos</button></div></div></div>`));

// ---- 05 suppression
const confirmInline = (n, p, a) => `<div class="confirm-inline" role="alertdialog" aria-labelledby="cd" aria-describedby="cdd"><h2 class="h2" id="cd">Supprimer la catégorie ${n} ?</h2>
 <div id="cdd"><ul class="dlg counts" style="padding:0;border:0;background:none;display:grid;gap:var(--s2);margin:0;list-style:none"><li>${ic('x')}<span><b>${p} photos</b> sont détachées de ${n}. Elles restent dans la bibliothèque et dans leurs autres catégories.</span></li><li>${ic('back')}<span><b>${a} albums</b> sont déplacés vers EVENTS.</span></li><li>${ic('alert')}<span>L’adresse <b>/portfolio/${n.toLowerCase()}</b> ne répond plus. Action irréversible.</span></li></ul></div>
 <div style="display:flex;gap:var(--s3);flex-wrap:wrap"><button class="btn ghost" type="button">Annuler</button><button class="btn danger" type="button">Supprimer ${n}</button></div></div>`;
write('05-delete-confirm', page(`${catHead('DJS')}${orderPanel('manual')}<div style="margin-top:var(--s6)">${confirmInline('DJS', 18, 3)}</div>`));
write('05-delete-confirm-empty', page(`${catHead('MARIAGE')}<div style="margin-top:var(--s5)"><div class="confirm-inline" role="alertdialog" aria-labelledby="cd"><h2 class="h2" id="cd">Supprimer la catégorie MARIAGE ?</h2><p style="margin:0">Elle est vide : aucune photo ni album concernés. Action irréversible.</p><div style="display:flex;gap:var(--s3);flex-wrap:wrap"><button class="btn ghost" type="button">Annuler</button><button class="btn danger" type="button">Supprimer MARIAGE</button></div></div></div>`));
write('05-delete-default', page(`${catHead('EVENTS', `<span class="chip lock">${ic('lock')} Par défaut, protégée</span>`)}${dz(true)}
 <div class="callout bad" style="margin-top:var(--s4)" role="alert">${ic('alert')}<p>La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée.</p></div>`));

// ---- 06 erreurs
const st = (tag, body) => `<section class="state"><p class="tag">${tag}</p>${body}</section>`;
write('06-errors', page(`<div class="head"><div><p class="eyebrow">Portfolio</p><h1 class="h1">États d’erreur</h1><p class="lede">Chaque erreur dit ce qui s’est passé et comment s’en sortir. Planche de référence, pas un écran.</p></div></div>
${st('Nom déjà pris', `<form style="max-width:420px"><label class="lbl" for="e1">Nom</label><input class="in" id="e1" value="DJS" aria-invalid="true" aria-describedby="e1e"><p class="err" id="e1e" role="alert">${ic('alert')} Une catégorie DJS existe déjà (adresse /portfolio/djs). Choisissez un autre nom.</p></form>`)}
${st('Nom vide ou trop long', `<form style="max-width:420px"><label class="lbl" for="e2">Nom</label><input class="in" id="e2" value="" aria-invalid="true" aria-describedby="e2e"><p class="err" id="e2e" role="alert">${ic('alert')} Saisissez un nom (60 caractères maximum).</p></form>`)}
${st('Suppression d’EVENTS refusée (serveur)', `<div class="callout bad" role="alert">${ic('alert')}<p>La catégorie EVENTS est la catégorie par défaut et ne peut pas être supprimée.</p></div>`)}
${st('Enregistrement de l’ordre échoué', `<div class="callout bad" role="alert">${ic('alert')}<p>L’ordre n’a pas été enregistré. Les photos sont revenues à leur place. <button class="btn ghost" type="button" style="margin-left:var(--s3)">Réessayer</button></p></div>`)}
${st('Import échoué', `<div class="callout bad" role="alert">${ic('alert')}<p>dj-set-09.jpg n’a pas été importée : le fichier dépasse 10 Mo. Réduisez-le puis réessayez. Les 3 autres photos sont bien ajoutées.</p></div>`)}
${st('Hors connexion', `<div class="callout warn" role="status">${ic('wifi')}<p>Connexion perdue. Vos changements ne sont pas enregistrés ; ils le seront dès le retour du réseau.</p></div>`)}
${st('Session expirée', `<div class="callout bad" role="alert">${ic('alert')}<p>Session expirée. <a href="#" class="inline" style="color:var(--accent)">Reconnectez-vous</a> pour continuer.</p></div>`)}
${st('Succès (toast, 6 s, non bloquant)', `<div class="toast" style="position:static;transform:none;width:auto;max-width:520px" role="status"><span>${ic('check')} 3 photos ajoutées à DJS.</span><button type="button">Annuler</button></div>`)}`));
