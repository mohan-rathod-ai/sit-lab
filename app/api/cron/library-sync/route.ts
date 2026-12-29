import { NextRequest, NextResponse } from 'next/server';
import { verifyCronSecret } from '@/lib/server-auth';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { getConfiguredRootFolderId, syncLibraryRoot } from '@/lib/google-drive-library';

export const dynamic = 'force-dynamic';

async function runScheduledSync(req: NextRequest) {
  const auth = verifyCronSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const adminDb = getSupabaseAdmin();
  let rootIds: string[] = [getConfiguredRootFolderId()];

  if (adminDb) {
    const { data } = await adminDb
      .from('library_approved_roots')
      .select('id')
      .eq('enabled', true);
    if (data && data.length > 0) {
      rootIds = data.map((r) => String(r.id));
    }
  }

  const results = [];
  for (const rootId of rootIds) {
    results.push(await syncLibraryRoot({ rootId, runType: 'cron' }));
  }

  const allOk = results.every((r) => r.ok);
  return NextResponse.json({ ok: allOk, syncedRoots: results.length, results }, { status: allOk ? 200 : 207 });
}

export async function POST(req: NextRequest) {
  return runScheduledSync(req);
}

export async function GET(req: NextRequest) {
  return runScheduledSync(req);
}
