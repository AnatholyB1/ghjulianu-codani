// Shared helpers for phase 13 + 14 prototypes. SAMPLE DATA ONLY. Photos = real files already in /public.
export const PUB = '../../../../public/';
export const NAV_CSS = '../../14-stats-nav-isday/design/nav.css';
export const TOKENS = '../../13-albums-categories/design/tokens.css';

export const I18N_NAV = {
  fr: { portfolio: 'PORTFOLIO', albums: 'ALBUMS', about: 'À PROPOS', tarifs: 'TARIFS', contact: 'CONTACT', don: 'FAIRE UN DON', myAlbum: 'MON ALBUM', menu: 'Ouvrir le menu', close: 'Fermer le menu', switchTo: 'English', langLabel: 'Langue', home: 'Accueil, Ghjulianu C.' },
  en: { portfolio: 'PORTFOLIO', albums: 'ALBUMS', about: 'ABOUT', tarifs: 'PRICING', contact: 'CONTACT', don: 'SUPPORT ME', myAlbum: 'MY ALBUM', menu: 'Open menu', close: 'Close menu', switchTo: 'Français', langLabel: 'Language', home: 'Home, Ghjulianu C.' },
};

/** Site header + mobile menu. opts: lang 'fr'|'en', active href, focus 'fr'|'en'|null (force ring), menuOpen, scrolled */
export function siteNav({ lang = 'fr', active = '/albums', focus = null, menuOpen = false, scrolled = false } = {}) {
  const t = I18N_NAV[lang];
  const links = [['/portfolio', t.portfolio], ['/albums', t.albums], ['/about', t.about], ['/tarifs', t.tarifs], ['/contact', t.contact], ['/don', t.don]];
  const li = links.map(([h, l]) => `<li><a href="#${h}"${active === h ? ' aria-current="page"' : ''}>${l}</a></li>`).join('');
  const cta = `<li><a class="cta" href="#/mon-album"${active === '/mon-album' ? ' aria-current="page"' : ''}>${t.myAlbum}</a></li>`;
  const seg = (cls = '') => `<div class="${cls}" role="group" aria-label="${t.langLabel}">
<button type="button" lang="fr" aria-pressed="${lang === 'fr'}"${focus === 'fr' ? ' class="force-focus"' : ''}>Français</button><button type="button" lang="en" aria-pressed="${lang === 'en'}"${focus === 'en' ? ' class="force-focus"' : ''}>English</button></div>`;
  const other = lang === 'fr' ? 'en' : 'fr';
  const mLinks = [...links, ['/mon-album', t.myAlbum]].map(([h, l]) => `<a class="m${h === '/mon-album' ? ' cta' : ''}" href="#${h}"${active === h ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  return `<header class="nav${scrolled ? ' is-scrolled' : ''}">
<a class="nav-logo" href="#/" aria-label="${t.home}">GHJULIANU C.</a>
<nav aria-label="${lang === 'fr' ? 'Navigation principale' : 'Main navigation'}"><ul class="nav-links">${li}${cta}</ul></nav>
${seg('lang')}
<div class="nav-right"><button type="button" class="lang-other" lang="${other}" aria-label="${lang === 'fr' ? 'Passer le site en anglais' : 'Switch the site to French'}">${t.switchTo}</button>
<button type="button" class="burger" aria-expanded="${menuOpen}" aria-controls="menu" aria-label="${menuOpen ? t.close : t.menu}"><i></i><i></i><i></i></button></div>
</header>
<div class="menu${menuOpen ? ' is-open' : ''}" id="menu" role="dialog" aria-label="Menu">${mLinks}${seg('lang-lg')}</div>`;
}

export const page = ({ title, lang = 'fr', css = [], body, bodyClass = '' }) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><link rel="stylesheet" href="${TOKENS}"><link rel="stylesheet" href="${NAV_CSS}">${css.map((c) => `<link rel="stylesheet" href="${c}">`).join('')}</head>
<body class="${bodyClass}">${body}</body></html>`;
