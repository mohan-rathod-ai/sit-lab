// Server-validated application tools (function calling) for Buddy AI.
// All arguments validated with Zod; NO arbitrary SQL, shell commands, or unrestricted URLs.
// State-modifying actions (`create_task`, `create_reminder`) always return a pending confirmation card.
import { z } from 'zod';
import {
  SIT_POLICY_BASELINE,
  type CitationItem,
  type PendingToolAction,
} from './buddy-constants';
import { searchInstitutionalKnowledge, fetchOfficialWebsiteLive } from './knowledge-ingestion';
import { getSupabaseAdmin } from './supabase-admin';
import { SUBJECTS, type TimetableEntry } from './timetable-data';
import { getTodayClasses, getNextClass } from './time-utils';
import type { Task, Exam, Note, SyllabusModule, SubjectAttendanceTotal, CGPASemester } from './store';

export interface MinimizedStudentSnapshot {
  firstName?: string;
  department?: string;
  semester?: string;
  section?: string;
  group?: string;
  targetAttendance?: number;
  timetable?: TimetableEntry[];
  pendingTasks?: Task[];
  exams?: Exam[];
  pinnedNotes?: Note[];
  syllabusModules?: SyllabusModule[];
  attendanceTotals?: Record<string, SubjectAttendanceTotal>;
  cgpaSemesters?: CGPASemester[];
}

export const TOOL_NAMES = [
  'get_student_profile',
  'get_today_schedule',
  'get_next_class',
  'get_pending_tasks',
  'get_attendance_summary',
  'calculate_attendance',
  'get_exam_schedule',
  'calculate_cgpa',
  'search_college_knowledge',
  'search_official_website',
  'get_latest_announcements',
  'get_subject_syllabus',
  'search_question_papers',
  'analyze_repeated_questions',
  'generate_study_plan',
  'generate_quiz',
  'summarize_notes',
  'create_task',
  'create_reminder',
] as const;

export type BuddyToolName = (typeof TOOL_NAMES)[number];

const CalculateAttendanceSchema = z.object({
  attended: z.number().int().min(0).max(1000),
  total: z.number().int().min(1).max(1000),
  targetPercent: z.number().min(50).max(100).optional(),
});

const CalculateCgpaSchema = z.object({
  courses: z.array(
    z.object({
      name: z.string().max(80).optional(),
      credits: z.number().min(0.5).max(10),
      gradePoint: z.number().min(0).max(10),
    })
  ).min(1).max(20),
});

const CreateActionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subjectId: z.string().max(24).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dueTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  priority: z.enum(['high', 'medium', 'low']).optional(),
  description: z.string().max(300).optional(),
});

export interface ToolExecutionBundle {
  toolsUsed: BuddyToolName[];
  toolContextText: string;
  ragContextText: string;
  citations: CitationItem[];
  pendingActions: PendingToolAction[];
  hasOfficialEvidence: boolean;
  hasLiveEvidence: boolean;
  hasCachedEvidence: boolean;
  unableToVerify: boolean;
}

export function calculateAttendanceMetrics(
  attended: number,
  total: number,
  targetPercent: number = SIT_POLICY_BASELINE.mandatoryAttendancePercent
) {
  const safeAttended = Math.min(attended, total);
  const currentPercent = total > 0 ? Number(((safeAttended / total) * 100).toFixed(2)) : 0;
  const targetRatio = targetPercent / 100;

  let classesNeededForTarget = 0;
  if (currentPercent < targetPercent && targetRatio < 1) {
    classesNeededForTarget = Math.max(0, Math.ceil((targetRatio * total - safeAttended) / (1 - targetRatio)));
  }

  let safeSkips = 0;
  if (currentPercent >= targetPercent && targetRatio > 0) {
    safeSkips = Math.max(0, Math.floor(safeAttended / targetRatio - total));
  }

  const band =
    currentPercent >= SIT_POLICY_BASELINE.mandatoryAttendancePercent
      ? 'Eligible (>= 85% official SIT minimum)'
      : currentPercent >= SIT_POLICY_BASELINE.condonationMinPercent
      ? 'Condonation Band (75–84.9% — medical/emergency approval required)'
      : 'Shortage (< 75% — below condonation threshold)';

  return {
    attended: safeAttended,
    total,
    currentPercent,
    targetPercent,
    classesNeededForTarget,
    safeSkips,
    band,
  };
}

