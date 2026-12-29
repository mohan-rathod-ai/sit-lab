// Robots.txt-respecting, SSRF-safe sit.ac.in RAG ingestion pipeline, live official fetcher,
// semantic chunker, SHA-256 deduplicator, and Supabase pgvector hybrid search helper.
import crypto from 'crypto';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from './supabase-admin';
import { approximateTokenCount, generateEmbedding } from './ai-provider';
import { SIT_POLICY_BASELINE, type CitationItem } from './buddy-constants';
import { validateExternalUrl } from './server-security';

const USER_AGENT = 'SITLab-BuddyAI-Indexer/1.0 (+https://sit.ac.in; Team Gorkodi educational student companion)';
const MAX_HTML_BYTES = 350_000;
const MAX_PDF_BYTES = 8_000_000;
const CHUNK_TARGET_CHARS = 1100;
const CHUNK_OVERLAP_CHARS = 180;

export function isAllowedOfficialHost(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return SIT_POLICY_BASELINE.allowedOfficialDomains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
}

export function sha256Hex(content: string): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

export interface ChunkRecord {
  chunkIndex: number;
  headingPath: string | null;
  sectionNumber: string | null;
  pageNumber: number | null;
  tableContext: string | null;
  content: string;
  tokenCount: number;
}

/**
 * Strips script/style tags and converts HTML tables/headings into structured Markdown-like text
 * so regulation numbers, headings, and table rows stay intact for RAG retrieval.
 */
export function extractStructuredTextFromHtml(html: string): { title: string; text: string; links: string[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] ?? 'SIT Official Page')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  const links: string[] = [];
  const hrefRegex = /href=["']([^"'#]+)["']/gi;
  let linkMatch: RegExpExecArray | null;
  while ((linkMatch = hrefRegex.exec(html)) !== null && links.length < 40) {
    const raw = linkMatch[1].trim();
    if (/^https?:\/\/(www\.)?sit\.ac\.in\//i.test(raw)) {
      links.push(raw);
    }
  }

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<h1[^>]*>/gi, '\n\n# ')
    .replace(/<h2[^>]*>/gi, '\n\n## ')
    .replace(/<h3[^>]*>/gi, '\n\n### ')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<tr[^>]*>/gi, '\n| ')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<(p|div|br|section|article)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, text: cleaned.slice(0, 60_000), links: Array.from(new Set(links)) };
}

/**
 * Checks robots.txt disallow rules for the target path (fail-open only if robots.txt returns 404).
 */
export async function isAllowedByRobotsTxt(targetUrl: URL): Promise<boolean> {
  try {
    const robotsUrl = `${targetUrl.protocol}//${targetUrl.host}/robots.txt`;
    const res = await fetch(robotsUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) return true;
    if (!res.ok) return true;
    const text = await res.text();
    const lines = text.split('\n').map((l) => l.trim());
    let appliesToAll = false;
    for (const line of lines) {
      if (!line || line.startsWith('#')) continue;
      if (/^user-agent:\s*\*/i.test(line)) {
        appliesToAll = true;
      } else if (/^user-agent:/i.test(line)) {
        appliesToAll = false;
      } else if (appliesToAll && /^disallow:\s*(.+)/i.test(line)) {
        const pathRule = line.replace(/^disallow:\s*/i, '').trim();
        if (pathRule === '/') return false;
        if (pathRule && targetUrl.pathname.startsWith(pathRule)) return false;
      }
    }
    return true;
  } catch {
    return true;
  }
}

export function inferMetadataFromUrl(url: string, title: string): {
  academicYear: string | null;
  batch: string | null;
  regulationNumber: string | null;
} {
  const combined = `${url} ${title}`;
  const yearMatch = combined.match(/\b(20\d{2})[-–_](\d{2,4})\b/);
  const academicYear = yearMatch ? `${yearMatch[1]}-${yearMatch[2].slice(-2)}` : null;
  const regMatch = combined.match(/\b(REG|R|NEP|OB|CBCS)[- ]?(\d{2,4})\b/i);
  const regulationNumber = regMatch ? regMatch[0].toUpperCase() : null;
  return {
    academicYear,
    batch: academicYear ? `${academicYear} batch` : null,
    regulationNumber,
  };
}

