import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientKey, getSameOriginHeaders } from '@/lib/server-security';
import { getSupabaseAdmin, isSupabaseAdminConfigured } from '@/lib/supabase-admin';

const FeedbackSchema = z.object({
  sessionId: z.string().max(120).optional(),
  messageId: z.string().max(120).optional(),
  rating: z.enum(['up', 'down', 'report']),
  category: z.string().max(60).optional(),
  comment: z.string().max(800).optional(),
  userQuery: z.string().max(600).optional(),
  assistantExcerpt: z.string().max(800).optional(),
  verificationBadge: z.string().max(40).optional(),
  mode: z.string().max(40).optional(),
});

export async function POST(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const rl = checkRateLimit(`buddy-feedback:${getClientKey(req)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many feedback submissions. Please wait a moment.' }, { status: 429, headers });
  }

  try {
    const body = await req.json();
    const parsed = FeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid feedback payload.' }, { status: 400, headers });
    }

    if (!isSupabaseAdminConfigured()) {
      return NextResponse.json(
        { ok: false, stored: false, reason: 'Supabase feedback storage is not configured yet.' },
        { status: 200, headers }
      );
    }

    const adminDb = getSupabaseAdmin();
    if (!adminDb) {
      return NextResponse.json({ ok: false, stored: false }, { status: 200, headers });
    }

    const { error } = await adminDb.from('buddy_feedback').insert({
      session_id: parsed.data.sessionId ?? null,
      message_id: parsed.data.messageId ?? null,
      rating: parsed.data.rating,
      category: parsed.data.category ?? 'general',
      comment: parsed.data.comment ?? null,
      user_query: parsed.data.userQuery ?? null,
      assistant_excerpt: parsed.data.assistantExcerpt ?? null,
      verification_badge: parsed.data.verificationBadge ?? null,
      mode: parsed.data.mode ?? null,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers });
    }
    return NextResponse.json({ ok: true, stored: true }, { headers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
