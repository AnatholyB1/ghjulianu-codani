'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/hooks/useT';
import CategoryWheel, { type WheelAlbum } from './CategoryWheel';
import {
  IMAGE_SHIFT_PCT, IMAGE_ZOOM, IMAGE_ZOOM_BOOST, WHEEL_ZOOM,
} from './effect';
import './albums.css';

export type WheelGroup = { id: string; name: string; albums: WheelAlbum[] };

/** /albums body: one wheel per category group (server-prepared), or the centred empty state. */
export default function AlbumsWheels({ groups }: { groups: WheelGroup[] }) {
  const t = useT();
  const els = useRef(new Map<string, HTMLElement>());
  const [activeId, setActiveId] = useState<string | null>(null);

  /* Touch screens (D-07): exactly ONE wheel is "active": the one nearest the screen centre among those crossing it. */
  useEffect(() => {
    const coarse = window.matchMedia('(hover: none), (pointer: coarse)');
    if (!coarse.matches || groups.length === 0) return;
    const inBand = new Set<string>();
    const pick = () => {
      const mid = window.innerHeight / 2;
      let best: string | null = null; let bestDist = Infinity;
      for (const id of inBand) {
        const r = els.current.get(id)?.getBoundingClientRect();
        if (!r) continue;
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bestDist) { bestDist = d; best = id; }
      }
      setActiveId(best);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.wheel!;
        if (e.isIntersecting) inBand.add(id); else inBand.delete(id);
      }
      pick();
    }, { rootMargin: '-40% 0px -40% 0px' });
    els.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [groups]);

  if (groups.length === 0) {
    return (
      <div className="albums">
        <h1 className="sr-only">{t.albums.h1}</h1>
        <div className="albums-empty">
          <h2>{t.albums.empty}</h2>
          <p>{t.albums.emptySub}</p>
          <Link href="/portfolio">{t.albums.emptyCta}</Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="albums"
      style={{
        '--img-zoom': IMAGE_ZOOM,
        '--img-shift': `${IMAGE_SHIFT_PCT}%`,
        '--img-boost': IMAGE_ZOOM_BOOST,
        '--wheel-zoom': WHEEL_ZOOM,
      } as React.CSSProperties}
    >
      <h1 className="sr-only">{t.albums.h1}</h1>
      {groups.map((g, i) => (
        <CategoryWheel
          key={g.id}
          id={`w-${g.id}`}
          name={g.name}
          albums={g.albums}
          active={activeId === `w-${g.id}`}
          eager={i === 0}
          wheelRef={(el) => { if (el) els.current.set(`w-${g.id}`, el); else els.current.delete(`w-${g.id}`); }}
        />
      ))}
    </div>
  );
}