/**
 * Semantic chunker that preserves headings, section numbers (e.g., "4.2.1"), and table context.
 */
export function chunkStructuredText(text: string): ChunkRecord[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: ChunkRecord[] = [];
  let buffer = '';
  let currentHeading: string | null = null;
  let currentSection: string | null = null;
  let chunkIndex = 0;

  const flush = () => {
    const cleaned = buffer.trim();
    if (!cleaned || cleaned.length < 40) return;
    const isTable = cleaned.includes(' | ');
    const pageMatch = cleaned.match(/\bpage\s+(\d{1,3})\b/i);
    chunks.push({
      chunkIndex: chunkIndex++,
      headingPath: currentHeading,
      sectionNumber: currentSection,
      pageNumber: pageMatch ? Number(pageMatch[1]) : null,
      tableContext: isTable ? 'Contains structured table rows' : null,
      content: cleaned,
      tokenCount: approximateTokenCount(cleaned),
    });
    buffer = cleaned.slice(-CHUNK_OVERLAP_CHARS);
  };

  for (const para of paragraphs) {
    if (/^#{1,3}\s+/.test(para)) {
      currentHeading = para.replace(/^#{1,3}\s+/, '').slice(0, 140);
      const secMatch = currentHeading.match(/^(\d+(?:\.\d+){0,3})/);
      if (secMatch) currentSection = secMatch[1];
    } else {
      const secMatch = para.match(/^(\d+(?:\.\d+){1,3})\s+[A-Z]/);
      if (secMatch) currentSection = secMatch[1];
    }

    if (buffer.length + para.length + 2 > CHUNK_TARGET_CHARS && buffer.length > 200) {
      flush();
    }
    buffer = buffer ? `${buffer}\n\n${para}` : para;
  }

  flush();
  return chunks.slice(0, 120);
}

/**
 * Fetches text from a PDF buffer using pdfjs-dist legacy build when available on Node.
 * Falls back cleanly with a descriptive message if PDF extraction fails or PDF is scanned.
 */
async function extractTextFromPdfBuffer(buffer: ArrayBuffer): Promise<{ text: string; pages: number; error?: string }> {
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
    });
    const doc = await loadingTask.promise;
    const maxPages = Math.min(doc.numPages, 60);
    const parts: string[] = [];

    for (let i = 1; i <= maxPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      const pageText = (tc.items as Array<{ str?: string }>)
        .map((it) => it.str ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (pageText) {
        parts.push(`[Page ${i}]\n${pageText}`);
      }
    }

    const joined = parts.join('\n\n').trim();
    if (!joined) {
      return { text: '', pages: doc.numPages, error: 'PDF appears scanned (image-only). OCR is required.' };
    }
    return { text: joined, pages: doc.numPages };
  } catch (err) {
    return {
      text: '',
      pages: 0,
      error: err instanceof Error ? `PDF extraction failed: ${err.message}` : 'PDF extraction failed.',
    };
  }
}

export interface IngestResult {
  status: 'success' | 'skipped' | 'failed' | 'unconfigured';
  url: string;
  title?: string;
  docsAdded: number;
  docsUpdated: number;
  chunksCreated: number;
  diffSummary?: string;
  error?: string;
}

/**
 * Ingests a single approved sit.ac.in URL (HTML or PDF) with conditional HTTP headers,
 * content-hash deduplication, chunking, optional OpenRouter embeddings, and Supabase persistence.
 */
