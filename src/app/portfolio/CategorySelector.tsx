'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '@/hooks/useT';
import { navigateToCategory } from './categoryNav';

export interface SelectorItem {
  slug: string;
  name: string;
  isDefault: boolean;
  href: string;
}

interface Props {
  /** Name shown in the box (the current category, even if empty or unknown: see `none`). */
  currentName: string;
  currentSlug: string | null;
  /** Categories with at least one photo, canonical order (D-05). */
  items: SelectorItem[];
  /** False when there is nothing to switch to: the box is rendered as an inert paragraph (no fake control). */
  interactive: boolean;
}

/**
 * `PORTFOLIO | [ EVENTS v ]` (D-04): a disclosure button over a list of real links.
 * The links are in the HTML even when closed (crawlable, working without JS through the <noscript> fallback).
 */
export default function CategorySelector({ currentName, currentSlug, items, interactive }: Props) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  }, []);

  // Outside click closes.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const focusLink = (i: number) => {
    const n = items.length;
    if (!n) return;
    linkRefs.current[((i % n) + n) % n]?.focus();
  };

  const openAndFocus = (index: number | 'current') => {
    setOpen(true);
    const i = index === 'current' ? Math.max(0, items.findIndex((c) => c.slug === currentSlug)) : index;
    // The list becomes focusable (visibility) only after this render commits.
    requestAnimationFrame(() => focusLink(i));
  };

  if (!interactive) {
    return (
      <div className="cs single">
        <p className="cs-btn">
          <span className="sr">{t.portfolio.categoryLabel}</span>
          {currentName}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={open ? 'cs open' : 'cs'}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault();
          close(true);
        }
      }}
      onBlur={(e) => {
        // Tab (or any focus move) out of the control closes it.
        if (open && !rootRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={btnRef}
        id="cs-btn"
        className="cs-btn"
        type="button"
        aria-expanded={open}
        aria-controls="cs-list"
        aria-describedby="cs-help"
        onClick={(e) => {
          if (open) return close(false);
          // detail === 0: activated by keyboard (Enter/Space): move focus into the list.
          if (e.detail === 0) openAndFocus('current');
          else setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            openAndFocus('current');
          }
        }}
      >
        <span>
          <span className="sr">{t.portfolio.categoryLabel}</span>
          {currentName}
        </span>
        <svg className="chev" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2 5l5 5 5-5" />
        </svg>
      </button>
      <ul id="cs-list" className="cs-list" aria-label={t.portfolio.listLabel}>
        {items.map((c, i) => (
          <li key={c.slug}>
            <Link
              href={c.href}
              ref={(el) => { linkRefs.current[i] = el; }}
              aria-current={c.slug === currentSlug ? 'page' : undefined}
              onClick={(e) => {
                // Let the browser handle modified / middle clicks (new tab) with the plain href.
                if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                setOpen(false);
                navigateToCategory(c.slug, router, c.isDefault);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); focusLink(i + 1); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); focusLink(i - 1); }
                else if (e.key === 'Home') { e.preventDefault(); focusLink(0); }
                else if (e.key === 'End') { e.preventDefault(); focusLink(items.length - 1); }
              }}
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
