'use client';

import { Check, Plus } from 'lucide-react';

export type CheckState = 'on' | 'off' | 'mix';

export interface CheckItem {
  id:       string;
  label:    string;
  count:    string;
  state:    CheckState;
  locked?:  boolean;
}

/** Tri-state checklist: li role=checkbox with aria-checked true | false | mixed. */
export default function CheckList({ items, label, onToggle }: { items: CheckItem[]; label: string; onToggle: (id: string) => void }) {
  return (
    <ul className="cklist" role="group" aria-label={label}>
      {items.map((it) => (
        <li
          key={it.id}
          role="checkbox"
          aria-checked={it.state === 'on' ? 'true' : it.state === 'mix' ? 'mixed' : 'false'}
          aria-disabled={it.locked ? 'true' : undefined}
          tabIndex={0}
          onClick={() => { if (!it.locked) onToggle(it.id); }}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!it.locked) onToggle(it.id); }
          }}
        >
          <span className={`box ${it.state}`}>
            {it.state === 'on' ? <Check className="i" aria-hidden="true" /> : it.state === 'mix' ? <Plus className="i" aria-hidden="true" /> : null}
          </span>
          <span>{it.label}</span>
          <span className="cnt">{it.count}</span>
        </li>
      ))}
    </ul>
  );
}
