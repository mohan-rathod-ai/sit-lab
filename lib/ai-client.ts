/**
 * Client-side AI utility — routes all calls through SIT Lab / Buddy AI backend endpoints.
 * Provider: OpenRouter only (server-first OPENROUTER_API_KEY, optional user key fallback).
 */
import type {
  BuddyLanguage,
  BuddyModeId,
  CitationItem,
  PendingToolAction,
  VerificationBadgeId,
} from './buddy-constants';
import type { MinimizedStudentSnapshot } from './buddy-tools';
import type { BuddyProposedAction, BuddyStructuredCard } from './buddy-agent-registry';
import type { BuddyPermissionsMap } from './buddy-permissions';

export const FREE_FALLBACKS = [
  'meta-llama/llama-3.2-3b-instruct:free',
  'meta-llama/llama-3.1-8b-instruct:free',
  'google/gemma-2-9b-it:free',
  'qwen/qwen3-8b:free',
  'deepseek/deepseek-chat-v3-0324:free',
  'mistralai/mistral-small-3.2-24b-instruct:free',
];

export interface AIMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface BuddyStreamMeta {
  modelUsed?: string;
  note?: string;
  keySource?: 'server' | 'user';
  verificationBadge?: VerificationBadgeId;
  citations?: CitationItem[];
  toolsUsed?: string[];
  pendingActions?: PendingToolAction[];
  proposedActions?: BuddyProposedAction[];
  structuredCards?: BuddyStructuredCard[];
  partialFailures?: string[];
  agentMode?: 'tool_calling' | 'intent_router';
}

export interface AIResponse extends BuddyStreamMeta {
  content?: string;
  error?: string;
  needsKey?: boolean;
}

export interface ServerBuddyStatus {
  serverKeyConfigured: boolean;
  knowledgeBaseConfigured: boolean;
}

export async function checkServerBuddyStatus(): Promise<ServerBuddyStatus> {
  try {
    const res = await fetch('/api/ai/chat', { method: 'GET', cache: 'no-store' });
    if (!res.ok) return { serverKeyConfigured: false, knowledgeBaseConfigured: false };
    const data = await res.json();
    return {
      serverKeyConfigured: Boolean(data?.serverKeyConfigured),
      knowledgeBaseConfigured: Boolean(data?.knowledgeBaseConfigured),
    };
  } catch {
    return { serverKeyConfigured: false, knowledgeBaseConfigured: false };
  }
}

export async function checkServerAIStatus(): Promise<boolean> {
  const status = await checkServerBuddyStatus();
  return status.serverKeyConfigured;
}

/**
 * Send a chat message through hardened /api/ai/chat (protected server-side prompt + tools + RAG).
 */
export async function sendBuddyMessage(params: {
  apiKey?: string;
  model?: string;
  messages: AIMessage[];
  mode?: BuddyModeId;
  language?: BuddyLanguage;
  studentContext?: MinimizedStudentSnapshot;
  permissions?: BuddyPermissionsMap;
  attachmentText?: string;
  libraryFileId?: string;
  imageDataUrl?: string;
  stream?: boolean;
  onMeta?: (meta: BuddyStreamMeta) => void;
  onChunk?: (textSoFar: string, meta?: BuddyStreamMeta) => void;
  signal?: AbortSignal;
}): Promise<AIResponse> {
  const wantStream = Boolean(params.stream && params.onChunk);

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: params.signal,
      body: JSON.stringify({
        apiKey: params.apiKey?.trim() || undefined,
        model: params.model || undefined,
        messages: params.messages,
        mode: params.mode || 'campus',
        language: params.language || 'auto',
        studentContext: params.studentContext,
        permissions: params.permissions,
        attachmentText: params.attachmentText,
        libraryFileId: params.libraryFileId,
        imageDataUrl: params.imageDataUrl,
        stream: wantStream,
      }),
    });

    const contentType = res.headers.get('content-type') || '';

    if (!res.ok) {
      let data: { error?: string; needsKey?: boolean } = {};
      try {
        data = await res.json();
      } catch {
        // non-JSON
      }
      return {
        error: data.error || `Request failed (HTTP ${res.status}).`,
        needsKey: data.needsKey,
      };
    }

    if (wantStream && contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let meta: BuddyStreamMeta = {};

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            if (parsed.meta) {
              meta = {
                modelUsed: parsed.modelUsed,
                note: parsed.note,
                keySource: parsed.keySource,
                verificationBadge: parsed.verificationBadge,
                citations: Array.isArray(parsed.citations) ? parsed.citations : [],
                toolsUsed: Array.isArray(parsed.toolsUsed) ? parsed.toolsUsed : [],
                pendingActions: Array.isArray(parsed.pendingActions) ? parsed.pendingActions : [],
                proposedActions: Array.isArray(parsed.proposedActions) ? parsed.proposedActions : [],
                structuredCards: Array.isArray(parsed.structuredCards) ? parsed.structuredCards : [],
                partialFailures: Array.isArray(parsed.partialFailures) ? parsed.partialFailures : [],
                agentMode: parsed.agentMode,
              };
              params.onMeta?.(meta);
            } else if (typeof parsed.delta === 'string') {
              accumulated += parsed.delta;
              params.onChunk?.(accumulated, meta);
            } else if (parsed.error) {
              return { error: parsed.error, content: accumulated || undefined, ...meta };
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }

      return {
        content: accumulated || 'No response received.',
        ...meta,
      };
    }

    const data = await res.json();
    return {
      content: data.content,
      modelUsed: data.modelUsed,
      note: data.note,
      keySource: data.keySource,
      verificationBadge: data.verificationBadge,
      citations: data.citations ?? [],
      toolsUsed: data.toolsUsed ?? [],
      pendingActions: data.pendingActions ?? [],
      proposedActions: data.proposedActions ?? [],
      structuredCards: data.structuredCards ?? [],
      partialFailures: data.partialFailures ?? [],
      agentMode: data.agentMode,
      error: data.error,
    };
  } catch (err: unknown) {
    if ((err as Error).name === 'AbortError') {
      return { error: 'Request cancelled.' };
    }
    return { error: 'Network error. Check your connection and try again.' };
  }
}

