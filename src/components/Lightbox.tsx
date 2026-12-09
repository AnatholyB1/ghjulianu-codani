'use client';

import Image from 'next/image';
import { useEffect, useCallback, useRef } from 'react';
import { useCart } from '@/contexts/CartContext';

type Photo = {
  src: string; width: number; height: number; alt?: string; context?: string;
  /** DB identity, required for the cart button (portfolio lightbox has none and hides it) */
  id?: string; albumId?: string | null; source?: 'album_photos' | 'portfolio_photos';
};

interface Props {
  photos:    Photo[];
  index:     number;
  onClose:   () => void;
  onNext:    () => void;
  onPrev:    () => void;
  showCart?: boolean;
  /** Accessible name of the dialog (default: French generic label). */
  label?:    string;
}

export default function Lightbox({ photos, index, onClose, onNext, onPrev, showCart = true, label = 'Photo agrandie' }: Props) {
  const rootRef  = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const photo = photos[index];
  const { add, remove, has } = useCart();
  const cartable = !!photo.id && !!photo.source;
  const inCart = cartable && has(photo.id as string);

  const handleKey = useCallback((e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape')     onClose();
    if (e.key === 'ArrowRight') onNext();
    if (e.key === 'ArrowLeft')  onPrev();
    if (e.key === 'Tab') {
      // Focus trap: keep Tab / Shift+Tab inside the dialog.
      const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])') ?? []);
      if (items.length === 0) return;
      const first = items[0];
      const last  = items[items.length - 1];
      const active = document.activeElement;
      if (!rootRef.current?.contains(active)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    }
  }, [onClose, onNext, onPrev]);

  useEffect(() => {
    document.body.classList.add('no-scroll');
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', handleKey);
    };
  }, [handleKey]);

  // Focus management: Close takes focus on open, the opener gets it back on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => { if (opener && opener.isConnected) opener.focus(); };
  }, []);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
      style={{
        position:       'fixed',
        inset:          0,
        zIndex:         200,
        background:     'rgba(0,0,0,0.96)',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        animation:      'fadeIn 0.25s ease',
        cursor:         'zoom-out',
      }}
    >
      {/* Prev */}
      <button
        onClick={(e) => { e.stopPropagation(); onPrev(); }}
        aria-label="Photo précédente"
        style={arrowStyle('left')}
      >
        ←
      </button>

      {/* Image */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position:  'relative',
          maxWidth:  '92vw',
          maxHeight: '88vh',
          cursor:    'default',
          animation: 'scaleIn 0.3s cubic-bezier(0.22,1,0.36,1)',
        }}
      >
        <Image
          src={photo.src}
          alt={photo.alt ?? ''}
          width={photo.width}
          height={photo.height}
          sizes="92vw"
          style={{
            maxWidth:   '92vw',
            maxHeight:  '88vh',
            width:      'auto',
            height:     'auto',
            objectFit:  'contain',
          }}
          priority
        />
      </div>

      {/* Next */}
      <button
        onClick={(e) => { e.stopPropagation(); onNext(); }}
        aria-label="Photo suivante"
        style={arrowStyle('right')}
      >
        →
      </button>

      {/* Close */}
      <button
        ref={closeRef}
        onClick={onClose}
        aria-label="Fermer"
        style={{
          position:   'fixed',
          top:        '1.5rem',
          right:      '2rem',
          background: 'none',
          border:     'none',
          color:      'rgba(255,255,255,0.6)',
          fontSize:   '1.5rem',
          cursor:     'pointer',
          lineHeight: 1,
          transition: 'color 0.2s',
        }}
        onMouseEnter={(e) => ((e.target as HTMLElement).style.color = '#fff')}
        onMouseLeave={(e) => ((e.target as HTMLElement).style.color = 'rgba(255,255,255,0.6)')}
      >
        ✕
      </button>

      {/* Counter + cart button */}
      <div
        style={{
          position:       'fixed',
          bottom:         '1.5rem',
          left:           '50%',
          transform:      'translateX(-50%)',
          display:        'flex',
          alignItems:     'center',
          gap:            '1.5rem',
        }}
      >
        <p
          style={{
            fontSize:      '0.65rem',
            letterSpacing: '0.14em',
            color:         'rgba(255,255,255,0.35)',
            whiteSpace:    'nowrap',
          }}
        >
          {index + 1} / {photos.length}
        </p>

        {showCart && cartable && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            inCart
              ? remove(photo.id as string)
              : add({
                  id: photo.id as string, photoId: photo.id as string, albumId: photo.albumId ?? null,
                  source: photo.source as 'album_photos' | 'portfolio_photos',
                  src: photo.src, width: photo.width, height: photo.height, alt: photo.alt ?? '', context: photo.context,
                });
          }}
          style={{
            background:    inCart ? 'rgba(100,200,120,0.18)' : 'rgba(200,169,126,0.18)',
            border:        `1px solid ${inCart ? 'rgba(100,200,120,0.5)' : 'rgba(200,169,126,0.5)'}`,
            color:         inCart ? 'rgb(120,220,140)' : 'var(--accent-text)',
            padding:       '0.35rem 0.85rem',
            fontSize:      '0.6rem',
            letterSpacing: '0.14em',
            cursor:        'pointer',
            borderRadius:  '2px',
            transition:    'background 0.2s, border-color 0.2s',
            whiteSpace:    'nowrap',
            fontFamily:    'var(--font-space)',
          }}
        >
          {inCart ? '✓ DANS LE PANIER' : '+ PANIER'}
        </button>
        )}
      </div>
    </div>
  );
}

function arrowStyle(side: 'left' | 'right') {
  return {
    position:   'fixed' as const,
    top:        '50%',
    [side]:     '1.5rem',
    transform:  'translateY(-50%)',
    background: 'none',
    border:     'none',
    color:      'rgba(255,255,255,0.4)',
    fontSize:   '1.6rem',
    cursor:     'pointer',
    lineHeight: 1,
    padding:    '0.5rem',
    transition: 'color 0.2s',
  };
}
