import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getClientKey,
  getSameOriginHeaders,
  resolveOpenRouterKey,
  sanitizeModelId,
} from '@/lib/server-security';

export async function POST(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`ai-analyze:${getClientKey(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const resolved = resolveOpenRouterKey(body?.apiKey);
    if (!resolved.key) {
      return NextResponse.json({ error: resolved.error, needsKey: true }, { status: 401, headers });
    }

    const mode = body?.mode === 'flashcards' ? 'flashcards' : 'papers';
    const content = typeof body?.content === 'string' ? body.content.trim().slice(0, 6000) : '';
    const subject = typeof body?.subject === 'string' ? body.subject.trim().slice(0, 120) : 'General';
    if (!content) {
      return NextResponse.json({ error: 'Provide text or paper details to analyze.' }, { status: 400, headers });
    }

    const systemPrompt =
      mode === 'flashcards'
        ? 'You generate concise college study flashcards. Return strictly valid JSON array: [{"front":"question","back":"clear concise answer"}] with 5 to 8 items.'
        : 'You are an exam strategist for engineering students. Analyze the listed question papers and syllabus context. Return clear, concise sections: 1. Likely Repeated Topics, 2. Syllabus Module Mapping (Modules 1-5), 3. High-Priority Revision Plan. Be honest that analysis is based on provided titles/metadata unless full question text is included.';

    const chosenModel = sanitizeModelId(body?.model, 'meta-llama/llama-3.2-3b-instruct:free');
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resolved.key}`,
        'Content-Type': 'application/json',
        'X-Title': 'SIT Lab — Buddy AI Analyzer (Team Gorkodi)',
      },
      body: JSON.stringify({
        model: chosenModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Subject: ${subject}\n\n${content}` },
        ],
        max_tokens: 1400,
        temperature: 0.5,
      }),
      signal: AbortSignal.timeout(22_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: `AI analysis failed (HTTP ${upstream.status}).` },
        { status: upstream.status, headers }
      );
    }

    const data = await upstream.json();
    const answer = data.choices?.[0]?.message?.content ?? '';
    return NextResponse.json({ content: answer, modelUsed: chosenModel, keySource: resolved.source }, { headers });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Analysis failed.';
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
