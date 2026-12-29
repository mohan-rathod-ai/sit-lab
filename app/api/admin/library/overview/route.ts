import { NextRequest, NextResponse } from 'next/server';
import { getSameOriginHeaders } from '@/lib/server-security';
import { requireBuddyAdmin } from '@/lib/server-auth';
import { getLibraryAdminOverview } from '@/lib/library-service';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const headers = getSameOriginHeaders(req);
  const auth = await requireBuddyAdmin(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error, unconfigured: auth.unconfigured },
      { status: auth.status, headers }
    );
  }

  const overview = await getLibraryAdminOverview();
  return NextResponse.json({ admin: auth.user, ...overview }, { headers });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getSameOriginHeaders(req) });
}
