'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { useLang, type Lang } from '@/contexts/LanguageContext';
import { useT }    from '@/hooks/useT';
import './navbar.css';

/* Top bar, phase 14 (NAV-01, NAV-02). Desktop (>= 1180px): 88px bar, enlarged logo and links, segmented
   « Français | English » control. Below: 64px bar with a button showing the OTHER language, a burger and a
   full-screen menu holding the same segmented control, large. All sizes live in navbar.css. */

const DESKTOP_QUERY = '(min-width: 1180px)';

export default function Navbar() {
  const pathname = usePathname();
  const { lang, setLang } = useLang();
  const t = useT();
  const [scrolled, setScrolled] = useState(false);
  // the menu is open for ONE pathname: a route change closes it without an effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === pathname;
  const [announce, setAnnounce] = useState('');
  const burgerRef = useRef<HTMLButtonElement>(null);
  const menuRef   = useRef<HTMLDivElement>(null);
  const userChanged = useRef(false);

  const NAV_LINKS = [
    { label: t.nav.portfolio, href: '/portfolio' },
    { label: t.nav.albums,    href: '/albums' },
    { label: t.nav.about,     href: '/about' },
    { label: t.nav.tarifs,    href: '/tarifs' },
    { label: t.nav.contact,   href: '/contact' },
    { label: t.nav.don,       href: '/don' },
    { label: t.nav.myAlbum,   href: '/mon-album' },
  ];
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // the menu does not exist on the desktop bar
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => { if (mq.matches) setOpenAt(null); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // announce the new language once the user (not the hydration from localStorage) changed it
  useEffect(() => {
    if (!userChanged.current) return;
    userChanged.current = false;
    setAnnounce(t.nav.langAnnounce);
  }, [lang, t.nav.langAnnounce]);

  const choose = useCallback((l: Lang) => {
    if (l === lang) return;
    userChanged.current = true;
    setLang(l); // no reload: scroll position and the open menu are kept
  }, [lang, setLang]);

  // dialog behaviour: Escape closes, Tab stays inside (menu + header controls), page does not scroll underneath
  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = menuRef.current?.querySelector<HTMLElement>('a, button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpenAt(null); burgerRef.current?.focus(); return; }
      if (e.key !== 'Tab') return;
      const scope = [
        ...Array.from(document.querySelectorAll<HTMLElement>('.nb-right button')),
        ...Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []),
      ].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!scope.length) return;
      const firstEl = scope[0];
      const lastEl = scope[scope.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [menuOpen]);

  const other: Lang = lang === 'fr' ? 'en' : 'fr';
  const otherLabel = other === 'fr' ? t.nav.langFrench : t.nav.langEnglish;

  const renderSegmented = (className: string) => (
    <div className={className} role="group" aria-label={t.nav.langGroup}>
      <button type="button" lang="fr" aria-pressed={lang === 'fr'} onClick={() => choose('fr')}>{t.nav.langFrench}</button>
      <button type="button" lang="en" aria-pressed={lang === 'en'} onClick={() => choose('en')}>{t.nav.langEnglish}</button>
    </div>
  );

  return (
    <div className="nb">
      <header className={`nb-bar${scrolled ? ' is-scrolled' : ''}`}>
        <Link href="/" className="nb-logo" aria-label={t.nav.homeLabel}>GHJULIANU C.</Link>

        <nav aria-label={t.nav.mainNav}>
          <ul className="nb-links">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={link.href === '/mon-album' ? 'nb-cta' : undefined}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {renderSegmented('nb-lang')}

        <div className="nb-right">
          <button
            type="button"
            className="nb-other"
            lang={other}
            onClick={() => choose(other)}
          >
            {otherLabel}
          </button>
          <button
            type="button"
            ref={burgerRef}
            className="nb-burger"
            aria-expanded={menuOpen}
            aria-controls="nb-menu"
            aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
            onClick={() => setOpenAt(menuOpen ? null : pathname)}
          >
            <i /><i /><i />
          </button>
        </div>
      </header>

      {/* Mobile menu: always dark, inert while closed */}
      <div
        id="nb-menu"
        ref={menuRef}
        className={`nb-menu${menuOpen ? ' is-open' : ''}`}
        role="dialog"
        aria-modal={menuOpen ? 'true' : undefined}
        aria-label={t.nav.menuLabel}
        inert={!menuOpen}
      >
        {NAV_LINKS.map((link, i) => (
          <Link
            key={link.href}
            href={link.href}
            className={`nb-m${link.href === '/mon-album' ? ' nb-cta' : ''}`}
            aria-current={isActive(link.href) ? 'page' : undefined}
            onClick={() => { setOpenAt(null); burgerRef.current?.focus(); }}
            style={{ '--d': `${i * 0.06}s` } as CSSProperties}
          >
            {link.label}
          </Link>
        ))}
        {renderSegmented('nb-lang-lg')}
      </div>

      <p className="nb-sr" role="status" aria-live="polite">{announce}</p>
    </div>
  );
}
