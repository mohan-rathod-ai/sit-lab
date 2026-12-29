// Provider-independent OpenRouter adapter with model routing, fallbacks, embeddings,
// bounded response caching, usage metering, and estimated cost calculation.
import { getSupabaseAdmin } from './supabase-admin';
import { hashClientIdentifier } from './server-auth';
import {
  assertByteStringHeaders,
  resolveAppReferer,
  validateOpenRouterKey,
} from './server-security';

export const OPENROUTER_DEFAULT_MODEL = 'openai/gpt-4o';
export const OPENROUTER_TITLE_HEADER = 'SIT Lab - Buddy AI';

export const OPENROUTER_FREE_FALLBACKS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen3-8b:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'mistralai/mistral-small-3.2-24b-instruct:free',
];

export function buildOpenRouterHeaders(params: {
  apiKey: string;
  referer?: string;
  title?: string;
}): Record<string, string> {
  const keyCheck = validateOpenRouterKey(params.apiKey, 'Personal OpenRouter key');
  if (!keyCheck.ok) {
    throw new Error(keyCheck.error);
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${keyCheck.key}`,
    'Content-Type': 'application/json',
    'X-Title': params.title ?? OPENROUTER_TITLE_HEADER,
  };

  const referer = params.referer ?? resolveAppReferer();
  if (referer) {
    headers['HTTP-Referer'] = referer;
  }

  return assertByteStringHeaders(headers);
}

export function formatOpenRouterError(status: number, rawBody?: string): string {
  let providerMessage = '';
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody) as { error?: { message?: unknown } | string; message?: unknown };
      if (typeof parsed?.error === 'object' && parsed.error !== null && typeof parsed.error.message === 'string') {
        providerMessage = parsed.error.message.trim();
      } else if (typeof parsed?.error === 'string') {
        providerMessage = parsed.error.trim();
      } else if (typeof parsed?.message === 'string') {
        providerMessage = parsed.message.trim();
      }
    } catch {
      // Non-JSON upstream error body; fall back to status-based message
    }
  }

  // Never echo potential key material back to clients
  const safeDetail = providerMessage
    .replace(/sk-or-[a-zA-Z0-9_-]+/g, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .slice(0, 220);

  if (status === 401 || status === 403) {
    return 'Invalid or unauthorized OpenRouter API key. Please check OPENROUTER_API_KEY on the server or update your personal key in Profile -> AI Assistant.';
  }
  if (status === 402) {
    return 'OpenRouter account has insufficient credits for this model. Add credits on OpenRouter or switch to a free model in Profile -> AI Assistant.';
  }
  if (status === 404) {
    return safeDetail
      ? `Selected OpenRouter model is unavailable: ${safeDetail}`
      : 'Selected OpenRouter model was not found or is temporarily unavailable. Verify the model ID in Profile -> AI Assistant.';
  }
  if (status === 429) {
    return 'OpenRouter rate limit reached. Please wait a moment and try again, or switch models in Profile -> AI Assistant.';
  }
  if (status >= 500) {
    return 'OpenRouter is temporarily unavailable. Please try again in a moment.';
  }
  if (status === 400 && safeDetail) {
    return `OpenRouter rejected the request: ${safeDetail}`;
  }
  return safeDetail || `OpenRouter request failed (HTTP ${status}).`;
}

export interface ProviderConfig {
  fastModel: string;
  reasoningModel: string;
  embeddingModel: string;
  enableWebSearch: boolean;
  rateLimitPerMin: number;
  maxTokens: number;
}

const DEFAULT_TIMEOUT_MS = 24_000;

// Bounded in-memory response cache for identical read-only campus queries (5 min TTL)
interface CacheEntry {
  value: string;
  expiresAt: number;
}
const responseCache = new Map<string, CacheEntry>();

export function getCachedResponse(key: string): string | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedResponse(key: string, value: string, ttlMs = 5 * 60_000): void {
  if (responseCache.size > 200) {
    const firstKey = responseCache.keys().next().value;
    if (firstKey) responseCache.delete(firstKey);
  }
  responseCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export async function getRuntimeProviderConfig(): Promise<ProviderConfig> {
  const envDefault: ProviderConfig = {
    fastModel: process.env.OPENROUTER_FAST_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL,
    reasoningModel: process.env.OPENROUTER_REASONING_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL,
    embeddingModel: process.env.OPENROUTER_EMBEDDING_MODEL?.trim() || 'openai/text-embedding-3-small',
    enableWebSearch: process.env.OPENROUTER_ENABLE_WEB_SEARCH === 'true',
    rateLimitPerMin: 24,
    maxTokens: 1500,
  };

  const adminDb = getSupabaseAdmin();
  if (!adminDb) return envDefault;

  try {
    const { data } = await adminDb
      .from('buddy_config')
      .select('fast_model, reasoning_model, embedding_model, enable_web_search, rate_limit_per_min, max_tokens')
      .eq('id', 'default')
      .maybeSingle();

    if (!data) return envDefault;
    return {
      fastModel: data.fast_model || envDefault.fastModel,
      reasoningModel: data.reasoning_model || envDefault.reasoningModel,
      embeddingModel: data.embedding_model || envDefault.embeddingModel,
      enableWebSearch: typeof data.enable_web_search === 'boolean' ? data.enable_web_search : envDefault.enableWebSearch,
      rateLimitPerMin: Number(data.rate_limit_per_min) || envDefault.rateLimitPerMin,
      maxTokens: Number(data.max_tokens) || envDefault.maxTokens,
    };
  } catch {
    return envDefault;
  }
}

export function estimateCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  if (model.endsWith(':free')) return 0;
  // Conservative blended estimates per 1M tokens for common OpenRouter models
  let inputPerM = 0.25;
  let outputPerM = 0.8;
  if (model.includes('claude-3.5-sonnet') || model.includes('gpt-4o')) {
    inputPerM = 2.5;
    outputPerM = 10;
  } else if (model.includes('gemini-2.5-flash') || model.includes('gpt-4o-mini')) {
    inputPerM = 0.15;
    outputPerM = 0.6;
  } else if (model.includes('embedding')) {
    inputPerM = 0.02;
    outputPerM = 0;
  }
  return Number(((promptTokens * inputPerM + completionTokens * outputPerM) / 1_000_000).toFixed(6));
}

export function approximateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export async function recordBuddyUsage(params: {
  clientKey: string;
  mode: string;
  language: string;
  modelUsed: string;
  keySource: 'server' | 'user' | 'none';
  verificationBadge: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  cached?: boolean;
  toolsUsed?: string[];
}): Promise<void> {
  const adminDb = getSupabaseAdmin();
  if (!adminDb) return;
  try {
    await adminDb.from('buddy_usage_logs').insert({
      user_key_hash: hashClientIdentifier(params.clientKey),
      mode: params.mode,
      language: params.language,
      model_used: params.modelUsed,
      key_source: params.keySource,
      verification_badge: params.verificationBadge,
      prompt_tokens: params.promptTokens,
      completion_tokens: params.completionTokens,
      estimated_cost_usd: estimateCostUsd(params.modelUsed, params.promptTokens, params.completionTokens),
      latency_ms: Math.round(params.latencyMs),
      cached: Boolean(params.cached),
      tools_used: params.toolsUsed ?? [],
    });
  } catch {
    // Non-fatal telemetry guard
  }
}

export interface OpenRouterToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

export interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content:
    | string
    | null
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >;
  tool_calls?: OpenRouterToolCall[];
  tool_call_id?: string;
  name?: string;
}

export async function callOpenRouterCompletion(params: {
  apiKey: string;
  model: string;
  messages: OpenRouterMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
  useWebPlugin?: boolean;
  referer?: string;
  tools?: Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }>;
  toolChoice?: 'auto' | 'none';
}): Promise<{
  ok: boolean;
  response?: Response;
  content?: string;
  toolCalls?: OpenRouterToolCall[];
  usage?: { promptTokens: number; completionTokens: number };
  error?: string;
  status?: number;
}> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const requestHeaders = buildOpenRouterHeaders({
      apiKey: params.apiKey,
      referer: params.referer,
    });

    const body: Record<string, unknown> = {
      model: params.model,
      messages: params.messages,
      max_tokens: params.maxTokens ?? 1500,
      temperature: params.temperature ?? 0.55,
      stream: Boolean(params.stream),
    };

    if (params.tools && params.tools.length > 0 && !params.stream) {
      body.tools = params.tools;
      body.tool_choice = params.toolChoice ?? 'auto';
    }

    if (params.useWebPlugin) {
      body.plugins = [{ id: 'web', max_results: 4 }];
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: requestHeaders,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        ok: false,
        error: formatOpenRouterError(res.status, errText),
        status: res.status,
      };
    }

    if (params.stream) {
      return { ok: true, response: res };
    }

    const data = await res.json();
    const message = data?.choices?.[0]?.message;
    const content = typeof message?.content === 'string' ? message.content : undefined;
    const toolCalls = Array.isArray(message?.tool_calls)
      ? (message.tool_calls as OpenRouterToolCall[]).filter(
          (tc) => tc && tc.id && tc.function?.name && typeof tc.function?.arguments === 'string'
        )
      : undefined;

    return {
      ok: true,
      content: content ?? (toolCalls && toolCalls.length > 0 ? '' : 'No response from AI.'),
      toolCalls,
      usage: {
        promptTokens: Number(data?.usage?.prompt_tokens ?? 0),
        completionTokens: Number(data?.usage?.completion_tokens ?? 0),
      },
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? 'Request timed out after 24s. Please try again.'
        : err instanceof Error
          ? err.message
          : 'Network error while contacting OpenRouter.',
      status: 0,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Generates a vector embedding via OpenRouter `/api/v1/embeddings`.
 * Returns null cleanly if API key is missing or provider fails (never fabricates vectors).
 */
export async function generateEmbedding(
  text: string,
  options?: { apiKey?: string; model?: string; referer?: string }
): Promise<number[] | null> {
  const rawKey = options?.apiKey ?? process.env.OPENROUTER_API_KEY ?? '';
  const keyCheck = validateOpenRouterKey(rawKey, options?.apiKey ? 'Personal OpenRouter key' : 'Server OPENROUTER_API_KEY');
  if (!keyCheck.ok) return null;

  const model = options?.model?.trim() || process.env.OPENROUTER_EMBEDDING_MODEL?.trim() || 'openai/text-embedding-3-small';
  const cleaned = text.trim().slice(0, 8000);
  if (!cleaned) return null;

  try {
    const res = await fetch('https://openrouter.ai/api/v1/embeddings', {
      method: 'POST',
      headers: buildOpenRouterHeaders({
        apiKey: keyCheck.key,
        referer: options?.referer,
      }),
      body: JSON.stringify({ model, input: cleaned }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const embedding = json?.data?.[0]?.embedding;
    if (Array.isArray(embedding) && embedding.length === 1536) {
      return embedding;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Compacts older conversation turns into a brief running summary so token usage stays bounded.
 */
export function compactConversationHistory<T extends { role: 'user' | 'assistant' | 'system'; content: string }>(
  messages: T[],
  maxRecent = 10
): { summaryNote: string; recent: T[] } {
  if (messages.length <= maxRecent) {
    return { summaryNote: '', recent: messages };
  }
  const older = messages.slice(0, messages.length - maxRecent);
  const recent = messages.slice(-maxRecent);
  const digest = older
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Buddy'}: ${m.content.replace(/\s+/g, ' ').slice(0, 110)}`)
    .join(' | ');
  return { summaryNote: digest, recent };
}
