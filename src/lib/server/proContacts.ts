import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CSV_BOM, csvRow } from '@/lib/newsletter/csv';

/** Retention (V12 Q1 answer A): 3 years after the last request, then automatic purge. */
export const PRO_CONTACT_RETENTION_YEARS = 3;
export const PRO_CONTACTS_PAGE_SIZE = 50;

export interface ProContact {
  id: string;
  email: string;
  album_id: string | null;
  album_title: string;
  lang: string;
  first_request_at: string;
  last_request_at: string;
  request_count: number;
}

export type ProContactSort = 'last' | 'first';

const COLUMNS = 'id,email,album_id,album_title,lang,first_request_at,last_request_at,request_count';

/**
 * D-01: record one row per PRIVATE album of the request. Never throws: a failure is logged and the
 * download flow continues unchanged.
 */
export async function upsertProContacts(
  db: SupabaseClient,
  email: string,
  lang: 'fr' | 'en',
  albums: readonly { id: string; title: string; is_public: boolean }[],
): Promise<void> {
  try {
    const addr = email.trim().toLowerCase();
    for (const a of albums) {
      if (a.is_public) continue;
      const { error } = await db.rpc('upsert_pro_contact', {
        p_email: addr, p_album_id: a.id, p_album_title: a.title, p_lang: lang,
      });
      if (error) console.warn('[pro-contacts] upsert failed:', error.code ?? 'unknown');
    }
  } catch (e) {
    console.warn('[pro-contacts] upsert failed:', e instanceof Error ? e.message : 'unknown');
  }
}

/** Escape LIKE wildcards and the characters that would break a PostgREST `or()` filter. */
export function sanitizeSearch(q: string): string {
  return q.trim().slice(0, 100)
    .replace(/[\\%_]/g, (m) => `\\${m}`)
    .replace(/[,()"]/g, ' ');
}

export interface ListOptions {
  q?: string;
  sort?: ProContactSort;
  page?: number;
  /** null = no pagination (CSV export) */
  pageSize?: number | null;
}

export async function listProContacts(
  db: SupabaseClient,
  opts: ListOptions = {},
): Promise<{ rows: ProContact[]; total: number }> {
  const sort: ProContactSort = opts.sort === 'first' ? 'first' : 'last';
  const col = sort === 'first' ? 'first_request_at' : 'last_request_at';
  let query = db.from('pro_contacts').select(COLUMNS, { count: 'exact' }).order(col, { ascending: false }).order('id');
  const s = sanitizeSearch(opts.q ?? '');
  if (s) query = query.or(`email.ilike.%${s}%,album_title.ilike.%${s}%`);
  const size = opts.pageSize === undefined ? PRO_CONTACTS_PAGE_SIZE : opts.pageSize;
  if (size !== null) {
    const page = Math.max(1, Math.floor(opts.page ?? 1));
    query = query.range((page - 1) * size, page * size - 1);
  }
  const { data, count, error } = await query;
  if (error) throw new Error(error.code ?? error.message);
  return { rows: (data ?? []) as ProContact[], total: count ?? 0 };
}

/** Erasure: one row (`id`) or every row of an email (`email`). Returns the number of rows deleted. */
export async function deleteProContact(
  db: SupabaseClient,
  target: { id: string } | { email: string },
): Promise<number> {
  const base = db.from('pro_contacts').delete({ count: 'exact' });
  const { count, error } = 'id' in target
    ? await base.eq('id', target.id)
    : await base.eq('email', target.email.trim().toLowerCase());
  if (error) throw new Error(error.code ?? error.message);
  return count ?? 0;
}

/** ISO cutoff: rows whose last request is older than this are purged. */
export function proContactsCutoff(now: Date): string {
  const d = new Date(now.getTime());
  d.setUTCFullYear(d.getUTCFullYear() - PRO_CONTACT_RETENTION_YEARS);
  return d.toISOString();
}

function parisDate(iso: string): string {
  const p = new Intl.DateTimeFormat('fr-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
}

export const PRO_CSV_HEADER = ['email', 'album', 'premiere_demande', 'derniere_demande', 'nombre_demandes', 'langue'] as const;

/** BOM + header + rows, `;`, CRLF, formula-injection safe (csvCell neutralises = + - @ TAB CR). */
export function buildProContactsCsv(rows: readonly ProContact[]): string {
  const lines = [csvRow(PRO_CSV_HEADER)];
  for (const r of rows) {
    lines.push(csvRow([r.email, r.album_title, parisDate(r.first_request_at), parisDate(r.last_request_at), r.request_count, r.lang]));
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}
