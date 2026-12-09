'use client';

import Link  from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useRef } from 'react';
import type { Album } from '@/lib/db.types';
import { useT } from '@/hooks/useT';
import {
  DRAG_GAIN, DRAG_THRESHOLD, FRICTION, KEY_STEP_CARDS, MIN_VELOCITY, VELOCITY_FULL, WHEEL_ZOOM,
} from './effect';

export type WheelAlbum = Pick<Album, 'id' | 'title' | 'slug' | 'cover_url' | 'is_public'>;

type Props = {
  id:        string;
  name:      string;
  albums:    WheelAlbum[];
  active:    boolean;      // centred on touch screens (set by AlbumsWheels, exactly one at a time)
  eager?:    boolean;      // first wheel: load covers immediately
  wheelRef?: (el: HTMLElement | null) => void;
};

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** One category = one horizontal wheel: drag / inertia / horizontal wheel / arrow keys, parallax driven by CSS vars. */
export default function CategoryWheel({ id, name, albums, active, eager, wheelRef }: Props) {
  const t = useT();
  const sectionRef  = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef    = useRef<HTMLUListElement>(null);

  // motion state in refs: no re-render while moving
  const offset   = useRef(0);      // px the track is scrolled (>= 0)
  const target   = useRef<number | null>(null);   // eased target (keyboard / focus)
  const velocity = useRef(0);      // px / frame, positive = track moves left (offset grows)
  const vSmooth  = useRef(0);
  const dragging = useRef(false);
  const moved    = useRef(false);  // a drag happened since pointerdown: swallow the click
  const lastX    = useRef(0);
  const startX   = useRef(0);
  const raf      = useRef(0);
  const loop     = useRef<() => void>(() => {});   // latest animation frame callback (avoids a self-referencing hook)

  const count = albums.length;
  const countLabel = count === 1 ? t.albums.countOne : t.albums.countMany.replace('{n}', String(count));

  /** Max scroll in px, computed for the enlarged state so the last card can always be reached. */
  const maxScroll = useCallback(() => {
    const vp = viewportRef.current; const tr = trackRef.current;
    if (!vp || !tr) return 0;
    const gutter = parseFloat(getComputedStyle(tr).paddingLeft) || 0;
    const end = gutter + (tr.offsetWidth - gutter) * WHEEL_ZOOM + gutter;
    return Math.max(0, end - vp.clientWidth);
  }, []);

  const paint = useCallback((knownMax?: number) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const max = knownMax ?? maxScroll();
    const reduced = reducedMotion();
    sec.style.setProperty('--x', `${-offset.current}px`);
    sec.style.setProperty('--p', reduced || max <= 0 ? '0' : String(-1 + 2 * (offset.current / max)));
    sec.style.setProperty('--v', reduced ? '0' : vSmooth.current.toFixed(3));
  }, [maxScroll]);

  const clamp = useCallback((v: number) => Math.min(Math.max(v, 0), maxScroll()), [maxScroll]);

  const tick = useCallback(() => {
    raf.current = 0;
    let running = false;
    const max = maxScroll();   // layout reads (getComputedStyle/offsetWidth): once per frame, shared below
    if (!dragging.current) {
      if (target.current !== null) {
        const diff = target.current - offset.current;
        if (Math.abs(diff) < 0.5) { offset.current = target.current; target.current = null; }
        else { offset.current += diff * 0.18; running = true; }
      } else if (Math.abs(velocity.current) >= MIN_VELOCITY) {
        offset.current = Math.min(Math.max(offset.current + velocity.current, 0), max);
        const atEdge = offset.current <= 0 || offset.current >= max;
        velocity.current = atEdge ? 0 : velocity.current * FRICTION;
        running = true;
      } else {
        velocity.current = 0;
      }
    }
    const vTarget = Math.min(1, Math.abs(velocity.current) / VELOCITY_FULL);
    vSmooth.current += (vTarget - vSmooth.current) * 0.15;
    if (vSmooth.current < 0.005 && vTarget === 0) vSmooth.current = 0; else running = true;
    paint(max);
    if (running) raf.current = requestAnimationFrame(() => loop.current());
  }, [maxScroll, paint]);
  useEffect(() => { loop.current = tick; }, [tick]);

  const kick = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(() => loop.current()); }, []);

  const setRef = (el: HTMLElement | null) => { sectionRef.current = el; wheelRef?.(el); };

  /* Horizontal trackpad / Shift+wheel move the wheel; plain vertical wheel scrolls the page (non-passive listener). */
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!dx) return;
      e.preventDefault();
      target.current = null;
      offset.current = clamp(offset.current + dx);
      velocity.current = 0;
      kick();
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [clamp, kick]);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  /* Re-clamp on resize (the max scroll changes). */
  useEffect(() => {
    const onResize = () => { offset.current = clamp(offset.current); paint(); };
    window.addEventListener('resize', onResize);
    paint();
    return () => window.removeEventListener('resize', onResize);
  }, [clamp, paint]);

  /* ── pointer drag ───────────────────────────────────────────── */
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging.current = true;
    moved.current = false;
    lastX.current = startX.current = e.clientX;
    velocity.current = 0;
    target.current = null;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    if (!moved.current) {
      if (Math.abs(e.clientX - startX.current) <= DRAG_THRESHOLD) return;
      moved.current = true;
      viewportRef.current?.setPointerCapture(e.pointerId);
      viewportRef.current?.classList.add('is-dragging');
    }
    const dx = (lastX.current - e.clientX) * DRAG_GAIN;
    lastX.current = e.clientX;
    offset.current = clamp(offset.current + dx);
    velocity.current = dx;
    kick();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    viewportRef.current?.classList.remove('is-dragging');
    if (viewportRef.current?.hasPointerCapture(e.pointerId)) viewportRef.current.releasePointerCapture(e.pointerId);
    if (reducedMotion()) velocity.current = 0;   // no inertia under reduced motion
    kick();
  };

  /* ── keyboard: arrows move the wheel, focus keeps the card visible ── */
  const cardStep = () => {
    const first = trackRef.current?.querySelector('li');
    return first ? (first.offsetWidth + 16) * WHEEL_ZOOM : 200;
  };
  const moveTo = (v: number) => {
    const next = clamp(v);
    if (reducedMotion()) { offset.current = next; target.current = null; }
    else target.current = next;
    velocity.current = 0;
    kick();
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    moveTo((target.current ?? offset.current) + dir * cardStep() * KEY_STEP_CARDS);
  };
  const onFocus = (e: React.FocusEvent<HTMLDivElement>) => {
    const vp = viewportRef.current; const tr = trackRef.current;
    if (!vp || !tr) return;
    vp.scrollLeft = 0;   // the browser may scroll the clipped viewport: we move the track instead
    const li = (e.target as HTMLElement).closest('li');
    if (!li) return;
    const gutter = parseFloat(getComputedStyle(tr).paddingLeft) || 0;
    const left  = (li as HTMLElement).offsetLeft;               // unscaled, inside the track
    const right = left + (li as HTMLElement).offsetWidth;
    const z = WHEEL_ZOOM;   // the wheel is enlarged while it holds focus
    const visLeft  = gutter + (left - gutter) * z - offset.current;
    const visRight = gutter + (right - gutter) * z - offset.current;
    if (visLeft < gutter) moveTo(offset.current + visLeft - gutter);
    else if (visRight > vp.clientWidth - gutter) moveTo(offset.current + visRight - (vp.clientWidth - gutter));
  };

  const regionLabel = t.albums.region.replace('{category}', name);

  return (
    <section
      ref={setRef}
      className={`wheel${active ? ' is-active' : ''}`}
      aria-labelledby={`${id}-h`}
      data-wheel={id}
    >
      <div className="wheel-head">
        <h2 id={`${id}-h`}>{name}</h2>
        <p className="count">{countLabel}</p>
      </div>
      <div
        ref={viewportRef}
        className="viewport"
        role="region"
        aria-label={regionLabel}
        aria-describedby={`${id}-help`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
      >
        <span id={`${id}-help`} className="sr-only">{t.albums.help}</span>
        <ul ref={trackRef} className="track">
          {albums.map((album, i) => (
            <li key={album.id} className="card">
              <Link
                href={`/albums/${album.slug}`}
                draggable={false}
                onClick={(e) => { if (moved.current) { e.preventDefault(); moved.current = false; } }}
              >
                <Image
                  src={album.cover_url ?? 'https://picsum.photos/seed/default/600/900'}
                  alt={album.title}
                  draggable={false}
                  fill
                  sizes="(max-width: 1180px) 160px, 240px"
                  loading={eager && i < 4 ? 'eager' : 'lazy'}
                />
                <span className="scrim" />
                <span className="ttl">
                  {album.title}
                  {!album.is_public && <i className="lock" role="img" aria-label={t.albums.private}>🔒</i>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="foot" aria-hidden="true">{count > 3 && <i />}</div>
    </section>
  );
}
