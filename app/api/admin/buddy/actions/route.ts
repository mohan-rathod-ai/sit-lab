import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSameOriginHeaders, sanitizeModelId, validateExternalUrl } from '@/lib/server-security';
import { requireBuddyAdmin, logAdminAudit } from '@/lib/server-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { isAllowedOfficialHost } from '@/lib/knowledge-ingestion';

const AddSourceSchema = z.object({
  action: z.literal('add_source'),
  url: z.string().url().max(500),
  title: z.string().min(3).max(160),
  category: z.enum([
    'regulations', 'academics', 'exams', 'attendance', 'students',
    'iqac', 'contact', 'circulars', 'calendar', 'department',
    'placements', 'scholarships', 'general',
  ]),
  sourceType: z.enum(['webpage', 'pdf']).default('webpage'),
  crawlFrequency: z.enum(['hourly', 'daily', 'weekly', 'manual']).default('daily'),
});

const ToggleSourceSchema = z.object({
  action: z.literal('toggle_source'),
  id: z.string().uuid(),
  enabled: z.boolean(),
});

const ModerateAnnouncementSchema = z.object({
  action: z.literal('moderate_announcement'),
  id: z.string().uuid(),
  approvalStatus: z.enum(['approved', 'rejected', 'pending']),
});

const UpdateConfigSchema = z.object({
  action: z.literal('update_config'),
  brandName: z.string().min(2).max(60).optional(),
  assistantName: z.string().min(2).max(60).optional(),
  developerName: z.string().min(2).max(60).optional(),
  tagline: z.string().min(3).max(120).optional(),
  fastModel: z.string().min(3).max(120).optional(),
  reasoningModel: z.string().min(3).max(120).optional(),
  embeddingModel: z.string().min(3).max(120).optional(),
  enableWebSearch: z.boolean().optional(),
  rateLimitPerMin: z.number().int().min(5).max(120).optional(),
  maxTokens: z.number().int().min(300).max(4000).optional(),
  features: z.record(z.string(), z.boolean()).optional(),
});

const CreatePromptVersionSchema = z.object({
  action: z.literal('create_prompt_version'),
  label: z.string().min(2).max(100),
  promptText: z.string().min(10).max(2000),
  activate: z.boolean().default(true),
});

const ResolveFeedbackSchema = z.object({
  action: z.literal('resolve_feedback'),
  id: z.string().uuid(),
  resolved: z.boolean(),
});

const ActionUnion = z.discriminatedUnion('action', [
  AddSourceSchema,
  ToggleSourceSchema,
  ModerateAnnouncementSchema,
  UpdateConfigSchema,
  CreatePromptVersionSchema,
  ResolveFeedbackSchema,
]);

export async function POST(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const auth = await requireBuddyAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error, unconfigured: auth.unconfigured },
      { status: auth.status, headers }
    );
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return NextResponse.json({ error: 'Supabase admin unconfigured.' }, { status: 503, headers });
  }

  try {
    const body = await req.json();
    const parsed = ActionUnion.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid admin action payload.', issues: parsed.error.issues },
        { status: 400, headers }
      );
    }

    const payload = parsed.data;

    switch (payload.action) {
      case 'add_source': {
        const valid = validateExternalUrl(payload.url);
        if (!valid.ok || !isAllowedOfficialHost(valid.url)) {
          return NextResponse.json(
            { error: 'Only official sit.ac.in URLs are allowed in the institutional allowlist.' },
            { status: 400, headers }
          );
        }
        const { data, error } = await adminDb
          .from('knowledge_sources')
          .insert({
            url: payload.url,
            domain: valid.url.hostname.toLowerCase(),
            title: payload.title,
            category: payload.category,
            source_type: payload.sourceType,
            crawl_frequency: payload.crawlFrequency,
          })
          .select('id')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'add_source',
          resourceType: 'knowledge_sources',
          resourceId: data?.id,
          details: { url: payload.url, category: payload.category },
        });
        return NextResponse.json({ ok: true, id: data?.id }, { headers });
      }

      case 'toggle_source': {
        const { error } = await adminDb
          .from('knowledge_sources')
          .update({ enabled: payload.enabled, updated_at: new Date().toISOString() })
          .eq('id', payload.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'toggle_source',
          resourceType: 'knowledge_sources',
          resourceId: payload.id,
          details: { enabled: payload.enabled },
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'moderate_announcement': {
        const { error } = await adminDb
          .from('campus_announcements')
          .update({
            approval_status: payload.approvalStatus,
            approved_by: auth.user.id,
            approved_at: new Date().toISOString(),
          })
          .eq('id', payload.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'moderate_announcement',
          resourceType: 'campus_announcements',
          resourceId: payload.id,
          details: { approvalStatus: payload.approvalStatus },
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'update_config': {
        const updates: Record<string, unknown> = {
          updated_by: auth.user.id,
          updated_at: new Date().toISOString(),
        };
        if (payload.brandName) updates.brand_name = payload.brandName;
        if (payload.assistantName) updates.assistant_name = payload.assistantName;
        if (payload.developerName) updates.developer_name = payload.developerName;
        if (payload.tagline) updates.tagline = payload.tagline;
        if (payload.fastModel) updates.fast_model = sanitizeModelId(payload.fastModel, 'openai/gpt-4o');
        if (payload.reasoningModel) updates.reasoning_model = sanitizeModelId(payload.reasoningModel, 'openai/gpt-4o');
        if (payload.embeddingModel) updates.embedding_model = sanitizeModelId(payload.embeddingModel, 'openai/text-embedding-3-small');
        if (typeof payload.enableWebSearch === 'boolean') updates.enable_web_search = payload.enableWebSearch;
        if (payload.rateLimitPerMin) updates.rate_limit_per_min = payload.rateLimitPerMin;
        if (payload.maxTokens) updates.max_tokens = payload.maxTokens;
        if (payload.features) updates.features = payload.features;

        const { error } = await adminDb.from('buddy_config').update(updates).eq('id', 'default');
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'update_config',
          resourceType: 'buddy_config',
          resourceId: 'default',
          details: updates,
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'create_prompt_version': {
        const { data: latest } = await adminDb
          .from('buddy_prompt_versions')
          .select('version')
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle();
        const nextVer = (latest?.version ?? 0) + 1;

        if (payload.activate) {
          await adminDb.from('buddy_prompt_versions').update({ is_active: false }).eq('is_active', true);
        }

        const { data, error } = await adminDb
          .from('buddy_prompt_versions')
          .insert({
            version: nextVer,
            label: payload.label,
            prompt_text: payload.promptText,
            is_active: payload.activate,
            created_by: auth.user.id,
          })
          .select('id, version')
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'create_prompt_version',
          resourceType: 'buddy_prompt_versions',
          resourceId: data?.id,
          details: { version: nextVer, label: payload.label, activated: payload.activate },
        });
        return NextResponse.json({ ok: true, id: data?.id, version: nextVer }, { headers });
      }

      case 'resolve_feedback': {
        const { error } = await adminDb
          .from('buddy_feedback')
          .update({ resolved: payload.resolved, resolved_by: auth.user.id })
          .eq('id', payload.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'resolve_feedback',
          resourceType: 'buddy_feedback',
          resourceId: payload.id,
          details: { resolved: payload.resolved },
        });
        return NextResponse.json({ ok: true }, { headers });
      }
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin action failed.' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
