// GET /api/faculty/free-between?date=YYYY-MM-DD&start=HH:MM&end=HH:MM
import { NextResponse } from 'next/server';
import { getFacultyFreeBetween } from '@/lib/faculty-engine';

export const dynamic = 'force-static';

export async function GET(req: Request) {
  let date = new Date().toISOString().split('T')[0];
  let start: string | null = null;
  let end: string | null = null;

  if (process.env.NODE_ENV !== 'production') {
    try {
      const { searchParams } = new URL(req.url);
      date = searchParams.get('date') ?? date;
      start = searchParams.get('start');
      end = searchParams.get('end');
    } catch (e) {}
  }

  // Provide defaults for static export
  if (!start || !end) {
    if (process.env.NODE_ENV === 'production') {
      start = '09:00';
      end = '10:00';
    } else {
      return NextResponse.json(
        { error: 'Missing required params: start and end (HH:MM format)' },
        { status: 400 }
      );
    }
  }



  try {
    const results = getFacultyFreeBetween(date, start, end);
    return NextResponse.json({
      date,
      window: { start, end },
      freeFaculty: results,
      count: results.length,
      note: 'Scheduled availability only. Source: Official SIT Timetable 2026-27.',
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
