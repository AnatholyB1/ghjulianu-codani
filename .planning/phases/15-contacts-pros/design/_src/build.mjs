// node build.mjs -> ecrit les .html du dossier design/ (emails factices @exemple.fr)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ic, shell } from './ui.mjs';
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = (n, h) => fs.writeFileSync(path.join(out, n + '.html'), h);
const page = (main, extra = '') => shell('Contacts', main, { extra, css: ['contacts.css'] });

const ROWS = [
  ['contact@exemple.fr', 'Mariage Dupont, 14 juin 2026', 'Privé', '3 mars 2026', '28 nov. 2026', 4, 'FR'],
  ['studio@exemple.fr', 'Séminaire Atelier Nord', 'Privé', '12 sept. 2026', '12 sept. 2026', 1, 'FR'],
  ['studio@exemple.fr', 'Soirée de lancement', 'Privé', '2 oct. 2026', '19 nov. 2026', 2, 'FR'],
  ['production@exemple.fr', 'Festival été 2026', 'Privé', '8 août 2026', '15 nov. 2026', 3, 'EN'],
  ['hello@exemple.fr', 'Mariage Dupont, 14 juin 2026', 'Privé', '21 juil. 2026', '21 juil. 2026', 1, 'FR'],
  ['agence-long-nom-de-domaine@exemple-entreprise.fr', 'Convention annuelle', 'Privé', '5 mai 2026', '2 nov. 2026', 7, 'FR'],
  ['info@exemple.fr', 'Album supprimé : Gala 2025', 'Album supprimé', '30 nov. 2025', '30 nov. 2025', 1, 'FR'],
];
const head = (n) => `<div class="head"><div><p class="eyebrow">Contacts</p><h1 class="h1">Contacts pros</h1>
 <p class="lede">Personnes qui ont demandé le téléchargement d’un album privé. Conservés 3 ans après la dernière demande, puis supprimés automatiquement.</p></div>
 <div><a class="btn" href="#" ${n === 0 ? 'aria-disabled="true"' : ''}>${ic('download')} Exporter en CSV</a>${n === 0 ? '' : `<p class="hint" style="text-align:right;margin-top:var(--s2)">Respecte la recherche en cours.</p>`}</div></div>`;

const toolbar = (q = '', sort = 'last') => `<form class="toolbar" role="search"><div class="field"><label class="sr-only" for="q">Rechercher par email ou album</label>
 <span class="ico">${ic('search')}</span><input class="in" id="q" name="q" type="search" placeholder="Email ou album" value="${q}" autocomplete="off">${q ? `<a class="clear" href="#" aria-label="Effacer la recherche">${ic('x')}</a>` : ''}</div>
 <div class="seg" role="group" aria-label="Trier par"><a href="#" ${sort === 'last' ? 'aria-current="true"' : ''}>Dernière demande</a><a href="#" ${sort === 'first' ? 'aria-current="true"' : ''}>Première demande</a></div></form>`;

const hl = (s, q) => (q ? s.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (m) => `<mark>${m}</mark>`) : s);
const tr = (r, q = '') => `<tr><td class="email">${hl(r[0], q)}</td>
 <td class="alb"><span class="album"><span>${hl(r[1], q)}</span>${r[2] === 'Album supprimé' ? '<small>Album supprimé (titre conservé)</small>' : ''}</span></td>
 <td class="muted"><span class="ml">Première : </span>${r[3]}</td><td class="muted"><span class="ml">Dernière : </span>${r[4]}</td>
 <td class="num"><span class="ml">Demandes : </span><span class="cnt-pill" title="Nombre de demandes">${r[5]}</span></td><td class="lang muted">${r[6]}</td>
 <td class="act"><button class="del" type="button" aria-label="Supprimer ${r[0]}, ${r[1]}">${ic('trash')} Supprimer</button></td></tr>`;
const THEAD = `<thead><tr><th scope="col">Email</th><th scope="col">Album</th><th scope="col">Première demande</th><th scope="col">Dernière demande</th><th scope="col" class="num">Demandes</th><th scope="col">Langue</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>`;
const confirm = (r, n) => `<tr class="confirm"><td colspan="7"><div class="cbox" role="alertdialog" aria-labelledby="cd" aria-describedby="cdd"><p id="cd" style="font:italic 400 1.5rem/1.15 var(--font-display)">Supprimer ce contact ?</p>
 <p id="cdd"><strong>${r[0]}</strong>, album « ${r[1]} » : la ligne est effacée définitivement (droit à l’effacement). Cette adresse reste dans la liste pour ${n - 1} autre${n - 1 > 1 ? 's' : ''} album${n - 1 > 1 ? 's' : ''}. Les liens de téléchargement déjà envoyés restent actifs jusqu’à leur expiration.</p>
 <div class="opts"><button class="btn ghost" type="button">Annuler</button><button class="btn danger" type="button">Supprimer cette ligne</button><button class="btn danger" type="button">Supprimer ${r[0].length > 26 ? 'ce contact' : r[0]} partout (${n} albums)</button></div></div></td></tr>`;

