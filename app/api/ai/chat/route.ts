import { NextRequest, NextResponse } from 'next/server';

const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

// Fallback models to try in order if primary fails
const FALLBACK_MODELS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen-2-7b-instruct:free',
  'microsoft/phi-3-mini-128k-instruct:free',
];

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: { role: string; content: string }[],
  systemPrompt: string
): Promise<{ ok: boolean; content?: string; error?: string; status?: number }> {
  const response = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://classflow.ai',
      'X-Title': 'ClassFlow AI Student Assistant',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages,
      ],
      max_tokens: 1024,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    let errJson: { error?: { code?: number; message?: string } } = {};
    try { errJson = JSON.parse(errText); } catch { /* ignored */ }
    const code = errJson?.error?.code;
    // 404 = model not found, 429 = rate limit, try fallback
    if (code === 404 || response.status === 404 || response.status === 503) {
      return { ok: false, error: errText, status: response.status };
    }
    return { ok: false, error: `OpenRouter error (${response.status}): ${errJson?.error?.message || errText}`, status: response.status };
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? 'No response from AI.';
  return { ok: true, content };
}

export async function POST(req: NextRequest) {
  try {
    const { messages, apiKey, model, systemContext } = await req.json();

    if (!apiKey) {
      return NextResponse.json(
        { error: '⚠️ No API key provided. Go to **Profile → AI Assistant** and add your OpenRouter key.' },
        { status: 401 }
      );
    }

    const systemPrompt = systemContext || `You are ClassFlow AI, a smart academic assistant for ${getDefaultContext()}.
You help with:
- Study planning and strategies
- Explaining concepts from subjects like Data Structures, Java, COA, OS, Maths
- Tracking upcoming tests and exams
- Motivating the student and giving study tips
- Answering homework and assignment questions

Be concise, friendly, and encouraging. Use emojis occasionally. 
If asked about specific college portal info, mention they can check via the Portal tab.`;

    // Try requested model first, then fallbacks
    const requestedModel = model || FALLBACK_MODELS[0];
    const modelsToTry = [requestedModel, ...FALLBACK_MODELS.filter(m => m !== requestedModel)];

    for (const tryModel of modelsToTry) {
      const result = await callOpenRouter(apiKey, tryModel, messages, systemPrompt);
      if (result.ok && result.content) {
        const usedFallback = tryModel !== requestedModel;
        return NextResponse.json({
          content: result.content,
          ...(usedFallback ? { modelUsed: tryModel, note: `⚡ Auto-switched to ${tryModel} (your selected model was unavailable)` } : {}),
        });
      }
      // If not a 404/503, don't try fallbacks (auth error, rate limit, etc.)
      if (result.status && result.status !== 404 && result.status !== 503) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
    }

    return NextResponse.json(
      { error: '❌ All free AI models are currently unavailable. Try again in a few minutes, or check openrouter.ai for model status.' },
      { status: 503 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: `Server error: ${message}` }, { status: 500 });
  }
}

function getDefaultContext(): string {
  return `Mohan Rathod (USN: 1SI24CI035), 3rd Year Computer Science Engineering student at Siddaganga Institute of Technology (SIT), Tumakuru. 
Currently in Odd Semester 2026-27. 
Key dates: I Test Oct 29-31, II Test Dec 14-16, Semester End Exam Jan 2-23 2027.
Subjects include: Data Structures, Java, COA, OS, Maths, and labs.`;
}
