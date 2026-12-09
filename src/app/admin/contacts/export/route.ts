import { NextResponse, type NextRequest } from 'next/server';
import { exportContactsCsv } from '../actions';
import { parseListParams } from '../params';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * PRO-03: download wrapper around the admin-guarded `exportContactsCsv` server action. Honors the current
 * search and sort. UTF-8 BOM, `;`, CRLF, formula-injection safe (built by buildProContactsCsv).
 */
export async function GET(req: NextRequest) {
  const { q, sort, dir } = parseListParams(Object.fromEntries(req.nextUrl.searchParams));
  const res = await exportContactsCsv({ q, sort, dir });
  if (!res.ok) {
    const status = res.error === 'unauthorized' ? 401 : 500;
    return NextResponse.json({ error: res.error }, { status, headers: NO_STORE });
  }
  return new NextResponse(res.csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${res.filename}"`,
      ...NO_STORE,
    },
  });
}
