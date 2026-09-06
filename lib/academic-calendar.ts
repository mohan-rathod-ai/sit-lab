// SIT Tumakuru — Academic Calendar 2026-27 Odd Semester

export type EventType = 'test' | 'exam' | 'cultural' | 'holiday' | 'meeting' | 'important' | 'vacation' | 'class';

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string;  // YYYY-MM-DD (if range)
  type: EventType;
  description?: string;
  isKeyDate?: boolean; // Show countdown on home screen
}

export const ACADEMIC_CALENDAR_2026_27: CalendarEvent[] = [
  {
    id: 'inauguration',
    title: 'Inauguration of First Year Classes',
    startDate: '2026-09-10',
    type: 'class',
  },
  {
    id: 'sip',
    title: 'Student Induction Programme (SIP–2026)',
    startDate: '2026-09-10',
    endDate: '2026-09-17',
    type: 'class',
    description: 'Student orientation and induction week',
  },
  {
    id: 'regular-classes',
    title: 'Commencement of Regular Classes',
    startDate: '2026-09-18',
    type: 'class',
    isKeyDate: true,
  },
  {
    id: 'test-1',
    title: 'I Test',
    startDate: '2026-10-29',
    endDate: '2026-10-31',
    type: 'test',
    isKeyDate: true,
    description: 'First Internal Assessment Test',
  },
  {
    id: 'drop-courses',
    title: 'Last Date for Dropping of Courses',
    startDate: '2026-11-07',
    type: 'important',
  },
  {
    id: 'spandana',
    title: 'SPANDANA – Kannada Cultural Programme',
    startDate: '2026-11-13',
    endDate: '2026-11-14',
    type: 'cultural',
  },
  {
    id: 'test1-evaluation',
    title: 'Completion of I Test Evaluation & SMS to Parents',
    startDate: '2026-11-16',
    type: 'important',
    description: 'Entry in Contineo and sending SMS to Parents (Attendance & CIE)',
  },
  {
    id: 'parents-meeting',
    title: 'Parents Meeting',
    startDate: '2026-11-21',
    type: 'meeting',
    isKeyDate: true,
  },
  {
    id: 'rachana',
    title: 'RACHANA – Department of Architecture Fest',
    startDate: '2026-11-21',
    type: 'cultural',
  },
  {
    id: 'boe-meeting',
    title: 'Last Date for Conducting BoE Meeting',
    startDate: '2026-11-28',
    type: 'meeting',
  },
  {
    id: 'test-2',
    title: 'II Test',
    startDate: '2026-12-14',
    endDate: '2026-12-16',
    type: 'test',
    isKeyDate: true,
    description: 'Second Internal Assessment Test',
  },
  {
    id: 'withdraw-courses',
    title: 'Last Date for Withdrawal of Courses',
    startDate: '2026-12-18',
    type: 'important',
  },
  {
    id: 'compensatory-test',
    title: 'Compensatory Test (Evening)',
    startDate: '2026-12-19',
    endDate: '2026-12-22',
    type: 'test',
  },
  {
    id: 'test2-evaluation',
    title: 'Completion of II Test Evaluation & Last Working Day',
    startDate: '2026-12-26',
    type: 'important',
    description: 'Entry in Contineo and SMS to Parents (Attendance & CIE) + Last Working Day',
  },
  {
    id: 'freeze-attendance',
    title: 'Freezing of Attendance & CIE in Contineo',
    startDate: '2026-12-28',
    type: 'important',
    description: 'By Faculty and HoD',
  },
  {
    id: 'attendance-statement',
    title: 'Consolidated Attendance Statement (75%–84%) to Principal',
    startDate: '2026-12-29',
    type: 'important',
  },
  {
    id: 'prep-holidays',
    title: 'Preparation Holidays',
    startDate: '2026-12-27',
    endDate: '2027-01-01',
    type: 'holiday',
    isKeyDate: true,
  },
  {
    id: 'sem-end-exam',
    title: 'Semester End Examinations',
    startDate: '2027-01-02',
    endDate: '2027-01-23',
    type: 'exam',
    isKeyDate: true,
    description: 'Theory & Practical Semester End Examinations',
  },
  {
    id: 'vacation',
    title: 'Vacation',
    startDate: '2027-01-24',
    endDate: '2027-01-31',
    type: 'vacation',
  },
  {
    id: 'next-sem',
    title: 'Commencement of Next Semester (Tentative)',
    startDate: '2027-02-01',
    type: 'class',
  },
  {
    id: 'results',
    title: 'Announcement of Results',
    startDate: '2027-02-06',
    type: 'important',
    isKeyDate: true,
  },
];

