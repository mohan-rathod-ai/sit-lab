import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSameOriginHeaders } from '@/lib/server-security';
import { logAdminAudit, requireBuddyAdmin } from '@/lib/server-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { isValidDriveId, syncLibraryRoot } from '@/lib/google-drive-library';

export const dynamic = 'force-dynamic';

const CategoryEnum = z.enum([
  'notes', 'question_paper', 'lab_manual', 'textbook',
  'syllabus', 'reference', 'assignment', 'important_questions', 'uncategorized',
]);

const ActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('trigger_sync'),
    rootId: z.string().trim().optional(),
  }),
  z.object({
    action: z.literal('add_root'),
    id: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/, 'Invalid Google Drive folder ID.'),
    label: z.string().trim().min(2).max(120),
    description: z.string().trim().max(300).optional(),
    syncFrequency: z.enum(['hourly', 'daily', 'weekly', 'manual']).default('daily'),
    maxDepth: z.number().int().min(1).max(20).default(10),
  }),
  z.object({
    action: z.literal('toggle_root'),
    id: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/),
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal('save_folder_mapping'),
    folderId: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/),
    academicYear: z.string().trim().max(32).nullable().optional(),
    department: z.string().trim().max(60).nullable().optional(),
    branch: z.string().trim().max(40).nullable().optional(),
    semester: z.string().trim().max(24).nullable().optional(),
    subject: z.string().trim().max(100).nullable().optional(),
    module: z.string().trim().max(40).nullable().optional(),
    category: CategoryEnum.nullable().optional(),
    notes: z.string().trim().max(300).nullable().optional(),
  }),
  z.object({
    action: z.literal('delete_folder_mapping'),
    folderId: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/),
  }),
  z.object({
    action: z.literal('update_item'),
    id: z.string().trim().regex(/^[a-zA-Z0-9_-]{10,120}$/),
    isFeatured: z.boolean().optional(),
    isHidden: z.boolean().optional(),
    category: CategoryEnum.optional(),
    subject: z.string().trim().max(100).nullable().optional(),
    semester: z.string().trim().max(24).nullable().optional(),
    department: z.string().trim().max(60).nullable().optional(),
    module: z.string().trim().max(40).nullable().optional(),
    clearBrokenFlag: z.boolean().optional(),
  }),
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
    return NextResponse.json({ error: 'Supabase admin client unavailable.' }, { status: 503, headers });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid admin action payload.' },
      { status: 400, headers }
    );
  }

  const payload = parsed.data;

  try {
    switch (payload.action) {
      case 'trigger_sync': {
        const rootId = payload.rootId && isValidDriveId(payload.rootId) ? payload.rootId : undefined;
        const result = await syncLibraryRoot({
          rootId,
          runType: 'manual',
          triggeredBy: auth.user.id,
        });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_trigger_sync',
          resourceType: 'library_approved_roots',
          resourceId: result.rootId,
          details: {
            status: result.status,
            filesScanned: result.filesScanned,
            added: result.addedCount,
            deleted: result.deletedCount,
          },
        });
        return NextResponse.json(result, { status: result.ok ? 200 : 500, headers });
      }

      case 'add_root': {
        const { error } = await adminDb.from('library_approved_roots').upsert({
          id: payload.id,
          label: payload.label,
          description: payload.description || null,
          enabled: true,
          sync_frequency: payload.syncFrequency,
          max_depth: payload.maxDepth,
          updated_at: new Date().toISOString(),
        });
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_add_root',
          resourceType: 'library_approved_roots',
          resourceId: payload.id,
          details: { label: payload.label },
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'toggle_root': {
        const { error } = await adminDb
          .from('library_approved_roots')
          .update({ enabled: payload.enabled, updated_at: new Date().toISOString() })
          .eq('id', payload.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_toggle_root',
          resourceType: 'library_approved_roots',
          resourceId: payload.id,
          details: { enabled: payload.enabled },
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'save_folder_mapping': {
        const { error } = await adminDb.from('library_folder_mappings').upsert({
          folder_id: payload.folderId,
          academic_year: payload.academicYear || null,
          department: payload.department || null,
          branch: payload.branch || null,
          semester: payload.semester || null,
          subject: payload.subject || null,
          module: payload.module || null,
          category: payload.category || null,
          notes: payload.notes || null,
          updated_by: auth.user.id,
          updated_at: new Date().toISOString(),
        });
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_save_folder_mapping',
          resourceType: 'library_folder_mappings',
          resourceId: payload.folderId,
          details: payload,
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'delete_folder_mapping': {
        const { error } = await adminDb
          .from('library_folder_mappings')
          .delete()
          .eq('folder_id', payload.folderId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_delete_folder_mapping',
          resourceType: 'library_folder_mappings',
          resourceId: payload.folderId,
        });
        return NextResponse.json({ ok: true }, { headers });
      }

      case 'update_item': {
        const updates: Record<string, unknown> = {};
        if (typeof payload.isFeatured === 'boolean') updates.is_featured = payload.isFeatured;
        if (typeof payload.isHidden === 'boolean') updates.is_hidden = payload.isHidden;
        if (payload.category !== undefined) {
          updates.category = payload.category;
          updates.classification_source = 'admin_override';
          updates.classification_confidence = 1;
        }
        if (payload.subject !== undefined) {
          updates.subject = payload.subject || null;
          updates.classification_source = 'admin_override';
        }
        if (payload.semester !== undefined) {
          updates.semester = payload.semester || null;
          updates.classification_source = 'admin_override';
        }
        if (payload.department !== undefined) {
          updates.department = payload.department || null;
          updates.classification_source = 'admin_override';
        }
        if (payload.module !== undefined) {
          updates.module = payload.module || null;
          updates.classification_source = 'admin_override';
        }
        if (payload.clearBrokenFlag) {
          updates.is_broken_link = false;
          updates.broken_reason = null;
        }

        if (Object.keys(updates).length === 0) {
          return NextResponse.json({ error: 'No updates supplied.' }, { status: 400, headers });
        }

        const { error } = await adminDb.from('library_items').update(updates).eq('id', payload.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500, headers });
        await logAdminAudit({
          actorUserId: auth.user.id,
          actorEmail: auth.user.email,
          action: 'library_update_item',
          resourceType: 'library_items',
          resourceId: payload.id,
          details: updates,
        });
        return NextResponse.json({ ok: true }, { headers });
      }
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin library action failed.' },
      { status: 500, headers }
    );
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
