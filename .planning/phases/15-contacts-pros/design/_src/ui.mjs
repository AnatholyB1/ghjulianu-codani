// Helpers partages des maquettes (copie identique dans 11 et 15). Aucun code applicatif.
const P = {
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', lock: '<rect x="5" y="11" width="14" height="9"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>', alert: '<path d="M12 3 2 20h20L12 3zM12 10v4M12 17v.5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8.5" r="1"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  back: '<path d="M15 6l-6 6 6 6"/>', pen: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/>', shuffle: '<path d="M3 6h4l10 12h4M3 18h4l3-4M14 10l3-4h4M19 3l2 3-2 3M19 15l2 3-2 3"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M9 17a5 5 0 0 1 6 0M12 20v.5M3 3l18 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', mail: '<rect x="3" y="5" width="18" height="14"/><path d="m3 7 9 7 9-7"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
export const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
export const ph = (ratio, cls = '', label) => `<div class="ph r${ratio.replace(':', '')} ${cls}" role="img" aria-label="Placeholder photo ${ratio}"><span>${label ?? 'Placeholder ' + ratio}</span></div>`;
const NAV = ['Dashboard', 'Albums', 'Portfolio', 'Catégories', 'Stats', 'Newsletter', 'Contacts'];
export function shell(active, main, { extra = '', css = [] } = {}) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Maquette admin</title><link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="mockups.css">${css.map((c) => `<link rel="stylesheet" href="${c}">`).join('')}</head><body>
<header class="adm-head"><div class="adm-left"><span class="adm-brand">Admin</span>
<nav class="adm-nav" aria-label="Administration">${NAV.map((n) => `<a href="#" ${n === active ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav></div>
<div class="adm-right"><a href="#">Voir le site ↗</a><button type="button">Déconnexion</button></div></header>
<main class="adm-main" id="main">${main}</main>${extra}</body></html>`;
}
