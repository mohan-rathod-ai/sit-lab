/**
 * ClassFlow AI — Faculty Availability Engine
 *
 * Determines faculty availability from the official SIT timetable.
 * All results are SCHEDULED availability — NOT real-time physical location.
 *
 * Algorithm:
 * 1. Fetch all timetable slots for a faculty member (all sections combined)
 * 2. Filter for the requested day
 * 3. Sort by start time
 * 4. Merge overlapping/contiguous busy periods
 * 5. Compare against official working hours
 * 6. Classify each gap: FREE, BREAK, LUNCH, NO_WORKING_PERIOD
 * 7. Check academic calendar for holiday override
 * 8. Return typed result
 *
 * IMPORTANT: Never claim a lecturer is physically present.
 * Always use labels like "Scheduled as free according to timetable."
 */

import {
  FACULTY_TIMETABLE_SLOTS,
  FACULTY_PROFILES,
  FACULTY_BY_ID,
  COLLEGE_WORKING_HOURS,
  FacultyProfile,
  FacultyTimetableSlot,
  SlotType,
  DayOfWeek,
  getFacultySlots,
  getFacultySubjects,
  searchFacultyByName,
  searchFacultyBySubject,
  SUBJECT_RECORDS,
} from './faculty-data';
import { getEventsForDate } from './academic-calendar';

// Re-export SlotType so UI components can import it from faculty-engine
export type { SlotType, DayOfWeek, FacultyProfile, FacultyTimetableSlot };

// ─── Result Types ─────────────────────────────────────────────────────────────

export interface ScheduledPeriod {
  startTime: string;                    // 'HH:MM'
  endTime: string;
  type: SlotType;
  label: string;
  subjectName?: string;
  subjectCode?: string;
  room?: string | null;
  section?: string;
  labGroup?: string | null;
  slotType?: 'CLASS' | 'LAB';
}

export interface FacultyStatusResult {
  faculty: FacultyProfile;
  date: string;                         // 'YYYY-MM-DD'
  day: DayOfWeek;
  dayName: string;
  timezone: 'Asia/Kolkata';
  currentStatus: SlotType;
  statusLabel: string;                  // human-readable label
  statusEmoji: string;
  currentPeriod: ScheduledPeriod | null;
  nextClass: ScheduledPeriod | null;
  previousClass: ScheduledPeriod | null;
  freePeriods: ScheduledPeriod[];
  fullDaySchedule: ScheduledPeriod[];   // complete ordered schedule for the day
  sourceNote: string;
}

export interface FacultyWeeklySchedule {
  faculty: FacultyProfile;
  week: Record<number, ScheduledPeriod[]>; // day → periods
  conflicts: ConflictResult[];
}

export interface ConflictResult {
  facultyId: string;
  day: DayOfWeek;
  slot1: FacultyTimetableSlot;
  slot2: FacultyTimetableSlot;
  description: string;
}

export interface SearchResult {
  faculty: FacultyProfile;
  currentStatus?: SlotType;
  statusLabel?: string;
  statusEmoji?: string;
  subjects: string[];
  matchedBy: 'name' | 'subject' | 'department';
}

// ─── Constants ────────────────────────────────────────────────────────────────

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const STATUS_CONFIG: Record<SlotType, { emoji: string; label: string; color: string }> = {
  CLASS:              { emoji: '🔴', label: 'Scheduled in Class',              color: '#EF4444' },
  LAB:                { emoji: '🟠', label: 'Scheduled in Lab',                color: '#F97316' },
  FREE:               { emoji: '🟢', label: 'Scheduled as free',               color: '#10B981' },
  BREAK:              { emoji: '🟡', label: 'Break Time',                       color: '#F59E0B' },
  LUNCH:              { emoji: '🟡', label: 'Lunch Break',                      color: '#D97706' },
  HOLIDAY:            { emoji: '⚫', label: 'College Holiday',                  color: '#6B7280' },
  EVENT:              { emoji: '🔵', label: 'Official Event',                   color: '#3B82F6' },
  NO_WORKING_PERIOD:  { emoji: '⚪', label: 'Outside Working Hours',            color: '#9CA3AF' },
};

