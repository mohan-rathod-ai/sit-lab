// GET /api/faculty/[id]/today
import { NextResponse } from 'next/server';
import { getCurrentFacultyStatus } from '@/lib/faculty-engine';
import { FACULTY_BY_ID } from '@/lib/faculty-data';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!FACULTY_BY_ID[id]) {
    return NextResponse.json({ error: 'Faculty not found' }, { status: 404 });
  }
  try {
    const result = getCurrentFacultyStatus(id);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
