// Pure deterministic academic intelligence helpers reused by both server tools and client UI.
// Zero fabrication: missing credits, grades, dates, or classes are reported explicitly.
import { SIT_POLICY_BASELINE } from './buddy-constants';
import { SUBJECTS, type SubjectCode, type TimetableEntry } from './timetable-data';
import { timeToMinutes, minutesToTime } from './time-utils';
import type { Task, CustomSubject, CGPACourse, CGPASemester, SubjectAttendanceTotal } from './store';

// ── Allowlisted Application Routes (zero arbitrary AI-generated URLs or javascript:) ──
export const ALLOWED_NAV_ROUTES = {
  open_dashboard: { path: '/home', label: 'Dashboard' },
  open_timetable: { path: '/schedule', label: 'Timetable' },
  open_attendance: { path: '/attendance', label: 'Attendance Tracker' },
  open_cgpa_calculator: { path: '/cgpa', label: 'CGPA Calculator' },
  open_tasks: { path: '/tasks', label: 'Tasks & Deadlines' },
  open_question_papers: { path: '/question-papers', label: 'Question Papers' },
  open_academic_library: { path: '/library', label: 'Academic Library' },
  open_subject_notes: { path: '/notes', label: 'Notes' },
  open_profile: { path: '/profile', label: 'Profile' },
  open_settings: { path: '/profile/permissions', label: 'Buddy AI Permissions' },
  open_focus_mode: { path: '/focus', label: 'Focus Mode' },
} as const;

export type NavigationToolName = keyof typeof ALLOWED_NAV_ROUTES;

export function buildSafeInternalRoute(
  toolName: NavigationToolName,
  queryParams?: Record<string, string | undefined>
): string {
  const entry = Object.prototype.hasOwnProperty.call(ALLOWED_NAV_ROUTES, toolName)
    ? ALLOWED_NAV_ROUTES[toolName]
    : undefined;
  if (!entry) return '/home';
  const base = entry.path;
  if (!queryParams) return base;
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(queryParams)) {
    if (!value) continue;
    // Allowlist safe query parameter keys & sanitize values strictly
    if (!['subject', 'folder', 'category', 'tab', 'q', 'paper', 'fileId'].includes(key)) continue;
    const cleaned = value.trim().slice(0, 80);
    if (!cleaned || /^javascript:/i.test(cleaned) || cleaned.includes('..')) continue;
    sp.set(key, cleaned);
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

// ── Subject Alias Resolver ──
const SUBJECT_ALIASES: Array<{ code: string; fullName: string; aliases: string[] }> = [
  { code: 'OS', fullName: 'Operating Systems', aliases: ['os', 'operating system', 'operating systems', 'p3ci3'] },
  { code: 'DS', fullName: 'Data Structures and Applications', aliases: ['ds', 'dsa', 'data structure', 'data structures', 'data structures and algorithms', 'data structures and applications'] },
  { code: 'COA', fullName: 'Computer Organization and Architecture', aliases: ['coa', 'computer organization', 'computer architecture', 'computer organization and architecture', 'p3cii1'] },
  { code: 'Java', fullName: 'Object Oriented Programming with Java', aliases: ['java', 'oop', 'oops', 'oopj', 'object oriented programming', 'p3ci1'] },
  { code: 'SP', fullName: 'Statistics and Probability', aliases: ['sp', 'stat', 'stats', 'statistics', 'probability', 'statistics and probability', 'p3mat1'] },
  { code: 'USP', fullName: 'Unix System Programming', aliases: ['usp', 'unix', 'linux', 'unix system programming', 'shell programming'] },
  { code: 'DipMAT', fullName: 'Diploma Mathematics', aliases: ['dipmat', 'maths', 'math', 'mathematics', 'diploma math'] },
  { code: 'DSLab', fullName: 'Data Structures Lab', aliases: ['ds lab', 'dsa lab', 'dslab', 'data structures lab'] },
  { code: 'JavaLab', fullName: 'Java Lab', aliases: ['java lab', 'javalab', 'oop lab'] },
  { code: 'COALab', fullName: 'COA Lab', aliases: ['coa lab', 'coalab'] },
  { code: 'USPLab', fullName: 'USP Lab', aliases: ['usp lab', 'usplab', 'unix lab'] },
  { code: 'CppLab', fullName: 'C++ Lab', aliases: ['cpp lab', 'cpplab', 'c++ lab', 'c++'] },
];

export interface ResolvedSubject {
  id: string;
  name: string;
  shortName: string;
  isLab: boolean;
}

export function resolveSubjectAlias(
  input: string,
  customSubjects?: CustomSubject[]
): ResolvedSubject | null {
  const norm = input.trim().toLowerCase();
  if (!norm) return null;

  // Prefer lab match when user explicitly mentions "lab"
  const wantsLab = /\blab\b/.test(norm);

  // Check custom subjects first
  if (Array.isArray(customSubjects)) {
    for (const c of customSubjects) {
      if (
        c.id.toLowerCase() === norm ||
        c.shortName.toLowerCase() === norm ||
        c.name.toLowerCase() === norm ||
        (c.code && c.code.toLowerCase() === norm)
      ) {
        return { id: c.id, name: c.name, shortName: c.shortName, isLab: c.type === 'lab' };
      }
    }
  }

  // Exact code match against SUBJECTS
  for (const [code, meta] of Object.entries(SUBJECTS)) {
    if (code.toLowerCase() === norm || meta.shortName.toLowerCase() === norm) {
      return {
        id: code,
        name: meta.name,
        shortName: meta.shortName,
        isLab: /lab/i.test(code),
      };
    }
  }

  // Exact alias match (lab-aware)
  const orderedAliases = [...SUBJECT_ALIASES].sort((a, b) => {
    const aLab = /lab/i.test(a.code) ? 1 : 0;
    const bLab = /lab/i.test(b.code) ? 1 : 0;
    return wantsLab ? bLab - aLab : aLab - bLab;
  });

  for (const entry of orderedAliases) {
    if (entry.aliases.some((alias) => norm === alias)) {
      const meta = SUBJECTS[entry.code as SubjectCode];
      return {
        id: entry.code,
        name: meta?.name ?? entry.fullName,
        shortName: meta?.shortName ?? entry.code,
        isLab: /lab/i.test(entry.code),
      };
    }
  }

  // Word-boundary substring match inside natural language sentences
  for (const entry of orderedAliases) {
    for (const alias of entry.aliases) {
      if (alias.length < 2) continue;
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
      if (re.test(norm)) {
        const meta = SUBJECTS[entry.code as SubjectCode];
        return {
          id: entry.code,
          name: meta?.name ?? entry.fullName,
          shortName: meta?.shortName ?? entry.code,
          isLab: /lab/i.test(entry.code),
        };
      }
    }
  }

  return null;
}

export function extractMentionedSubjectCode(text: string, customSubjects?: CustomSubject[]): ResolvedSubject | null {
  return resolveSubjectAlias(text, customSubjects);
}

// ── Natural-Language Date & Time Parser ──
const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0,
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
};

