'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, AlertTriangle } from 'lucide-react';
import '../portfolio-admin.css';

export interface ToastInput {
  text:    string;
  tone?:   'ok' | 'bad';
  action?: { label: string; run: () => void };
}

interface ShellCtx {
  toast:       (t: ToastInput) => void;
  focusRow:    string | null;
  setFocusRow: (id: string | null) => void;
}

const Ctx = createContext<ShellCtx | null>(null);

export function useShell(): ShellCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useShell must be used inside <PortfolioShell>');
  return c;
}

/** Scope wrapper (`.pf`) + toast region + a tiny "focus this row after refresh" channel. */
export default function PortfolioShell({ children }: { children: React.ReactNode }) {
  const [toastItem, setToastItem] = useState<(ToastInput & { key: number }) | null>(null);
  const [focusRow, setFocusRow]   = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq   = useRef(0);

  const toast = useCallback((t: ToastInput) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    setToastItem({ ...t, key: seq.current });
    timer.current = setTimeout(() => setToastItem(null), 6000);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const value = useMemo(() => ({ toast, focusRow, setFocusRow }), [toast, focusRow]);

  return (
    <Ctx.Provider value={value}>
      <div className="pf">
        {children}
        <div className="toast-region" role="status" aria-live="polite">
          {toastItem && (
            <div className={`toast ${toastItem.tone === 'bad' ? 'bad' : ''}`} key={toastItem.key}>
              <span className="toast-t">
                {toastItem.tone === 'bad' ? <AlertTriangle className="i" aria-hidden="true" /> : <Check className="i" aria-hidden="true" />}
                {toastItem.text}
              </span>
              {toastItem.action && (
                <button type="button" onClick={() => { toastItem.action?.run(); setToastItem(null); }}>
                  {toastItem.action.label}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Ctx.Provider>
  );
}
