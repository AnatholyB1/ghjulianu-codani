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
