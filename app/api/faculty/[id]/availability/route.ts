// GET /api/faculty/[id]/availability
import { NextResponse } from 'next/server';
import { getFacultyAvailability, checkFacultyConflict } from '@/lib/faculty-engine';
import { FACULTY_BY_ID } from '@/lib/faculty-data';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let date = new Date().toISOString().split('T')[0];

  try {
    const { searchParams } = new URL(req.url);
    date = searchParams.get('date') ?? date;
  } catch { /* ignore */ }

  if (!FACULTY_BY_ID[id]) {
    return NextResponse.json({ error: 'Faculty not found' }, { status: 404 });
  }

  try {
    const result = getFacultyAvailability(id, date);
    const conflicts = checkFacultyConflict(id);
    return NextResponse.json({ ...result, conflicts });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