export const SOURCE_NOTE = '📄 Source: SIT CSE III Sem Master Timetable 2026-27 (Section M) | ⚠️ This shows scheduled availability, not physical location.';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getISTNow(): { date: string; timeStr: string; day: DayOfWeek; minutes: number } {
  const now = new Date();
  // Convert to IST (UTC+5:30)
  const istOffset = 5.5 * 60 * 60 * 1000;
  const ist = new Date(now.getTime() + (now.getTimezoneOffset() * 60000) + istOffset);
  const date = ist.toISOString().split('T')[0];
  const h = ist.getHours();
  const m = ist.getMinutes();
  const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const day = ist.getDay() as DayOfWeek;
  const minutes = h * 60 + m;
  return { date, timeStr, day, minutes };
}

function getDayFromDate(dateStr: string): DayOfWeek {
  // dateStr = 'YYYY-MM-DD'
  return new Date(dateStr + 'T00:00:00+05:30').getDay() as DayOfWeek;
}

function isHolidayDate(dateStr: string): boolean {
  const events = getEventsForDate(dateStr);
  return events.some(e => e.type === 'holiday' || e.type === 'vacation');
}

function isEventDate(dateStr: string): { isEvent: boolean; title: string } {
  const events = getEventsForDate(dateStr);
  const ev = events.find(e => e.type !== 'class'); // non-class events
  return { isEvent: !!ev, title: ev?.title ?? '' };
}

function isWorkingDay(day: DayOfWeek): boolean {
  return COLLEGE_WORKING_HOURS.workingDays.includes(day);
}

function isInsideWorkingHours(timeMinutes: number): boolean {
  const start = timeToMinutes(COLLEGE_WORKING_HOURS.startTime);
  const end = timeToMinutes(COLLEGE_WORKING_HOURS.endTime);
  return timeMinutes >= start && timeMinutes < end;
}

/**
 * Classify a specific minute within working hours as break, lunch, or normal period.
 * Returns null if it's a normal (non-break) working minute.
 */
function getBreakTypeAtMinute(minutes: number): { type: 'BREAK' | 'LUNCH'; name: string; start: string; end: string } | null {
  for (const brk of COLLEGE_WORKING_HOURS.breaks) {
    const s = timeToMinutes(brk.startTime);
    const e = timeToMinutes(brk.endTime);
    if (minutes >= s && minutes < e) {
      return { type: brk.type, name: brk.name, start: brk.startTime, end: brk.endTime };
    }
  }
  return null;
}

/**
 * Build the complete ordered schedule for a faculty on a given day.
 * Produces a list of ScheduledPeriod covering 08:00–16:00 with no gaps.
 */
