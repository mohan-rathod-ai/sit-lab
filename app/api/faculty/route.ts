// GET /api/faculty — list all faculty
import { NextResponse } from 'next/server';
import { FACULTY_PROFILES, SUBJECT_RECORDS } from '@/lib/faculty-data';
import { getCurrentFacultyStatus } from '@/lib/faculty-engine';

export const dynamic = 'force-static';

export async function GET(req: Request) {
  let search = '';
  if (process.env.NODE_ENV !== 'production') {
    try {
      const { searchParams } = new URL(req.url);
      search = searchParams.get('search')?.toLowerCase().trim() || '';
    } catch (e) {}
  }

  let faculty = FACULTY_PROFILES;
  if (search) {
    faculty = FACULTY_PROFILES.filter(f =>
      f.name.toLowerCase().includes(search) ||
      f.department.toLowerCase().includes(search) ||
      SUBJECT_RECORDS.filter(s => s.facultyId === f.id).some(
        s => s.name.toLowerCase().includes(search) || s.shortName.toLowerCase().includes(search)
      )
    );
  }

  const result = faculty.map(f => {
    const subjects = SUBJECT_RECORDS.filter(s => s.facultyId === f.id);
    let status = null;
    try { status = getCurrentFacultyStatus(f.id); } catch { /* ignore */ }
    return {
      ...f,
      subjects: subjects.map(s => ({ id: s.id, code: s.code, name: s.name, shortName: s.shortName, classification: s.classification })),
      currentStatus: status?.currentStatus ?? 'NO_WORKING_PERIOD',
      statusLabel: status?.statusLabel ?? 'Outside working hours',
      statusEmoji: status?.statusEmoji ?? '⚪',
    };
  });

  return NextResponse.json({ faculty: result, total: result.length });
}
