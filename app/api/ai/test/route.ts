import { NextRequest, NextResponse } from 'next/server';
import {
  assertByteStringHeaders,
  checkRateLimit,
  getClientKey,
  getSameOriginHeaders,
  resolveAppReferer,
  resolveOpenRouterKey,
  sanitizeModelId,
  validateApiKeyFormat,
} from '@/lib/server-security';
import {
  OPENROUTER_DEFAULT_MODEL,
  buildOpenRouterHeaders,
  formatOpenRouterError,
} from '@/lib/ai-provider';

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
    let body: { provider?: unknown; apiKey?: unknown; model?: unknown };
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400, headers });
      }
      body = parsed as { provider?: unknown; apiKey?: unknown; model?: unknown };
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers });
    }

    const { provider, apiKey, model } = body;

    if (!provider || provider === 'openrouter') {
      const resolved = resolveOpenRouterKey(apiKey);
      if (!resolved.key) {
        return NextResponse.json({ error: resolved.error }, { status: 400, headers });
      }
      const chosenModel = sanitizeModelId(model, OPENROUTER_DEFAULT_MODEL);
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: buildOpenRouterHeaders({
          apiKey: resolved.key,
          referer: resolveAppReferer(req),
        }),
        body: JSON.stringify({
          model: chosenModel,
          messages: [{ role: 'user', content: 'Reply OK in one word.' }],
          max_tokens: 10,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          { error: formatOpenRouterError(res.status, errText) },
          { status: res.status >= 400 && res.status < 500 ? res.status : 502, headers }
        );
      }
      return NextResponse.json(
        {
          ok: true,
          keySource: resolved.source,
          modelUsed: chosenModel,
          message: `Connected via ${resolved.source === 'server' ? 'server key' : 'personal key'} (${chosenModel}).`,
        },
        { headers }
      );
    }

    const keyCheck = validateApiKeyFormat(apiKey, { label: 'API key' });
    if (!keyCheck.ok) {
      return NextResponse.json({ error: keyCheck.error }, { status: 400, headers });
    }

    if (provider === 'gemini') {
      const modelName = sanitizeModelId(model, 'gemini-2.5-flash');
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: 'POST',
          headers: assertByteStringHeaders({
            'Content-Type': 'application/json',
            'x-goog-api-key': keyCheck.key,
          }),
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Say OK.' }] }],
          }),
          signal: AbortSignal.timeout(15_000),
        }
      );
      if (!res.ok) {
        return NextResponse.json({ error: `Gemini API returned HTTP ${res.status}.` }, { status: 400, headers });
      }
      return NextResponse.json({ ok: true, keySource: 'user', modelUsed: modelName }, { headers });
    }

    if (provider === 'openai') {
      const modelName = sanitizeModelId(model, 'gpt-4o-mini');
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: assertByteStringHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${keyCheck.key}`,
        }),
        body: JSON.stringify({
          model: modelName,
          messages: [{ role: 'user', content: 'Say OK.' }],
          max_tokens: 5,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        return NextResponse.json({ error: `OpenAI API returned HTTP ${res.status}.` }, { status: 400, headers });
      }
      return NextResponse.json({ ok: true, keySource: 'user', modelUsed: modelName }, { headers });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported provider.' }, { status: 400, headers });
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      { error: isAbort ? 'Connection test timed out.' : 'Connection test failed.' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
