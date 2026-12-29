// Server-validated agentic tool execution layer for Buddy AI (SIT Lab by Team Gorkodi).
// All arguments validated with Zod; NO arbitrary SQL, shell commands, or unrestricted URLs.
// Derives student context solely from the authorized session payload; never trusts model-chosen user IDs.
// Enforces student permission settings independently of the AI model.
import {
  SIT_POLICY_BASELINE,
  type CitationItem,
  type PendingToolAction,
} from './buddy-constants';
import { searchInstitutionalKnowledge, fetchOfficialWebsiteLive } from './knowledge-ingestion';
import { getSupabaseAdmin } from './supabase-admin';
import { buildSafeDriveViewUrl, getCategoryLabel } from './library-types';
import { SUBJECTS, type SubjectCode, type TimetableEntry } from './timetable-data';
import { getTodayClasses, getNextClass } from './time-utils';
import {
  buildSafeInternalRoute,
  buildTaskIdempotencyKey,
  computeAttendanceMetrics,
  computeCumulativeCgpa,
  computeRequiredSgpa,
  computeSgpa,
  extractMentionedSubjectCode,
  findDuplicateTask,
  findFreeTimeSlots,
  findMatchingTasks,
  isFreeAtTime,
  letterGradeToPoint,
  parseNaturalDateTime,
  predictAttendanceAfter,
  resolveSubjectAlias,
  simulateGradeChange,
  summarizeAllAttendance,
  type NavigationToolName,
} from './buddy-agent-engine';
import {
  BUDDY_TOOL_REGISTRY,
  getToolSpec,
  type BuddyProposedAction,
  type BuddyStructuredCard,
} from './buddy-agent-registry';
import {
  DEFAULT_BUDDY_PERMISSIONS,
  canReadDomain,
  evaluateWritePermission,
  type BuddyPermissionDomain,
  type BuddyPermissionsMap,
} from './buddy-permissions';
import type {
  Task,
  Exam,
  Note,
  SyllabusModule,
  SubjectAttendanceTotal,
  CGPASemester,
  AttendanceRecord,
  CustomSubject,
} from './store';

export interface MinimizedStudentSnapshot {
  firstName?: string;
  department?: string;
  semester?: string;
  section?: string;
  group?: string;
  admissionBatch?: string;
  targetAttendance?: number;
  lowAttendanceAlertThreshold?: number;
  focusDurationMinutes?: number;
  theme?: string;
  notificationsEnabled?: boolean;
  classReminderMinutes?: number;
  timetable?: TimetableEntry[];
  pendingTasks?: Task[];
  allTasks?: Task[];
  exams?: Exam[];
  pinnedNotes?: Note[];
  notes?: Note[];
  syllabusModules?: SyllabusModule[];
  attendanceTotals?: Record<string, SubjectAttendanceTotal>;
  attendanceRecords?: AttendanceRecord[];
  cgpaSemesters?: CGPASemester[];
  customSubjects?: CustomSubject[];
  studySessionCount?: number;
  lastSubjectId?: string;
}

export const TOOL_NAMES = BUDDY_TOOL_REGISTRY.map((t) => t.name) as readonly string[];
export type BuddyToolName = string;

export interface ToolExecutionBundle {
  toolsUsed: string[];
  toolContextText: string;
  ragContextText: string;
  citations: CitationItem[];
  pendingActions: PendingToolAction[];
  proposedActions: BuddyProposedAction[];
  structuredCards: BuddyStructuredCard[];
  hasOfficialEvidence: boolean;
  hasLiveEvidence: boolean;
  hasCachedEvidence: boolean;
  unableToVerify: boolean;
  partialFailures: string[];
}

export function calculateAttendanceMetrics(
  attended: number,
  total: number,
  targetPercent: number = SIT_POLICY_BASELINE.mandatoryAttendancePercent
) {
  const m = computeAttendanceMetrics(attended, total, targetPercent);
  return {
    attended: m.attended,
    total: m.total,
    currentPercent: m.currentPercent,
    targetPercent: m.targetPercent,
    classesNeededForTarget: m.classesNeededForTarget,
    safeSkips: m.safeSkips,
    band: m.officialBand,
  };
}

export function computeCgpaFromCourses(courses: Array<{ credits: number; gradePoint: number }>) {
  const res = computeSgpa(courses);
  return { totalCredits: res.totalCredits, sgpa: res.sgpa, percentage: res.percentage };
}

function getAllTasks(student: MinimizedStudentSnapshot): Task[] {
  if (Array.isArray(student.allTasks) && student.allTasks.length > 0) return student.allTasks;
  return student.pendingTasks ?? [];
}

function getAllNotes(student: MinimizedStudentSnapshot): Note[] {
  if (Array.isArray(student.notes) && student.notes.length > 0) return student.notes;
  return student.pinnedNotes ?? [];
}

function inferAdmissionBatch(student: MinimizedStudentSnapshot): string | null {
  if (student.admissionBatch) return student.admissionBatch;
  return null;
}

function formatDayName(day: number): string {
  return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] ?? 'Day';
}

function makeAction(params: {
  toolName: BuddyProposedAction['toolName'];
  domain: BuddyPermissionDomain;
  summary: string;
  payload: Record<string, unknown>;
  permissions: BuddyPermissionsMap;
  confirmationPolicy?: 'auto_if_allowed' | 'always' | 'ambiguous';
  isBulk?: boolean;
  idempotencyKey?: string;
}): BuddyProposedAction | null {
  const decision = evaluateWritePermission({
    permissions: params.permissions,
    domain: params.domain,
    confirmationPolicy: params.confirmationPolicy ?? 'auto_if_allowed',
  });
  if (decision === 'deny') return null;
  return {
    id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    toolName: params.toolName,
    domain: params.domain,
    summary: params.summary,
    confirmationRequired: decision === 'confirm',
    isBulk: params.isBulk,
    idempotencyKey: params.idempotencyKey,
    payload: params.payload,
    status: 'pending',
  };
}

function checkReadAllowed(permissions: BuddyPermissionsMap, domain: BuddyPermissionDomain | 'institutional' | 'navigation'): boolean {
  if (domain === 'institutional' || domain === 'navigation') return true;
  return canReadDomain(permissions, domain);
}

/**
 * Helper: query real Supabase question_papers and library_items tables safely (never fabricates).
 */
