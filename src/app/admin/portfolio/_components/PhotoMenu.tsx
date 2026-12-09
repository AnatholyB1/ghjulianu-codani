'use client';

import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface MenuItem {
  key:       string;
  label:     string;
  disabled?: boolean;
  danger?:   boolean;
  run:       () => void;
}

/** Mobile "⋯" menu: role=menu, arrows move, Escape closes and returns focus to the trigger. */
export default function PhotoMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root    = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const first = root.current?.querySelector<HTMLElement>('[role=menuitem]:not([disabled])');
    first?.focus();
    function onDown(e: MouseEvent | TouchEvent) {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('touchstart', onDown); };
  }, [open]);

  function onKey(e: React.KeyboardEvent) {
    const els = Array.from(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]:not([disabled])') ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); els[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); els[els.length - 1]?.focus(); }
    else if (e.key === 'Tab') setOpen(false);
  }

  return (
    <span className="menu-root" ref={root} onKeyDown={open ? onKey : undefined}>
      <button
        ref={trigger} className="ibtn mob" type="button" aria-label={label}
        aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
      >
        <MoreHorizontal className="i" aria-hidden="true" />
      </button>
      {open && (
        <div className="menu" role="menu" aria-label={label}>
          {items.map((it) => (
            <button
              key={it.key} type="button" role="menuitem" tabIndex={-1} disabled={it.disabled}
              className={it.danger ? 'danger' : undefined}
              onClick={() => { setOpen(false); it.run(); }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