const pager = `<nav class="pager" aria-label="Pagination"><span class="count">1 à 50 sur 128</span><div class="btns"><a class="btn ghost" href="#" aria-disabled="true">Précédent</a><a class="btn ghost" href="#">Suivant</a></div></nav>`;
const rgpd = `<p class="hint rgpd" style="max-width:72ch">Aucun envoi n’est possible depuis cette page : ces contacts ne reçoivent pas d’email marketing sans consentement.</p>`;
const kpis = (a, b) => `<div class="kpis" role="group" aria-label="Chiffres"><div><span class="n">${a}</span><br><span class="count">contacts (adresses)</span></div><div><span class="n">${b}</span><br><span class="count">lignes (adresse + album)</span></div></div>`;

write('01-list', page(`${head(128)}${kpis(86, 128)}${toolbar()}<table class="ct"><caption class="sr-only">Contacts pros, triés par dernière demande</caption>${THEAD}<tbody>${ROWS.map((r) => tr(r)).join('')}</tbody></table>${pager}${rgpd}`));
write('01-list-empty', page(`${head(0)}<div class="empty"><h2 class="h2" style="font:italic 300 1.9rem/1.15 var(--font-display);margin:0">Aucun contact pro pour l’instant</h2>
 <p>Un contact apparaît ici quand quelqu’un demande le téléchargement d’une photo d’un album privé. Pour en recevoir :</p>
 <ol style="margin:0 0 0 1.25rem;display:grid;gap:.35rem;max-width:58ch"><li>Créez un album privé et ajoutez-y les photos de la prestation.</li><li>Envoyez le lien de l’album à votre client.</li><li>Sa demande de téléchargement enregistre son adresse ici.</li></ol>
 <a class="btn ghost" href="#">Aller aux albums</a></div>${rgpd}`));
write('02-search-results', page(`${head(3)}${toolbar('studio', 'last')}<p class="count" role="status" style="margin-bottom:var(--s3)">2 résultats pour « studio »</p><table class="ct"><caption class="sr-only">Résultats de recherche</caption>${THEAD}<tbody>${ROWS.slice(1, 3).map((r) => tr(r, 'studio')).join('')}</tbody></table>${rgpd}`));
write('02-search-none', page(`${head(0)}${toolbar('zzz')}<div class="empty" role="status"><h2 class="h2" style="font:italic 300 1.9rem/1.15 var(--font-display);margin:0">Aucun résultat pour « zzz »</h2><p>Vérifiez l’orthographe ou cherchez une partie de l’adresse ou du titre de l’album. L’export CSV est vide tant qu’aucune ligne ne correspond.</p><a class="btn ghost" href="#">Effacer la recherche</a></div>`));
write('03-delete-confirm', page(`${head(128)}${toolbar()}<table class="ct"><caption class="sr-only">Contacts pros</caption>${THEAD}<tbody>${tr(ROWS[0])}${confirm(ROWS[2], 2)}${tr(ROWS[3])}</tbody></table>`));
write('03-delete-busy-error', page(`${head(128)}${toolbar()}<table class="ct"><caption class="sr-only">Contacts pros</caption>${THEAD}<tbody>${tr(ROWS[0])}<tr class="confirm"><td colspan="7"><div class="cbox" role="alertdialog" aria-labelledby="cd"><p id="cd" style="font:italic 400 1.5rem/1.15 var(--font-display)">Supprimer ce contact ?</p><p><strong>studio@exemple.fr</strong>, album « Soirée de lancement ».</p><p class="err" role="alert" style="color:var(--danger)">${ic('alert')} La suppression a échoué. Rien n’a été effacé : réessayez.</p><div class="opts"><button class="btn ghost" type="button">Annuler</button><button class="btn danger" type="button" aria-busy="true">Suppression…</button></div></div></td></tr>${tr(ROWS[3])}</tbody></table>`));
const st = (t, b) => `<section class="state"><p class="tag">${t}</p>${b}</section>`;
write('04-states', page(`<div class="head"><div><p class="eyebrow">Contacts</p><h1 class="h1">États de la page</h1><p class="lede">Planche de référence des états transitoires et des erreurs.</p></div></div>
${st('Chargement (skeleton, au-delà de 300 ms)', `<div style="display:grid;gap:var(--s3)" role="status" aria-label="Chargement des contacts"><div class="skel" style="width:60%"></div><div class="skel" style="width:90%"></div><div class="skel" style="width:75%"></div></div>`)}
${st('Chargement impossible', `<div class="callout bad" role="alert">${ic('alert')}<p>Impossible de charger les contacts. Vos données ne sont pas touchées. <a class="btn ghost" href="#" style="margin-left:var(--s3)">Réessayer</a></p></div>`)}
${st('Export impossible', `<div class="callout bad" role="alert">${ic('alert')}<p>L’export CSV a échoué. Réessayez ; si le problème continue, réduisez la recherche.</p></div>`)}
${st('Export en cours', `<a class="btn" href="#" aria-busy="true" style="width:max-content">${ic('download')} Préparation du fichier…</a>`)}
${st('Session expirée', `<div class="callout bad" role="alert">${ic('alert')}<p>Session expirée. <a href="#" class="inline" style="color:var(--accent)">Reconnectez-vous</a> pour continuer.</p></div>`)}
${st('Contact introuvable (déjà supprimé)', `<div class="callout warn" role="status">${ic('info')}<p>Ce contact n’existe plus. La liste a été mise à jour.</p></div>`)}
${st('Succès (toast, 6 s, non bloquant)', `<div class="toast" style="position:static;transform:none;width:auto;max-width:520px" role="status"><span>${ic('check')} Contact supprimé : studio@exemple.fr</span><button type="button">Fermer</button></div>`)}`));
