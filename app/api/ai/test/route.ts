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
  const rl = checkRateLimit(`ai-test:${getClientKey(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many test requests. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const { provider, apiKey, model } = await req.json();

    if (!provider || provider === 'openrouter') {
      const resolved = resolveOpenRouterKey(apiKey);
      if (!resolved.key) {
        return NextResponse.json({ error: resolved.error }, { status: 400, headers });
      }
      const chosenModel = sanitizeModelId(model, 'meta-llama/llama-3.2-3b-instruct:free');
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.key}`,
        },
        body: JSON.stringify({
          model: chosenModel,
          messages: [{ role: 'user', content: 'Reply OK in one word.' }],
          max_tokens: 10,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        return NextResponse.json(
          { error: `OpenRouter returned HTTP ${res.status}` },
          { status: 400, headers }
        );
      }
      return NextResponse.json({ ok: true, keySource: resolved.source }, { headers });
    }

    if (typeof apiKey !== 'string' || !apiKey.trim()) {
      return NextResponse.json({ error: 'No API key provided.' }, { status: 400, headers });
    }

    if (provider === 'gemini') {
      const modelName = sanitizeModelId(model, 'gemini-2.5-flash');
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey.trim(),
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Say OK.' }] }],
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!res.ok) return NextResponse.json({ error: 'Gemini API error' }, { status: 400, headers });
      return NextResponse.json({ ok: true, keySource: 'user' }, { headers });
    }

    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey.trim()}` },
        body: JSON.stringify({
          model: sanitizeModelId(model, 'gpt-4o-mini'),
          messages: [{ role: 'user', content: 'Say OK.' }],
          max_tokens: 5,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return NextResponse.json({ error: 'OpenAI API error' }, { status: 400, headers });
      return NextResponse.json({ ok: true, keySource: 'user' }, { headers });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported provider.' }, { status: 400, headers });
  } catch {
    return NextResponse.json({ error: 'Connection test failed.' }, { status: 500, headers });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
