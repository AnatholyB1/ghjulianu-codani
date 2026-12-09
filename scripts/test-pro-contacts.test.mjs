// node --test --conditions=react-server --import ./scripts/ts-register.mjs scripts/test-pro-contacts.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const p = await import('../src/lib/server/proContacts.ts');
const sql = fs.readFileSync(new URL('../supabase/migrations/20261207000002_v12_pro_contacts.sql', import.meta.url), 'utf8');

const row = (over = {}) => ({
  id: 'x', email: 'a@b.fr', album_id: null, album_title: 'Mariage', lang: 'fr',
  first_request_at: '2026-01-05T10:30:00Z', last_request_at: '2026-02-01T23:30:00Z', request_count: 2, ...over,
});

test('CSV: BOM, header, CRLF, Paris dates, count', () => {
  const csv = p.buildProContactsCsv([row()]);
  assert.ok(csv.startsWith('﻿email;album;premiere_demande;derniere_demande;nombre_demandes;langue\r\n'));
  assert.ok(csv.includes('a@b.fr;Mariage;2026-01-05 11:30;2026-02-02 00:30;2;fr\r\n'));
});

test('CSV: formula injection neutralised (= + - @)', () => {
  for (const c of ['=SUM(A1)', '+1', '-2', '@x']) {
    const csv = p.buildProContactsCsv([row({ album_title: c })]);
    assert.ok(csv.includes(`;'${c};`), c);
  }
});

test('sanitizeSearch escapes LIKE wildcards and filter-breaking chars', () => {
  assert.equal(p.sanitizeSearch('50%_off'), '50\\%\\_off');
  assert.ok(!/[,()"]/.test(p.sanitizeSearch('a,b)c(d"e')));
  assert.equal(p.sanitizeSearch('x'.repeat(500)).length, 100);
});

test('retention cutoff is 3 years', () => {
  assert.equal(p.PRO_CONTACT_RETENTION_YEARS, 3);
  assert.equal(p.proContactsCutoff(new Date('2026-12-09T00:00:00Z')), '2023-12-09T00:00:00.000Z');
});

test('upsertProContacts: only private albums, lowercased email, never throws', async () => {
  const calls = [];
  const db = { rpc: async (n, a) => { calls.push([n, a]); return { error: null }; } };
  await p.upsertProContacts(db, ' Foo@Bar.FR ', 'en', [
    { id: 'a1', title: 'Priv', is_public: false }, { id: 'a2', title: 'Pub', is_public: true },
  ]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ['upsert_pro_contact', { p_email: 'foo@bar.fr', p_album_id: 'a1', p_album_title: 'Priv', p_lang: 'en' }]);
  await p.upsertProContacts({ rpc: async () => { throw new Error('boom'); } }, 'a@b.fr', 'fr', [{ id: 'a', title: 't', is_public: false }]);
  await p.upsertProContacts({ rpc: async () => ({ error: { code: '42' } }) }, 'a@b.fr', 'fr', [{ id: 'a', title: 't', is_public: false }]);
});

test('migration: closed RLS, unique key, definer function locked down, idempotent backfill', () => {
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(sql, /CREATE POLICY/);
  assert.match(sql, /REVOKE ALL ON public\.pro_contacts FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT ALL ON public\.pro_contacts TO service_role/);
  assert.match(sql, /UNIQUE \(email, album_id\)/);
  assert.match(sql, /CHECK \(email = lower\(email\)\)/);
  assert.match(sql, /SECURITY DEFINER\s+SET search_path/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.upsert_pro_contact.*FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /ON CONFLICT \(email, album_id\) DO NOTHING/);
  assert.match(sql, /a\.is_public = false/);
});

// Minimal PostgREST-like fake: ignores filters, caps every response at 1000 rows (max-rows).
function fakeDb(total) {
  const all = Array.from({ length: total }, (_, i) => row({ id: `id-${String(i).padStart(5, '0')}`, email: `u${i % 700}@b.fr` }));
  const requests = [];
  const builder = () => {
    const st = { range: null };
    const b = {
      select: () => b, order: () => b, or: () => b,
      range: (f, t) => { st.range = [f, t]; return b; },
      then: (res) => {
        const [f, t] = st.range ?? [0, 999];
        requests.push([f, t]);
        res({ data: all.slice(f, Math.min(t, f + 999) + 1), count: total, error: null });
      },
    };
    return b;
  };
  return { requests, from: () => builder(), rpc: async () => ({ data: null, error: { code: 'PGRST202' } }) };
}

test('CSV export paginates past the 1000-row cap (2500 rows -> 2500)', async () => {
  const db = fakeDb(2500);
  const { rows, total } = await p.listProContacts(db, { pageSize: null });
  assert.equal(rows.length, 2500);
  assert.equal(total, 2500);
  assert.equal(new Set(rows.map((r) => r.id)).size, 2500);
  assert.deepEqual(db.requests, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test('CSV export: exactly 1000 rows needs a second (empty) page, 0 rows works', async () => {
  const d1 = fakeDb(1000);
  assert.equal((await p.listProContacts(d1, { pageSize: null })).rows.length, 1000);
  assert.equal(d1.requests.length, 2);
  assert.equal((await p.listProContacts(fakeDb(0), { pageSize: null })).rows.length, 0);
});

test('sanitizeSearch neutralises * wildcard', () => {
  assert.equal(p.sanitizeSearch('a*b'), 'a b');
  assert.ok(!p.sanitizeSearch('***').includes('*'));
});

test('countDistinctEmails: uses the RPC, falls back to a paginated scan', async () => {
  assert.equal(await p.countDistinctEmails({ rpc: async () => ({ data: 42, error: null }) }), 42);
  assert.equal(await p.countDistinctEmails(fakeDb(2500)), 700);
});

test('retention: missing pro_contacts table is skipped, not failed; other errors still fail', async () => {
  const r = await import('../src/lib/server/retention.ts');
  const mk = (proErr) => ({
    from: (t) => ({
      delete: () => {
        const q = { lt: () => q, eq: () => q, or: () => q, like: () => q,
          then: (res) => res(t === 'pro_contacts' && proErr ? { count: null, error: proErr } : { count: 0, error: null }) };
        return q;
      },
    }),
  });
  const a = await r.purgeExpired(mk({ code: '42P01', message: 'x' }));
  assert.deepEqual(a.failed, []);
  assert.deepEqual(a.skipped, ['pro_contacts']);
  assert.equal(a.proContacts, null);
  const b = await r.purgeExpired(mk({ code: '57014', message: 'timeout' }));
  assert.deepEqual(b.failed, ['pro_contacts']);
});

test('migration: backfill guards the ::uuid cast and non-array photos; distinct-count RPC locked down', () => {
  assert.match(sql, /jsonb_typeof\(dr\.photos\) = 'array'/);
  assert.match(sql, /CASE\s+WHEN p->>'photo_id' ~\* '\^\[0-9a-f\]\{8\}/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.count_pro_contact_emails\(\) FROM PUBLIC, anon, authenticated/);
});