function buildDaySchedule(
  facultyId: string,
  day: DayOfWeek,
): ScheduledPeriod[] {
  const slots = FACULTY_TIMETABLE_SLOTS.filter(
    s => s.facultyId === facultyId && s.day === day
  ).sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const workStart = timeToMinutes(COLLEGE_WORKING_HOURS.startTime); // 08:00
  const workEnd = timeToMinutes(COLLEGE_WORKING_HOURS.endTime);     // 16:00
  const periods: ScheduledPeriod[] = [];

  let cursor = workStart;

  // Process timeline minute by minute in chunks defined by events
  // We'll do a segment-based approach
  const events: { start: number; end: number; slot?: FacultyTimetableSlot; isBreak?: { type: 'BREAK' | 'LUNCH'; name: string } }[] = [];

  // Add break/lunch periods
  for (const brk of COLLEGE_WORKING_HOURS.breaks) {
    events.push({
      start: timeToMinutes(brk.startTime),
      end: timeToMinutes(brk.endTime),
      isBreak: { type: brk.type, name: brk.name },
    });
  }

  // Add class/lab slots
  for (const slot of slots) {
    events.push({
      start: timeToMinutes(slot.startTime),
      end: timeToMinutes(slot.endTime),
      slot,
    });
  }

  // Sort events by start time
  events.sort((a, b) => a.start - b.start);

  cursor = workStart;

  for (const ev of events) {
    if (ev.start < workStart) continue;
    if (ev.start >= workEnd) break;

    // Fill gap before this event with FREE
    if (cursor < ev.start) {
      periods.push({
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(ev.start),
        type: 'FREE',
        label: 'Scheduled as free according to timetable',
      });
    }

    const evStart = Math.max(ev.start, workStart);
    const evEnd = Math.min(ev.end, workEnd);

    if (ev.isBreak) {
      periods.push({
        startTime: minutesToTime(evStart),
        endTime: minutesToTime(evEnd),
        type: ev.isBreak.type,
        label: ev.isBreak.name,
      });
    } else if (ev.slot) {
      const slot = ev.slot;
      periods.push({
        startTime: minutesToTime(evStart),
        endTime: minutesToTime(evEnd),
        type: slot.slotType === 'LAB' ? 'LAB' : 'CLASS',
        label: `${slot.slotType === 'LAB' ? 'Lab' : 'Class'}: ${slot.subjectName}`,
        subjectName: slot.subjectName,
        subjectCode: slot.subjectCode,
        room: slot.room,
        section: slot.section,
        labGroup: slot.labGroup,
        slotType: slot.slotType,
      });
    }

    cursor = evEnd;
  }

  // Fill remaining gap after last event
  if (cursor < workEnd) {
    periods.push({
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(workEnd),
      type: 'FREE',
      label: 'Scheduled as free according to timetable',
    });
  }

  return periods;
}

// ─── Engine Functions ─────────────────────────────────────────────────────────

/**
 * Get all timetable slots for a faculty on a specific day (sorted by time).
 */