/**
 * Backwards-compatible wrapper used by existing screens (focus timer, URL reader, FloatingAIBot).
 */
export async function sendAIMessage(
  apiKey: string,
  model: string,
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  _ignoredClientSystemPrompt?: string,
  options?: {
    stream?: boolean;
    onChunk?: (textSoFar: string, meta?: { modelUsed?: string; note?: string }) => void;
    signal?: AbortSignal;
    mode?: BuddyModeId;
  }
): Promise<AIResponse> {
  const safeMessages: AIMessage[] = messages
    .filter((m): m is AIMessage => m.role === 'user' || m.role === 'assistant');

  return sendBuddyMessage({
    apiKey,
    model,
    messages: safeMessages,
    mode: options?.mode ?? 'campus',
    stream: options?.stream,
    onChunk: options?.onChunk,
    signal: options?.signal,
  });
}

export async function fetchAndSummarizeURL(
  url: string,
  apiKey: string,
  model: string,
  onChunk?: (textSoFar: string) => void
): Promise<AIResponse> {
  try {
    const extractRes = await fetch('/api/url/summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const extracted = await extractRes.json();
    if (!extractRes.ok || !extracted?.text) {
      return { error: extracted?.error || 'Could not fetch that URL.' };
    }

    return sendBuddyMessage({
      apiKey,
      model,
      mode: 'study',
      messages: [
        {
          role: 'user',
          content: `Summarize this web page from ${extracted.url} into crisp study bullet points and key takeaways.`,
        },
      ],
      attachmentText: String(extracted.text),
      stream: Boolean(onChunk),
      onChunk,
    });
  } catch {
    return { error: 'Unable to summarize URL. Check the link and try again.' };
  }
}

export async function runAIAnalysis(params: {
  mode: 'papers' | 'flashcards';
  subject: string;
  content: string;
  apiKey?: string;
  model?: string;
}): Promise<AIResponse> {
  try {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data?.error || `Analysis failed (HTTP ${res.status})`, needsKey: data?.needsKey };
    }
    return { content: data.content, modelUsed: data.modelUsed, keySource: data.keySource };
  } catch {
    return { error: 'Network error during AI analysis.' };
  }
}

export async function submitBuddyFeedback(payload: {
  sessionId?: string;
  messageId?: string;
  rating: 'up' | 'down' | 'report';
  category?: string;
  comment?: string;
  userQuery?: string;
  assistantExcerpt?: string;
  verificationBadge?: string;
  mode?: string;
}): Promise<{ ok: boolean; stored: boolean }> {
  try {
    const res = await fetch('/api/buddy/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { ok: Boolean(data?.ok), stored: Boolean(data?.stored) };
  } catch {
    return { ok: false, stored: false };
  }
}
