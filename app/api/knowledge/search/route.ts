import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { searchInstitutionalKnowledge, fetchOfficialWebsiteLive } from '@/lib/knowledge-ingestion';

export async function GET(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`kb-search:${getClientKey(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const { searchParams } = req.nextUrl;
  const query = (searchParams.get('q') || '').trim().slice(0, 300);
  const category = searchParams.get('category') || undefined;
  const batch = searchParams.get('batch') || undefined;
  const academicYear = searchParams.get('year') || undefined;
  const includeLive = searchParams.get('live') === 'true';

  if (!query) {
    return NextResponse.json({ error: 'Query parameter "q" is required.' }, { status: 400, headers });
  }

  const rag = await searchInstitutionalKnowledge({ query, category, batch, academicYear, limit: 8 });
  const live = includeLive ? await fetchOfficialWebsiteLive(query) : null;

  return NextResponse.json(
    {
      configured: rag.configured,
      results: rag.results,
      citations: [...rag.citations, ...(live?.citations ?? [])],
      liveCheckedAt: live?.checkedAt ?? null,
      liveError: live?.error ?? null,
      error: rag.error ?? null,
    },
    { headers }
  );
}
