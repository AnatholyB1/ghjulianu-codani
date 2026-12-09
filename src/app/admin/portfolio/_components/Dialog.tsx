'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface Props {
  open:      boolean;
  onClose:   () => void;
  titleId:   string;
  title:     string;
  hint?:     string;
  role?:     'dialog' | 'alertdialog';
  maxWidth?: number;
  /** Blocks closing (Escape, scrim) while something is saving. */
  busy?:     boolean;
  children:  React.ReactNode;
}

/**
 * Modal: role=dialog + aria-modal, focus on the first control, Tab trap, Escape closes, focus returns to the
 * element that opened it. Bottom sheet below 820px (CSS).
 */
export default function Dialog({ open, onClose, titleId, title, hint, role = 'dialog', maxWidth, busy, children }: Props) {
  const ref      = useRef<HTMLDivElement>(null);
  const opener   = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  const busyRef  = useRef(busy);
  useEffect(() => { closeRef.current = onClose; busyRef.current = busy; });

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const node = ref.current;
    const items = node ? Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (items[0] ?? node)?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (!busyRef.current) closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !node) return;
      const list = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!list.length) { e.preventDefault(); return; }
      const first  = list[0];
      const last   = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !node.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !node.contains(active))) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      const back = opener.current;
      if (back && document.contains(back)) back.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <>
      <div className="scrim" onClick={() => { if (!busy) onClose(); }} aria-hidden="true" />
      <div className="modal-wrap sheet">
        <div
          ref={ref}
          className="dlg"
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={hint ? `${titleId}-d` : undefined}
          tabIndex={-1}
          style={maxWidth ? { maxWidth } : undefined}
        >
          <div>
            <h2 className="h2" id={titleId}>{title}</h2>
            {hint && <p className="hint" id={`${titleId}-d`}>{hint}</p>}
          </div>
          {children}
        </div>
      </div>
    </>
  );
}