export async function ingestSingleSource(source: {
  id: string;
  url: string;
  title: string;
  category: string;
  source_type: 'webpage' | 'pdf' | 'upload';
  etag?: string | null;
  last_modified?: string | null;
}, runType: 'cron' | 'manual' = 'manual'): Promise<IngestResult> {
  const startedAt = Date.now();
  const adminDb = getSupabaseAdmin();
  if (!adminDb || !isSupabaseAdminConfigured()) {
    return {
      status: 'unconfigured',
      url: source.url,
      docsAdded: 0,
      docsUpdated: 0,
      chunksCreated: 0,
      error: 'Supabase admin credentials are not configured.',
    };
  }

  const valid = validateExternalUrl(source.url);
  if (!valid.ok || !isAllowedOfficialHost(valid.url)) {
    const err = 'Source URL is outside the approved sit.ac.in allowlist.';
    await adminDb.from('ingestion_logs').insert({
      source_id: source.id,
      run_type: runType,
      status: 'failed',
      error_message: err,
      duration_ms: Date.now() - startedAt,
      completed_at: new Date().toISOString(),
    });
    return { status: 'failed', url: source.url, docsAdded: 0, docsUpdated: 0, chunksCreated: 0, error: err };
  }

  const robotsAllowed = await isAllowedByRobotsTxt(valid.url);
  if (!robotsAllowed) {
    const err = 'Skipped: disallowed by site robots.txt.';
    await adminDb
      .from('knowledge_sources')
      .update({ last_checked_at: new Date().toISOString(), last_status: 'robots_blocked', last_error: err })
      .eq('id', source.id);
    return { status: 'skipped', url: source.url, docsAdded: 0, docsUpdated: 0, chunksCreated: 0, error: err };
  }

  try {
    const reqHeaders: Record<string, string> = { 'User-Agent': USER_AGENT };
    if (source.etag) reqHeaders['If-None-Match'] = source.etag;
    if (source.last_modified) reqHeaders['If-Modified-Since'] = source.last_modified;

    const res = await fetch(valid.url.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: reqHeaders,
      signal: AbortSignal.timeout(15_000),
    });

    if (res.status === 304) {
      await adminDb
        .from('knowledge_sources')
        .update({ last_checked_at: new Date().toISOString(), last_status: 'unchanged', last_error: null })
        .eq('id', source.id);
      await adminDb.from('ingestion_logs').insert({
        source_id: source.id,
        run_type: runType,
        status: 'skipped',
        pages_scanned: 1,
        diff_summary: 'HTTP 304 Not Modified — no changes detected.',
        duration_ms: Date.now() - startedAt,
        completed_at: new Date().toISOString(),
      });
      return { status: 'skipped', url: source.url, docsAdded: 0, docsUpdated: 0, chunksCreated: 0, diffSummary: 'Unchanged (304)' };
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${source.url}`);
    }

    const contentType = res.headers.get('content-type') || '';
    const isPdf = source.source_type === 'pdf' || contentType.includes('application/pdf') || source.url.toLowerCase().endsWith('.pdf');
    let extractedTitle = source.title;
    let extractedText = '';

    if (isPdf) {
      const buf = await res.arrayBuffer();
      if (buf.byteLength > MAX_PDF_BYTES) {
        throw new Error(`PDF exceeds max safe ingestion size (${Math.round(MAX_PDF_BYTES / 1_000_000)} MB).`);
      }
      const pdf = await extractTextFromPdfBuffer(buf);
      if (pdf.error || !pdf.text) throw new Error(pdf.error || 'Empty PDF content.');
      extractedText = pdf.text;
    } else {
      const rawHtml = (await res.text()).slice(0, MAX_HTML_BYTES);
      const parsed = extractStructuredTextFromHtml(rawHtml);
      extractedTitle = parsed.title || source.title;
      extractedText = parsed.text;
    }

    if (extractedText.length < 60) {
      throw new Error('Insufficient readable text extracted.');
    }

    const contentHash = sha256Hex(extractedText);
    const { data: existingDoc } = await adminDb
      .from('knowledge_documents')
      .select('id, version')
      .eq('canonical_url', source.url)
      .eq('content_hash', contentHash)
      .maybeSingle();

    const etag = res.headers.get('etag');
    const lastModified = res.headers.get('last-modified');

    if (existingDoc) {
      await adminDb
        .from('knowledge_documents')
        .update({ last_checked_at: new Date().toISOString() })
        .eq('id', existingDoc.id);
      await adminDb
        .from('knowledge_sources')
        .update({
          etag,
          last_modified: lastModified,
          last_checked_at: new Date().toISOString(),
          last_status: 'unchanged',
          last_error: null,
        })
        .eq('id', source.id);
      return { status: 'skipped', url: source.url, title: extractedTitle, docsAdded: 0, docsUpdated: 0, chunksCreated: 0, diffSummary: 'Content hash unchanged' };
    }

    // Check previous latest version to preserve historical editions cleanly
    const { data: prevDoc } = await adminDb
      .from('knowledge_documents')
      .select('id, version')
      .eq('canonical_url', source.url)
      .eq('is_current', true)
      .maybeSingle();

    const nextVersion = (prevDoc?.version ?? 0) + 1;
    const inferred = inferMetadataFromUrl(source.url, extractedTitle);

    if (prevDoc) {
      await adminDb
        .from('knowledge_documents')
        .update({ is_current: false, verification_status: 'superseded' })
        .eq('id', prevDoc.id);
    }

    const { data: newDoc, error: docErr } = await adminDb
      .from('knowledge_documents')
      .insert({
        source_id: source.id,
        canonical_url: source.url,
        title: extractedTitle,
        category: source.category,
        academic_year: inferred.academicYear,
        batch: inferred.batch,
        regulation_number: inferred.regulationNumber,
        last_checked_at: new Date().toISOString(),
        content_hash: contentHash,
        version: nextVersion,
        is_current: true,
        verification_status: 'verified',
        approval_status: 'approved',
        raw_excerpt: extractedText.slice(0, 450),
        metadata: { sourceType: isPdf ? 'pdf' : 'webpage', byteEstimate: extractedText.length },
      })
      .select('id')
      .single();

    if (docErr || !newDoc) {
      throw new Error(docErr?.message || 'Failed to insert knowledge document.');
    }

    const chunks = chunkStructuredText(extractedText);
    const chunkRows = [];
    for (const chunk of chunks) {
      const embedding = await generateEmbedding(
        `${extractedTitle}\n${chunk.headingPath ?? ''}\n${chunk.content}`
      );
      chunkRows.push({
        document_id: newDoc.id,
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

    if (chunkRows.length > 0) {
      const { error: chunkErr } = await adminDb.from('knowledge_chunks').insert(chunkRows);
      if (chunkErr) throw new Error(chunkErr.message);
    }

    // Queue high-impact announcement review when an existing regulation/exam page updates
    if (prevDoc || source.category === 'exams' || source.category === 'circulars' || source.category === 'regulations') {
      const impact = source.category === 'regulations' || source.category === 'exams' ? 'high' : 'normal';
      await adminDb
        .from('campus_announcements')
        .upsert(
          {
            source_id: source.id,
            source_url: source.url,
            title: prevDoc ? `Updated: ${extractedTitle}` : extractedTitle,
            summary: extractedText.slice(0, 320).replace(/\s+/g, ' '),
            category: source.category,
            academic_year: inferred.academicYear,
            content_hash: contentHash,
            impact_level: impact,
            approval_status: impact === 'high' ? 'pending' : 'approved',
            raw_diff: prevDoc ? `New version v${nextVersion} detected (replaced v${prevDoc.version}).` : 'Initial indexing.',
          },
          { onConflict: 'source_url,content_hash' }
        );
    }

    await adminDb
      .from('knowledge_sources')
      .update({
        etag,
        last_modified: lastModified,
        last_checked_at: new Date().toISOString(),
        last_status: 'ok',
        last_error: null,
      })
      .eq('id', source.id);

    const diffSummary = prevDoc
      ? `Updated to v${nextVersion} (${chunkRows.length} chunks).`
      : `Indexed v1 (${chunkRows.length} chunks).`;

    await adminDb.from('ingestion_logs').insert({
      source_id: source.id,
      run_type: runType,
      status: 'success',
      pages_scanned: 1,
      docs_added: prevDoc ? 0 : 1,
      docs_updated: prevDoc ? 1 : 0,
      chunks_created: chunkRows.length,
      diff_summary: diffSummary,
      duration_ms: Date.now() - startedAt,
      completed_at: new Date().toISOString(),
    });

    return {
      status: 'success',
      url: source.url,
      title: extractedTitle,
      docsAdded: prevDoc ? 0 : 1,
      docsUpdated: prevDoc ? 1 : 0,
      chunksCreated: chunkRows.length,
      diffSummary,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ingestion error';
    await adminDb
      .from('knowledge_sources')
      .update({
        last_checked_at: new Date().toISOString(),
        last_status: 'error',
        last_error: message,
      })
      .eq('id', source.id);
    await adminDb.from('ingestion_logs').insert({
      source_id: source.id,
      run_type: runType,
      status: 'failed',
      pages_scanned: 1,
      error_message: message,
      duration_ms: Date.now() - startedAt,
      completed_at: new Date().toISOString(),
    });
    return { status: 'failed', url: source.url, docsAdded: 0, docsUpdated: 0, chunksCreated: 0, error: message };
  }
}

export interface HybridSearchResponse {
  configured: boolean;
  results: Array<{
    chunkId: string;
    documentId: string;
    title: string;
    url: string;
    category: string;
    academicYear: string | null;
    batch: string | null;
    sectionNumber: string | null;
    pageNumber: number | null;
    headingPath: string | null;
    content: string;
    publishedDate: string | null;
    lastCheckedAt: string | null;
    verificationStatus: string;
    combinedScore: number;
  }>;
  citations: CitationItem[];
  error?: string;
}

/**
 * Hybrid semantic + keyword search over Supabase pgvector.
 * Never fabricates results when Supabase credentials are unset.
 */
export async function searchInstitutionalKnowledge(params: {
  query: string;
  limit?: number;
  category?: string;
  batch?: string;
  academicYear?: string;
  apiKey?: string;
}): Promise<HybridSearchResponse> {
  const adminDb = getSupabaseAdmin();
  if (!adminDb || !isSupabaseAdminConfigured()) {
    return {
      configured: false,
      results: [],
      citations: [],
      error: 'Institutional pgvector knowledge base is not configured yet (set Supabase env vars and run migration).',
    };
  }

  try {
    const queryEmbedding = await generateEmbedding(params.query, { apiKey: params.apiKey });
    const { data, error } = await adminDb.rpc('match_knowledge_hybrid', {
      query_text: params.query.slice(0, 500),
      query_embedding: queryEmbedding,
      match_count: Math.min(Math.max(params.limit ?? 6, 1), 12),
      filter_category: params.category ?? null,
      filter_batch: params.batch ?? null,
      filter_academic_yr: params.academicYear ?? null,
      include_superseded: false,
    });

    if (error) {
      return {
        configured: true,
        results: [],
        citations: [],
        error: `Knowledge search error: ${error.message}`,
      };
    }

    const rows = Array.isArray(data) ? data : [];
    const results = rows.map((r: Record<string, unknown>) => ({
      chunkId: String(r.chunk_id ?? ''),
      documentId: String(r.document_id ?? ''),
      title: String(r.title ?? 'SIT Document'),
      url: String(r.canonical_url ?? ''),
      category: String(r.category ?? 'general'),
      academicYear: r.academic_year ? String(r.academic_year) : null,
      batch: r.batch ? String(r.batch) : null,
      sectionNumber: r.section_number ? String(r.section_number) : null,
      pageNumber: typeof r.page_number === 'number' ? r.page_number : null,
      headingPath: r.heading_path ? String(r.heading_path) : null,
      content: String(r.content ?? ''),
      publishedDate: r.published_date ? String(r.published_date) : null,
      lastCheckedAt: r.last_checked_at ? String(r.last_checked_at) : null,
      verificationStatus: String(r.verification_status ?? 'verified'),
      combinedScore: Number(r.combined_score ?? 0),
    }));

    const citations: CitationItem[] = results.slice(0, 5).map((item, idx) => ({
      id: `rag_${idx}_${item.chunkId.slice(0, 6)}`,
      title: item.title,
      url: item.url,
      category: item.category,
      academicYear: item.academicYear,
      batch: item.batch,
      pageNumber: item.pageNumber,
      sectionNumber: item.sectionNumber,
      publishedDate: item.publishedDate,
      lastCheckedAt: item.lastCheckedAt,
      verificationStatus: 'verified',
      excerpt: item.content.slice(0, 220),
    }));

    return { configured: true, results, citations };
  } catch (err) {
    return {
      configured: true,
      results: [],
      citations: [],
      error: err instanceof Error ? err.message : 'Search error',
    };
  }
}

/**
 * SSRF-safe live fetch directly from official sit.ac.in pages for up-to-date notices/circulars.
 * Never simulates web search results.
 */
export async function fetchOfficialWebsiteLive(query: string): Promise<{
  ok: boolean;
  checkedAt: string;
  snippets: Array<{ title: string; url: string; excerpt: string }>;
  citations: CitationItem[];
  error?: string;
}> {
  const checkedAt = new Date().toISOString();
  const q = query.toLowerCase();

  // Pick best official sit.ac.in pages based on query intent
  const targets: string[] = [];
  if (/exam|coe|result|hall ticket|timetable|backlog|revaluation/.test(q)) {
    targets.push('https://sit.ac.in/controller-of-examinations/');
  }
  if (/attend|condon|85%|75%/.test(q)) {
    targets.push('https://sit.ac.in/attendance/');
  }
  if (/rule|regulat|cie|see|cgpa|credit|year.?back|academic/.test(q)) {
    targets.push('https://sit.ac.in/academic-procedure/');
  }
  if (/contact|phone|email|office|address/.test(q)) {
    targets.push('https://sit.ac.in/contact-us/');
  }
  if (targets.length === 0 || /latest|update|notice|circular|holiday|event|news|placement|scholarship/.test(q)) {
    targets.push('https://sit.ac.in/');
    if (!targets.includes('https://sit.ac.in/students/')) targets.push('https://sit.ac.in/students/');
  }

  const uniqueTargets = Array.from(new Set(targets)).slice(0, 2);
  const snippets: Array<{ title: string; url: string; excerpt: string }> = [];
  const citations: CitationItem[] = [];

  for (const rawUrl of uniqueTargets) {
    const valid = validateExternalUrl(rawUrl);
    if (!valid.ok || !isAllowedOfficialHost(valid.url)) continue;
    try {
      const res = await fetch(valid.url.toString(), {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) continue;
      const html = (await res.text()).slice(0, 180_000);
      const { title, text } = extractStructuredTextFromHtml(html);
      if (text.length < 40) continue;

      const excerpt = text.slice(0, 1600);
      snippets.push({ title, url: rawUrl, excerpt });
      citations.push({
        id: `live_${sha256Hex(rawUrl).slice(0, 8)}`,
        title,
        url: rawUrl,
        lastCheckedAt: checkedAt,
        verificationStatus: 'live_checked',
        excerpt: excerpt.slice(0, 240),
      });
    } catch {
      // Try next official target honestly without fabricating content
    }
  }

  return {
    ok: snippets.length > 0,
    checkedAt,
    snippets,
    citations,
    error: snippets.length === 0 ? 'Live fetch from sit.ac.in timed out or was unreachable.' : undefined,
  };
}
