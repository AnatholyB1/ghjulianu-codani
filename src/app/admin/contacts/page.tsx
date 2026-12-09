import { getAdminClient } from '@/lib/server/supabaseAdmin';
import { requireAdminPage } from '@/lib/server/requireAdmin';
import { countDistinctEmails, listProContacts, rowsPerEmail } from '@/lib/server/proContacts';
import type { ContactRow } from './ContactsTable';
import ContactsView from './ContactsView';
import { parseListParams } from './params';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Contacts pros — Admin' };

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' });

export default async function ContactsAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Defence in depth: src/proxy.ts already guards /admin/**; this page uses the service role.
  await requireAdminPage('/admin/contacts');
  const { q, sort, dir, page } = parseListParams(await searchParams);
  const db = getAdminClient();

  let loadError = false;
  let rows: ContactRow[] = [];
  let total = 0;
  let uniqueEmails = 0;
  let allLines = 0;

  try {
    const [list, everything, distinct] = await Promise.all([
      listProContacts(db, { q, sort, dir, page }),
      listProContacts(db, { pageSize: 1 }),
      countDistinctEmails(db),
    ]);
    total = list.total;
    allLines = everything.total;
    uniqueEmails = distinct;
    const per = await rowsPerEmail(db, list.rows.map((r) => r.email));
    rows = list.rows.map((r) => ({
      id: r.id,
      email: r.email,
      albumTitle: r.album_title,
      albumDeleted: r.album_id === null,
      first: dateFmt.format(new Date(r.first_request_at)),
      last: dateFmt.format(new Date(r.last_request_at)),
      count: r.request_count,
      lang: r.lang.toUpperCase(),
      albumsForEmail: per[r.email] ?? 1,
    }));
  } catch (e) {
    console.error('[admin/contacts] load failed:', e instanceof Error ? e.message : e);
    loadError = true;
  }

  return <ContactsView rows={rows} total={total} uniqueEmails={uniqueEmails} allLines={allLines} loadError={loadError} q={q} sort={sort} dir={dir} page={page} />;
}
