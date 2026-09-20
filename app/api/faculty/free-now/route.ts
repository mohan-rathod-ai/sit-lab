// GET /api/faculty/free-now — returns all faculty currently free
import { NextResponse } from 'next/server';
import { FACULTY_PROFILES } from '@/lib/faculty-data';
import { getCurrentFacultyStatus } from '@/lib/faculty-engine';

export const dynamic = 'force-static';

export async function GET() {
  const results = FACULTY_PROFILES.flatMap(f => {
    try {
      const r = getCurrentFacultyStatus(f.id);
      if (r.currentStatus === 'FREE') return [r];
      return [];
    } catch {
      return [];
    }
  });

  return NextResponse.json({
    freeFaculty: results,
    count: results.length,
    note: 'Scheduled availability only — not physical location. Source: Official SIT Timetable 2026-27.',
  });
}