export interface ParsedDateTime {
  date?: string; // YYYY-MM-DD
  time?: string; // HH:MM (24h)
  period?: 'morning' | 'afternoon' | 'evening' | 'night';
  ambiguous: boolean;
  ambiguityReason?: string;
}

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseNaturalDateTime(input: string, referenceDate = new Date()): ParsedDateTime {
  const q = input.toLowerCase();
  const ref = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  let date: string | undefined;
  let time: string | undefined;
  let period: ParsedDateTime['period'];
  let ambiguous = false;
  let ambiguityReason: string | undefined;

  // Explicit YYYY-MM-DD
  const isoMatch = q.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    date = isoMatch[1];
  } else if (/\bday after tomorrow\b/.test(q)) {
    const d = new Date(ref);
    d.setDate(d.getDate() + 2);
    date = formatLocalDate(d);
  } else if (/\btomorrow\b|\bnaale\b|\bನಾಳೆ\b|\bकल\b/.test(q)) {
    const d = new Date(ref);
    d.setDate(d.getDate() + 1);
    date = formatLocalDate(d);
  } else if (/\btoday\b|\btonight\b|\bevatthu\b|\bಇಂದು\b|\bआज\b/.test(q)) {
    date = formatLocalDate(ref);
  } else if (/\byesterday\b/.test(q)) {
    const d = new Date(ref);
    d.setDate(d.getDate() - 1);
    date = formatLocalDate(d);
  } else if (/\bnext week\b/.test(q)) {
    const d = new Date(ref);
    d.setDate(d.getDate() + 7);
    date = formatLocalDate(d);
    ambiguous = true;
    ambiguityReason = '"next week" is broad — defaulted to 7 days from today.';
  } else if (/\bsoon\b|\blater\b|\bsometime\b|\bnext month\b/.test(q)) {
    ambiguous = true;
    ambiguityReason = 'Date is vague — please specify an exact day or date.';
  } else {
    // Weekday match
    for (const [label, targetDow] of Object.entries(WEEKDAYS)) {
      const re = new RegExp(`\\b(?:on\\s+|by\\s+|next\\s+|this\\s+)?${label}\\b`, 'i');
      if (re.test(q)) {
        const currentDow = ref.getDay();
        let diff = (targetDow - currentDow + 7) % 7;
        if (diff === 0 || new RegExp(`\\bnext\\s+${label}\\b`, 'i').test(q)) {
          diff = diff === 0 ? 7 : diff;
        }
        const d = new Date(ref);
        d.setDate(d.getDate() + diff);
        date = formatLocalDate(d);
        break;
      }
    }
  }

  // Time periods
  if (/\bmorning\b/.test(q)) period = 'morning';
  else if (/\bafternoon\b/.test(q)) period = 'afternoon';
  else if (/\bevening\b/.test(q)) period = 'evening';
  else if (/\bnight\b|\btonight\b/.test(q)) period = 'night';

  // Explicit time: "at 6 PM", "6:30 pm", "18:00"
  const time12 = q.match(/\b(?:at\s+|by\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  const time24 = q.match(/\b(?:at\s+|by\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (time12) {
    let hour = Number(time12[1]);
    const minute = Number(time12[2] || '0');
    const ap = time12[3].toLowerCase();
    if (hour >= 1 && hour <= 12 && minute >= 0 && minute <= 59) {
      if (ap === 'pm' && hour < 12) hour += 12;
      if (ap === 'am' && hour === 12) hour = 0;
      time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
  } else if (time24) {
    time = `${String(Number(time24[1])).padStart(2, '0')}:${time24[2]}`;
  }

  return { date, time, period, ambiguous, ambiguityReason };
}

// ── Idempotency Keys ──
export function buildTaskIdempotencyKey(title: string, subjectId?: string, dueDate?: string): string {
  const normTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return `${normTitle}|${(subjectId || '').toLowerCase()}|${dueDate || ''}`;
}

export function findDuplicateTask(
  tasks: Task[],
  candidate: { title: string; subjectId?: string; dueDate?: string }
): Task | null {
  const key = buildTaskIdempotencyKey(candidate.title, candidate.subjectId, candidate.dueDate);
  return (
    tasks.find(
      (t) =>
        t.status === 'pending' &&
        buildTaskIdempotencyKey(t.title, t.subjectId, t.dueDate) === key
    ) ?? null
  );
}

export function findMatchingTasks(tasks: Task[], query: string, statusFilter?: 'pending' | 'completed' | 'all'): Task[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !new Set(['my', 'the', 'to', 'task', 'tasks', 'assignment', 'complete', 'done', 'mark', 'finish', 'move', 'delete', 'remove', 'reopen', 'update', 'show']).has(w));

  const pool = tasks.filter((t) => {
    if (!statusFilter || statusFilter === 'all') return true;
    return t.status === statusFilter;
  });

  if (tokens.length === 0) return [];

  return pool
    .map((t) => {
      const hay = `${t.title} ${t.subjectId || ''} ${t.description || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) score += tok.length >= 4 ? 3 : 2;
      }
      if (score > 0 && /\bassignment\b/i.test(query) && /\bassignment\b/i.test(hay)) score += 1;
      if (score > 0 && /\blab\b/i.test(query) && /\blab\b/i.test(hay)) score += 1;
      return { task: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.task);
}

// ── Deterministic Attendance Calculations ──
export interface AttendanceMetrics {
  attended: number;
  total: number;
  currentPercent: number;
  targetPercent: number;
  classesNeededForTarget: number;
  safeSkips: number;
  officialBand: string;
  isBelowOfficialMinimum: boolean;
  isBelowPersonalTarget: boolean;
}

export function computeAttendanceMetrics(
  attended: number,
  total: number,
  targetPercent: number = SIT_POLICY_BASELINE.mandatoryAttendancePercent
): AttendanceMetrics {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeAttended = Math.max(0, Math.min(safeTotal, Math.floor(attended)));
  const safeTarget = Math.min(100, Math.max(1, targetPercent));
  const currentPercent = safeTotal > 0 ? Number(((safeAttended / safeTotal) * 100).toFixed(2)) : 0;
  const targetRatio = safeTarget / 100;

  let classesNeededForTarget = 0;
  if (currentPercent < safeTarget && targetRatio < 1) {
    classesNeededForTarget = Math.max(0, Math.ceil((targetRatio * safeTotal - safeAttended) / (1 - targetRatio)));
  }

  let safeSkips = 0;
  if (currentPercent >= safeTarget && targetRatio > 0) {
    safeSkips = Math.max(0, Math.floor(safeAttended / targetRatio - safeTotal));
  }

  const officialBand =
    safeTotal === 0
      ? 'No classes recorded'
      : currentPercent >= SIT_POLICY_BASELINE.mandatoryAttendancePercent
        ? 'Eligible (>= 85% SIT minimum)'
        : currentPercent >= SIT_POLICY_BASELINE.condonationMinPercent
          ? 'Condonation Band (75–84.9% — medical/emergency approval required)'
          : 'Shortage (< 75% — below condonation threshold)';

  return {
    attended: safeAttended,
    total: safeTotal,
    currentPercent,
    targetPercent: safeTarget,
    classesNeededForTarget,
    safeSkips,
    officialBand,
    isBelowOfficialMinimum: safeTotal > 0 && currentPercent < SIT_POLICY_BASELINE.mandatoryAttendancePercent,
    isBelowPersonalTarget: safeTotal > 0 && currentPercent < safeTarget,
  };
}

export function predictAttendanceAfter(
  attended: number,
  total: number,
  deltaPresent: number,
  deltaAbsent: number,
  targetPercent: number = SIT_POLICY_BASELINE.mandatoryAttendancePercent
): AttendanceMetrics {
  const nextPresent = Math.max(0, attended + Math.max(0, deltaPresent));
  const nextTotal = Math.max(nextPresent, total + Math.max(0, deltaPresent) + Math.max(0, deltaAbsent));
  return computeAttendanceMetrics(nextPresent, nextTotal, targetPercent);
}

export function summarizeAllAttendance(
  totals: Record<string, SubjectAttendanceTotal>,
  personalTarget = 85
): {
  overall: AttendanceMetrics;
  subjects: Array<{ subjectId: string; name: string; metrics: AttendanceMetrics }>;
  shortages: Array<{ subjectId: string; name: string; metrics: AttendanceMetrics }>;
} {
  let sumPresent = 0;
  let sumTotal = 0;
  const subjects: Array<{ subjectId: string; name: string; metrics: AttendanceMetrics }> = [];

  for (const [subjectId, val] of Object.entries(totals || {})) {
    const m = computeAttendanceMetrics(val.present, val.total, personalTarget);
    sumPresent += m.attended;
    sumTotal += m.total;
    subjects.push({
      subjectId,
      name: SUBJECTS[subjectId as SubjectCode]?.name ?? subjectId,
      metrics: m,
    });
  }

  subjects.sort((a, b) => a.metrics.currentPercent - b.metrics.currentPercent);
  const shortages = subjects.filter((s) => s.metrics.isBelowOfficialMinimum || s.metrics.isBelowPersonalTarget);

  return {
    overall: computeAttendanceMetrics(sumPresent, sumTotal, personalTarget),
    subjects,
    shortages,
  };
}

// ── Deterministic CGPA / SGPA Intelligence ──
export function letterGradeToPoint(grade: string): number | null {
  const clean = grade.trim().toUpperCase();
  const match = SIT_POLICY_BASELINE.gradePoints.find((g) => g.grade.toUpperCase() === clean);
  if (match) return match.point;
  if (clean === 'S') return 10;
  if (clean === 'D') return 5;
  if (clean === 'E') return 4;
  return null;
}

export function computeSgpa(courses: Array<{ credits: number; gradePoint: number }>): {
  totalCredits: number;
  weightedPoints: number;
  sgpa: number;
  percentage: number;
} {
  const valid = courses.filter(
    (c) => Number.isFinite(c.credits) && c.credits > 0 && Number.isFinite(c.gradePoint) && c.gradePoint >= 0 && c.gradePoint <= 10
  );
  const totalCredits = Number(valid.reduce((s, c) => s + c.credits, 0).toFixed(2));
  const weightedPoints = Number(valid.reduce((s, c) => s + c.credits * c.gradePoint, 0).toFixed(2));
  const sgpa = totalCredits > 0 ? Number((weightedPoints / totalCredits).toFixed(2)) : 0;
  const percentage = Number((sgpa * SIT_POLICY_BASELINE.cgpaToPercentFactor).toFixed(2));
  return { totalCredits, weightedPoints, sgpa, percentage };
}

export function computeCumulativeCgpa(semesters: CGPASemester[]): {
  cgpa: number;
  percentage: number;
  totalCredits: number;
  weightedPoints: number;
  semesterResults: Array<{ id: string; label: string; sgpa: number; credits: number; courses: CGPACourse[] }>;
} {
  const semesterResults = (semesters || []).map((sem) => {
    const res = computeSgpa(sem.courses || []);
    return {
      id: sem.id,
      label: sem.label,
      sgpa: res.sgpa,
      credits: res.totalCredits,
      courses: sem.courses || [],
    };
  });
  const allCourses = (semesters || []).flatMap((s) => s.courses || []);
  const overall = computeSgpa(allCourses);
  return {
    cgpa: overall.sgpa,
    percentage: overall.percentage,
    totalCredits: overall.totalCredits,
    weightedPoints: overall.weightedPoints,
    semesterResults,
  };
}

export function computeRequiredSgpa(params: {
  currentCgpa: number;
  completedCredits: number;
  targetCgpa: number;
  upcomingCredits: number;
}): {
  requiredSgpa: number;
  achievable: boolean;
  explanation: string;
} {
  const { currentCgpa, completedCredits, targetCgpa, upcomingCredits } = params;
  if (upcomingCredits <= 0) {
    return {
      requiredSgpa: 0,
      achievable: false,
      explanation: 'Upcoming credits must be greater than 0 to compute required SGPA.',
    };
  }
  const totalCredits = completedCredits + upcomingCredits;
  const needed = (targetCgpa * totalCredits - currentCgpa * completedCredits) / upcomingCredits;
  const rounded = Number(needed.toFixed(2));
  const achievable = rounded <= 10 && rounded >= 0;
  const explanation =
    rounded > 10
      ? `Reaching ${targetCgpa} CGPA in ${upcomingCredits} credits alone requires ${rounded} SGPA (above the 10.0 maximum). Consider spreading the improvement across multiple semesters.`
      : rounded <= 0
        ? `You can already reach ${targetCgpa} CGPA even with 0.0 SGPA (check your target and credits).`
        : `You need an SGPA of ${rounded}/10 across the next ${upcomingCredits} credits to reach ${targetCgpa} CGPA.`;
  return { requiredSgpa: rounded, achievable, explanation };
}

export function simulateGradeChange(params: {
  semesters: CGPASemester[];
  subjectNameOrCode: string;
  newGradePoint: number;
}): {
  found: boolean;
  beforeCgpa: number;
  afterCgpa: number;
  delta: number;
  matchedCourse?: string;
} {
  const before = computeCumulativeCgpa(params.semesters);
  const query = params.subjectNameOrCode.trim().toLowerCase();
  let matchedCourse: string | undefined;
  let found = false;

  const updated = params.semesters.map((sem) => ({
    ...sem,
    courses: (sem.courses || []).map((course) => {
      if (!found && course.name.toLowerCase().includes(query)) {
        found = true;
        matchedCourse = course.name;
        return { ...course, gradePoint: Math.max(0, Math.min(10, params.newGradePoint)) };
      }
      return course;
    }),
  }));

  if (!found) {
    return { found: false, beforeCgpa: before.cgpa, afterCgpa: before.cgpa, delta: 0 };
  }
  const after = computeCumulativeCgpa(updated);
  return {
    found: true,
    beforeCgpa: before.cgpa,
    afterCgpa: after.cgpa,
    delta: Number((after.cgpa - before.cgpa).toFixed(2)),
    matchedCourse,
  };
}

// ── Timetable & Free-Slot Intelligence ──
export interface FreeTimeSlot {
  day: number;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export function findFreeTimeSlots(
  timetable: TimetableEntry[],
  day: number,
  windowStart = '08:00',
  windowEnd = '20:00',
  minGapMinutes = 30
): FreeTimeSlot[] {
  const dayClasses = (timetable || [])
    .filter((c) => c.day === day && c.active)
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const startMin = timeToMinutes(windowStart);
  const endMin = timeToMinutes(windowEnd);
  const slots: FreeTimeSlot[] = [];
  let cursor = startMin;

  for (const cls of dayClasses) {
    const clsStart = timeToMinutes(cls.startTime);
    const clsEnd = timeToMinutes(cls.endTime);
    if (clsStart > cursor && clsStart - cursor >= minGapMinutes) {
      slots.push({
        day,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(Math.min(clsStart, endMin)),
        durationMinutes: Math.min(clsStart, endMin) - cursor,
      });
    }
    cursor = Math.max(cursor, clsEnd);
  }

  if (endMin > cursor && endMin - cursor >= minGapMinutes) {
    slots.push({
      day,
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(endMin),
      durationMinutes: endMin - cursor,
    });
  }
  return slots;
}

export function isFreeAtTime(timetable: TimetableEntry[], day: number, timeHHMM: string): {
  free: boolean;
  conflictingClass?: TimetableEntry;
} {
  const target = timeToMinutes(timeHHMM);
  const conflict = (timetable || []).find(
    (c) =>
      c.day === day &&
      c.active &&
      timeToMinutes(c.startTime) <= target &&
      target < timeToMinutes(c.endTime)
  );
  return conflict ? { free: false, conflictingClass: conflict } : { free: true };
}
