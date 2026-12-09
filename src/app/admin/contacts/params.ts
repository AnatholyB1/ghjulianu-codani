import type { ProContactDir, ProContactSort } from '@/lib/server/proContacts';

export interface ListParams {
  q: string;
  sort: ProContactSort;
  dir: ProContactDir;
  page: number;
}

/** Normalise URL search params (page, export route). Unknown values fall back to the defaults. */
export function parseListParams(sp: Record<string, string | string[] | undefined>): ListParams {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  return {
    q: one(sp.q).trim().slice(0, 100),
    sort: one(sp.sort) === 'first' ? 'first' : 'last',
    dir: one(sp.dir) === 'asc' ? 'asc' : 'desc',
    page: Math.max(1, parseInt(one(sp.page), 10) || 1),
  };
}

/** Query string for /admin/contacts links; defaults are omitted. */
export function contactsQs(p: Partial<ListParams>): string {
  const u = new URLSearchParams();
  if (p.q) u.set('q', p.q);
  if (p.sort === 'first') u.set('sort', 'first');
  if (p.dir === 'asc') u.set('dir', 'asc');
  if (p.page && p.page > 1) u.set('page', String(p.page));
  const s = u.toString();
  return s ? `?${s}` : '';
}