export function computeCgpaFromCourses(courses: Array<{ credits: number; gradePoint: number }>) {
  const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  const weighted = courses.reduce((sum, c) => sum + c.credits * c.gradePoint, 0);
  const sgpa = totalCredits > 0 ? Number((weighted / totalCredits).toFixed(2)) : 0;
  const percentage = Number((sgpa * SIT_POLICY_BASELINE.cgpaToPercentFactor).toFixed(2));
  return { totalCredits, sgpa, percentage };
}

/**
 * Extracts a simple "create task/reminder ..." proposal for confirmation card rendering.
 * Never mutates student data server-side without explicit user confirmation.
 */
function detectWriteActionProposal(query: string): PendingToolAction | null {
  const q = query.trim();
  const taskMatch = q.match(/(?:create|add|schedule|make)\s+(?:a\s+)?task(?:\s+to|\s*:)?\s+(.{3,90})/i);
  const remMatch = q.match(/(?:remind\s+me\s+to|set\s+(?:a\s+)?reminder(?:\s+to|\s+for|\s*:)?)\s+(.{3,90})/i);
  const rawMatch = taskMatch ?? remMatch;
  if (!rawMatch) return null;

  const isReminder = Boolean(remMatch && !taskMatch);
  const title = rawMatch[1]
    .replace(/\b(tomorrow|today|next week|by\s+\S+)\b/gi, '')
    .trim()
    .slice(0, 100);

  if (title.length < 3) return null;

  const date = new Date();
  if (/tomorrow/i.test(q)) {
    date.setDate(date.getDate() + 1);
  }
  const dueDate = date.toISOString().slice(0, 10);
  const parsed = CreateActionSchema.safeParse({
    title,
    dueDate: /(today|tomorrow)/i.test(q) ? dueDate : undefined,
    priority: /urgent|important|exam|high/i.test(q) ? 'high' : 'medium',
  });
  if (!parsed.success) return null;

  return {
    id: `act_${Date.now()}`,
    toolName: isReminder ? 'create_reminder' : 'create_task',
    summary: `${isReminder ? 'Add reminder' : 'Create task'}: "${parsed.data.title}"${parsed.data.dueDate ? ` (due ${parsed.data.dueDate})` : ''}`,
    payload: parsed.data,
    status: 'pending',
  };
}

/**
 * Executes the appropriate validated Buddy AI tools based on query intent + active mode.
 */