export const EVENT_TYPE_CONFIG: Record<EventType, { color: string; bg: string; emoji: string; label: string }> = {
  test:      { color: '#EF4444', bg: '#FEE2E2', emoji: '📝', label: 'Test' },
  exam:      { color: '#DC2626', bg: '#FEE2E2', emoji: '🎓', label: 'Exam' },
  cultural:  { color: '#8B5CF6', bg: '#EDE9FE', emoji: '🎭', label: 'Cultural' },
  holiday:   { color: '#059669', bg: '#D1FAE5', emoji: '🌴', label: 'Holiday' },
  meeting:   { color: '#D97706', bg: '#FEF3C7', emoji: '👥', label: 'Meeting' },
  important: { color: '#2563EB', bg: '#DBEAFE', emoji: '⚡', label: 'Important' },
  vacation:  { color: '#0EA5E9', bg: '#E0F2FE', emoji: '✈️', label: 'Vacation' },
  class:     { color: '#059669', bg: '#D1FAE5', emoji: '🏫', label: 'Class' },
};

/** Days between today and a target date (positive = future, negative = past) */
export function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.ceil((target.getTime() - today.getTime()) / 86400000);
}

/** Returns the next upcoming key event from today */
export function getNextKeyEvents(): { event: CalendarEvent; daysLeft: number }[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return ACADEMIC_CALENDAR_2026_27
    .filter(e => e.isKeyDate)
    .map(e => ({ event: e, daysLeft: daysUntil(e.startDate) }))
    .filter(e => e.daysLeft >= -3) // include ongoing (up to 3 days past start)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 4);
}

/** Get events for a specific month (YYYY-MM) */
export function getEventsForMonth(yearMonth: string): CalendarEvent[] {
  return ACADEMIC_CALENDAR_2026_27.filter(e => {
    const start = e.startDate.slice(0, 7);
    const end = e.endDate ? e.endDate.slice(0, 7) : start;
    return start <= yearMonth && end >= yearMonth;
  });
}

/** Get events on or around a specific date */
export function getEventsForDate(dateStr: string): CalendarEvent[] {
  return ACADEMIC_CALENDAR_2026_27.filter(e => {
    const start = e.startDate;
    const end = e.endDate ?? e.startDate;
    return dateStr >= start && dateStr <= end;
  });
}

/** Format countdown label */
export function formatCountdown(days: number): { label: string; urgency: 'critical' | 'warning' | 'info' | 'safe' } {
  if (days < 0) return { label: 'Ongoing', urgency: 'critical' };
  if (days === 0) return { label: 'Today!', urgency: 'critical' };
  if (days === 1) return { label: 'Tomorrow', urgency: 'critical' };
  if (days <= 7) return { label: `${days} days`, urgency: 'warning' };
  if (days <= 30) return { label: `${days} days`, urgency: 'info' };
  return { label: `${days} days`, urgency: 'safe' };
}

/** Format a date string for display */
export function formatCalendarDate(dateStr: string, endDate?: string): string {
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  const start = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', opts);
  if (!endDate || endDate === dateStr) return start;
  const end = new Date(endDate + 'T00:00:00').toLocaleDateString('en-IN', opts);
  return `${start} – ${end}`;
}