async function queryPapersAndLibrary(params: {
  query: string;
  subjectHint?: string | null;
  category?: 'question_paper' | 'lab_manual' | 'syllabus' | 'textbook' | 'notes' | null;
  year?: string | null;
  examType?: string | null;
  student: MinimizedStudentSnapshot;
  limit?: number;
}): Promise<{
  papers: Array<{ id: string; title: string; subject?: string | null; examYear?: string | null; examMonth?: string | null; semester?: string | null; url?: string | null; source: 'papers' | 'library' }>;
  documents: Array<{ id: string; title: string; category: string; subject?: string | null; module?: string | null; semester?: string | null; url: string | null }>;
  citations: CitationItem[];
  statusNote?: string;
}> {
  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return {
      papers: [],
      documents: [],
      citations: [],
      statusNote: 'Supabase is not configured yet for question papers or Academic Library search.',
    };
  }

  const limit = Math.min(12, Math.max(1, params.limit ?? 8));
  const stopWords = new Set(['the', 'and', 'for', 'with', 'from', 'about', 'find', 'get', 'show', 'give', 'notes', 'pdf', 'paper', 'papers', 'question', 'questions', 'library', 'resource', 'resources', 'study', 'material', 'materials', 'please', 'help', 'recommend', 'what', 'which', 'previous', 'year', 'past', 'exam', 'repeated', 'important', 'prepare', 'tomorrow']);
  const rawSearch = [params.subjectHint || '', params.query].join(' ');
  const tokens = rawSearch
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w))
    .slice(0, 4);

  const papers: Array<{ id: string; title: string; subject?: string | null; examYear?: string | null; examMonth?: string | null; semester?: string | null; url?: string | null; source: 'papers' | 'library' }> = [];
  const documents: Array<{ id: string; title: string; category: string; subject?: string | null; module?: string | null; semester?: string | null; url: string | null }> = [];
  const citations: CitationItem[] = [];

  if (!params.category || params.category === 'question_paper') {
    try {
      let qpQuery = adminDb
        .from('question_papers')
        .select('id, subject_name, subject_code, title, exam_year, exam_month, semester, pdf_url')
        .limit(limit);
      if (params.year) qpQuery = qpQuery.eq('exam_year', params.year);
      if (params.examType) qpQuery = qpQuery.ilike('title', `%${params.examType}%`);
      if (tokens.length > 0) {
        qpQuery = qpQuery.or(
          tokens.map((t) => `subject_name.ilike.%${t}%,title.ilike.%${t}%,subject_code.ilike.%${t}%`).join(',')
        );
      }
      const { data } = await qpQuery;
      for (const p of data ?? []) {
        papers.push({
          id: String(p.id),
          title: String(p.title || p.subject_name || 'Question Paper'),
          subject: p.subject_name ? String(p.subject_name) : p.subject_code ? String(p.subject_code) : null,
          examYear: p.exam_year ? String(p.exam_year) : null,
          examMonth: p.exam_month ? String(p.exam_month) : null,
          semester: p.semester ? String(p.semester) : null,
          url: p.pdf_url && /^https?:\/\//i.test(String(p.pdf_url)) ? String(p.pdf_url) : `/question-papers?paper=${encodeURIComponent(String(p.id))}`,
          source: 'papers',
        });
      }
    } catch {
      // Table may not exist yet
    }
  }

  try {
    let libQuery = adminDb
      .from('library_items')
      .select('id, shortcut_target_id, title, mime_type, category, subject, module, semester, department, web_view_link, resource_key, drive_modified_time')
      .eq('is_deleted', false)
      .eq('is_hidden', false)
      .limit(limit);
    if (params.category) libQuery = libQuery.eq('category', params.category);
    if (tokens.length > 0) {
      libQuery = libQuery.or(
        tokens.map((t) => `title.ilike.%${t}%,subject.ilike.%${t}%,module.ilike.%${t}%,raw_name.ilike.%${t}%`).join(',')
      );
    } else if (params.student.semester) {
      const semNum = params.student.semester.match(/\d+/)?.[0];
      if (semNum) libQuery = libQuery.ilike('semester', `%${semNum}%`);
    }
    const { data: libRows } = await libQuery;
    for (const r of libRows ?? []) {
      const link = buildSafeDriveViewUrl({
        id: String(r.id),
        shortcutTargetId: r.shortcut_target_id ? String(r.shortcut_target_id) : null,
        webViewLink: r.web_view_link ? String(r.web_view_link) : null,
        resourceKey: r.resource_key ? String(r.resource_key) : null,
        mimeType: String(r.mime_type || ''),
      });
      const catLabel = getCategoryLabel(String(r.category || 'uncategorized'));
      if (String(r.category) === 'question_paper') {
        papers.push({
          id: String(r.id),
          title: String(r.title),
          subject: r.subject ? String(r.subject) : null,
          semester: r.semester ? String(r.semester) : null,
          url: link,
          source: 'library',
        });
      } else {
        documents.push({
          id: String(r.id),
          title: String(r.title),
          category: catLabel,
          subject: r.subject ? String(r.subject) : null,
          module: r.module ? String(r.module) : null,
          semester: r.semester ? String(r.semester) : null,
          url: link,
        });
      }
      if (link) {
        citations.push({
          id: `lib_${r.id}`,
          title: String(r.title),
          url: link,
          category: String(r.category || 'uncategorized'),
          verificationStatus: 'local',
          lastCheckedAt: r.drive_modified_time ? String(r.drive_modified_time) : null,
          excerpt: [r.subject, r.module, r.semester].filter(Boolean).join(' · ') || 'Academic Library resource',
        });
      }
    }
  } catch {
    // library_items table may not be migrated yet
  }

  return { papers, documents, citations };
}

/**
 * Executes a single named tool call from OpenRouter structured function calling.
 * Validates input via Zod from BUDDY_TOOL_REGISTRY and enforces permissions independently.
 */
