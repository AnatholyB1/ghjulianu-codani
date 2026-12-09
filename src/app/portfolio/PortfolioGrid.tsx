'use client';

import { useEffect, useRef, useState } from 'react';
import Image    from 'next/image';
import Lightbox from '@/components/Lightbox';
import type { PortfolioPhoto } from '@/lib/db.types';
import { createClient } from '@/utils/supabase/client';
import { getDefaultCategory, getPortfolioPhotos } from '@/lib/categories';
import { useT }         from '@/hooks/useT';

type LBPhoto = { src: string; width: number; height: number; alt: string; context?: string };

function PhotoCard({
  src, width, height, alt, index, onClick,
}: {
  src: string; width: number; height: number; alt?: string;
  index: number; onClick: () => void;
}) {
  const ref              = useRef<HTMLDivElement>(null);
  const [vis,  setVis]   = useState(false);
  const [hov,  setHov]   = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setVis(entry.isIntersecting),
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const delay = (index % 4) * 60;

  return (
    <div
      ref={ref}
      style={{
        breakInside:  'avoid',
        marginBottom: 'clamp(10px,1.4vmin,20px)',
        display:      'block',
        position:     'relative',
        opacity:       vis ? 1 : 0,
        transform:     vis ? 'translateY(0) scale(1)' : 'translateY(32px) scale(0.97)',
        transition:   `opacity 0.7s cubic-bezier(0.22,1,0.36,1) ${delay}ms,
                       transform 0.7s cubic-bezier(0.22,1,0.36,1) ${delay}ms`,
      }}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
    >
      {/* image */}
      <div
        onClick={onClick}
        style={{ overflow: 'hidden', cursor: 'zoom-in', display: 'block' }}
      >
        <Image
          src={src}
          alt={alt ?? ''}
          width={width}
          height={height}
          draggable={false}
          style={{
            display:        'block',
            width:          '100%',
            height:         'auto',
            transform:      hov ? 'scale(1.025)' : 'scale(1)',
            transition:     'transform 0.5s cubic-bezier(0.22,1,0.36,1)',
            userSelect:     'none',
            WebkitUserSelect: 'none',
            pointerEvents:  'none',
          }}
        />
      </div>
    </div>
  );
}

export default function PortfolioGrid() {
  const t = useT();
  const [photos,   setPhotos]   = useState<PortfolioPhoto[]>([]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [loading,  setLoading]  = useState(true);

  // Until phase 12 (category selector) the portfolio shows the default category (EVENTS),
  // in that category's own order mode (random = a fresh shuffle on every visit).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const cat = await getDefaultCategory(supabase);
      const list = cat ? await getPortfolioPhotos(cat.id, cat.portfolio_order, supabase) : [];
      if (!cancelled) {
        setPhotos(list);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const lbPhotos: LBPhoto[] = photos.map((p) => ({
    src: p.src, width: p.width, height: p.height, alt: p.alt ?? '', context: 'Portfolio',
  }));

  return (
    <>
      <div
        style={{
          position:   'relative',
        }}
      >
        <div
          aria-live="polite"
          aria-atomic="true"
          style={{
            position:   'absolute',
            width:      1,
            height:     1,
            overflow:   'hidden',
            clip:       'rect(0,0,0,0)',
            whiteSpace: 'nowrap',
          }}
        >
          {loading ? t.portfolio.loading : `${photos.length} ${t.portfolio.loaded}`}
        </div>

        {!loading && photos.length === 0 ? (
          <div className="text-center py-8 text-sm opacity-60">
            {t.portfolio.empty}
          </div>
        ) : (
          <section style={{ padding: 'clamp(2rem,4vw,4rem) clamp(1rem,3vw,3rem)', columns: '4 180px', columnGap: 'clamp(10px,1.4vmin,20px)' }}>
            {photos.map((photo, i) => (
              <PhotoCard
                key={photo.id}
                src={photo.src}
                width={photo.width}
                height={photo.height}
                alt={photo.alt ?? ''}
                index={i}
                onClick={() => setLightbox(i)}
              />
            ))}
          </section>
        )}
      </div>

      {lightbox !== null && (
        <Lightbox
          photos={lbPhotos}
          index={lightbox}
          showCart={false}
          onClose={() => setLightbox(null)}
          onNext={() => setLightbox((lightbox + 1) % photos.length)}
          onPrev={() => setLightbox((lightbox - 1 + photos.length) % photos.length)}
        />
      )}
    </>
  );
}
