import 'server-only';
import { createHash } from 'node:crypto';
import { userAgent } from 'next/server';
import { getAdminClient } from './supabaseAdmin';
import { requireSalt } from './rateLimit';

export type EventType = 'view' | 'select_add' | 'request' | 'link_open' | 'download';

export interface EventInput {
  type: EventType;
  photo_id?: string | null;
  album_id?: string | null;
  request_id?: string | null;
  /** Category frozen on the event (phase 14). Omit it and it is derived from album_id. */
  category_id?: string | null;
  device?: string | null;
  country?: string | null;
  visitor_hash?: string | null;
  session_key?: string | null;
  bytes?: number | null;
}

type HeaderCarrier = { headers: Headers };

function parisDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(d); // YYYY-MM-DD
}

function clientIp(req: HeaderCarrier): string {
  const xff = req.headers.get('x-forwarded-for');
  return (xff?.split(',')[0] ?? req.headers.get('x-real-ip') ?? '').trim() || 'unknown';
}

/**
 * Anonymous, cookie-less visitor id: sha256(ip + ua + daily_salt).
 * daily_salt = sha256(IP_HASH_SALT + Paris date), so ids cannot be linked across days.
 * Throws when IP_HASH_SALT is missing / shorter than 16 chars (fail closed); use safeVisitorHash() where a throw must not break the caller.
 */
export function visitorHash(req: HeaderCarrier): string {
  const daily = createHash('sha256').update(`${requireSalt()}:${parisDate()}`).digest('hex');
  const ua = req.headers.get('user-agent') ?? '';
  return createHash('sha256').update(`${clientIp(req)}|${ua}|${daily}`).digest('hex').slice(0, 32);
}

/**
 * IP-ONLY daily visitor id: sha256(ip + daily_salt), the User-Agent is NOT part of it.
 * Used by /api/track as the `visitor_hash` of `view` events, so rotating the UA from one IP
 * cannot produce extra rows: the unique index (target, visitor_hash, Paris day) then means
 * "one view per IP per target per day". Trade-off: visitors behind one shared IP (CGNAT, office)
 * count as one visitor per day. Throws like visitorHash() when the salt is missing.
 */
export function ipVisitorHash(req: HeaderCarrier): string {
  const daily = createHash('sha256').update(`${requireSalt()}:${parisDate()}`).digest('hex');
  return createHash('sha256').update(`ip|${clientIp(req)}|${daily}`).digest('hex').slice(0, 32);
}

/** visitorHash() that never throws: returns null (and warns) when the salt is not configured. */
export function safeVisitorHash(req: HeaderCarrier): string | null {
  try {
    return visitorHash(req);
  } catch (err) {
    console.warn('[events] visitor hash unavailable:', err instanceof Error ? err.message : 'unknown');
    return null;
  }
}

/** 'mobile' | 'tablet' | 'desktop' (the UA itself is never stored). */
export function deviceClass(req: HeaderCarrier): 'mobile' | 'tablet' | 'desktop' {
  const t = userAgent({ headers: req.headers }).device.type;
  return t === 'mobile' || t === 'tablet' ? t : 'desktop';
}

/** ISO country from the Vercel edge header, or null. */
export function countryOf(req: HeaderCarrier): string | null {
  const c = req.headers.get('x-vercel-ip-country');
  return c && /^[A-Za-z]{2}$/.test(c) ? c.toUpperCase() : null;
}

/** PostgREST / Postgres "column does not exist": the database has not received 20261207000003 yet. */
export function isMissingColumn(err: { code?: string; message?: string }): boolean {
  return err.code === '42703' || err.code === 'PGRST204' || /category_id/.test(err.message ?? '');
}

/** albums.category_id of an album, or null (unknown album, no category, read failure). Never throws. */
export async function categoryOfAlbum(albumId: string): Promise<string | null> {
  try {
    const { data } = await getAdminClient()
      .from('albums')
      .select('category_id')
      .eq('id', albumId)
      .maybeSingle<{ category_id: string | null }>();
    return data?.category_id ?? null;
  } catch {
    return null;
  }
}

/**
 * Append-only event write. NEVER throws: failures are swallowed with a warning.
 * D-02: the category is frozen at write time. An event that carries an album gets that album's category
 * unless the caller already decided (category_id !== undefined). Tolerant to a database without the
 * category_id column: the insert is retried once without it (the event is kept, only the split is lost).
 */
export async function logEvent(e: EventInput): Promise<void> {
  try {
    const row: EventInput = { ...e };
    if (row.category_id === undefined) {
      row.category_id = row.album_id ? await categoryOfAlbum(row.album_id) : null;
    }
    const db = getAdminClient();
    let { error } = await db.from('events').insert(row);
    if (error && isMissingColumn(error)) {
      const legacy: Partial<EventInput> = { ...row };
      delete legacy.category_id;
      ({ error } = await db.from('events').insert(legacy));
    }
    // 23505 = view dedupe unique violation: expected, silent.
    if (error && error.code !== '23505') {
      console.warn('[events] insert failed:', error.code ?? error.message);
    }
  } catch (err) {
    console.warn('[events] failure:', err instanceof Error ? err.message : 'unknown');
  }
}
