import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { provider, apiKey, model } = await req.json();

    if (!apiKey) {
      return NextResponse.json({ error: 'No API key provided' }, { status: 400 });
    }

    if (provider === 'gemini') {
      const modelName = model || 'gemini-2.0-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'Say "Connection successful" in 3 words or less.' }] }],
          }),
        }
      );
      if (!res.ok) return NextResponse.json({ error: 'Gemini API error' }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: model || 'gpt-4o-mini',
          messages: [{ role: 'user', content: 'Say OK.' }],
          max_tokens: 5,
        }),
      });
      if (!res.ok) return NextResponse.json({ error: 'OpenAI API error' }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true, message: 'Custom provider — cannot test automatically.' });
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
