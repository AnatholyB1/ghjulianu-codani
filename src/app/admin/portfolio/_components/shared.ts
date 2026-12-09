import type { PortfolioOrder } from '@/lib/db.types';

export interface PfCategory {
  id:              string;
  name:            string;
  slug:            string;
  is_default:      boolean;
  portfolio_order: PortfolioOrder;
}

export interface PfPhoto {
  id:          string;
  src:         string;
  width:       number;
  height:      number;
  /** Readable file name derived from the storage URL. */
  name:        string;
  categoryIds: string[];
}

export interface PfHubCategory extends PfCategory {
  count:  number;
  thumbs: { id: string; src: string }[];
}

/** "photo", "photos" */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

/** Readable file name from a storage URL (last path segment, decoded, without the upload timestamp prefix). */
export function photoName(src: string): string {
  try {
    const last = decodeURIComponent(new URL(src, 'http://x').pathname.split('/').pop() ?? '');
    return last.replace(/^\d{10,}[-_]/, '') || 'photo';
  } catch {
    return 'photo';
  }
}

export function catNames(ids: string[], cats: PfCategory[]): string[] {
  return ids.map((id) => cats.find((c) => c.id === id)?.name).filter((n): n is string => !!n);
}
