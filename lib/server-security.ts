import { NextRequest } from 'next/server';

// ── Sliding-window in-memory rate limiter ─────────────────────────────────────
const buckets = new Map<string, number[]>();

export function getClientKey(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'local-client';
}

export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const existing = (buckets.get(key) ?? []).filter(ts => ts > cutoff);

  if (existing.length >= limit) {
    const oldest = existing[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, existing);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.push(now);
  buckets.set(key, existing);

  // Opportunistic cleanup so memory stays bounded
  if (buckets.size > 500) {
    for (const [k, vals] of buckets.entries()) {
      const fresh = vals.filter(ts => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  return { allowed: true, remaining: Math.max(0, limit - existing.length), retryAfterSec: 0 };
}

// ── Same-origin CORS headers ──────────────────────────────────────────────────
export function getSameOriginHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };

  if (origin && host) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host) {
        headers['Access-Control-Allow-Origin'] = origin;
      }
    } catch {
      // Ignore malformed origin header
    }
  }

  return headers;
}

// ── Server-first AI key resolution ────────────────────────────────────────────
export function isServerOpenRouterConfigured(): boolean {
  const key = process.env.OPENROUTER_API_KEY?.trim() ?? '';
  return key.length > 10;
}

export function resolveOpenRouterKey(userApiKey?: unknown): {
  key: string | null;
  source: 'server' | 'user' | 'none';
  error?: string;
} {
  const envKey = process.env.OPENROUTER_API_KEY?.trim() ?? '';
  if (envKey.length > 10) {
    return { key: envKey, source: 'server' };
  }

  const clientKey = typeof userApiKey === 'string' ? userApiKey.trim() : '';
  if (!clientKey) {
    return {
      key: null,
      source: 'none',
      error: 'No AI key configured. Set OPENROUTER_API_KEY on the server or add an optional personal OpenRouter key in Profile → AI Assistant.',
    };
  }

  if (!clientKey.startsWith('sk-or-')) {
    return {
      key: null,
      source: 'none',
      error: 'Invalid OpenRouter key format. Personal keys start with "sk-or-".',
    };
  }

  return { key: clientKey, source: 'user' };
}

// ── Chat payload validation ───────────────────────────────────────────────────
export interface ValidatedMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export function validateChatMessages(raw: unknown): ValidatedMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const maxMessages = 20;
  const maxCharsPerMessage = 8000;
  const trimmed = raw.slice(-maxMessages);
  const out: ValidatedMessage[] = [];

  for (const item of trimmed) {
    if (!item || typeof item !== 'object') return null;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (role !== 'user' && role !== 'assistant' && role !== 'system') return null;
    if (typeof content !== 'string') return null;
    const clean = content.trim().slice(0, maxCharsPerMessage);
    if (!clean) continue;
    out.push({ role, content: clean });
  }

  return out.length > 0 ? out : null;
}

export function sanitizeModelId(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'custom') return fallback;
  if (!/^[a-zA-Z0-9._:/-]{3,100}$/.test(trimmed)) return fallback;
  return trimmed;
}

// ── SSRF-safe external URL validation ─────────────────────────────────────────
function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '0.0.0.0' || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) {
    return true;
  }
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
  }
  return false;
}

export function validateExternalUrl(raw: string): { ok: true; url: URL } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'string' || raw.length > 2048) {
    return { ok: false, error: 'Please provide a valid web URL.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return { ok: false, error: 'Invalid URL format. Include https:// at the start.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    return { ok: false, error: 'Private or local network URLs cannot be fetched.' };
  }
  return { ok: true, url: parsed };
}
