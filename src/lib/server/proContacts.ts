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
export type ProContactDir = 'desc' | 'asc';

const EXPORT_PAGE = 1000;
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
    .replace(/[,()"*]/g, ' '); // `*` is a PostgREST wildcard (becomes `%` in ilike)
}

export interface ListOptions {
  q?: string;
  sort?: ProContactSort;
  /** default desc (newest first); asc = oldest first (spot contacts close to the retention limit) */
  dir?: ProContactDir;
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
  const s = sanitizeSearch(opts.q ?? '');
  const build = () => {
    let query = db.from('pro_contacts').select(COLUMNS, { count: 'exact' }).order(col, { ascending: opts.dir === 'asc' }).order('id');
    if (s) query = query.or(`email.ilike.%${s}%,album_title.ilike.%${s}%`);
    return query;
  };
  const size = opts.pageSize === undefined ? PRO_CONTACTS_PAGE_SIZE : opts.pageSize;
  if (size !== null) {
    const page = Math.max(1, Math.floor(opts.page ?? 1));
    const { data, count, error } = await build().range((page - 1) * size, page * size - 1);
    if (error) throw new Error(error.code ?? error.message);
    return { rows: (data ?? []) as ProContact[], total: count ?? 0 };
  }
  // No pagination requested (CSV export): PostgREST caps a response at max-rows (1000), so read
  // page by page until a short page, with a stable order (col, id).
  const rows: ProContact[] = [];
  let total = 0;
  for (let from = 0; ; from += EXPORT_PAGE) {
    const { data, count, error } = await build().range(from, from + EXPORT_PAGE - 1);
    if (error) throw new Error(error.code ?? error.message);
    if (from === 0) total = count ?? 0;
    rows.push(...((data ?? []) as ProContact[]));
    if (!data || data.length < EXPORT_PAGE) break;
  }
  return { rows, total: Math.max(total, rows.length) };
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

/**
 * Distinct addresses over the whole table (the list counts one row per email + album).
 * Counted in the database (RPC count_pro_contact_emails); falls back to a paginated scan when the
 * function is not deployed yet.
 */
export async function countDistinctEmails(db: SupabaseClient): Promise<number> {
  const rpc = await db.rpc('count_pro_contact_emails');
  if (!rpc.error && typeof rpc.data === 'number') return rpc.data;
  const seen = new Set<string>();
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from('pro_contacts').select('email').order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(error.code ?? error.message);
    for (const r of data ?? []) seen.add(r.email as string);
    if (!data || data.length < PAGE) break;
  }
  return seen.size;
}

/** Number of rows (albums) per email, for the addresses of the page being displayed. */
export async function rowsPerEmail(db: SupabaseClient, emails: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const uniq = [...new Set(emails)];
  if (uniq.length === 0) return out;
  const { data, error } = await db.from('pro_contacts').select('email').in('email', uniq);
  if (error) throw new Error(error.code ?? error.message);
  for (const r of data ?? []) out[r.email as string] = (out[r.email as string] ?? 0) + 1;
  return out;
}
