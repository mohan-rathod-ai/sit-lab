import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { browseLibrary } from '@/lib/library-service';
import type { LibraryBrowseMode } from '@/lib/library-types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`library-browse:${getClientKey(req)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const sp = req.nextUrl.searchParams;
  const folderId = sp.get('folder') || null;
  const mode: LibraryBrowseMode = sp.get('mode') === 'explore' ? 'explore' : 'my-semester';
  const page = Number(sp.get('page') || '1') || 1;
  const pageSize = Number(sp.get('pageSize') || '24') || 24;

  const subjectsParam = sp.get('subjects');
  const student = {
    department: sp.get('department') || undefined,
    semester: sp.get('semester') || undefined,
    year: sp.get('year') || undefined,
    subjects: subjectsParam
      ? subjectsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20)
      : undefined,
  };

  const result = await browseLibrary({ folderId, mode, page, pageSize, student });
  return NextResponse.json(result, { headers });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