export async function executeBuddyTools(params: {
  query: string;
  mode: string;
  student: MinimizedStudentSnapshot;
  apiKey?: string;
}): Promise<ToolExecutionBundle> {
  const q = params.query.toLowerCase();
  const bundle: ToolExecutionBundle = {
    toolsUsed: [],
    toolContextText: '',
    ragContextText: '',
    citations: [],
    pendingActions: [],
    hasOfficialEvidence: false,
    hasLiveEvidence: false,
    hasCachedEvidence: false,
    unableToVerify: false,
  };

  const toolLines: string[] = [];
  const ragLines: string[] = [];

  // 1. Student profile snapshot (minimized PII)
  if (/profile|my sem|my branch|my section|about me/.test(q)) {
    bundle.toolsUsed.push('get_student_profile');
    toolLines.push(
      `[get_student_profile] ${params.student.firstName || 'Student'}, Dept: ${params.student.department || '—'}, Sem: ${params.student.semester || '—'}, Section: ${params.student.section || '—'}, Lab group: ${params.student.group || '—'}.`
    );
  }

  // 2. Today's schedule & next class
  if (Array.isArray(params.student.timetable) && params.student.timetable.length > 0) {
    if (/today|schedule|timetable|classes|study plan/.test(q) || params.mode === 'focus') {
      bundle.toolsUsed.push('get_today_schedule');
      const today = getTodayClasses(params.student.timetable);
      if (today.length > 0) {
        toolLines.push(
          `[get_today_schedule] ${today.slice(0, 8).map((c) => `${c.startTime}-${c.endTime} ${SUBJECTS[c.subjectId]?.shortName ?? c.subjectId} (${c.room || 'TBA'})`).join('; ')}`
        );
      } else {
        toolLines.push('[get_today_schedule] No classes scheduled today.');
      }
    }
    if (/next class|upcoming class|where is my class/.test(q)) {
      bundle.toolsUsed.push('get_next_class');
      const next = getNextClass(params.student.timetable);
      if (next) {
        toolLines.push(
          `[get_next_class] ${SUBJECTS[next.subjectId]?.name ?? next.subjectId} at ${next.startTime} in ${next.room || 'TBA'}.`
        );
      } else {
        toolLines.push('[get_next_class] No remaining classes scheduled today.');
      }
    }
  }

  // 3. Pending tasks
  if (/task|todo|assignment|deadline|pending|study plan/.test(q) || params.mode === 'focus') {
    bundle.toolsUsed.push('get_pending_tasks');
    const pending = (params.student.pendingTasks ?? []).filter((t) => t.status === 'pending').slice(0, 8);
    toolLines.push(
      pending.length > 0
        ? `[get_pending_tasks] ${pending.map((t) => `${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''} [${t.priority}]`).join('; ')}`
        : '[get_pending_tasks] Zero pending tasks.'
    );
  }

  // 4. Attendance summary + official 85% calculator
  if (/attend|bunk|skip|shortage|condon|85%|75%/.test(q) || params.mode === 'attendance') {
    const totals = params.student.attendanceTotals ?? {};
    const entries = Object.entries(totals);
    if (entries.length > 0) {
      bundle.toolsUsed.push('get_attendance_summary');
      const lines = entries.slice(0, 10).map(([code, val]) => {
        const m = calculateAttendanceMetrics(val.present, val.total, SIT_POLICY_BASELINE.mandatoryAttendancePercent);
        return `${code}: ${m.attended}/${m.total} (${m.currentPercent}%) — ${m.currentPercent >= 85 ? `can skip ${m.safeSkips}` : `need ${m.classesNeededForTarget} consecutive for 85%`} [${m.band}]`;
      });
      toolLines.push(`[get_attendance_summary]\n${lines.join('\n')}`);
    }

    const ratioMatch = q.match(/(\d{1,3})\s*(?:\/|out of)\s*(\d{1,3})/);
    if (ratioMatch) {
      const parsed = CalculateAttendanceSchema.safeParse({
        attended: Number(ratioMatch[1]),
        total: Number(ratioMatch[2]),
        targetPercent: SIT_POLICY_BASELINE.mandatoryAttendancePercent,
      });
      if (parsed.success) {
        bundle.toolsUsed.push('calculate_attendance');
        const m = calculateAttendanceMetrics(parsed.data.attended, parsed.data.total, parsed.data.targetPercent);
        toolLines.push(
          `[calculate_attendance] ${m.attended}/${m.total} = ${m.currentPercent}% | Status: ${m.band} | Need for 85%: ${m.classesNeededForTarget} classes | Safe skips while >=85%: ${m.safeSkips}`
        );
      }
    }
  }

  // 5. Exam schedule
  if (/exam|test|cie|see|revision|prepare|study plan/.test(q) || params.mode === 'exam') {
    bundle.toolsUsed.push('get_exam_schedule');
    const upcoming = (params.student.exams ?? [])
      .filter((e) => new Date(e.date) >= new Date(Date.now() - 86_400_000))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 6);
    toolLines.push(
      upcoming.length > 0
        ? `[get_exam_schedule] ${upcoming.map((e) => `${e.title} (${e.subjectId}) on ${e.date}${e.room ? ` @ ${e.room}` : ''}, prep ${e.preparationPercent}%`).join('; ')}`
        : '[get_exam_schedule] No upcoming exams recorded in the student workspace.'
    );
  }

  // 6. CGPA calculation
  if (/cgpa|sgpa|gpa|percentage|grade point/.test(q)) {
    const semesters = params.student.cgpaSemesters ?? [];
    const allCourses = semesters.flatMap((s) => s.courses ?? []);
    if (allCourses.length > 0) {
      const parsed = CalculateCgpaSchema.safeParse({ courses: allCourses.slice(0, 20) });
      if (parsed.success) {
        bundle.toolsUsed.push('calculate_cgpa');
        const res = computeCgpaFromCourses(parsed.data.courses);
        toolLines.push(
          `[calculate_cgpa] Recorded courses (${parsed.data.courses.length}): Total credits ${res.totalCredits}, CGPA ${res.sgpa}/10, SIT conversion (CGPA×10) = ${res.percentage}%.`
        );
      }
    }
  }

  // 7. Syllabus & Question papers & repeated-question analysis
  if (/syllabus|module|unit/.test(q) && (params.student.syllabusModules?.length ?? 0) > 0) {
    bundle.toolsUsed.push('get_subject_syllabus');
    const mods = (params.student.syllabusModules ?? []).slice(0, 12);
    toolLines.push(
      `[get_subject_syllabus] ${mods.map((m) => `${m.subjectId} M${m.moduleNumber}: ${m.title} (${m.completed ? 'Done' : 'Pending'})`).join('; ')}`
    );
  }

  if (/question paper|pyq|past paper|previous paper|repeated/.test(q) || params.mode === 'exam') {
    bundle.toolsUsed.push('search_question_papers');
    const adminDb = getSupabaseAdmin();
    if (adminDb) {
      try {
        const keyword = params.query.replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).find((w) => w.length >= 3) || '';
        let qpQuery = adminDb
          .from('question_papers')
          .select('subject_name, subject_code, title, exam_year, exam_month, semester')
          .limit(8);
        if (keyword && !/question|paper|repeated|previous|past|exam|prep/.test(keyword.toLowerCase())) {
          qpQuery = qpQuery.or(`subject_name.ilike.%${keyword}%,title.ilike.%${keyword}%,subject_code.ilike.%${keyword}%`);
        }
        const { data: papers } = await qpQuery;
        if (papers && papers.length > 0) {
          toolLines.push(
            `[search_question_papers] ${papers
              .map((p) => `${p.subject_name || p.title || 'Paper'}${p.subject_code ? ` (${p.subject_code})` : ''} — ${p.exam_month || ''} ${p.exam_year || ''}`)
              .join('; ')}`
          );
          if (/repeated|pattern|important topic/.test(q)) {
            bundle.toolsUsed.push('analyze_repeated_questions');
            toolLines.push(
              '[analyze_repeated_questions] Analyze strictly based on retrieved paper metadata above unless full question text is attached or pasted.'
            );
          }
        } else {
          toolLines.push('[search_question_papers] No matching question papers found in Supabase question_papers table.');
        }
      } catch {
        toolLines.push('[search_question_papers] Question papers database query unavailable right now.');
      }
    } else {
      toolLines.push('[search_question_papers] Supabase question_papers archive is not configured yet.');
    }
  }

  // 8. Notes summarization
  if (/note|summarize|explain my notes/.test(q) && (params.student.pinnedNotes?.length ?? 0) > 0) {
    bundle.toolsUsed.push('summarize_notes');
    const notes = (params.student.pinnedNotes ?? []).slice(0, 4);
    toolLines.push(
      `[summarize_notes]\n${notes.map((n) => `• ${n.title}: ${n.content.slice(0, 350)}`).join('\n')}`
    );
  }

  // 9. Study plan / quiz intent tags
  if (/study plan|schedule my study/.test(q)) bundle.toolsUsed.push('generate_study_plan');
  if (/quiz|mcq|test me|practice questions/.test(q)) bundle.toolsUsed.push('generate_quiz');

  // 10. Institutional RAG knowledge search (Supabase pgvector)
  const needsInstitutionalKnowledge =
    params.mode === 'campus' ||
    /sit|rule|regulat|cie|see|backlog|year.?back|credit|attendance|condon|cgpa|exam|fee|deadline|calendar|iqac|contact|batch|scholarship|circular|notice|placement/.test(q);

  if (needsInstitutionalKnowledge) {
    bundle.toolsUsed.push('search_college_knowledge');
    const rag = await searchInstitutionalKnowledge({
      query: params.query,
      limit: 5,
      apiKey: params.apiKey,
    });
    if (rag.results.length > 0) {
      bundle.hasOfficialEvidence = true;
      bundle.citations.push(...rag.citations);
      ragLines.push(
        rag.results
          .map(
            (r, i) =>
              `[Source ${i + 1}] ${r.title} (${r.url})${r.batch ? ` | Batch: ${r.batch}` : ''}${r.sectionNumber ? ` | Sec ${r.sectionNumber}` : ''}${r.pageNumber ? ` | Page ${r.pageNumber}` : ''}\n${r.content.slice(0, 700)}`
          )
          .join('\n\n')
      );
    }
  }

  // 11. Latest announcements from Supabase
  const needsFreshUpdates = /latest|update|notice|circular|holiday|event|news|today.*sit|recent|announcement/.test(q);
  if (needsFreshUpdates) {
    const adminDb = getSupabaseAdmin();
    if (adminDb) {
      bundle.toolsUsed.push('get_latest_announcements');
      try {
        const { data: anns } = await adminDb
          .from('campus_announcements')
          .select('title, summary, source_url, published_date, fetched_at')
          .eq('approval_status', 'approved')
          .order('fetched_at', { ascending: false })
          .limit(5);
        if (anns && anns.length > 0) {
          bundle.hasCachedEvidence = true;
          ragLines.push(
            `[Approved Cached Announcements]\n` +
              anns.map((a) => `• ${a.title} (${a.source_url}, checked ${a.fetched_at}): ${a.summary}`).join('\n')
          );
          anns.slice(0, 3).forEach((a, idx) => {
            bundle.citations.push({
              id: `ann_${idx}`,
              title: a.title,
              url: a.source_url,
              publishedDate: a.published_date,
              lastCheckedAt: a.fetched_at,
              verificationStatus: 'cached',
              excerpt: a.summary.slice(0, 180),
            });
          });
        }
      } catch {
        // Table not yet created or unconfigured
      }
    }

    // Live SSRF-safe sit.ac.in fetch for genuinely fresh checks
    bundle.toolsUsed.push('search_official_website');
    const live = await fetchOfficialWebsiteLive(params.query);
    if (live.ok) {
      bundle.hasLiveEvidence = true;
      bundle.citations.push(...live.citations);
      ragLines.push(
        live.snippets
          .map((s) => `[LIVE sit.ac.in @ ${live.checkedAt}] ${s.title} (${s.url})\n${s.excerpt}`)
          .join('\n\n')
      );
    }
  }

  // Flag honest "Unable to Verify" when user specifically asks about official rules/dates and neither RAG nor live returned evidence
  const isStrictOfficialQuestion =
    /exact.*deadline|last date|fee deadline|exam date|holiday|result date|year.?back|backlog rule|202[4-7].*regulation|official circular/.test(q);
  if (isStrictOfficialQuestion && !bundle.hasOfficialEvidence && !bundle.hasLiveEvidence && !bundle.hasCachedEvidence) {
    bundle.unableToVerify = true;
  }

  // 12. Confirmation-gated write tool proposals
  const action = detectWriteActionProposal(params.query);
  if (action) {
    bundle.toolsUsed.push(action.toolName);
    bundle.pendingActions.push(action);
  }

  bundle.toolContextText = toolLines.join('\n');
  bundle.ragContextText = ragLines.join('\n\n');
  bundle.toolsUsed = Array.from(new Set(bundle.toolsUsed));
  return bundle;
}
