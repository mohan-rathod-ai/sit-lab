/**
 * Client-side AI utility — calls OpenRouter directly.
 * Used in the APK (static export) where server API routes are not available.
 * Falls back automatically through free models if the primary is unavailable.
 */

export const FREE_FALLBACKS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen3-8b:free',
  'microsoft/phi-3-mini-128k-instruct:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'mistralai/mistral-small-3.2-24b-instruct:free',
];

export interface AIMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface AIResponse {
  content?: string;
  modelUsed?: string;
  note?: string;
  error?: string;
}

const TIMEOUT_MS = 20000;

async function callOpenRouterDirect(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  systemPrompt: string
): Promise<{ ok: boolean; content?: string; error?: string; status?: number }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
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

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errText = await response.text();
      let errJson: { error?: { code?: number; message?: string } } = {};
      try { errJson = JSON.parse(errText); } catch { /* ignored */ }
      return {
        ok: false,
        error: errJson?.error?.message || errText || `HTTP ${response.status}`,
        status: response.status,
      };
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? 'No response from AI.';
    return { ok: true, content };
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if ((err as Error).name === 'AbortError') {
      return { ok: false, error: 'Request timed out — model may be busy, try again', status: 0 };
    }
    return { ok: false, error: (err as Error).message || 'Network error', status: 0 };
  }
}

const DEFAULT_SYSTEM_PROMPT = `You are ClassFlow AI, a smart academic assistant for Mohan Rathod (USN: 1SI24CI035), 
a 3rd Year Computer Science Engineering student at Siddaganga Institute of Technology (SIT), Tumakuru.
Currently in Odd Semester 2026-27.
Key exam dates: I Test Oct 29-31, II Test Dec 14-16, Semester End Exam Jan 2-23 2027.
Subjects: Data Structures (DS), Java Programming, Computer Organization & Architecture (COA), Operating Systems (OS), Mathematics, and labs.

You help with study planning, explaining CS concepts, tracking tests, attendance management, and motivation.
Be concise, friendly, and encouraging. Use emojis occasionally for warmth.`;

/**
 * Main AI chat function — tries server API first, falls back to direct OpenRouter call.
 * This ensures it works both in the web app and in the APK.
 */
export async function sendAIMessage(
  apiKey: string,
  model: string,
  messages: AIMessage[],
  systemPrompt?: string
): Promise<AIResponse> {
  if (!apiKey) {
    return { error: '⚠️ No API key set. Go to Profile → AI Assistant and paste your OpenRouter key.' };
  }

  const prompt = systemPrompt || DEFAULT_SYSTEM_PROMPT;
  const requestedModel = model || FREE_FALLBACKS[0];
  const isFreeModel = requestedModel.endsWith(':free');

  // Try server API route first (works in web/PWA)
  try {
    const serverRes = await Promise.race([
      fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, model: requestedModel, messages, systemContext: prompt }),
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS + 2000)),
    ]);

    if (serverRes instanceof Response && serverRes.ok) {
      const data = await serverRes.json();
      if (data.content) return { content: data.content, modelUsed: data.modelUsed, note: data.note };
    }
  } catch {
    // Server route failed — fall through to direct call (APK mode)
  }

  // Direct call to OpenRouter (APK / offline server mode)
  const result = await callOpenRouterDirect(apiKey, requestedModel, messages, prompt);
  if (result.ok && result.content) {
    return { content: result.content, modelUsed: requestedModel };
  }

  // Try fallbacks for free models
  const isFallbackable = !result.status || result.status === 404 || result.status === 503 || result.status === 429 || result.status === 0;
  if (isFreeModel && isFallbackable) {
    const fallbacks = FREE_FALLBACKS.filter((m) => m !== requestedModel);
    for (const fallback of fallbacks) {
      const fb = await callOpenRouterDirect(apiKey, fallback, messages, prompt);
      if (fb.ok && fb.content) {
        return {
          content: fb.content,
          modelUsed: fallback,
          note: `⚡ Auto-switched to ${fallback.split('/').pop()} (your selected model was unavailable)`,
        };
      }
      if (fb.status === 401 || fb.status === 403) break;
      if (fb.status && fb.status !== 404 && fb.status !== 503 && fb.status !== 429 && fb.status !== 0) break;
    }
    return { error: '❌ All free models are currently busy. Try again in a moment.' };
  }

  if (result.status === 401 || result.status === 403) {
    return { error: '🔑 Invalid API key. Check your OpenRouter key in Profile → AI Assistant.' };
  }

  return { error: `❌ ${result.error || 'Unknown AI error'}` };
}

/**
 * Fetch and summarize a URL using the AI bot.
 * Fetches the page content via a CORS proxy, then asks the AI to summarize it.
 */
export async function fetchAndSummarizeURL(
  url: string,
  apiKey: string,
  model: string
): Promise<AIResponse> {
  if (!apiKey) {
    return { error: '⚠️ No API key set. Go to Profile → AI Assistant.' };
  }

  let pageContent = '';
  try {
    // Try multiple CORS proxies
    const proxies = [
      `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`,
      `https://corsproxy.io/?${encodeURIComponent(url)}`,
    ];

    let fetched = false;
    for (const proxyUrl of proxies) {
      try {
        const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(8000) });
        if (res.ok) {
          const data = await res.json();
          // allorigins returns { contents: "..." }
          const html = data.contents || data || '';
          // Strip HTML tags
          pageContent = String(html)
            .replace(/<script[\s\S]*?<\/script>/gi, '')
            .replace(/<style[\s\S]*?<\/style>/gi, '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 4000);
          fetched = true;
          break;
        }
      } catch { /* try next proxy */ }
    }

    if (!fetched) {
      return { error: '❌ Could not fetch that URL. The site may block external access.' };
    }
  } catch {
    return { error: '❌ Failed to fetch the URL. Check if it is accessible.' };
  }

  return sendAIMessage(
    apiKey,
    model,
    [
      {
        role: 'user',
        content: `Please summarize the following web page content from ${url}:\n\n${pageContent}`,
      },
    ],
    'You are a helpful assistant that summarizes web pages clearly and concisely for students. Extract key information, main points, and any important data. Format nicely with bullet points.'
  );
}