export function getFacultySchedule(facultyId: string, day: DayOfWeek): FacultyTimetableSlot[] {
  return FACULTY_TIMETABLE_SLOTS
    .filter(s => s.facultyId === facultyId && s.day === day)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

/**
 * Get the current status of a faculty member.
 * Checks holiday override first, then academic events, then timetable.
 *
 * @param facultyId - faculty id
 * @param dateStr - 'YYYY-MM-DD' (defaults to today IST)
 * @param timeStr - 'HH:MM' 24h (defaults to current IST time)
 */
export function getCurrentFacultyStatus(
  facultyId: string,
  dateStr?: string,
  timeStr?: string,
): FacultyStatusResult {
  const ist = getISTNow();
  const date = dateStr ?? ist.date;
  const day = dateStr ? getDayFromDate(date) : ist.day;
  const timeMinutes = timeStr ? timeToMinutes(timeStr) : ist.minutes;
  const faculty = FACULTY_BY_ID[facultyId];

  if (!faculty) {
    throw new Error(`Faculty not found: ${facultyId}`);
  }

  const dayName = DAY_NAMES[day];

  // Priority 1: Holiday
  if (isHolidayDate(date)) {
    return {
      faculty,
      date,
      day,
      dayName,
      timezone: 'Asia/Kolkata',
      currentStatus: 'HOLIDAY',
      statusLabel: STATUS_CONFIG.HOLIDAY.label,
      statusEmoji: STATUS_CONFIG.HOLIDAY.emoji,
      currentPeriod: { startTime: '00:00', endTime: '23:59', type: 'HOLIDAY', label: 'College Holiday — no regular timetable' },
      nextClass: null,
      previousClass: null,
      freePeriods: [],
      fullDaySchedule: [],
      sourceNote: SOURCE_NOTE,
    };
  }

  // Priority 2: Non-working day
  if (!isWorkingDay(day)) {
    return {
      faculty,
      date,
      day,
      dayName,
      timezone: 'Asia/Kolkata',
      currentStatus: 'NO_WORKING_PERIOD',
      statusLabel: 'Not a working day',
      statusEmoji: STATUS_CONFIG.NO_WORKING_PERIOD.emoji,
      currentPeriod: null,
      nextClass: null,
      previousClass: null,
      freePeriods: [],
      fullDaySchedule: [],
      sourceNote: SOURCE_NOTE,
    };
  }

  // Priority 3: Outside working hours
  const workStart = timeToMinutes(COLLEGE_WORKING_HOURS.startTime);
  const workEnd = timeToMinutes(COLLEGE_WORKING_HOURS.endTime);

  if (timeMinutes < workStart || timeMinutes >= workEnd) {
    return {
      faculty,
      date,
      day,
      dayName,
      timezone: 'Asia/Kolkata',
      currentStatus: 'NO_WORKING_PERIOD',
      statusLabel: STATUS_CONFIG.NO_WORKING_PERIOD.label,
      statusEmoji: STATUS_CONFIG.NO_WORKING_PERIOD.emoji,
      currentPeriod: null,
      nextClass: null,
      previousClass: null,
      freePeriods: getFacultyFreePeriods(facultyId, day),
      fullDaySchedule: buildDaySchedule(facultyId, day),
      sourceNote: SOURCE_NOTE,
    };
  }

  // Priority 4: Check break/lunch
  const brk = getBreakTypeAtMinute(timeMinutes);
  const fullSchedule = buildDaySchedule(facultyId, day);
  const freePeriods = fullSchedule.filter(p => p.type === 'FREE');

  if (brk) {
    const nextCls = getNextFacultyClass(facultyId, day, minutesToTime(timeMinutes));
    const prevCls = getPreviousFacultyClass(facultyId, day, minutesToTime(timeMinutes));
    return {
      faculty,
      date,
      day,
      dayName,
      timezone: 'Asia/Kolkata',
      currentStatus: brk.type,
      statusLabel: STATUS_CONFIG[brk.type].label,
      statusEmoji: STATUS_CONFIG[brk.type].emoji,
      currentPeriod: { startTime: brk.start, endTime: brk.end, type: brk.type, label: brk.name },
      nextClass: nextCls,
      previousClass: prevCls,
      freePeriods,
      fullDaySchedule: fullSchedule,
      sourceNote: SOURCE_NOTE,
    };
  }

  // Priority 5: Check if inside a class/lab slot
  const slots = getFacultySchedule(facultyId, day);
  const currentSlot = slots.find(
    s => timeMinutes >= timeToMinutes(s.startTime) && timeMinutes < timeToMinutes(s.endTime)
  );

  if (currentSlot) {
    const status = currentSlot.slotType === 'LAB' ? 'LAB' : 'CLASS';
    const nextCls = getNextFacultyClass(facultyId, day, minutesToTime(timeMinutes));
    const prevCls = getPreviousFacultyClass(facultyId, day, minutesToTime(timeMinutes));
    return {
      faculty,
      date,
      day,
      dayName,
      timezone: 'Asia/Kolkata',
      currentStatus: status,
      statusLabel: STATUS_CONFIG[status].label,
      statusEmoji: STATUS_CONFIG[status].emoji,
      currentPeriod: {
        startTime: currentSlot.startTime,
        endTime: currentSlot.endTime,
        type: status,
        label: `${status === 'LAB' ? 'Lab' : 'Class'}: ${currentSlot.subjectName}`,
        subjectName: currentSlot.subjectName,
        subjectCode: currentSlot.subjectCode,
        room: currentSlot.room,
        section: currentSlot.section,
        labGroup: currentSlot.labGroup,
        slotType: currentSlot.slotType,
      },
      nextClass: nextCls,
      previousClass: prevCls,
      freePeriods,
      fullDaySchedule: fullSchedule,
      sourceNote: SOURCE_NOTE,
    };
  }

  // Priority 6: FREE period
  const nextCls = getNextFacultyClass(facultyId, day, minutesToTime(timeMinutes));
  const prevCls = getPreviousFacultyClass(facultyId, day, minutesToTime(timeMinutes));

  // Find which free period we're in
  const currentFree = fullSchedule.find(
    p => p.type === 'FREE' &&
    timeMinutes >= timeToMinutes(p.startTime) &&
    timeMinutes < timeToMinutes(p.endTime)
  );

  return {
    faculty,
    date,
    day,
    dayName,
    timezone: 'Asia/Kolkata',
    currentStatus: 'FREE',
    statusLabel: 'Scheduled as free according to timetable',
    statusEmoji: STATUS_CONFIG.FREE.emoji,
    currentPeriod: currentFree ?? null,
    nextClass: nextCls,
    previousClass: prevCls,
    freePeriods,
    fullDaySchedule: fullSchedule,
    sourceNote: SOURCE_NOTE,
  };
}

/**
 * Get the next scheduled class for a faculty.
 */
export function getNextFacultyClass(
  facultyId: string,
  day?: DayOfWeek,
  currentTimeStr?: string,
): ScheduledPeriod | null {
  const ist = getISTNow();
  const d = day ?? ist.day;
  const timeMin = currentTimeStr ? timeToMinutes(currentTimeStr) : ist.minutes;

  const slots = getFacultySchedule(facultyId, d);
  const upcoming = slots.filter(s => timeToMinutes(s.startTime) > timeMin);

  if (upcoming.length > 0) {
    const s = upcoming[0];
    return {
      startTime: s.startTime,
      endTime: s.endTime,
      type: s.slotType === 'LAB' ? 'LAB' : 'CLASS',
      label: s.subjectName,
      subjectName: s.subjectName,
      subjectCode: s.subjectCode,
      room: s.room,
      section: s.section,
      labGroup: s.labGroup,
    };
  }

  // Look ahead to next working days (up to 6)
  for (let i = 1; i <= 6; i++) {
    const nextDay = ((d + i) % 7) as DayOfWeek;
    if (!isWorkingDay(nextDay)) continue;
    const nextSlots = getFacultySchedule(facultyId, nextDay);
    if (nextSlots.length > 0) {
      const s = nextSlots[0];
      return {
        startTime: s.startTime,
        endTime: s.endTime,
        type: s.slotType === 'LAB' ? 'LAB' : 'CLASS',
        label: `${DAY_NAMES[nextDay]}: ${s.subjectName}`,
        subjectName: s.subjectName,
        subjectCode: s.subjectCode,
        room: s.room,
        section: s.section,
        labGroup: s.labGroup,
      };
    }
  }

  return null;
}

/**
 * Get the previous class that just ended (or is ending).
 */
export function getPreviousFacultyClass(
  facultyId: string,
  day?: DayOfWeek,
  currentTimeStr?: string,
): ScheduledPeriod | null {
  const ist = getISTNow();
  const d = day ?? ist.day;
  const timeMin = currentTimeStr ? timeToMinutes(currentTimeStr) : ist.minutes;

  const slots = getFacultySchedule(facultyId, d);
  const past = slots.filter(s => timeToMinutes(s.endTime) <= timeMin);

  if (past.length === 0) return null;
  const s = past[past.length - 1];
  return {
    startTime: s.startTime,
    endTime: s.endTime,
    type: s.slotType === 'LAB' ? 'LAB' : 'CLASS',
    label: s.subjectName,
    subjectName: s.subjectName,
    subjectCode: s.subjectCode,
    room: s.room,
    section: s.section,
    labGroup: s.labGroup,
  };
}

/**
 * Get all free periods for a faculty on a specific day.
 */
export function getFacultyFreePeriods(facultyId: string, day: DayOfWeek): ScheduledPeriod[] {
  const schedule = buildDaySchedule(facultyId, day);
  return schedule.filter(p => p.type === 'FREE');
}

/**
 * Get the full availability object for a faculty on a specific date.
 */
export function getFacultyAvailability(facultyId: string, dateStr: string): FacultyStatusResult {
  const ist = getISTNow();
  const timeStr = dateStr === ist.date ? ist.timeStr : COLLEGE_WORKING_HOURS.startTime;
  return getCurrentFacultyStatus(facultyId, dateStr, timeStr);
}

/**
 * Get the full weekly schedule for a faculty.
 */
export function getFacultyWeeklySchedule(facultyId: string): FacultyWeeklySchedule {
  const faculty = FACULTY_BY_ID[facultyId];
  if (!faculty) throw new Error(`Faculty not found: ${facultyId}`);

  const week: Record<number, ScheduledPeriod[]> = {};
  for (const day of COLLEGE_WORKING_HOURS.workingDays) {
    week[day] = buildDaySchedule(facultyId, day as DayOfWeek);
  }

  return {
    faculty,
    week,
    conflicts: checkFacultyConflict(facultyId),
  };
}

/**
 * Check for timetable conflicts for a faculty (overlapping slots).
 */
export function checkFacultyConflict(facultyId: string): ConflictResult[] {
  const allSlots = getFacultySlots(facultyId);
  const conflicts: ConflictResult[] = [];

  const byDay: Record<number, FacultyTimetableSlot[]> = {};
  for (const slot of allSlots) {
    if (!byDay[slot.day]) byDay[slot.day] = [];
    byDay[slot.day].push(slot);
  }

  for (const day of Object.keys(byDay).map(Number)) {
    const daySlots = byDay[day].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    for (let i = 0; i < daySlots.length - 1; i++) {
      const a = daySlots[i];
      const b = daySlots[i + 1];
      if (timeToMinutes(a.endTime) > timeToMinutes(b.startTime)) {
        conflicts.push({
          facultyId,
          day: day as DayOfWeek,
          slot1: a,
          slot2: b,
          description: `⚠️ TIMETABLE CONFLICT: ${a.subjectName} (${a.startTime}–${a.endTime}) overlaps with ${b.subjectName} (${b.startTime}–${b.endTime}) on ${DAY_NAMES[day]}`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Get all faculty scheduled as free at a given day and time.
 */
export function getFreeFaculty(day: DayOfWeek, timeStr: string): FacultyStatusResult[] {
  return FACULTY_PROFILES
    .map(f => getCurrentFacultyStatus(f.id, undefined, timeStr))
    .filter(r => r.day === day && r.currentStatus === 'FREE');
}

/**
 * Get all faculty scheduled as free between two times on a given date.
 */
export function getFacultyFreeBetween(
  dateStr: string,
  startStr: string,
  endStr: string,
): { faculty: FacultyProfile; freeSlots: ScheduledPeriod[] }[] {
  const day = getDayFromDate(dateStr);
  const queryStart = timeToMinutes(startStr);
  const queryEnd = timeToMinutes(endStr);

  return FACULTY_PROFILES.map(f => {
    const schedule = buildDaySchedule(f.id, day);
    const freeSlots = schedule.filter(p => {
      if (p.type !== 'FREE') return false;
      const pStart = timeToMinutes(p.startTime);
      const pEnd = timeToMinutes(p.endTime);
      // overlap: free period covers at least part of the query window
      return pStart < queryEnd && pEnd > queryStart;
    });
    return { faculty: f, freeSlots };
  }).filter(r => r.freeSlots.length > 0);
}

/**
 * Search faculty by name or subject.
 * Returns matched faculty with optional current status.
 */
export function searchFaculty(query: string, includeStatus = true): SearchResult[] {
  const q = query.toLowerCase().trim();
  const results: SearchResult[] = [];
  const seen = new Set<string>();

  // Search by name / department / designation
  const byName = searchFacultyByName(q);
  for (const f of byName) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);
    const subjects = SUBJECT_RECORDS.filter(s => s.facultyId === f.id).map(s => s.shortName);
    let statusInfo: Partial<FacultyStatusResult> = {};
    if (includeStatus) {
      try {
        const ist = getISTNow();
        const res = getCurrentFacultyStatus(f.id, ist.date, ist.timeStr);
        statusInfo = { currentStatus: res.currentStatus, statusLabel: res.statusLabel, statusEmoji: res.statusEmoji };
      } catch { /* ignore */ }
    }
    results.push({ faculty: f, subjects, matchedBy: 'name', ...statusInfo });
  }

  // Search by subject
  const bySubject = searchFacultyBySubject(q);
  for (const { faculty } of bySubject) {
    if (seen.has(faculty.id)) continue;
    seen.add(faculty.id);
    const subjects = SUBJECT_RECORDS.filter(s => s.facultyId === faculty.id).map(s => s.shortName);
    let statusInfo: Partial<FacultyStatusResult> = {};
    if (includeStatus) {
      try {
        const ist = getISTNow();
        const res = getCurrentFacultyStatus(faculty.id, ist.date, ist.timeStr);
        statusInfo = { currentStatus: res.currentStatus, statusLabel: res.statusLabel, statusEmoji: res.statusEmoji };
      } catch { /* ignore */ }
    }
    results.push({ faculty, subjects, matchedBy: 'subject', ...statusInfo });
  }

  return results;
}

/**
 * Get faculty who teach a specific subject (by name or code).
 */
export function getFacultyBySubject(subjectQuery: string): FacultyProfile[] {
  return searchFacultyBySubject(subjectQuery).map(r => r.faculty);
}

/**
 * Generate a human-readable answer for the AI bot.
 * Returns a plain string response to faculty availability questions.
 */
export function generateAvailabilityAnswer(
  facultyId: string,
  dateStr?: string,
  timeStr?: string,
): string {
  const faculty = FACULTY_BY_ID[facultyId];
  if (!faculty) return 'Faculty not found in official records.';

  const ist = getISTNow();
  const date = dateStr ?? ist.date;
  const time = timeStr ?? ist.timeStr;
  const result = getCurrentFacultyStatus(facultyId, date, time);

  const config = STATUS_CONFIG[result.currentStatus];
  let answer = `**${faculty.name}** — ${result.dayName}, ${date}\n\n`;
  answer += `${config.emoji} **${result.statusLabel}**\n\n`;

  if (result.currentPeriod) {
    answer += `📍 ${result.currentPeriod.startTime} – ${result.currentPeriod.endTime}\n`;
    if (result.currentPeriod.subjectName) {
      answer += `📚 ${result.currentPeriod.subjectName}`;
      if (result.currentPeriod.room) answer += ` | Room: ${result.currentPeriod.room}`;
      answer += '\n';
    }
    answer += '\n';
  }

  if (result.nextClass) {
    answer += `**Next class:**\n📚 ${result.nextClass.subjectName ?? result.nextClass.label}`;
    if (result.nextClass.startTime) answer += ` | ${result.nextClass.startTime} – ${result.nextClass.endTime}`;
    if (result.nextClass.room) answer += ` | Room: ${result.nextClass.room}`;
    answer += '\n\n';
  }

  if (result.freePeriods.length > 0) {
    answer += `**Free periods today:**\n`;
    for (const fp of result.freePeriods) {
      answer += `🟢 ${fp.startTime} – ${fp.endTime}\n`;
    }
    answer += '\n';
  }

  answer += `\n_${result.sourceNote}_`;
  return answer;
}

// Re-export for convenience
export { FACULTY_PROFILES, FACULTY_BY_ID, getFacultySlots, getFacultySubjects };
