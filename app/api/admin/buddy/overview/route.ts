import { NextRequest, NextResponse } from 'next/server';
import { getSameOriginHeaders } from '@/lib/server-security';
import { requireBuddyAdmin } from '@/lib/server-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

export async function GET(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const auth = await requireBuddyAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error, unconfigured: auth.unconfigured },
      { status: auth.status, headers }
    );
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return NextResponse.json({ error: 'Supabase admin unconfigured.' }, { status: 503, headers });
  }

  try {
    const [
      sourcesRes,
      docsRes,
      logsRes,
      announcementsRes,
      configRes,
      promptsRes,
      feedbackRes,
      usageRes,
      auditRes,
    ] = await Promise.all([
      adminDb.from('knowledge_sources').select('*').order('category', { ascending: true }),
      adminDb
        .from('knowledge_documents')
        .select('id, title, canonical_url, category, academic_year, batch, version, is_current, verification_status, approval_status, last_checked_at, created_at')
        .order('last_checked_at', { ascending: false })
        .limit(40),
      adminDb.from('ingestion_logs').select('*').order('started_at', { ascending: false }).limit(30),
      adminDb.from('campus_announcements').select('*').order('fetched_at', { ascending: false }).limit(30),
      adminDb.from('buddy_config').select('*').eq('id', 'default').maybeSingle(),
      adminDb.from('buddy_prompt_versions').select('*').order('version', { ascending: false }).limit(20),
      adminDb.from('buddy_feedback').select('*').order('created_at', { ascending: false }).limit(40),
      adminDb.from('buddy_usage_logs').select('model_used, mode, prompt_tokens, completion_tokens, estimated_cost_usd, latency_ms, cached, created_at').order('created_at', { ascending: false }).limit(100),
      adminDb.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(40),
    ]);

    const usageRows = usageRes.data ?? [];
    const totalTokens = usageRows.reduce(
      (acc, r) => acc + Number(r.prompt_tokens || 0) + Number(r.completion_tokens || 0),
      0
    );
    const totalEstimatedCost = usageRows.reduce((acc, r) => acc + Number(r.estimated_cost_usd || 0), 0);
    const avgLatencyMs =
      usageRows.length > 0
        ? Math.round(usageRows.reduce((acc, r) => acc + Number(r.latency_ms || 0), 0) / usageRows.length)
        : 0;

    return NextResponse.json(
      {
        admin: auth.user,
        sources: sourcesRes.data ?? [],
        documents: docsRes.data ?? [],
        ingestionLogs: logsRes.data ?? [],
        announcements: announcementsRes.data ?? [],
        config: configRes.data ?? null,
        promptVersions: promptsRes.data ?? [],
        feedback: feedbackRes.data ?? [],
        usageSummary: {
          requestsSampled: usageRows.length,
          totalTokens,
          totalEstimatedCostUsd: Number(totalEstimatedCost.toFixed(6)),
          avgLatencyMs,
        },
        auditLogs: auditRes.data ?? [],
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load admin overview.' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
