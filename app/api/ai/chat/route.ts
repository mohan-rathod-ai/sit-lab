import { NextRequest, NextResponse } from 'next/server';

// Fallback chain for free models when primary fails
const FREE_FALLBACKS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen3-8b:free',
  'microsoft/phi-3-mini-128k-instruct:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'mistralai/mistral-small-3.2-24b-instruct:free',
];

const TIMEOUT_MS = 20000; // 20 seconds

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    return response;
  } catch (err) {
    clearTimeout(timeoutId);
    if ((err as Error).name === 'AbortError') {
      throw new Error('Request timed out after ' + timeoutMs / 1000 + 's — model may be overloaded, try again');
    }
    throw err;
  }
}

async function callOpenRouter(
  apiKey: string,
  model: string,
  messages: { role: string; content: string }[],
  systemPrompt: string
): Promise<{ ok: boolean; content?: string; error?: string; status?: number }> {
  try {
    const response = await fetchWithTimeout(
      'https://openrouter.ai/api/v1/chat/completions',
      {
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
      },
      TIMEOUT_MS
    );

    if (!response.ok) {
      const errText = await response.text();
      let errJson: { error?: { code?: number; message?: string } } = {};
      try { errJson = JSON.parse(errText); } catch { /* ignored */ }
      const isModelUnavailable =
        response.status === 404 ||
        response.status === 503 ||
        errJson?.error?.code === 404;
      return {
        ok: false,
        error: errJson?.error?.message || errText || `HTTP ${response.status}`,
        status: response.status,
        ...(isModelUnavailable ? {} : {}),
      };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? 'No response from AI.';
    return { ok: true, content };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: message, status: 0 };
  }
}

export async function POST(req: NextRequest) {
  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  try {
    const { messages, apiKey, model, systemContext } = await req.json();

    if (!apiKey || apiKey.trim() === '') {
      return NextResponse.json(
        {
          error:
            '⚠️ No API key set. Go to **Profile → AI Assistant** and paste your OpenRouter key (free at openrouter.ai).',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    if (!apiKey.startsWith('sk-or-')) {
      return NextResponse.json(
        {
          error:
            '⚠️ Invalid API key format. OpenRouter keys start with "sk-or-". Get yours free at openrouter.ai',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    const systemPrompt = systemContext || buildSystemPrompt();
    const requestedModel = model || FREE_FALLBACKS[0];
    const isFreeModel = requestedModel.endsWith(':free');

    // Try the requested model first
    const result = await callOpenRouter(apiKey, requestedModel, messages, systemPrompt);

    if (result.ok && result.content) {
      return NextResponse.json(
        { content: result.content, modelUsed: requestedModel },
        { headers: corsHeaders }
      );
    }

    // Determine if we should try fallbacks
    const isFallbackable =
      !result.status ||       // network/timeout error
      result.status === 404 ||
      result.status === 503 ||
      result.status === 429;  // rate limit on free tier

    if (isFreeModel && isFallbackable) {
      const fallbacks = FREE_FALLBACKS.filter((m) => m !== requestedModel);
      for (const fallback of fallbacks) {
        const fb = await callOpenRouter(apiKey, fallback, messages, systemPrompt);
        if (fb.ok && fb.content) {
          return NextResponse.json(
            {
              content: fb.content,
              modelUsed: fallback,
              note: `⚡ Auto-switched to **${fallback.split('/').pop()}** (your selected model was unavailable)`,
            },
            { headers: corsHeaders }
          );
        }
        // If we hit an auth error, stop trying
        if (fb.status === 401 || fb.status === 403) break;
        // If it's not a model-availability issue, stop
        if (fb.status && fb.status !== 404 && fb.status !== 503 && fb.status !== 429 && fb.status !== 0) break;
      }
      return NextResponse.json(
        {
          error:
            '❌ All free models are currently busy. Try again in a moment, or switch to a paid model in Profile → AI.',
        },
        { status: 503, headers: corsHeaders }
      );
    }

    // Auth errors
    if (result.status === 401 || result.status === 403) {
      return NextResponse.json(
        {
          error: '🔑 Invalid or expired API key. Please check your OpenRouter key in Profile → AI Assistant.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    // Paid model failed — return the specific error
    return NextResponse.json(
      { error: `Model error: ${result.error || 'Unknown error'} (HTTP ${result.status})` },
      { status: result.status || 500, headers: corsHeaders }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { error: `Server error: ${message}` },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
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
- Summarizing web content when given a URL or text

Be concise, friendly, and encouraging. Use emojis occasionally for warmth. 
Keep responses focused and student-friendly. When explaining code or algorithms, use simple examples.`;
}
