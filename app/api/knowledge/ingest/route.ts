import { NextRequest, NextResponse } from 'next/server';
import { getSameOriginHeaders } from '@/lib/server-security';
import { requireBuddyAdmin, logAdminAudit } from '@/lib/server-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { ingestSingleSource, sha256Hex, chunkStructuredText } from '@/lib/knowledge-ingestion';
import { generateEmbedding } from '@/lib/ai-provider';

export async function POST(req: NextRequest) {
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
    return NextResponse.json({ error: 'Supabase admin client unconfigured.' }, { status: 503, headers });
  }

  try {
    const body = await req.json();

    // Case 1: Admin uploads direct document text/markdown
    if (body?.mode === 'upload') {
      const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 180) : '';
      const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 80_000) : '';
      const category = typeof body?.category === 'string' ? body.category.trim().slice(0, 40) : 'regulations';
      const canonicalUrl =
        typeof body?.url === 'string' && /^https?:\/\//i.test(body.url.trim())
          ? body.url.trim().slice(0, 500)
          : `https://sit.ac.in/uploaded/${sha256Hex(`${title}-${Date.now()}`).slice(0, 12)}`;
      const academicYear = typeof body?.academicYear === 'string' ? body.academicYear.trim().slice(0, 20) : null;
      const batch = typeof body?.batch === 'string' ? body.batch.trim().slice(0, 40) : null;
      const department = typeof body?.department === 'string' ? body.department.trim().slice(0, 60) : null;

      if (!title || content.length < 40) {
        return NextResponse.json({ error: 'Title and at least 40 characters of content are required.' }, { status: 400, headers });
      }

      const contentHash = sha256Hex(content);
      const { data: doc, error: docErr } = await adminDb
        .from('knowledge_documents')
        .insert({
          canonical_url: canonicalUrl,
          title,
          category,
          academic_year: academicYear,
          batch,
          department,
          content_hash: contentHash,
          version: 1,
          is_current: true,
          verification_status: 'verified',
          approval_status: 'approved',
          raw_excerpt: content.slice(0, 400),
          metadata: { sourceType: 'upload', uploadedBy: auth.user.email },
        })
        .select('id')
        .single();

      if (docErr || !doc) {
        return NextResponse.json({ error: docErr?.message || 'Failed to save document.' }, { status: 500, headers });
      }

      const chunks = chunkStructuredText(content);
      const rows = [];
      for (const chunk of chunks) {
        const embedding = await generateEmbedding(`${title}\n${chunk.content}`);
        rows.push({
          document_id: doc.id,
          chunk_index: chunk.chunkIndex,
          heading_path: chunk.headingPath,
          section_number: chunk.sectionNumber,
          page_number: chunk.pageNumber,
          table_context: chunk.tableContext,
          content: chunk.content,
          token_count: chunk.tokenCount,
          embedding,
        });
      }

      if (rows.length > 0) {
        const { error: chunkErr } = await adminDb.from('knowledge_chunks').insert(rows);
        if (chunkErr) return NextResponse.json({ error: chunkErr.message }, { status: 500, headers });
      }

      await logAdminAudit({
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        action: 'upload_document',
        resourceType: 'knowledge_documents',
        resourceId: doc.id,
        details: { title, category, chunksCreated: rows.length },
      });

      return NextResponse.json(
        { ok: true, documentId: doc.id, chunksCreated: rows.length },
        { headers }
      );
    }

    // Case 2: Re-index a single source or all enabled sources
    const sourceId = typeof body?.sourceId === 'string' ? body.sourceId.trim() : null;
    const query = adminDb
      .from('knowledge_sources')
      .select('id, url, title, category, source_type, etag, last_modified')
      .eq('enabled', true);

    const { data: sources, error } = sourceId ? await query.eq('id', sourceId) : await query.limit(12);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers });
    }
    if (!sources || sources.length === 0) {
      return NextResponse.json({ error: 'No matching enabled sources found.' }, { status: 404, headers });
    }

    const results = [];
    for (const src of sources) {
      const res = await ingestSingleSource(
        {
          id: src.id,
          url: src.url,
          title: src.title,
          category: src.category,
          source_type: src.source_type,
          etag: src.etag,
          last_modified: src.last_modified,
        },
        'manual'
      );
      results.push(res);
    }

    await logAdminAudit({
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      action: 'trigger_ingestion',
      resourceType: 'knowledge_sources',
      resourceId: sourceId ?? 'all',
      details: { count: results.length, statuses: results.map((r) => r.status) },
    });

    return NextResponse.json({ ok: true, results }, { headers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Ingestion failed.' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