export async function executeNamedToolCall(params: {
  name: string;
  rawArgs: string;
  student: MinimizedStudentSnapshot;
  permissions: BuddyPermissionsMap;
  apiKey?: string;
  bundle: ToolExecutionBundle;
}): Promise<{ ok: boolean; output: string }> {
  const spec = getToolSpec(params.name);
  if (!spec) {
    return { ok: false, output: `Unknown tool: ${params.name}` };
  }

  if (!checkReadAllowed(params.permissions, spec.domain)) {
    return {
      ok: false,
      output: `Permission denied: "${spec.domain}" is set to Disabled in Buddy AI Permissions.`,
    };
  }

  let parsedRaw: unknown = {};
  try {
    parsedRaw = params.rawArgs ? JSON.parse(params.rawArgs) : {};
  } catch {
    return { ok: false, output: 'Invalid JSON arguments provided for tool call.' };
  }

  const validation = spec.inputSchema.safeParse(parsedRaw);
  if (!validation.success) {
    return {
      ok: false,
      output: `Validation failed: ${validation.error.issues.map((i) => i.message).join('; ')}`,
    };
  }

  const args = validation.data as Record<string, unknown>;
  const { student, permissions, bundle } = params;
  bundle.toolsUsed.push(spec.name);

  try {
    switch (spec.name) {
      case 'get_student_dashboard_summary': {
        const today = getTodayClasses(student.timetable ?? []);
        const pending = getAllTasks(student).filter((t) => t.status === 'pending');
        const att = summarizeAllAttendance(student.attendanceTotals ?? {}, student.targetAttendance ?? 85);
        const cgpa = computeCumulativeCgpa(student.cgpaSemesters ?? []);
        return {
          ok: true,
          output: JSON.stringify({
            student: `${student.firstName || 'Student'} (${student.department || '—'}, ${student.semester || '—'}, Sec ${student.section || '—'})`,
            classesToday: today.length,
            pendingTasks: pending.length,
            upcomingExams: (student.exams ?? []).length,
            personalAttendancePercent: att.overall.total > 0 ? att.overall.currentPercent : null,
            cgpa: cgpa.totalCredits > 0 ? cgpa.cgpa : null,
          }),
        };
      }

      case 'get_pending_tasks': {
        const pending = getAllTasks(student).filter((t) => t.status === 'pending');
        if (pending.length > 0) {
          bundle.structuredCards.push({
            type: 'task_list',
            title: `Pending Tasks (${pending.length})`,
            items: pending.slice(0, 8).map((t) => ({
              id: t.id,
              title: t.title,
              subjectId: t.subjectId,
              dueDate: t.dueDate,
              dueTime: t.dueTime,
              priority: t.priority,
              status: t.status,
            })),
          });
        }
        return { ok: true, output: JSON.stringify(pending.slice(0, 12).map((t) => ({ id: t.id, title: t.title, subjectId: t.subjectId, dueDate: t.dueDate, dueTime: t.dueTime, priority: t.priority }))) };
      }

      case 'create_task': {
        const title = String(args.title || '').trim();
        const resolvedSub = typeof args.subject === 'string' ? resolveSubjectAlias(args.subject, student.customSubjects) : null;
        const dueDate = typeof args.dueDate === 'string' ? args.dueDate : undefined;
        const dueTime = typeof args.dueTime === 'string' ? args.dueTime : undefined;
        const dup = findDuplicateTask(getAllTasks(student), { title, subjectId: resolvedSub?.id, dueDate });
        if (dup) {
          return { ok: true, output: `Duplicate prevented: "${dup.title}" is already pending.` };
        }
        const act = makeAction({
          toolName: 'create_task',
          domain: 'tasks',
          summary: `Create task: "${title}"${resolvedSub ? ` [${resolvedSub.shortName}]` : ''}${dueDate ? ` due ${dueDate}` : ''}${dueTime ? ` at ${dueTime}` : ''}`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          idempotencyKey: buildTaskIdempotencyKey(title, resolvedSub?.id, dueDate),
          payload: {
            title,
            subjectId: resolvedSub?.id,
            dueDate,
            dueTime,
            priority: args.priority ?? 'medium',
            description: args.description,
            reminderMinutes: args.reminderMinutes,
          },
        });
        if (!act) return { ok: false, output: 'Permission denied: Tasks write access is disabled or read-only.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared task action (${act.confirmationRequired ? 'awaiting user confirmation' : 'ready for authorized execution'}): ${act.summary}` };
      }

      case 'complete_task':
      case 'update_task':
      case 'delete_task': {
        const query = String(args.query || '');
        const matches = findMatchingTasks(getAllTasks(student), query, spec.name === 'complete_task' ? 'pending' : 'all');
        if (matches.length === 0) {
          return { ok: false, output: `No task matched "${query}".` };
        }
        if (matches.length > 1) {
          bundle.structuredCards.push({
            type: 'disambiguation',
            prompt: `Multiple tasks matched "${query}". Which one did you mean?`,
            actionKind: spec.name,
            options: matches.slice(0, 5).map((t) => ({
              id: t.id,
              label: t.title,
              meta: [t.subjectId, t.dueDate].filter(Boolean).join(' · '),
            })),
          });
          return { ok: true, output: `Ambiguous: ${matches.length} tasks matched "${query}". Presented selection card to student.` };
        }
        const target = matches[0];
        const act = makeAction({
          toolName: spec.name,
          domain: 'tasks',
          summary:
            spec.name === 'complete_task'
              ? `Complete task: "${target.title}"`
              : spec.name === 'delete_task'
                ? `Delete task: "${target.title}"`
                : `Update task: "${target.title}"`,
          permissions,
          confirmationPolicy: spec.name === 'delete_task' ? 'always' : 'auto_if_allowed',
          payload: {
            taskId: target.id,
            title: args.title,
            dueDate: args.dueDate,
            dueTime: args.dueTime,
            priority: args.priority,
          },
        });
        if (!act) return { ok: false, output: 'Permission denied for Tasks modifications.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared ${spec.name} for "${target.title}".` };
      }

      case 'get_attendance_summary': {
        const summary = summarizeAllAttendance(student.attendanceTotals ?? {}, student.targetAttendance ?? 85);
        bundle.structuredCards.push({
          type: 'attendance_summary',
          title: 'Personal Attendance Summary',
          disclaimer: 'Self-reported personal tracker — official SIT minimum is 85% subject-wise (75–84.9% condonation requires approval).',
          overallPercent: summary.overall.currentPercent,
          personalTarget: student.targetAttendance ?? 85,
          officialMinimum: SIT_POLICY_BASELINE.mandatoryAttendancePercent,
          subjects: summary.subjects.slice(0, 12).map((s) => ({
            subjectId: s.subjectId,
            name: s.name,
            attended: s.metrics.attended,
            total: s.metrics.total,
            percent: s.metrics.currentPercent,
            classesNeeded: s.metrics.classesNeededForTarget,
            safeSkips: s.metrics.safeSkips,
            band: s.metrics.officialBand,
          })),
        });
        return { ok: true, output: JSON.stringify(summary) };
      }

      case 'mark_attendance': {
        const sub = resolveSubjectAlias(String(args.subject || ''), student.customSubjects);
        if (!sub) return { ok: false, output: `Could not resolve subject "${String(args.subject)}".` };
        const date = typeof args.date === 'string' ? args.date : new Date().toISOString().slice(0, 10);
        const status = args.status === 'absent' ? 'absent' : 'present';
        const act = makeAction({
          toolName: 'mark_attendance',
          domain: 'attendance',
          summary: `Personal tracker: mark ${sub.shortName} ${status} on ${date}`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          payload: { subjectId: sub.id, status, date },
        });
        if (!act) return { ok: false, output: 'Permission denied for Attendance modifications.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared personal attendance update (never modifies official SIT records): ${act.summary}` };
      }

      case 'calculate_required_classes':
      case 'calculate_safe_absences': {
        const m = computeAttendanceMetrics(
          Number(args.attended),
          Number(args.total),
          typeof args.targetPercent === 'number' ? args.targetPercent : SIT_POLICY_BASELINE.mandatoryAttendancePercent
        );
        return { ok: true, output: JSON.stringify(m) };
      }

      case 'calculate_cgpa': {
        const res = computeCumulativeCgpa(student.cgpaSemesters ?? []);
        bundle.structuredCards.push({
          type: 'cgpa_card',
          title: 'CGPA Breakdown',
          cgpa: res.cgpa,
          percentage: res.percentage,
          totalCredits: res.totalCredits,
          semesters: res.semesterResults.map((s) => ({ label: s.label, sgpa: s.sgpa, credits: s.credits })),
        });
        return { ok: true, output: JSON.stringify(res) };
      }

      case 'calculate_required_sgpa': {
        const cur = computeCumulativeCgpa(student.cgpaSemesters ?? []);
        const req = computeRequiredSgpa({
          currentCgpa: cur.cgpa,
          completedCredits: cur.totalCredits,
          targetCgpa: Number(args.targetCgpa),
          upcomingCredits: Number(args.upcomingCredits),
        });
        bundle.structuredCards.push({
          type: 'cgpa_card',
          title: `Target ${String(args.targetCgpa)} CGPA Plan`,
          cgpa: cur.cgpa,
          percentage: cur.percentage,
          totalCredits: cur.totalCredits,
          requiredSgpa: {
            targetCgpa: Number(args.targetCgpa),
            upcomingCredits: Number(args.upcomingCredits),
            ...req,
          },
          semesters: cur.semesterResults.map((s) => ({ label: s.label, sgpa: s.sgpa, credits: s.credits })),
        });
        return { ok: true, output: JSON.stringify({ current: cur, required: req }) };
      }

      case 'simulate_grade_changes': {
        const sub = resolveSubjectAlias(String(args.subject || ''), student.customSubjects);
        const sim = simulateGradeChange({
          semesters: student.cgpaSemesters ?? [],
          subjectNameOrCode: sub?.name || String(args.subject),
          newGradePoint: Number(args.gradePoint),
        });
        if (sim.found) {
          const cur = computeCumulativeCgpa(student.cgpaSemesters ?? []);
          bundle.structuredCards.push({
            type: 'cgpa_card',
            title: `Grade Simulation: ${sim.matchedCourse}`,
            cgpa: cur.cgpa,
            percentage: cur.percentage,
            totalCredits: cur.totalCredits,
            simulation: {
              matchedCourse: sim.matchedCourse || String(args.subject),
              beforeCgpa: sim.beforeCgpa,
              afterCgpa: sim.afterCgpa,
              delta: sim.delta,
            },
            semesters: cur.semesterResults.map((s) => ({ label: s.label, sgpa: s.sgpa, credits: s.credits })),
          });
        }
        return { ok: sim.found, output: JSON.stringify(sim) };
      }

      case 'get_today_schedule':
      case 'get_tomorrow_schedule': {
        const offset = spec.name === 'get_tomorrow_schedule' ? 1 : 0;
        const targetDay = (new Date().getDay() + offset) % 7;
        const classes = getTodayClasses(student.timetable ?? [], targetDay);
        const freeSlots = findFreeTimeSlots(student.timetable ?? [], targetDay);
        bundle.structuredCards.push({
          type: 'timetable_card',
          title: `${offset === 0 ? "Today's" : "Tomorrow's"} Schedule (${formatDayName(targetDay)})`,
          classes: classes.map((c) => ({
            subjectId: c.subjectId,
            name: SUBJECTS[c.subjectId]?.shortName ?? c.subjectId,
            startTime: c.startTime,
            endTime: c.endTime,
            room: c.room,
            type: c.type,
          })),
          freeSlots: freeSlots.slice(0, 4).map((s) => ({ startTime: s.startTime, endTime: s.endTime, durationMinutes: s.durationMinutes })),
        });
        return { ok: true, output: JSON.stringify({ day: formatDayName(targetDay), classes, freeSlots }) };
      }

      case 'get_next_class': {
        const next = getNextClass(student.timetable ?? []);
        return {
          ok: true,
          output: next
            ? JSON.stringify({ subject: SUBJECTS[next.subjectId]?.name ?? next.subjectId, startTime: next.startTime, endTime: next.endTime, room: next.room, day: formatDayName(next.day) })
            : 'No upcoming classes found in the saved timetable.',
        };
      }

      case 'get_free_time_slots': {
        const isTomorrow = args.day === 'tomorrow';
        const targetDay = (new Date().getDay() + (isTomorrow ? 1 : 0)) % 7;
        const slots = findFreeTimeSlots(student.timetable ?? [], targetDay);
        const check = typeof args.checkTime === 'string' ? isFreeAtTime(student.timetable ?? [], targetDay, args.checkTime) : null;
        return { ok: true, output: JSON.stringify({ day: formatDayName(targetDay), check, freeSlots: slots }) };
      }

      case 'get_upcoming_exams': {
        const upcoming = (student.exams ?? [])
          .filter((e) => new Date(e.date) >= new Date(Date.now() - 86_400_000))
          .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        return { ok: true, output: JSON.stringify(upcoming) };
      }

      case 'search_question_papers': {
        const res = await queryPapersAndLibrary({
          query: String(args.query || ''),
          category: 'question_paper',
          year: typeof args.year === 'string' ? args.year : null,
          examType: typeof args.examType === 'string' ? args.examType : null,
          student,
        });
        if (res.papers.length > 0) {
          bundle.structuredCards.push({
            type: 'question_papers',
            title: 'Matching Question Papers',
            note: 'Metadata only — open a document or ask Buddy to extract text before citing specific questions or marks.',
            items: res.papers.slice(0, 8),
          });
          bundle.citations.push(...res.citations);
        }
        return { ok: true, output: JSON.stringify(res.statusNote ? { note: res.statusNote } : { papers: res.papers }) };
      }

      case 'search_academic_resources': {
        const res = await queryPapersAndLibrary({
          query: String(args.query || ''),
          student,
        });
        if (res.documents.length > 0) {
          bundle.structuredCards.push({
            type: 'documents',
            title: 'Academic Library Resources',
            items: res.documents.slice(0, 8),
          });
        }
        if (res.papers.length > 0) {
          bundle.structuredCards.push({
            type: 'question_papers',
            title: 'Academic Library Question Papers',
            note: 'Metadata retrieved from Google Drive Academic Library.',
            items: res.papers.slice(0, 6),
          });
        }
        bundle.citations.push(...res.citations);
        return { ok: true, output: JSON.stringify(res.statusNote ? { note: res.statusNote } : { documents: res.documents, papers: res.papers }) };
      }

      case 'create_personal_note': {
        const act = makeAction({
          toolName: 'create_personal_note',
          domain: 'notes',
          summary: `Save note: "${String(args.title)}"`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          payload: args,
        });
        if (!act) return { ok: false, output: 'Permission denied for Notes creation.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared note creation: ${act.summary}` };
      }

      case 'search_personal_notes': {
        const q = String(args.query || '').toLowerCase();
        const found = getAllNotes(student).filter(
          (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
        );
        return { ok: true, output: JSON.stringify(found.slice(0, 6).map((n) => ({ id: n.id, title: n.title, snippet: n.content.slice(0, 220) }))) };
      }

      case 'search_college_knowledge': {
        const rag = await searchInstitutionalKnowledge({ query: String(args.query || ''), limit: 5, apiKey: params.apiKey });
        if (rag.results.length > 0) {
          bundle.hasOfficialEvidence = true;
          bundle.citations.push(...rag.citations);
        }
        return { ok: true, output: JSON.stringify(rag.results.map((r) => ({ title: r.title, url: r.url, batch: r.batch, page: r.pageNumber, excerpt: r.content.slice(0, 500) }))) };
      }

      case 'search_official_website': {
        const live = await fetchOfficialWebsiteLive(String(args.query || ''));
        if (live.ok) {
          bundle.hasLiveEvidence = true;
          bundle.citations.push(...live.citations);
          return { ok: true, output: JSON.stringify({ checkedAt: live.checkedAt, snippets: live.snippets }) };
        }
        return { ok: false, output: 'Live sit.ac.in retrieval failed — do NOT claim to have verified live information.' };
      }

      case 'change_theme': {
        const act = makeAction({
          toolName: 'change_theme',
          domain: 'appearance',
          summary: `Switch theme to ${String(args.theme)}`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          payload: { theme: args.theme },
        });
        if (!act) return { ok: false, output: 'Permission denied for Appearance changes.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared theme switch to ${String(args.theme)}.` };
      }

      case 'change_language': {
        const act = makeAction({
          toolName: 'change_language',
          domain: 'appearance',
          summary: `Change Buddy AI language to ${String(args.language)}`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          payload: { language: args.language },
        });
        if (!act) return { ok: false, output: 'Permission denied for Language changes.' };
        bundle.proposedActions.push(act);
        return { ok: true, output: `Prepared language change to ${String(args.language)}.` };
      }

      default: {
        if (spec.name.startsWith('open_')) {
          const navName = spec.name as NavigationToolName;
          const href = buildSafeInternalRoute(navName, {
            subject: typeof args.subject === 'string' ? args.subject : undefined,
            tab: typeof args.tab === 'string' ? args.tab : undefined,
            category: typeof args.category === 'string' ? args.category : undefined,
          });
          bundle.structuredCards.push({
            type: 'navigation_links',
            links: [{ toolName: navName, label: `Open ${navName.replace('open_', '').replace(/_/g, ' ')}`, href }],
          });
          return { ok: true, output: `Provided safe navigation link: ${href}` };
        }
        return { ok: false, output: `Tool "${spec.name}" is registered without an active server execution handler.` };
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Tool execution error.';
    bundle.partialFailures.push(`${spec.name}: ${msg}`);
    return { ok: false, output: msg };
  }
}

/**
 * Deterministic intent router & multi-step workflow orchestrator (used as primary context builder
 * AND as fallback whenever a model does not support OpenRouter structured function calling).
 */
export async function executeBuddyTools(params: {
  query: string;
  mode: string;
  student: MinimizedStudentSnapshot;
  permissions?: BuddyPermissionsMap;
  apiKey?: string;
}): Promise<ToolExecutionBundle> {
  const q = params.query.toLowerCase();
  const permissions = params.permissions ?? DEFAULT_BUDDY_PERMISSIONS;
  const student = params.student;
  const resolvedSubject = extractMentionedSubjectCode(params.query, student.customSubjects) ??
    (student.lastSubjectId ? resolveSubjectAlias(student.lastSubjectId, student.customSubjects) : null);
  const parsedDT = parseNaturalDateTime(params.query);

  const bundle: ToolExecutionBundle = {
    toolsUsed: [],
    toolContextText: '',
    ragContextText: '',
    citations: [],
    pendingActions: [],
    proposedActions: [],
    structuredCards: [],
    hasOfficialEvidence: false,
    hasLiveEvidence: false,
    hasCachedEvidence: false,
    unableToVerify: false,
    partialFailures: [],
  };

  const toolLines: string[] = [];
  const ragLines: string[] = [];
  const navLinks: Array<{ toolName: NavigationToolName; label: string; href: string }> = [];

  const pushNav = (toolName: NavigationToolName, label: string, query?: Record<string, string | undefined>) => {
    if (navLinks.some((n) => n.toolName === toolName)) return;
    navLinks.push({ toolName, label, href: buildSafeInternalRoute(toolName, query) });
  };

  // ── 1. Multi-step Exam Prep Workflow (compound request) ──
  const isExamPrepWorkflow =
    /prepare\s+for\b.*\bexam|exam\s+prep|exam.*plan|exam.*roadmap|exam.*tasks|important topics.*tasks/.test(q) ||
    (/prepare.*exam/.test(q) && /(add|create|schedule|task|plan|study|help|week|tomorrow)/.test(q));

  if (isExamPrepWorkflow) {
    const steps: Array<{ label: string; status: 'done' | 'partial' | 'unavailable'; detail?: string }> = [];
    const subCode = resolvedSubject?.id || 'OS';
    const subName = resolvedSubject?.name || SUBJECTS[subCode as SubjectCode]?.name || subCode;

    // Step 1: Exams
    const exams = (student.exams ?? []).filter((e) => !resolvedSubject || e.subjectId === subCode);
    steps.push({
      label: 'Checked exam schedule',
      status: exams.length > 0 ? 'done' : 'unavailable',
      detail: exams.length > 0 ? `${exams[0].title} on ${exams[0].date}` : `No recorded ${subCode} exam date found`,
    });
    bundle.toolsUsed.push('get_upcoming_exams');

    // Step 2: Syllabus
    const mods = (student.syllabusModules ?? []).filter((m) => m.subjectId.toLowerCase() === subCode.toLowerCase());
    const pendingMods = mods.filter((m) => !m.completed);
    steps.push({
      label: 'Retrieved syllabus modules',
      status: mods.length > 0 ? 'done' : 'unavailable',
      detail: mods.length > 0 ? `${pendingMods.length}/${mods.length} modules remaining` : 'No syllabus modules recorded',
    });
    bundle.toolsUsed.push('get_subject_syllabus');

    // Step 3: Papers & Academic Library
    const libRes = await queryPapersAndLibrary({ query: subName, subjectHint: subName, student, limit: 6 });
    steps.push({
      label: 'Searched question papers & library',
      status: libRes.papers.length > 0 || libRes.documents.length > 0 ? 'done' : 'unavailable',
      detail: libRes.statusNote || `${libRes.papers.length} paper(s), ${libRes.documents.length} note/doc(s)`,
    });
    bundle.toolsUsed.push('search_question_papers', 'search_academic_resources');
    bundle.citations.push(...libRes.citations);

    // Step 4: Free time slots
    const targetDay = parsedDT.date && parsedDT.date !== new Date().toISOString().slice(0, 10)
      ? (new Date().getDay() + 1) % 7
      : new Date().getDay();
    const freeSlots = canReadDomain(permissions, 'timetable')
      ? findFreeTimeSlots(student.timetable ?? [], targetDay, '08:00', '21:00', 45)
      : [];
    steps.push({
      label: 'Checked free timetable slots',
      status: freeSlots.length > 0 ? 'done' : 'unavailable',
      detail: freeSlots.length > 0 ? `${freeSlots.length} open study block(s)` : 'Timetable unavailable or full',
    });
    bundle.toolsUsed.push('get_free_time_slots');

    const blocks = freeSlots.slice(0, 4).map((slot, idx) => ({
      time: `${slot.startTime}–${slot.endTime}`,
      focus: pendingMods[idx] ? `${subCode} M${pendingMods[idx].moduleNumber}: ${pendingMods[idx].title}` : `${subCode} PYQ & key concepts revision`,
      durationMinutes: Math.min(90, slot.durationMinutes),
    }));

    bundle.structuredCards.push({
      type: 'study_plan',
      title: `${subName} Prep Workflow`,
      steps,
      blocks,
    });

    if (libRes.papers.length > 0) {
      bundle.structuredCards.push({
        type: 'question_papers',
        title: `${subCode} Question Papers`,
        note: 'Verified metadata only — open papers or ask Buddy to extract text before citing repeated questions.',
        items: libRes.papers.slice(0, 5),
      });
    }

    const proposedSubtasks =
      pendingMods.length > 0
        ? pendingMods.slice(0, 4).map((m) => `Revise ${subCode} Module ${m.moduleNumber}: ${m.title}`)
        : [`Review ${subCode} syllabus & key formulas`, `Solve available ${subCode} past paper questions`];

    const bulkAct = makeAction({
      toolName: 'create_subtasks',
      domain: 'tasks',
      summary: `Add ${proposedSubtasks.length} ${subCode} revision tasks${parsedDT.date ? ` (due ${parsedDT.date})` : ''}`,
      permissions,
      confirmationPolicy: 'always',
      isBulk: true,
      payload: {
        parentTitle: `${subName} Exam Prep`,
        subtasks: proposedSubtasks,
        subjectId: subCode,
        dueDate: parsedDT.date,
        priority: 'high',
      },
    });
    if (bulkAct) {
      bundle.proposedActions.push(bulkAct);
    } else {
      bundle.partialFailures.push('Tasks write permission is Disabled or Read-only — tasks were not proposed.');
    }

    toolLines.push(
      `[exam_prep_workflow] ${subName}: ${steps.map((s) => `${s.label} (${s.status}${s.detail ? `: ${s.detail}` : ''})`).join('; ')}.`
    );
    pushNav('open_tasks', 'Open Tasks');
    pushNav('open_academic_library', 'Open Academic Library', { category: 'question_paper' });
  }

  // ── 2. Student Profile Tools ──
  if (/profile|my sem|my branch|my section|about me|registered subject|admission batch|dashboard summary|study progress/.test(q)) {
    if (canReadDomain(permissions, 'profile')) {
      bundle.toolsUsed.push('get_student_profile', 'get_current_semester', 'get_admission_batch', 'get_academic_preferences', 'get_registered_subjects', 'get_student_dashboard_summary');
      const batch = inferAdmissionBatch(student);
      const subjects = [...Object.keys(SUBJECTS), ...(student.customSubjects ?? []).map((c) => c.shortName)].slice(0, 14);
      toolLines.push(
        `[get_student_profile] ${student.firstName || 'Student'}, Dept: ${student.department || '—'}, Sem: ${student.semester || '—'}, Section: ${student.section || '—'}, Group: ${student.group || '—'}, Batch: ${batch || 'not set'}, Target Attendance: ${student.targetAttendance ?? 85}%. Subjects: ${subjects.join(', ')}.`
      );
      pushNav('open_profile', 'Open Profile');
    } else {
      toolLines.push('[get_student_profile] Blocked: Academic Profile permission is Disabled.');
    }
    if (canReadDomain(permissions, 'localRecords')) {
      bundle.toolsUsed.push('get_study_progress');
      const mods = student.syllabusModules ?? [];
      const done = mods.filter((m) => m.completed).length;
      toolLines.push(`[get_study_progress] Syllabus completed: ${done}/${mods.length} modules. Study sessions logged: ${student.studySessionCount ?? 0}.`);
    }
  }

  // ── 3. Task Management & Natural-Language Task Actions ──
  const isCreateTask = /\b(create|add|schedule|make|new)\b.*\b(task|assignment|homework|todo|record|prep|study)\b/i.test(params.query) && !isExamPrepWorkflow;
  const isCreateReminder = /\b(remind me to|set (?:a )?reminder)\b/i.test(params.query);
  const isCompleteTask = /\b(complete|finish|mark.*done|done with)\b/i.test(params.query) && !/\battendance\b/i.test(params.query);
  const isReopenTask = /\b(reopen|undo complete|mark.*pending)\b/i.test(params.query);
  const isDeleteTask = /\b(delete|remove)\b.*\b(task|assignment|todo|reminder)\b/i.test(params.query);
  const isMoveTask = /\b(move|reschedule|postpone|shift|change due)\b/i.test(params.query);

  if (canReadDomain(permissions, 'tasks')) {
    if (/task|todo|assignment|deadline|pending|study plan/.test(q) || params.mode === 'focus') {
      bundle.toolsUsed.push('get_pending_tasks', 'get_tasks');
      const pending = getAllTasks(student).filter((t) => t.status === 'pending');
      if (pending.length > 0 && !isCreateTask && !isCompleteTask && !isDeleteTask && !isMoveTask) {
        bundle.structuredCards.push({
          type: 'task_list',
          title: `Pending Tasks (${pending.length})`,
          items: pending.slice(0, 8).map((t) => ({
            id: t.id,
            title: t.title,
            subjectId: t.subjectId,
            dueDate: t.dueDate,
            dueTime: t.dueTime,
            priority: t.priority,
            status: t.status,
          })),
        });
      }
      toolLines.push(
        pending.length > 0
          ? `[get_pending_tasks] ${pending.slice(0, 10).map((t) => `${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''} [${t.priority}]`).join('; ')}`
          : '[get_pending_tasks] Zero pending tasks.'
      );
      if (/pending task|show.*task|all.*task/.test(q)) pushNav('open_tasks', 'Open Tasks');
    }

    if (isCreateTask || isCreateReminder) {
      const cleanedTitle = params.query
        .replace(/^(?:please\s+)?(?:buddy\s+)?(?:create|add|schedule|make|set|remind me to)\s+(?:a\s+)?(?:task|reminder|assignment)?(?:\s+to|\s+for|\s*:)?\s*/i, '')
        .replace(/\b(today|tomorrow|tonight|day after tomorrow|next week|on\s+\w+day|by\s+\w+day|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim()
        .slice(0, 100);
      if (cleanedTitle.length >= 3) {
        const dup = findDuplicateTask(getAllTasks(student), {
          title: cleanedTitle,
          subjectId: resolvedSubject?.id,
          dueDate: parsedDT.date,
        });
        if (dup) {
          toolLines.push(`[create_task] Duplicate prevented — "${dup.title}" is already in pending tasks.`);
        } else {
          const act = makeAction({
            toolName: 'create_task',
            domain: 'tasks',
            summary: `${isCreateReminder ? 'Add reminder' : 'Create task'}: "${cleanedTitle}"${resolvedSubject ? ` [${resolvedSubject.shortName}]` : ''}${parsedDT.date ? ` due ${parsedDT.date}` : ''}${parsedDT.time ? ` at ${parsedDT.time}` : ''}`,
            permissions,
            confirmationPolicy: parsedDT.ambiguous ? 'ambiguous' : 'auto_if_allowed',
            idempotencyKey: buildTaskIdempotencyKey(cleanedTitle, resolvedSubject?.id, parsedDT.date),
            payload: {
              title: cleanedTitle,
              subjectId: resolvedSubject?.id,
              dueDate: parsedDT.date,
              dueTime: parsedDT.time,
              priority: /urgent|important|exam|high/i.test(q) ? 'high' : 'medium',
              category: isCreateReminder ? 'personal' : 'academic',
              reminderMinutes: isCreateReminder ? 15 : undefined,
            },
          });
          if (act) {
            bundle.toolsUsed.push(isCreateReminder ? 'set_task_reminder' : 'create_task');
            bundle.proposedActions.push(act);
            // Backward compatibility with legacy pendingActions field
            bundle.pendingActions.push({
              id: act.id,
              toolName: isCreateReminder ? 'create_reminder' : 'create_task',
              summary: act.summary,
              payload: {
                title: cleanedTitle,
                subjectId: resolvedSubject?.id,
                dueDate: parsedDT.date,
                dueTime: parsedDT.time,
                priority: /urgent|important|exam|high/i.test(q) ? 'high' : 'medium',
              },
              status: 'pending',
            });
            if (parsedDT.ambiguous && parsedDT.ambiguityReason) {
              toolLines.push(`[date_ambiguity] ${parsedDT.ambiguityReason}`);
            }
          }
        }
      }
    } else if (isCompleteTask || isReopenTask || isDeleteTask || isMoveTask) {
      const actionKind = isDeleteTask ? 'delete_task' : isReopenTask ? 'reopen_task' : isMoveTask ? 'update_task' : 'complete_task';
      const matches = findMatchingTasks(getAllTasks(student), params.query, isReopenTask ? 'completed' : isCompleteTask ? 'pending' : 'all');
      if (matches.length === 0) {
        toolLines.push(`[${actionKind}] No matching task found. Ask the student which task they mean.`);
      } else if (matches.length > 1) {
        bundle.structuredCards.push({
          type: 'disambiguation',
          prompt: 'More than one task matched. Tap the one you meant:',
          actionKind,
          options: matches.slice(0, 5).map((t) => ({
            id: t.id,
            label: t.title,
            meta: [t.subjectId, t.dueDate].filter(Boolean).join(' · '),
          })),
        });
        toolLines.push(`[${actionKind}] Ambiguous: ${matches.length} tasks matched.`);
      } else {
        const target = matches[0];
        const act = makeAction({
          toolName: actionKind,
          domain: 'tasks',
          summary:
            actionKind === 'complete_task'
              ? `Complete "${target.title}"`
              : actionKind === 'reopen_task'
                ? `Reopen "${target.title}"`
                : actionKind === 'delete_task'
                  ? `Delete "${target.title}"`
                  : `Move "${target.title}"${parsedDT.date ? ` to ${parsedDT.date}` : ''}`,
          permissions,
          confirmationPolicy: actionKind === 'delete_task' ? 'always' : parsedDT.ambiguous ? 'ambiguous' : 'auto_if_allowed',
          payload: {
            taskId: target.id,
            dueDate: actionKind === 'update_task' ? parsedDT.date : undefined,
            dueTime: actionKind === 'update_task' ? parsedDT.time : undefined,
          },
        });
        if (act) {
          bundle.toolsUsed.push(actionKind);
          bundle.proposedActions.push(act);
        }
      }
    }
  }

  // ── 4. Attendance Intelligence & Personal Tracker Actions ──
  if (/attend|bunk|skip|miss|present|absent|shortage|condon|85%|75%/.test(q) || params.mode === 'attendance') {
    if (canReadDomain(permissions, 'attendance')) {
      const totals = student.attendanceTotals ?? {};
      const summary = summarizeAllAttendance(totals, student.targetAttendance ?? 85);
      if (summary.subjects.length > 0) {
        bundle.toolsUsed.push('get_attendance_summary', 'calculate_attendance_shortage');
        bundle.structuredCards.push({
          type: 'attendance_summary',
          title: 'Personal Attendance Summary',
          disclaimer: 'Personal self-reported tracker — does not alter official SIT college attendance. SIT mandatory minimum is 85% subject-wise (75–84.9% medical/emergency condonation requires approval).',
          overallPercent: summary.overall.currentPercent,
          personalTarget: student.targetAttendance ?? 85,
          officialMinimum: SIT_POLICY_BASELINE.mandatoryAttendancePercent,
          subjects: summary.subjects.slice(0, 10).map((s) => ({
            subjectId: s.subjectId,
            name: s.name,
            attended: s.metrics.attended,
            total: s.metrics.total,
            percent: s.metrics.currentPercent,
            classesNeeded: s.metrics.classesNeededForTarget,
            safeSkips: s.metrics.safeSkips,
            band: s.metrics.officialBand,
          })),
        });
        toolLines.push(
          `[get_attendance_summary] (Personal self-reported tracker)\n` +
            summary.subjects.slice(0, 10).map((s) => `${s.subjectId}: ${s.metrics.attended}/${s.metrics.total} (${s.metrics.currentPercent}%) — need ${s.metrics.classesNeededForTarget} for ${student.targetAttendance ?? 85}%, safe skips: ${s.metrics.safeSkips} [${s.metrics.officialBand}]`).join('\n')
        );
      }

      const ratioMatch = q.match(/(\d{1,3})\s*(?:\/|out of)\s*(\d{1,3})/);
      if (ratioMatch) {
        const targetMatch = q.match(/(\d{2,3})\s*%/);
        const target = targetMatch ? Math.min(100, Math.max(50, Number(targetMatch[1]))) : SIT_POLICY_BASELINE.mandatoryAttendancePercent;
        const m = computeAttendanceMetrics(Number(ratioMatch[1]), Number(ratioMatch[2]), target);
        bundle.toolsUsed.push('calculate_attendance_percentage', 'calculate_required_classes', 'calculate_safe_absences');
        toolLines.push(
          `[calculate_attendance] ${m.attended}/${m.total} = ${m.currentPercent}% | Target ${target}%: need ${m.classesNeededForTarget} consecutive | Safe skips: ${m.safeSkips} | ${m.officialBand}`
        );
      } else if (resolvedSubject && totals[resolvedSubject.id] && /\b(miss|skip|predict|tomorrow)\b/.test(q) && !/\b(missed|marked|mark)\b/.test(q)) {
        const cur = totals[resolvedSubject.id];
        const pred = predictAttendanceAfter(cur.present, cur.total, 0, 1, student.targetAttendance ?? 85);
        bundle.toolsUsed.push('predict_attendance');
        toolLines.push(
          `[predict_attendance] If you miss 1 ${resolvedSubject.shortName} class: ${pred.attended}/${pred.total} (${pred.currentPercent}%) — ${pred.officialBand}.`
        );
      }

      // Mark personal attendance ("mark today's OS class present" / "I missed my morning Java class")
      const markPresent = /\bmark\b.*\bpresent\b|\battended\b/i.test(params.query);
      const markAbsent = /\bmark\b.*\babsent\b|\bi missed\b/i.test(params.query);
      if ((markPresent || markAbsent) && resolvedSubject) {
        const attDate = parsedDT.date || new Date().toISOString().slice(0, 10);
        const status = markAbsent ? 'absent' : 'present';
        const act = makeAction({
          toolName: 'mark_attendance',
          domain: 'attendance',
          summary: `Personal tracker: mark ${resolvedSubject.shortName} ${status} on ${attDate}`,
          permissions,
          confirmationPolicy: 'auto_if_allowed',
          payload: { subjectId: resolvedSubject.id, status, date: attDate },
        });
        if (act) {
          bundle.toolsUsed.push('mark_attendance');
          bundle.proposedActions.push(act);
        }
      }
      pushNav('open_attendance', 'Open Attendance');
    }
  }

  // ── 5. CGPA / SGPA Intelligence ──
  if (/cgpa|sgpa|gpa|grade point|percentage.*cgpa|what if i get|convert.*cgpa/.test(q)) {
    if (canReadDomain(permissions, 'grades')) {
      const sems = student.cgpaSemesters ?? [];
      const cur = computeCumulativeCgpa(sems);
      bundle.toolsUsed.push('get_saved_grades', 'get_semester_results', 'calculate_cgpa');

      let requiredSgpaCard: Extract<BuddyStructuredCard, { type: 'cgpa_card' }>['requiredSgpa'];
      let simulationCard: Extract<BuddyStructuredCard, { type: 'cgpa_card' }>['simulation'];

      const targetMatch = q.match(/(?:reach|get|hit|target)\s*(\d(?:\.\d{1,2})?)\s*(?:cgpa|gpa)?/i);
      if (targetMatch && cur.totalCredits > 0) {
        const targetVal = Math.min(10, Math.max(1, Number(targetMatch[1])));
        const credMatch = q.match(/(\d{1,2})\s*credits?/i);
        const upcomingCredits = credMatch ? Number(credMatch[1]) : 20;
        const req = computeRequiredSgpa({
          currentCgpa: cur.cgpa,
          completedCredits: cur.totalCredits,
          targetCgpa: targetVal,
          upcomingCredits,
        });
        bundle.toolsUsed.push('calculate_target_cgpa', 'calculate_required_sgpa');
        requiredSgpaCard = { targetCgpa: targetVal, upcomingCredits, ...req };
        toolLines.push(`[calculate_required_sgpa] Current ${cur.cgpa} (${cur.totalCredits} cr), assuming ${upcomingCredits} upcoming credits -> ${req.explanation}`);
      }

      const simMatch = q.match(/(?:get|score)\s+(?:an?\s+)?(O|A\+|A|B\+|B|C|P|F)\s+grade\s+in\s+([a-zA-Z0-9\s]+)/i);
      if (simMatch && sems.length > 0) {
        const gp = letterGradeToPoint(simMatch[1]);
        const sub = resolveSubjectAlias(simMatch[2], student.customSubjects);
        if (gp !== null) {
          const sim = simulateGradeChange({
            semesters: sems,
            subjectNameOrCode: sub?.name || simMatch[2].trim(),
            newGradePoint: gp,
          });
          if (sim.found) {
            bundle.toolsUsed.push('simulate_grade_changes');
            simulationCard = {
              matchedCourse: sim.matchedCourse || simMatch[2].trim(),
              beforeCgpa: sim.beforeCgpa,
              afterCgpa: sim.afterCgpa,
              delta: sim.delta,
            };
            toolLines.push(`[simulate_grade_changes] If ${sim.matchedCourse} changes to ${simMatch[1].toUpperCase()} (${gp}): ${sim.beforeCgpa} -> ${sim.afterCgpa} (${sim.delta >= 0 ? '+' : ''}${sim.delta}).`);
          }
        }
      }

      if (cur.totalCredits > 0) {
        bundle.structuredCards.push({
          type: 'cgpa_card',
          title: 'CGPA & SGPA Summary',
          cgpa: cur.cgpa,
          percentage: cur.percentage,
          totalCredits: cur.totalCredits,
          requiredSgpa: requiredSgpaCard,
          simulation: simulationCard,
          semesters: cur.semesterResults.map((s) => ({ label: s.label, sgpa: s.sgpa, credits: s.credits })),
        });
        toolLines.push(`[calculate_cgpa] Cumulative CGPA: ${cur.cgpa}/10 across ${cur.totalCredits} credits. SIT conversion (CGPA×10) = ${cur.percentage}%.`);
      }

      const convMatch = q.match(/convert\s+(\d(?:\.\d{1,2})?)\s*(?:cgpa)?/i);
      if (convMatch) {
        const val = Number(convMatch[1]);
        if (val >= 0 && val <= 10) {
          toolLines.push(`[calculate_cgpa_conversion] ${val} × 10 = ${(val * 10).toFixed(2)}% (SIT conversion rule).`);
        }
      }
      pushNav('open_cgpa_calculator', 'Open CGPA Calculator');
    }
  }

  // ── 6. Timetable & Free-Time Intelligence ──
  if (canReadDomain(permissions, 'timetable') && (student.timetable?.length ?? 0) > 0) {
    if (/tomorrow.*class|classes.*tomorrow|tomorrow.*schedule|timetable|today.*class|free.*at|free hour|next class|weekly schedule/.test(q) || params.mode === 'focus') {
      const wantsTomorrow = /tomorrow/.test(q);
      const dayNum = (new Date().getDay() + (wantsTomorrow ? 1 : 0)) % 7;
      const classes = getTodayClasses(student.timetable ?? [], dayNum);
      const freeSlots = findFreeTimeSlots(student.timetable ?? [], dayNum);

      if (/next class|upcoming class/.test(q)) {
        bundle.toolsUsed.push('get_next_class');
        const next = getNextClass(student.timetable ?? []);
        toolLines.push(
          next
            ? `[get_next_class] ${SUBJECTS[next.subjectId]?.name ?? next.subjectId} (${next.startTime}-${next.endTime}) in ${next.room || 'TBA'} on ${formatDayName(next.day)}.`
            : '[get_next_class] No upcoming classes found.'
        );
      }

      if (/free/.test(q) && parsedDT.time) {
        bundle.toolsUsed.push('get_free_time_slots');
        const check = isFreeAtTime(student.timetable ?? [], dayNum, parsedDT.time);
        toolLines.push(
          check.free
            ? `[get_free_time_slots] Yes, you are free at ${parsedDT.time} on ${formatDayName(dayNum)}.`
            : `[get_free_time_slots] Busy at ${parsedDT.time} with ${SUBJECTS[check.conflictingClass!.subjectId]?.shortName ?? check.conflictingClass!.subjectId} (${check.conflictingClass!.startTime}-${check.conflictingClass!.endTime}).`
        );
      }

      if (/today|tomorrow|schedule|timetable|free hour/.test(q)) {
        bundle.toolsUsed.push(wantsTomorrow ? 'get_tomorrow_schedule' : 'get_today_schedule');
        bundle.structuredCards.push({
          type: 'timetable_card',
          title: `${wantsTomorrow ? "Tomorrow's" : "Today's"} Schedule (${formatDayName(dayNum)})`,
          classes: classes.map((c) => ({
            subjectId: c.subjectId,
            name: SUBJECTS[c.subjectId]?.shortName ?? c.subjectId,
            startTime: c.startTime,
            endTime: c.endTime,
            room: c.room,
            type: c.type,
          })),
          freeSlots: freeSlots.slice(0, 4).map((s) => ({
            startTime: s.startTime,
            endTime: s.endTime,
            durationMinutes: s.durationMinutes,
          })),
        });
        toolLines.push(
          classes.length > 0
            ? `[${wantsTomorrow ? 'get_tomorrow_schedule' : 'get_today_schedule'}] ${classes.map((c) => `${c.startTime}-${c.endTime} ${SUBJECTS[c.subjectId]?.shortName ?? c.subjectId} (${c.room || 'TBA'})`).join('; ')}`
            : `[${wantsTomorrow ? 'get_tomorrow_schedule' : 'get_today_schedule'}] No classes scheduled.`
        );
        pushNav('open_timetable', 'Open Timetable');
      }
    }
  }

  // ── 7. Question Papers & Academic Library (real metadata only) ──
  const asksPapers = /question paper|pyq|past paper|previous paper|repeated|model paper|see paper|cie paper/.test(q);
  const asksLibrary = /library|notes|pdf|textbook|lab manual|syllabus|assignment|important question|module|unit|study material|document|resource/.test(q);

  if (!isExamPrepWorkflow && (asksPapers || asksLibrary) && canReadDomain(permissions, 'library')) {
    const category = asksPapers
      ? 'question_paper'
      : /lab manual|practical/.test(q)
        ? 'lab_manual'
        : /textbook|book/.test(q)
          ? 'textbook'
          : /syllabus/.test(q)
            ? 'syllabus'
            : /notes|handout/.test(q)
              ? 'notes'
              : null;

    const yearMatch = q.match(/\b(20\d{2})\b/);
    const libRes = await queryPapersAndLibrary({
      query: params.query,
      subjectHint: resolvedSubject?.name ?? null,
      category,
      year: yearMatch?.[1] ?? null,
      student,
    });

    if (asksPapers) bundle.toolsUsed.push('search_question_papers');
    else bundle.toolsUsed.push('search_academic_resources');
    if (/repeated|pattern|important/.test(q)) bundle.toolsUsed.push('analyze_repeated_questions');

    if (libRes.papers.length > 0) {
      bundle.structuredCards.push({
        type: 'question_papers',
        title: 'Question Papers Found',
        note: 'Metadata only — open a paper or extract its text before citing exact questions, marks, or repetition counts.',
        items: libRes.papers.slice(0, 8),
      });
      pushNav('open_question_papers', 'Open Question Papers');
    }
    if (libRes.documents.length > 0) {
      bundle.structuredCards.push({
        type: 'documents',
        title: 'Academic Library Resources',
        items: libRes.documents.slice(0, 8),
      });
      pushNav('open_academic_library', 'Open Academic Library');
    }
    bundle.citations.push(...libRes.citations);

    toolLines.push(
      libRes.statusNote
        ? `[academic_library] ${libRes.statusNote}`
        : `[academic_library] Found ${libRes.papers.length} paper(s) and ${libRes.documents.length} library document(s) (metadata ONLY — never claim to have read full PDF text unless attached).`
    );
  }

  // ── 8. Personal Notes Search & Quick Creation ──
  if (/note|summarize|explain my notes/.test(q) && canReadDomain(permissions, 'notes')) {
    const notes = getAllNotes(student);
    if (notes.length > 0) {
      bundle.toolsUsed.push('search_personal_notes');
      toolLines.push(
        `[search_personal_notes]\n${notes.slice(0, 4).map((n) => `• ${n.title}: ${n.content.slice(0, 300)}`).join('\n')}`
      );
      pushNav('open_subject_notes', 'Open Notes');
    }
  }

  // ── 9. Theme & Language Settings Actions ──
  const themeMatch = q.match(/\b(?:switch|change|set)\s+(?:the\s+)?theme\s+to\s+(light|dark|amoled|system)\b/i);
  if (themeMatch) {
    const nextTheme = themeMatch[1].toLowerCase();
    const act = makeAction({
      toolName: 'change_theme',
      domain: 'appearance',
      summary: `Switch theme to ${nextTheme}`,
      permissions,
      confirmationPolicy: 'auto_if_allowed',
      payload: { theme: nextTheme },
    });
    if (act) {
      bundle.toolsUsed.push('change_theme');
      bundle.proposedActions.push(act);
    }
  }

  // ── 10. Institutional RAG & Live sit.ac.in Search ──
  const needsInstitutionalKnowledge =
    params.mode === 'campus' ||
    /sit|rule|regulat|cie|see|backlog|year.?back|credit|attendance|condon|cgpa|exam|fee|deadline|calendar|iqac|contact|batch|scholarship|circular|notice|placement/.test(q);

  if (needsInstitutionalKnowledge) {
    bundle.toolsUsed.push('search_college_knowledge');
    const rag = await searchInstitutionalKnowledge({ query: params.query, limit: 5, apiKey: params.apiKey });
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
        // Optional table
      }
    }

    bundle.toolsUsed.push('search_official_website');
    const live = await fetchOfficialWebsiteLive(params.query);
    if (live.ok) {
      bundle.hasLiveEvidence = true;
      bundle.citations.push(...live.citations);
      ragLines.push(
        live.snippets.map((s) => `[LIVE sit.ac.in @ ${live.checkedAt}] ${s.title} (${s.url})\n${s.excerpt}`).join('\n\n')
      );
    }
  }

  const isStrictOfficialQuestion =
    /exact.*deadline|last date|fee deadline|exam date|holiday|result date|year.?back|backlog rule|202[4-7].*regulation|official circular/.test(q);
  if (isStrictOfficialQuestion && !bundle.hasOfficialEvidence && !bundle.hasLiveEvidence && !bundle.hasCachedEvidence) {
    bundle.unableToVerify = true;
  }

  if (navLinks.length > 0) {
    bundle.structuredCards.push({ type: 'navigation_links', links: navLinks.slice(0, 4) });
  }

  bundle.toolContextText = toolLines.join('\n');
  bundle.ragContextText = ragLines.join('\n\n');
  bundle.toolsUsed = Array.from(new Set(bundle.toolsUsed));
  return bundle;
}
