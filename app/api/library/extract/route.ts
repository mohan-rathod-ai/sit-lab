import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { extractDriveDocumentText } from '@/lib/google-drive-library';

export const dynamic = 'force-dynamic';

const ExtractSchema = z.object({
  fileId: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/, 'Invalid Google Drive file ID.'),
});

export async function POST(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`library-extract:${getClientKey(req)}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers });
  }

  const parsed = ExtractSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid file ID.' },
      { status: 400, headers }
    );
  }

  const result = await extractDriveDocumentText(parsed.data.fileId);
  return NextResponse.json(result, { status: result.ok ? 200 : 422, headers });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
