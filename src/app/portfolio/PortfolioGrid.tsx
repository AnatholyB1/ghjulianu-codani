'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Lightbox from '@/components/Lightbox';
import { useT } from '@/hooks/useT';

export interface GridPhoto {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string | null;
}

/**
 * Presentation only (D-02): the photos arrive already ordered from the server component.
 * The scroll-in reveal is kept (D-08) but is pure enhancement: tiles are visible in the server HTML, and
 * portfolio.css only hides/animates them from 1100px up and never under prefers-reduced-motion.
 */
function Tile({
  photo, index, total, label, onOpen, priority,
}: {
  photo: GridPhoto; index: number; total: number; label: string; onOpen: () => void; priority: boolean;
}) {
  const t = useT();
  const ref = useRef<HTMLButtonElement>(null);
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setWaiting(false);
          obs.disconnect(); // reveal once
        } else {
          setWaiting(true); // below the fold: wait for the scroll
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="ph-tile"
      data-waiting={waiting ? 'true' : undefined}
      style={{ ['--ph-delay' as string]: `${(index % 4) * 60}ms` }}
      aria-label={t.portfolio.openPhoto.replace('{i}', String(index + 1)).replace('{n}', String(total))}
      onClick={onOpen}
    >
      <Image
        src={photo.src}
        alt={photo.alt?.trim() || t.portfolio.photoAlt.replace('{NAME}', label).replace('{i}', String(index + 1))}
        width={photo.width}
        height={photo.height}
        sizes="(max-width: 560px) 50vw, (max-width: 1100px) 33vw, 25vw"
        priority={priority}
        draggable={false}
      />
    </button>
  );
}

export default function PortfolioGrid({ photos, slug, name }: { photos: GridPhoto[]; slug: string; name: string }) {
  const t = useT();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const label = name.toLocaleUpperCase('fr');

  const lbPhotos = photos.map((p, i) => ({
    src: p.src,
    width: p.width,
    height: p.height,
    alt: p.alt?.trim() || t.portfolio.photoAlt.replace('{NAME}', label).replace('{i}', String(i + 1)),
    context: 'Portfolio',
  }));

  return (
    // data-track-category: contract C2, read by the phase 14 audience tracking. It wraps the grid AND the
    // lightbox so a view first seen in the lightbox carries the page's category too (14-REVIEW M1).
    <div data-track-category={slug} style={{ display: 'contents' }}>
      <section className="ph-grid" aria-label={label}>
        {photos.map((photo, i) => (
          <Tile
            key={photo.id}
            photo={photo}
            index={i}
            total={photos.length}
            label={label}
            priority={i < 4}
            onOpen={() => setLightbox(i)}
          />
        ))}
      </section>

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
    </div>
  );
}
