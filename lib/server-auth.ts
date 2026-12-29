// Strict server-side authentication & RBAC helpers for Team Gorkodi Admin Console and cron endpoints.
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { getSupabaseAdmin, getSupabaseAnonServer, isSupabasePublicAuthConfigured } from './supabase-admin';

export interface VerifiedAdminUser {
  id: string;
  email: string;
  role: 'admin' | 'editor';
}

export type AdminAuthResult =
  | { ok: true; user: VerifiedAdminUser }
  | { ok: false; status: number; error: string; unconfigured?: boolean };

export function extractBearerToken(req: NextRequest): string | null {
  const header = req.headers.get('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 10 ? token : null;
}

/**
 * Verifies a Supabase Auth JWT and confirms the user holds an admin/editor role
 * in `public.user_roles`. No passcode fallback or client-side bypass exists.
 */
export async function requireBuddyAdmin(req: NextRequest): Promise<AdminAuthResult> {
  if (!isSupabasePublicAuthConfigured()) {
    return {
      ok: false,
      status: 503,
      unconfigured: true,
      error:
        'Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY on the server.',
    };
  }

  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required. Sign in with an authorized Supabase administrator account.',
    };
  }

  const anonClient = getSupabaseAnonServer();
  if (!anonClient) {
    return { ok: false, status: 503, unconfigured: true, error: 'Supabase Auth client unavailable.' };
  }

  const { data: userData, error: userError } = await anonClient.auth.getUser(token);
  if (userError || !userData?.user) {
    return {
      ok: false,
      status: 401,
      error: 'Invalid or expired administrator session. Please sign in again.',
    };
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return {
      ok: false,
      status: 503,
      unconfigured: true,
      error: 'SUPABASE_SERVICE_ROLE_KEY is required to verify administrator roles server-side.',
    };
  }

  const { data: roleRow, error: roleError } = await adminDb
    .from('user_roles')
    .select('role, email')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (roleError) {
    return {
      ok: false,
      status: 500,
      error: 'Failed to verify role record. Ensure lib/supabase-migrations-buddy.sql has been applied.',
    };
  }

  if (!roleRow || (roleRow.role !== 'admin' && roleRow.role !== 'editor')) {
    return {
      ok: false,
      status: 403,
      error: 'Access denied. Your account does not hold an administrator role in Team Gorkodi Console.',
    };
  }

  return {
    ok: true,
    user: {
      id: userData.user.id,
      email: userData.user.email || roleRow.email || 'unknown',
      role: roleRow.role,
    },
  };
}

/**
 * Constant-time CRON_SECRET verification for scheduled background sync endpoints.
 */
export function verifyCronSecret(req: NextRequest): { ok: true } | { ok: false; status: number; error: string } {
  const configuredSecret = process.env.CRON_SECRET?.trim() ?? '';
  if (configuredSecret.length < 16) {
    return {
      ok: false,
      status: 503,
      error: 'CRON_SECRET is not configured on the server (minimum 16 characters required).',
    };
  }

  const provided = extractBearerToken(req);
  if (!provided) {
    return { ok: false, status: 401, error: 'Missing Authorization Bearer CRON_SECRET header.' };
  }

  const a = Buffer.from(configuredSecret);
  const b = Buffer.from(provided);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 403, error: 'Invalid cron secret.' };
  }

  return { ok: true };
}

export async function logAdminAudit(params: {
  actorUserId: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const adminDb = getSupabaseAdmin();
  if (!adminDb) return;
  try {
    await adminDb.from('admin_audit_logs').insert({
      actor_user_id: params.actorUserId,
      actor_email: params.actorEmail,
      action: params.action,
      resource_type: params.resourceType,
      resource_id: params.resourceId ?? null,
      details: params.details ?? {},
    });
  } catch {
    // Non-fatal audit logging guard
  }
}

export function hashClientIdentifier(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
}
