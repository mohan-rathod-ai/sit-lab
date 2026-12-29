import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { getLibraryResourceById } from '@/lib/library-service';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`library-resource:${getClientKey(req)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const { fileId } = await context.params;
  const result = await getLibraryResourceById(fileId);
  if (result.configured && !result.item) {
    return NextResponse.json({ ...result, error: 'Resource not found.' }, { status: 404, headers });
  }
  return NextResponse.json(result, { headers });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
