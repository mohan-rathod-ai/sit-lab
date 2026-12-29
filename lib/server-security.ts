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

// ── ByteString-safe HTTP header helpers ───────────────────────────────────────
export function isByteStringSafe(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code > 255 || code < 0x20 || code === 0x7f) {
      return false;
    }
  }
  return true;
}

export function isPrintableAscii(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code > 0x7e) {
      return false;
    }
  }
  return true;
}

export function assertByteStringHeaders(headers: Record<string, string>): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [name, rawValue] of Object.entries(headers)) {
    if (!isPrintableAscii(name) || !name.trim()) {
      throw new Error(`Invalid HTTP header name detected: ${name}`);
    }
    if (!isByteStringSafe(rawValue)) {
      throw new Error(`HTTP header "${name}" contains unsupported non-ASCII or control characters.`);
    }
    safe[name] = rawValue;
  }
  return safe;
}

function normalizeHttpOrigin(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    const origin = parsed.origin;
    return isPrintableAscii(origin) && !/\s/.test(origin) ? origin : undefined;
  } catch {
    return undefined;
  }
}

export function resolveAppReferer(req?: NextRequest | Request): string | undefined {
  const envOrigin =
    normalizeHttpOrigin(process.env.APP_URL) ||
    normalizeHttpOrigin(process.env.NEXT_PUBLIC_APP_URL) ||
    normalizeHttpOrigin(process.env.VERCEL_URL);
  if (envOrigin) return envOrigin;

  if (!req) return undefined;

  const originHeader = normalizeHttpOrigin(req.headers.get('origin'));
  if (originHeader) return originHeader;

  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim();
  if (!host) return undefined;

  const protoRaw = (req.headers.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  const proto = protoRaw === 'http' || protoRaw === 'https'
    ? protoRaw
    : host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http'
      : 'https';

  return normalizeHttpOrigin(`${proto}://${host}`);
}

// ── Strict API key validation (trim outer whitespace only, never mutate) ──────
export function validateApiKeyFormat(
  raw: unknown,
  options: { label: string; requiredPrefix?: string }
): { ok: true; key: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: `${options.label} is missing.` };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `${options.label} is empty.` };
  }
  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      error: `${options.label} contains spaces or line breaks. Please paste the single-line key without extra whitespace.`,
    };
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) {
      return {
        ok: false,
        error: `${options.label} contains unsupported characters. Please copy the plain ASCII key directly from your provider dashboard.`,
      };
    }
  }
  if (trimmed.length < 10) {
    return { ok: false, error: `${options.label} appears too short to be valid.` };
  }
  if (options.requiredPrefix && !trimmed.startsWith(options.requiredPrefix)) {
    return {
      ok: false,
      error: `Invalid ${options.label} format. Keys should start with "${options.requiredPrefix}".`,
    };
  }
  return { ok: true, key: trimmed };
}

export function validateOpenRouterKey(
  raw: unknown,
  sourceLabel: 'Server OPENROUTER_API_KEY' | 'Personal OpenRouter key'
): { ok: true; key: string } | { ok: false; error: string } {
  return validateApiKeyFormat(raw, { label: sourceLabel, requiredPrefix: 'sk-or-' });
}

// ── Server-first AI key resolution ────────────────────────────────────────────
export function isServerOpenRouterConfigured(): boolean {
  const raw = process.env.OPENROUTER_API_KEY;
  if (!raw || !raw.trim()) return false;
  return validateOpenRouterKey(raw, 'Server OPENROUTER_API_KEY').ok;
}

export function resolveOpenRouterKey(userApiKey?: unknown): {
  key: string | null;
  source: 'server' | 'user' | 'none';
  error?: string;
} {
  const rawEnvKey = process.env.OPENROUTER_API_KEY;
  if (typeof rawEnvKey === 'string' && rawEnvKey.trim().length > 0) {
    const checkedEnv = validateOpenRouterKey(rawEnvKey, 'Server OPENROUTER_API_KEY');
    if (checkedEnv.ok) {
      return { key: checkedEnv.key, source: 'server' };
    }
    return {
      key: null,
      source: 'none',
      error: `${checkedEnv.error} Please check the server environment configuration.`,
    };
  }

  const clientRaw = typeof userApiKey === 'string' ? userApiKey.trim() : '';
  if (!clientRaw) {
    return {
      key: null,
      source: 'none',
      error: 'No AI key configured. Set OPENROUTER_API_KEY on the server or add an optional personal OpenRouter key in Profile -> AI Assistant.',
    };
  }

  const checkedUser = validateOpenRouterKey(userApiKey, 'Personal OpenRouter key');
  if (!checkedUser.ok) {
    return { key: null, source: 'none', error: checkedUser.error };
  }

  return { key: checkedUser.key, source: 'user' };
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
