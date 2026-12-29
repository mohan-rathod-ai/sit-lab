import { NextRequest, NextResponse } from 'next/server';
import { verifyCronSecret } from '@/lib/server-auth';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';
import { ingestSingleSource } from '@/lib/knowledge-ingestion';

// Scheduled sync handler protected strictly by CRON_SECRET bearer header.
// Recommended schedules:
//   - ?tier=hourly  (announcements, home, exam notices — every 30-60 min)
//   - ?tier=daily   (academic regulations & calendars — daily)
//   - ?tier=weekly  (IQAC, departments, contact directory — weekly)
export async function POST(req: NextRequest) {
  const auth = verifyCronSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!isSupabaseAdminConfigured()) {
    return NextResponse.json(
      { error: 'Supabase admin environment variables are not configured.', configured: false },
      { status: 503 }
    );
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return NextResponse.json({ error: 'Supabase admin client unavailable.' }, { status: 503 });
  }

  const tier = (req.nextUrl.searchParams.get('tier') || 'hourly').toLowerCase();
  const allowedTiers = ['hourly', 'daily', 'weekly', 'all'];
  const selectedTier = allowedTiers.includes(tier) ? tier : 'hourly';

  const baseQuery = adminDb
    .from('knowledge_sources')
    .select('id, url, title, category, source_type, etag, last_modified, crawl_frequency')
    .eq('enabled', true);

  const { data: sources, error } =
    selectedTier === 'all'
      ? await baseQuery.limit(20)
      : await baseQuery.eq('crawl_frequency', selectedTier).limit(12);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results = [];
  for (const src of sources ?? []) {
    const r = await ingestSingleSource(
      {
        id: src.id,
        url: src.url,
        title: src.title,
        category: src.category,
        source_type: src.source_type,
        etag: src.etag,
        last_modified: src.last_modified,
      },
      'cron'
    );
    results.push(r);
  }

  return NextResponse.json({
    ok: true,
    tier: selectedTier,
    processed: results.length,
    results,
    completedAt: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
