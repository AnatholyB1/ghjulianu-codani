'use server';

import { revalidatePath } from 'next/cache';
import { getAdminUser } from '@/lib/server/requireAdmin';
import { getAdminClient } from '@/lib/server/supabaseAdmin';
import {
  buildProContactsCsv, deleteProContact, listProContacts,
  type ProContact, type ProContactDir, type ProContactSort,
} from '@/lib/server/proContacts';

/** Server-side admin guard (proxy.ts guards pages; server actions must check themselves). */
async function isAdmin(): Promise<boolean> {
  return (await getAdminUser()) !== null;
}

const UUID = /^[0-9a-f-]{36}$/i;

export type ContactsListResult =
  | { ok: true; rows: ProContact[]; total: number }
  | { ok: false; error: 'unauthorized' | 'server' };

export async function listContacts(input: { q?: string; sort?: ProContactSort; dir?: ProContactDir; page?: number } = {}): Promise<ContactsListResult> {
  if (!(await isAdmin())) return { ok: false, error: 'unauthorized' };
  try {
    const { rows, total } = await listProContacts(getAdminClient(), input);
    return { ok: true, rows, total };
  } catch (e) {
    console.error('[admin/contacts] list failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'server' };
  }
}

export type ContactsCsvResult =
  | { ok: true; csv: string; filename: string }
  | { ok: false; error: 'unauthorized' | 'server' };

/** CSV of the contacts matching the current search (no pagination), formula-injection safe. */
export async function exportContactsCsv(input: { q?: string; sort?: ProContactSort; dir?: ProContactDir } = {}): Promise<ContactsCsvResult> {
  if (!(await isAdmin())) return { ok: false, error: 'unauthorized' };
  try {
    const { rows } = await listProContacts(getAdminClient(), { ...input, pageSize: null });
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return { ok: true, csv: buildProContactsCsv(rows), filename: `contacts-pros-${day}.csv` };
  } catch (e) {
    console.error('[admin/contacts] export failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'server' };
  }
}

export interface DeleteContactResult {
  ok: boolean;
  deleted?: number;
  error?: 'unauthorized' | 'invalid' | 'server';
}

/** PRO-04 erasure of one row (one album). Physical delete, no tombstone. */
export async function deleteContact(id: string): Promise<DeleteContactResult> {
  if (!(await isAdmin())) return { ok: false, error: 'unauthorized' };
  if (typeof id !== 'string' || !UUID.test(id)) return { ok: false, error: 'invalid' };
  try {
    const deleted = await deleteProContact(getAdminClient(), { id });
    revalidatePath('/admin/contacts');
    return { ok: true, deleted };
  } catch (e) {
    console.error('[admin/contacts] delete failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'server' };
  }
}

/** PRO-04 erasure of every row of an email ("delete this contact everywhere"). */
export async function deleteContactEverywhere(email: string): Promise<DeleteContactResult> {
  if (!(await isAdmin())) return { ok: false, error: 'unauthorized' };
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email.trim())) return { ok: false, error: 'invalid' };
  try {
    const deleted = await deleteProContact(getAdminClient(), { email });
    revalidatePath('/admin/contacts');
    return { ok: true, deleted };
  } catch (e) {
    console.error('[admin/contacts] delete failed:', e instanceof Error ? e.message : e);
    return { ok: false, error: 'server' };
  }
}
