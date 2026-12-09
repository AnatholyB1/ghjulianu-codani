'use client';

import Image from 'next/image';
import Link  from 'next/link';
import ScrollReveal    from '@/components/ScrollReveal';
import IntroAnimation from '@/components/IntroAnimation';
import SiteImage from '@/components/SiteImage';
import { SLOT_FALLBACK, type CollageLayout, type SiteImage as SiteImageData, type SiteSlot } from '@/lib/siteSettings';
import './home.css';
import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';
import type { Album } from '@/lib/db.types';
import { useT } from '@/hooks/useT';

/** Wraps matching words with accent colour */
function HiText({ text, words }: { text: string; words: string[] }) {
  const esc = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const rx  = new RegExp(`(${esc.join('|')})`, 'gi');
  const parts = text.split(rx);
  return (
    <>
      {parts.map((p, i) =>
        words.some((w) => w.toLowerCase() === p.toLowerCase())
          ? <span key={i} style={{ color: 'var(--accent-text)', fontStyle: 'italic' }}>{p}</span>
          : <span key={i}>{p}</span>
      )}
    </>
  );
}

export default function HomeClient({
  images,
  layout,
}: {
  images: Record<SiteSlot, SiteImageData>;
  layout: CollageLayout;
}) {
  const t = useT();
  const [showIntro,     setShowIntro]     = useState(false);
  const [heroReady,     setHeroReady]     = useState(false);
  const [loadProgress,  setLoadProgress]  = useState(0);
  const [loadingDone,   setLoadingDone]   = useState(false);
  const [loadingHidden, setLoadingHidden] = useState(false);
  const [recentAlbums,  setRecentAlbums]  = useState<Album[]>([]);
  const [albumsFading,  setAlbumsFading]  = useState(false);
  const [cubeArmed,     setCubeArmed]     = useState(false);
  const [cubeVisible,    setCubeVisible]   = useState(false);
  const collageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const played = sessionStorage.getItem('intro-played');

    // Repeat visit: no loading screen, go straight to hero
    if (played) {
      // sessionStorage only exists on the client: this cannot be an initial state without a hydration mismatch.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadingHidden(true);
      setHeroReady(true);
      return;
    }

    // First visit: preload all intro + hero images before showing anything
    const srcs  = [images.intro_center.src, images.intro_left.src, images.intro_right.src, images.hero.src];
    let loaded  = 0;
    const total = srcs.length;

    Promise.all(
      srcs.map((src) => new Promise<void>((resolve) => {
        let settled  = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            loaded++;
            setLoadProgress(Math.round((loaded / total) * 100));
            resolve();
          }
        };
        const img   = new window.Image();
        img.onload  = finish;
        img.onerror = finish;
        img.src     = src;
        if (img.complete) finish();
      }))
    ).then(() => {
      // Brief pause at 100% then fade out
      setTimeout(() => {
        setLoadingDone(true);
        setTimeout(() => {
          setLoadingHidden(true);
          setShowIntro(true);
        }, 480);
      }, 200);
    });
  }, [images]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAlbumsFading(true);

    const timeout = setTimeout(async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('albums')
        .select('id,title,slug,cover_url,created_at,year')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(3);
      if (!cancelled) {
        if (data) setRecentAlbums(data as Album[]);
        setAlbumsFading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    const el = collageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    // Without JavaScript (or with reduced motion, see home.css) the tiles are simply shown: the reveal is armed by
    // the first observer callback (it fires right after observe()).
    const obs = new IntersectionObserver(
      ([entry]) => { setCubeArmed(true); setCubeVisible(entry.isIntersecting); },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  function handleIntroDone() {
    sessionStorage.setItem('intro-played', '1');
    setShowIntro(false);
    // Small pause so the center strip fully exits before hero content appears
    setTimeout(() => setHeroReady(true), 120);
  }

  return (
    <>
      {/* ── LOADING OVERLAY ── */}
      {!loadingHidden && (
        <div
          aria-label="Chargement en cours"
          style={{
            position:       'fixed',
            inset:          0,
            zIndex:         10000,
            background:     '#050505',
            display:        'flex',
            flexDirection:  'column',
            alignItems:     'center',
            justifyContent: 'center',
            opacity:        loadingDone ? 0 : 1,
            transition:     'opacity 0.48s ease',
            pointerEvents:  loadingDone ? 'none' : 'all',
          }}
        >
          <div style={{ width: '1px', height: '52px', background: 'rgba(255,255,255,0.12)', marginBottom: '1.4rem' }} />
          <h1
            style={{
              fontFamily:    'var(--font-cormorant), serif',
              fontSize:      'clamp(3rem, 9vw, 7.5rem)',
              fontWeight:    300,
              fontStyle:     'italic',
              letterSpacing: '-0.015em',
              lineHeight:    0.9,
              color:         '#E8E4DC',
              textAlign:     'center',
              textShadow:    '0 4px 60px rgba(0,0,0,0.9)',
            }}
          >
            Ghjulianu<br />Codani
          </h1>
          <p
            style={{
              marginTop:     '1.1rem',
              fontSize:      '0.58rem',
              letterSpacing: '0.32em',
              color:         'rgba(232,228,220,0.38)',
            }}
          >
            PHOTOGRAPHE — PARIS || CORSE
          </p>
          <div style={{ width: '1px', height: '52px', background: 'rgba(255,255,255,0.12)', marginTop: '1.4rem', marginBottom: '2.5rem' }} />
          {/* Barre de progression réelle */}
          <div style={{ width: 'clamp(160px, 20vw, 240px)', height: '1px', background: 'rgba(255,255,255,0.08)', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${loadProgress}%`, background: 'rgba(200,169,126,0.6)', transition: 'width 0.3s ease' }} />
          </div>
          <p
            style={{
              marginTop:     '1rem',
              fontSize:      '0.52rem',
              letterSpacing: '0.28em',
              color:         'rgba(232,228,220,0.2)',
            }}
          >
            {'CHARGEMENT '}
            <span style={{ animation: 'loadingDots 1.4s ease infinite 0s' }}>·</span>
            <span style={{ animation: 'loadingDots 1.4s ease infinite 0.2s' }}>·</span>
            <span style={{ animation: 'loadingDots 1.4s ease infinite 0.4s' }}>·</span>
          </p>
        </div>
      )}

      {showIntro && (
        <IntroAnimation
          onDone={handleIntroDone}
          srcs={{ left: images.intro_left.src, center: images.intro_center.src, right: images.intro_right.src }}
        />
      )}
      {/* ── HERO ── */}
      <section
        style={{
          position:       'relative',
          height:         'calc(100vh - var(--navbar-h))',
          overflow:       'hidden',
          display:        'flex',
          alignItems:     'flex-end',
          justifyContent: 'flex-start',
        }}
      >
        <SiteImage
          src={images.hero.src}
          fallbackSrc={SLOT_FALLBACK.hero}
          alt={images.hero.alt ?? t.home.heroAlt}
          fill
          priority
          sizes="100vw"
          style={{ objectFit: 'cover', objectPosition: 'center' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg,rgba(8,8,8,0.95) 0%,rgba(8,8,8,0.18) 50%,transparent 100%)' }} />

        <div style={{ position: 'relative', zIndex: 2, padding: 'clamp(2rem,5vw,5rem)', maxWidth: '820px' }}>
          <h1
            style={{
              fontFamily:    'var(--font-cormorant),serif',
              fontSize:      'clamp(3rem,9vw,8rem)',
              fontWeight:    300,
              fontStyle:     'italic',
              lineHeight:    0.92,
              letterSpacing: '-0.01em',
              color:         '#E8E4DC',
              animation:     heroReady ? 'fadeInUp 0.9s cubic-bezier(0.16,1,0.3,1) 0.05s both' : 'none',
              opacity:       heroReady ? undefined : 0,
            }}
          >
            Ghjulianu
            <br />
            Codani
          </h1>

          <p style={{
            marginTop: '1.5rem', fontSize: '0.7rem', letterSpacing: '0.22em',
            color: 'rgba(232,228,220,0.6)',
            animation: heroReady ? 'fadeInUp 0.9s cubic-bezier(0.16,1,0.3,1) 0.22s both' : 'none',
            opacity:   heroReady ? undefined : 0,
          }}>
            {t.home.heroSubtitle}
          </p>

          <div style={{
            marginTop: '2.5rem', display: 'flex', gap: '1.2rem', flexWrap: 'wrap',
            animation: heroReady ? 'fadeInUp 0.9s cubic-bezier(0.16,1,0.3,1) 0.4s both' : 'none',
            opacity:   heroReady ? undefined : 0,
          }}>
            <Link href="/portfolio" style={ctaStyle('solid')}>{t.home.ctaPortfolio}</Link>
            <Link href="/contact"   style={ctaStyle('outline')}>{t.home.ctaContact}</Link>
          </div>
        </div>

        {/* Scroll hint */}
        <div className="scroll-hint" style={{
          position: 'absolute', bottom: '2rem', right: '2.5rem', zIndex: 2,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
          animation: heroReady ? 'fadeIn 1s ease 0.7s both' : 'none',
          opacity:   heroReady ? undefined : 0,
        }}>
          <span style={{ fontSize: '0.58rem', letterSpacing: '0.18em', color: 'rgba(232,228,220,0.5)', writingMode: 'vertical-rl' }}>{t.home.scroll}</span>
          <div style={{ width: '1px', height: '48px', background: 'linear-gradient(to bottom,rgba(232,228,220,0.5),transparent)' }} />
        </div>
      </section>

      {/* ── PRESTATIONS ── */}
      <section style={{ borderTop: '1px solid var(--border)', padding: 'clamp(4rem,8vw,8rem) clamp(1.5rem,5vw,5rem)' }}>
        <div className="prestations-grid">

          {/* ── LEFT : texte ── */}
          <div>
            <ScrollReveal direction="up">
              <p style={{ fontSize: '0.62rem', letterSpacing: '0.22em', color: 'var(--muted)', marginBottom: '3rem' }}>
                {t.home.prestationsLabel}
              </p>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={80}>
              <p style={{ fontFamily: 'var(--font-cormorant),serif', fontSize: 'clamp(1.05rem,1.8vw,1.2rem)', fontWeight: 300, lineHeight: 1.95, color: 'var(--text)', marginBottom: '1.6rem' }}>
                {t.home.prestationsDesc1}
              </p>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={140}>
              <p style={{ fontFamily: 'var(--font-cormorant),serif', fontSize: 'clamp(1.05rem,1.8vw,1.2rem)', fontWeight: 300, lineHeight: 1.95, color: 'var(--muted)', marginBottom: '2.8rem' }}>
                <HiText text={t.home.prestationsDesc2} words={["l'\u00e9nergie", '\u00e9nergie', 'artistes', 'interactions', 'interaction', 'vie \u00e0 la nuit', 'immersives', '\u00e9motionnelles', 'visuellement fortes', 'visually compelling', 'immersive', 'energy', 'artists', 'interactions']} />
              </p>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={200}>
              <p style={{ fontSize: '0.58rem', letterSpacing: '0.22em', color: 'var(--muted)', marginBottom: '1.2rem' }}>{t.home.availableFor}</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 3rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {t.home.availableItems.map((item) => {
                  const colonIdx = item.indexOf(' :');
                  return (
                    <li key={item} style={{ display: 'flex', gap: '0.85rem', alignItems: 'baseline' }}>
                      <span style={{ color: 'var(--accent-text)', fontSize: '0.55rem', flexShrink: 0 }}>—</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--muted)', lineHeight: 1.75 }}>
                        {colonIdx > -1 ? (
                          <><span style={{ color: 'var(--text)', fontWeight: 500 }}>{item.slice(0, colonIdx)}</span>{item.slice(colonIdx)}</>
                        ) : item}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </ScrollReveal>

            <ScrollReveal direction="up" delay={260}>
              <Link
                href="/tarifs"
                style={{
                  display:        'inline-flex',
                  alignItems:     'center',
                  gap:            '0.5rem',
                  padding:        '0.65rem 1.3rem',
                  fontSize:       '0.6rem',
                  letterSpacing:  '0.18em',
                  background:     '#111',
                  color:          'var(--btn-text)',
                  border:         '1px solid var(--border)',
                  textDecoration: 'none',
                  transition:     'border-color 0.2s, color 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--btn-border)'; e.currentTarget.style.color = 'var(--btn-text)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)';     e.currentTarget.style.color = 'var(--btn-text)'; }}
              >
                {t.home.seeRates}
              </Link>
            </ScrollReveal>
          </div>

          {/* ── RIGHT : "cube" of 4 photos, composition chosen in the admin (HOME-04) ── */}
          <div ref={collageRef} className="cube-col">
            <div className={`cube cube-${layout}${cubeArmed ? ' anim' : ''}${cubeVisible ? ' in' : ''}`}>
              {(['collage_1', 'collage_2', 'collage_3', 'collage_4'] as const).map((slot, i) => (
                <div key={slot} className={`cp t${i + 1}`}>
                  <SiteImage
                    src={images[slot].src}
                    fallbackSrc={SLOT_FALLBACK[slot]}
                    alt={images[slot].alt ?? t.home.collageAlt[i]}
                    fill
                    sizes="(max-width: 760px) 80vw, 40vw"
                    className="cp-img"
                    style={{ objectFit: 'cover', objectPosition: 'center' }}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── DERNIERS ÉVÉNEMENTS ── */}
      <section style={{ borderTop: '1px solid var(--border)', padding: 'clamp(3rem,6vw,6rem) clamp(1.5rem,5vw,5rem)' }}>
        <div style={{ maxWidth: '1300px', margin: '0 auto' }}>

          <ScrollReveal direction="up">
            <p style={{ fontSize: '0.62rem', letterSpacing: '0.22em', color: 'var(--muted)', marginBottom: '2.5rem' }}>{t.home.latestEvents}</p>
          </ScrollReveal>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0', transition: 'opacity 0.3s ease', opacity: albumsFading ? 0 : 1, willChange: albumsFading ? 'opacity' : 'auto' }}>
            {recentAlbums.map((album, i) => {
              const label = album.year
                ? album.year
                : (() => {
                    const d     = new Date(album.created_at);
                    const month = d.toLocaleDateString(t.home.dateLocale, { month: 'long' });
                    return `${month.charAt(0).toUpperCase() + month.slice(1)} ${d.getFullYear()}`;
                  })();

              return (
                <ScrollReveal key={album.id} direction="up" delay={i * 80}>
                  <Link
                    href={`/albums/${album.slug}`}
                    style={{ textDecoration: 'none', display: 'block' }}
                    className="event-row"
                  >
                    <div style={{
                      display:        'flex',
                      alignItems:     'center',
                      gap:            'clamp(1rem,3vw,2.5rem)',
                      padding:        'clamp(1rem,2vw,1.5rem) 0',
                      borderBottom:   '1px solid var(--border)',
                    }}>
                      {/* Thumbnail */}
                      <div style={{ width: '80px', height: '60px', flexShrink: 0, overflow: 'hidden', background: '#111' }}>
                        {album.cover_url ? (
                          <Image
                            src={album.cover_url}
                            alt={album.title}
                            width={80}
                            height={60}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.5s ease' }}
                            className="event-thumb"
                          />
                        ) : (
                          <div style={{ width: '100%', height: '100%', background: '#1a1a1a' }} />
                        )}
                      </div>

                      {/* Index */}
                      <span style={{ fontSize: '0.52rem', letterSpacing: '0.14em', color: 'rgba(122,122,116,0.4)', flexShrink: 0, minWidth: '1.4rem' }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>

                      {/* Title */}
                      <p style={{
                        fontFamily:    'var(--font-cormorant),serif',
                        fontSize:      'clamp(1.4rem,3vw,2rem)',
                        fontStyle:     'italic',
                        fontWeight:    300,
                        color:         'var(--text)',
                        flex:          1,
                        minWidth:      0,
                        overflowWrap:  'anywhere',
                        transition:    'color 0.2s',
                      }}
                        className="event-title"
                      >
                        {album.title}
                      </p>

                      {/* Date */}
                      <span style={{ fontSize: '0.6rem', letterSpacing: '0.14em', color: 'var(--muted)', flexShrink: 0, whiteSpace: 'nowrap' }}>
                        {label}
                      </span>

                      {/* Arrow */}
                      <span style={{ fontSize: '0.9rem', color: 'var(--accent-text)', flexShrink: 0, transition: 'transform 0.2s' }} className="event-arrow">
                        →
                      </span>
                    </div>
                  </Link>
                </ScrollReveal>
              );
            })}

            {recentAlbums.length === 0 && (
              <p style={{ fontSize: '0.75rem', color: 'var(--muted)', padding: '2rem 0' }}>{t.home.noEvents}</p>
            )}
          </div>

          <ScrollReveal direction="up" delay={280}>
            <div style={{ marginTop: '2.5rem' }}>
              <Link
                href="/albums"
                style={{
                  display:        'inline-flex',
                  alignItems:     'center',
                  gap:            '0.5rem',
                  padding:        '0.65rem 1.3rem',
                  fontSize:       '0.6rem',
                  letterSpacing:  '0.18em',
                  background:     '#111',
                  color:          'var(--btn-text)',
                  border:         '1px solid var(--border)',
                  textDecoration: 'none',
                  transition:     'border-color 0.2s, color 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--btn-border)'; e.currentTarget.style.color = 'var(--btn-text)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)';     e.currentTarget.style.color = 'var(--btn-text)'; }}
              >
                {t.home.seeAllAlbums}
              </Link>
            </div>
          </ScrollReveal>

        </div>
      </section>

      <style>{`
        .event-row:hover .event-title { color: var(--accent-text) !important; }
        .event-row:hover .event-arrow { transform: translateX(4px); }
        .event-row:hover .event-thumb { transform: scale(1.08); }
      `}</style>
    </>
  );
}

function ctaStyle(variant: 'solid' | 'outline') {
  return {
    display:        'inline-flex',
    alignItems:     'center',
    padding:        '0.75rem 1.8rem',
    fontSize:       '0.65rem',
    letterSpacing:  '0.16em',
    textDecoration: 'none',
    cursor:         'pointer',
    transition:     'all 0.25s ease',
    ...(variant === 'solid'
      ? { background: '#E8E4DC', color: '#080808' }
      : { background: 'transparent', color: '#E8E4DC', border: '1px solid rgba(232,228,220,0.45)' }),
  } as const;
}
