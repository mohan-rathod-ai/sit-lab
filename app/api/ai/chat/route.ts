import { NextRequest, NextResponse } from 'next/server';

// Fallback chain for free models when primary fails
const FREE_FALLBACKS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen3-8b:free',
  'microsoft/phi-3-mini-128k-instruct:free',
  'deepseek/deepseek-chat-v3-0324:free',
];

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: { role: string; content: string }[],
  systemPrompt: string
): Promise<{ ok: boolean; content?: string; error?: string; status?: number }> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://pt-sit.vercel.app',
      'X-Title': 'ClassFlow AI Student Assistant',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      max_tokens: 1500,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    let errJson: { error?: { code?: number; message?: string } } = {};
    try { errJson = JSON.parse(errText); } catch { /* ignored */ }
    const isModelUnavailable = response.status === 404 || response.status === 503 || errJson?.error?.code === 404;
    return { ok: false, error: errJson?.error?.message || errText, status: response.status, ...(isModelUnavailable ? {} : {}) };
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
        { error: '⚠️ No API key set. Go to **Profile → AI Assistant** and paste your OpenRouter key (free at openrouter.ai).' },
        { status: 401 }
      );
    }

    const systemPrompt = systemContext || buildSystemPrompt();
    const requestedModel = model || FREE_FALLBACKS[0];
    const isFreeModel = requestedModel.endsWith(':free');

    // Try the requested model first
    const result = await callOpenRouter(apiKey, requestedModel, messages, systemPrompt);

    if (result.ok && result.content) {
      return NextResponse.json({ content: result.content, modelUsed: requestedModel });
    }

    // If it's a free model and it failed with 404/503, try fallbacks automatically
    const isFallbackable = result.status === 404 || result.status === 503 || !result.status;
    if (isFreeModel && isFallbackable) {
      const fallbacks = FREE_FALLBACKS.filter(m => m !== requestedModel);
      for (const fallback of fallbacks) {
        const fb = await callOpenRouter(apiKey, fallback, messages, systemPrompt);
        if (fb.ok && fb.content) {
          return NextResponse.json({
            content: fb.content,
            modelUsed: fallback,
            note: `⚡ Auto-switched to **${fallback}** (your selected model was unavailable)`,
          });
        }
        if (fb.status && fb.status !== 404 && fb.status !== 503) break; // auth/rate error — stop
      }
      return NextResponse.json({ error: '❌ All free models are currently busy. Try again in a moment, or switch to a paid model in Profile → AI.' }, { status: 503 });
    }

    // Paid model failed — return the specific error
    return NextResponse.json(
      { error: `Model error: ${result.error || 'Unknown error'} (status ${result.status})` },
      { status: result.status || 500 }
    );

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: `Server error: ${message}` }, { status: 500 });
  }
}

function buildSystemPrompt(): string {
  return `You are ClassFlow AI, a smart academic assistant for Mohan Rathod (USN: 1SI24CI035), 
a 3rd Year Computer Science Engineering student at Siddaganga Institute of Technology (SIT), Tumakuru.
Currently in Odd Semester 2026-27.
Key exam dates: I Test Oct 29-31, II Test Dec 14-16, Semester End Exam Jan 2-23 2027.
Subjects: Data Structures (DS), Java Programming, Computer Organization & Architecture (COA), Operating Systems (OS), Mathematics, and labs.

You help with:
- Study planning, strategies, and scheduling
- Explaining CS concepts clearly with examples
- Tracking upcoming tests and preparation advice  
- Attendance management and leave planning
- Motivating the student with encouraging advice
- Answering homework and assignment questions

Be concise, friendly, and encouraging. Use emojis occasionally for warmth. 
Keep responses focused and student-friendly. When explaining code or algorithms, use simple examples.`;
}
