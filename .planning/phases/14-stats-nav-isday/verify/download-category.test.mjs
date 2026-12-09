// 14-REVIEW H1: `download` events written by logDownloads must carry the album's category_id (D-02).
// Runs the REAL src/lib/server/deliveryHttp.ts (type stripping + a tiny resolver for extensionless imports and `server-only`)
// against the in-memory mock Supabase. NEVER touches a real database.
//
//   node mock-supabase.mjs 3118 &
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3118 SUPABASE_SERVICE_ROLE_KEY=mock-service IP_HASH_SALT=phase14-test-salt-0123456789 \
//     MOCK_PORT=3118 node .planning/phases/14-stats-nav-isday/verify/download-category.test.mjs
import { register } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const hooks = `
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function resolve(spec, ctx, next) {
  if (spec === 'server-only') return { url: 'data:text/javascript,export{}', shortCircuit: true };
  if (spec === 'next/server') return next('next/server.js', ctx);
  if ((spec.startsWith('./') || spec.startsWith('../')) && !/\\.[a-z]+$/.test(spec) && ctx.parentURL?.startsWith('file:')) {
    const base = new URL(spec, ctx.parentURL);
    for (const ext of ['.ts', '/index.ts']) { const f = fileURLToPath(base) + ext; if (fs.existsSync(f)) return next(new URL('file://' + (f.startsWith('/') ? '' : '/') + f.replaceAll('\\\\', '/')).href, ctx); }
  }
  return next(spec, ctx);
}`;
register('data:text/javascript,' + encodeURIComponent(hooks), pathToFileURL(root + path.sep));

const MOCK = `http://127.0.0.1:${process.env.MOCK_PORT ?? 3118}`;
const { logDownloads } = await import(pathToFileURL(path.join(root, 'src/lib/server/deliveryHttp.ts')).href);
const IDS = { PORTRAITS: 'c2000000-0000-4000-8000-000000000002', albumPortraits: 'a1000000-0000-4000-8000-000000000001', albumNoCat: 'a2000000-0000-4000-8000-000000000002',
  photoP: 'b1000000-0000-4000-8000-000000000001' };
const results = [];
const check = (id, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${detail}`); };
const scenario = (s) => fetch(`${MOCK}/__scenario`, { method: 'POST', body: JSON.stringify(s) });
const state = async () => (await fetch(`${MOCK}/__events`)).json();
const req = new Request('http://localhost/api/dl', { headers: { 'user-agent': 'Mozilla/5.0 Chrome/130.0', 'x-vercel-ip-country': 'FR' } });

await scenario({ legacyEvents: false });
await logDownloads(req, { requestId: 'r1', albumId: IDS.albumPortraits }, [{ photoId: IDS.photoP, bytes: 1000 }, { photoId: null, bytes: 0 }]);
let s = await state();
check('DL album with a category: the download carries albums.category_id', s.events.length === 1 && s.events[0].type === 'download' && s.events[0].category_id === IDS.PORTRAITS && s.events[0].album_id === IDS.albumPortraits, JSON.stringify(s.events));
check('DL zero-byte record is not logged', s.events.length === 1, '');

await scenario({});
await logDownloads(req, { requestId: 'r2', albumId: IDS.albumPortraits, part: 2 }, [{ photoId: null, bytes: 500 }, { photoId: IDS.photoP, bytes: 700 }]);
s = await state();
check('DL zip part: every row of the batch carries the category', s.events.length === 2 && s.events.every((e) => e.category_id === IDS.PORTRAITS && e.session_key === 'zip:2'), JSON.stringify(s.events.map((e) => e.category_id)));

await scenario({});
await logDownloads(req, { requestId: 'r3', albumId: IDS.albumNoCat }, [{ photoId: null, bytes: 10 }]);
s = await state();
check('DL album without category -> category_id null (Sans catégorie)', s.events.length === 1 && s.events[0].category_id === null, JSON.stringify(s.events));

await scenario({ legacyEvents: true });
await logDownloads(req, { requestId: 'r4', albumId: IDS.albumPortraits }, [{ photoId: IDS.photoP, bytes: 10 }]);
s = await state();
check('DL database without events.category_id: insert retried without it, event kept', s.events.length === 1 && !('category_id' in s.events[0]) && s.attempts.length === 2 && 'category_id' in s.attempts[0], JSON.stringify(s.attempts.map((a) => 'category_id' in a)));
await scenario({ legacyEvents: false });

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
