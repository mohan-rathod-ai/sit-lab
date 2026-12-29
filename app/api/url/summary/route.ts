import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getClientKey,
  getSameOriginHeaders,
  validateExternalUrl,
} from '@/lib/server-security';

export async function POST(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`url-summary:${getClientKey(req)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { ...headers, 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const validation = validateExternalUrl(String(body?.url ?? ''));
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400, headers });
    }

    const res = await fetch(validation.url.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'SITLab-BuddyAI-Reader/1.0',
        Accept: 'text/html,text/plain;q=0.9',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (res.status >= 300 && res.status < 400) {
      return NextResponse.json(
        { error: 'Redirected URL blocked for safety. Paste the final direct URL.' },
        { status: 400, headers }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: `Remote page returned HTTP ${res.status}.` },
        { status: 502, headers }
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return NextResponse.json(
        { error: 'Only HTML articles and plain-text pages can be summarized.' },
        { status: 415, headers }
      );
    }

    const rawHtml = (await res.text()).slice(0, 120_000);
    const cleanedText = rawHtml
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4500);

    if (!cleanedText) {
      return NextResponse.json(
        { error: 'No readable text found on that page.' },
        { status: 422, headers }
      );
    }

    return NextResponse.json({ text: cleanedText, url: validation.url.toString() }, { headers });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to fetch page.';
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
