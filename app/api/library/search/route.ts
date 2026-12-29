import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { searchLibrary } from '@/lib/library-service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`library-search:${getClientKey(req)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const sp = req.nextUrl.searchParams;
  const idsRaw = sp.get('ids');
  const ids = idsRaw
    ? idsRaw
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, 100)
    : undefined;

  const result = await searchLibrary({
    query: sp.get('q') || '',
    category: sp.get('category') || undefined,
    semester: sp.get('semester') || undefined,
    department: sp.get('department') || undefined,
    subject: sp.get('subject') || undefined,
    academicYear: sp.get('academicYear') || undefined,
    ids,
    page: Number(sp.get('page') || '1') || 1,
    pageSize: Number(sp.get('pageSize') || '24') || 24,
    student: {
      department: sp.get('studentDept') || undefined,
      semester: sp.get('studentSem') || undefined,
    },
  });

  return NextResponse.json(result, { headers });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
