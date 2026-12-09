'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { contactsQs } from './params';
import type { ProContactDir, ProContactSort } from '@/lib/server/proContacts';

/** Search box: submit on Enter or 300 ms after typing (?q=), keeps sort and direction, resets the page. */
export default function ContactsSearch({ q, sort, dir }: { q: string; sort: ProContactSort; dir: ProContactDir }) {
  const router = useRouter();
  const [typed, setTyped] = useState<{ base: string; v: string } | null>(null);
  // adopt the URL value whenever it changes (back/forward, clear link); typing overrides it until then
  const value = typed && typed.base === q ? typed.v : q;
  const setValue = (v: string) => setTyped({ base: q, v });
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const trimmed = value.trim();
    if (trimmed === q) return;
    const t = setTimeout(() => router.replace(`/admin/contacts${contactsQs({ q: trimmed, sort, dir })}`), 300);
    return () => clearTimeout(t);
  }, [value, q, sort, dir, router]);

  return (
    <form
      className="pc-field"
      role="search"
      aria-label="Rechercher un contact"
      onSubmit={(e) => {
        e.preventDefault();
        router.replace(`/admin/contacts${contactsQs({ q: value.trim(), sort, dir })}`);
      }}
    >
      <label className="sr-only" htmlFor="pc-q">Rechercher par email ou album</label>
      <Search className="ico" aria-hidden="true" strokeWidth={1.5} />
      <input id="pc-q" className="pc-in" type="search" name="q" placeholder="Email ou album" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
      {value ? (
        <button type="button" className="clear" aria-label="Effacer la recherche" onClick={() => { setValue(''); router.replace(`/admin/contacts${contactsQs({ sort, dir })}`); }}>
          <X aria-hidden="true" strokeWidth={1.5} />
        </button>
      ) : null}
    </form>
  );
}
