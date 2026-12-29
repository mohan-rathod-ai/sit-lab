// Centralized Buddy AI Agent Tool Registry — single source of truth for schemas,
// permissions, confirmation policies, OpenRouter function-calling definitions, and structured UI card types.
import { z } from 'zod';
import type { BuddyPermissionDomain } from './buddy-permissions';
import type { NavigationToolName } from './buddy-agent-engine';

export type ToolAccessType = 'read' | 'write';
export type ToolConfirmationPolicy = 'never' | 'auto_if_allowed' | 'always' | 'ambiguous';

export interface BuddyToolSpec {
  name: string;
  domain: BuddyPermissionDomain | 'institutional' | 'navigation';
  description: string;
  accessType: ToolAccessType;
  confirmation: ToolConfirmationPolicy;
  reversible: boolean;
  timeoutMs: number;
  audit: boolean;
  inputSchema: z.ZodTypeAny;
  jsonParameters: Record<string, unknown>;
}

// ── Trusted Structured UI Cards (rendered only by React components; never raw HTML/JS) ──
export type BuddyStructuredCard =
  | {
      type: 'task_list';
      title: string;
      items: Array<{
        id: string;
        title: string;
        subjectId?: string;
        dueDate?: string;
        dueTime?: string;
        priority: 'high' | 'medium' | 'low';
        status: 'pending' | 'completed';
      }>;
    }
  | {
      type: 'attendance_summary';
      title: string;
      disclaimer: string;
      overallPercent: number;
      personalTarget: number;
      officialMinimum: number;
      subjects: Array<{
        subjectId: string;
        name: string;
        attended: number;
        total: number;
        percent: number;
        classesNeeded: number;
        safeSkips: number;
        band: string;
      }>;
    }
  | {
      type: 'cgpa_card';
      title: string;
      cgpa: number;
      percentage: number;
      totalCredits: number;
      requiredSgpa?: {
        targetCgpa: number;
        upcomingCredits: number;
        requiredSgpa: number;
        achievable: boolean;
        explanation: string;
      };
      simulation?: {
        matchedCourse: string;
        beforeCgpa: number;
        afterCgpa: number;
        delta: number;
      };
      semesters: Array<{ label: string; sgpa: number; credits: number }>;
    }
  | {
      type: 'timetable_card';
      title: string;
      classes: Array<{
        subjectId: string;
        name: string;
        startTime: string;
        endTime: string;
        room?: string;
        type: string;
      }>;
      freeSlots?: Array<{ startTime: string; endTime: string; durationMinutes: number }>;
    }
  | {
      type: 'question_papers';
      title: string;
      note: string;
      items: Array<{
        id: string;
        title: string;
        subject?: string | null;
        examYear?: string | null;
        examMonth?: string | null;
        semester?: string | null;
        url?: string | null;
        source: 'papers' | 'library';
      }>;
    }
  | {
      type: 'documents';
      title: string;
      items: Array<{
        id: string;
        title: string;
        category: string;
        subject?: string | null;
        module?: string | null;
        semester?: string | null;
        url: string | null;
      }>;
    }
  | {
      type: 'study_plan';
      title: string;
      steps: Array<{ label: string; status: 'done' | 'partial' | 'unavailable'; detail?: string }>;
      blocks: Array<{ time: string; focus: string; durationMinutes: number }>;
    }
  | {
      type: 'navigation_links';
      links: Array<{ toolName: NavigationToolName; label: string; href: string }>;
    }
  | {
      type: 'disambiguation';
      prompt: string;
      actionKind: 'complete_task' | 'reopen_task' | 'update_task' | 'delete_task';
      options: Array<{ id: string; label: string; meta?: string }>;
    };

// ── Pending / Executed Client Actions (typed, validated, reversible) ──
export type BuddyClientActionType =
  | 'create_task'
  | 'update_task'
  | 'complete_task'
  | 'reopen_task'
  | 'delete_task'
  | 'create_subtasks'
  | 'set_task_priority'
  | 'set_task_reminder'
  | 'mark_attendance'
  | 'update_attendance'
  | 'save_grade_records'
  | 'create_personal_note'
  | 'update_personal_note'
  | 'change_theme'
  | 'change_language'
  | 'update_study_preferences'
  | 'update_notification_preferences'
  | 'start_focus_session'
  | 'stop_focus_session';

export interface BuddyProposedAction {
  id: string;
  toolName: BuddyClientActionType;
  domain: BuddyPermissionDomain;
  summary: string;
  confirmationRequired: boolean;
  isBulk?: boolean;
  idempotencyKey?: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'executed' | 'confirmed' | 'cancelled' | 'failed';
  resultMessage?: string;
  activityId?: string;
  undoAvailable?: boolean;
}

const EmptyObj = z.object({});
const SubjectArg = z.object({ subject: z.string().trim().min(1).max(80) });

export const BUDDY_TOOL_REGISTRY: BuddyToolSpec[] = [
  // ── Student Profile (7) ──
  { name: 'get_student_profile', domain: 'profile', description: 'Read the current student profile (name, department, semester, section, lab group).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_registered_subjects', domain: 'profile', description: 'List the student registered and custom subjects.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_current_semester', domain: 'profile', description: 'Get the student current semester and section.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_admission_batch', domain: 'profile', description: 'Infer admission batch/year from USN or profile settings.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_academic_preferences', domain: 'profile', description: 'Read attendance target, low-alert threshold, and study settings.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_study_progress', domain: 'localRecords', description: 'Read syllabus completion percentage and study session counts.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_student_dashboard_summary', domain: 'profile', description: 'Compact snapshot of classes today, pending tasks, exams, attendance, and CGPA.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },

  // ── Task Management (11) ──
  {
    name: 'create_task',
    domain: 'tasks',
    description: 'Propose or create a new student task with natural-language date/time and subject alias resolution.',
    accessType: 'write',
    confirmation: 'auto_if_allowed',
    reversible: true,
    timeoutMs: 5000,
    audit: true,
    inputSchema: z.object({
      title: z.string().trim().min(2).max(120),
      subject: z.string().max(60).optional(),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      dueTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      description: z.string().max(300).optional(),
      reminderMinutes: z.number().int().min(5).max(1440).optional(),
    }),
    jsonParameters: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        subject: { type: 'string', description: 'Subject abbreviation like OS, DS, COA, Java, SP' },
        dueDate: { type: 'string', description: 'YYYY-MM-DD' },
        dueTime: { type: 'string', description: 'HH:MM 24h' },
        priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        description: { type: 'string' },
        reminderMinutes: { type: 'number' },
      },
    },
  },
  { name: 'get_tasks', domain: 'tasks', description: 'List all tasks (pending and completed).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'search_tasks', domain: 'tasks', description: 'Search tasks by keyword or subject.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: z.object({ query: z.string().min(1).max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'get_pending_tasks', domain: 'tasks', description: 'List pending tasks sorted by urgency and due date.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'update_task', domain: 'tasks', description: 'Update an existing task title, due date, time, or subject.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), dueTime: z.string().regex(/^\d{2}:\d{2}$/).optional(), priority: z.enum(['high', 'medium', 'low']).optional(), title: z.string().max(120).optional() }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' }, dueDate: { type: 'string' }, dueTime: { type: 'string' }, priority: { type: 'string', enum: ['high', 'medium', 'low'] }, title: { type: 'string' } } } },
  { name: 'complete_task', domain: 'tasks', description: 'Mark a matching pending task as completed.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'reopen_task', domain: 'tasks', description: 'Reopen a completed task back to pending.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'delete_task', domain: 'tasks', description: 'Delete a task after mandatory user confirmation.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'create_subtasks', domain: 'tasks', description: 'Add a checklist of study subtasks linked to a topic or parent task.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ parentTitle: z.string().min(2).max(100), subtasks: z.array(z.string().min(2).max(100)).min(1).max(8), subject: z.string().optional(), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }), jsonParameters: { type: 'object', required: ['parentTitle', 'subtasks'], properties: { parentTitle: { type: 'string' }, subtasks: { type: 'array', items: { type: 'string' } }, subject: { type: 'string' }, dueDate: { type: 'string' } } } },
  { name: 'set_task_priority', domain: 'tasks', description: 'Change priority of a matching task.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100), priority: z.enum(['high', 'medium', 'low']) }), jsonParameters: { type: 'object', required: ['query', 'priority'], properties: { query: { type: 'string' }, priority: { type: 'string', enum: ['high', 'medium', 'low'] } } } },
  { name: 'set_task_reminder', domain: 'tasks', description: 'Set reminder lead time and optional due time on a task.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100), reminderMinutes: z.number().int().min(5).max(1440), dueTime: z.string().regex(/^\d{2}:\d{2}$/).optional() }), jsonParameters: { type: 'object', required: ['query', 'reminderMinutes'], properties: { query: { type: 'string' }, reminderMinutes: { type: 'number' }, dueTime: { type: 'string' } } } },

  // ── Attendance Intelligence (11) ──
  { name: 'get_attendance_summary', domain: 'attendance', description: 'Get personal self-reported attendance summary vs official SIT 85% requirement.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_subject_attendance', domain: 'attendance', description: 'Get personal attendance for one subject.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: SubjectArg, jsonParameters: { type: 'object', required: ['subject'], properties: { subject: { type: 'string' } } } },
  { name: 'get_attendance_history', domain: 'attendance', description: 'List recent self-reported attendance entries.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_scheduled_classes', domain: 'timetable', description: 'List scheduled classes for a given date/day.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 4000, audit: false, inputSchema: z.object({ date: z.string().optional() }), jsonParameters: { type: 'object', properties: { date: { type: 'string' } } } },
  { name: 'mark_attendance', domain: 'attendance', description: 'Mark a personal self-reported attendance entry (never alters official college records).', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ subject: z.string().min(1).max(60), status: z.enum(['present', 'absent']), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }), jsonParameters: { type: 'object', required: ['subject', 'status'], properties: { subject: { type: 'string' }, status: { type: 'string', enum: ['present', 'absent'] }, date: { type: 'string' } } } },
  { name: 'update_attendance', domain: 'attendance', description: 'Correct an existing personal attendance record or total.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 5000, audit: true, inputSchema: z.object({ subject: z.string().min(1).max(60), present: z.number().int().min(0).max(500).optional(), total: z.number().int().min(1).max(500).optional(), status: z.enum(['present', 'absent']).optional(), date: z.string().optional() }), jsonParameters: { type: 'object', required: ['subject'], properties: { subject: { type: 'string' }, present: { type: 'number' }, total: { type: 'number' }, status: { type: 'string', enum: ['present', 'absent'] }, date: { type: 'string' } } } },
  { name: 'calculate_attendance_percentage', domain: 'attendance', description: 'Deterministic attendance percentage calculation.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ attended: z.number().int().min(0), total: z.number().int().min(1), targetPercent: z.number().min(50).max(100).optional() }), jsonParameters: { type: 'object', required: ['attended', 'total'], properties: { attended: { type: 'number' }, total: { type: 'number' }, targetPercent: { type: 'number' } } } },
  { name: 'calculate_attendance_shortage', domain: 'attendance', description: 'List subjects currently below 85% official SIT threshold or personal target.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'calculate_required_classes', domain: 'attendance', description: 'Exact consecutive classes needed to hit a target attendance percentage.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ attended: z.number().int().min(0), total: z.number().int().min(1), targetPercent: z.number().min(50).max(100).optional() }), jsonParameters: { type: 'object', required: ['attended', 'total'], properties: { attended: { type: 'number' }, total: { type: 'number' }, targetPercent: { type: 'number' } } } },
  { name: 'calculate_safe_absences', domain: 'attendance', description: 'Exact number of upcoming classes that can be missed without dropping below target.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ attended: z.number().int().min(0), total: z.number().int().min(1), targetPercent: z.number().min(50).max(100).optional() }), jsonParameters: { type: 'object', required: ['attended', 'total'], properties: { attended: { type: 'number' }, total: { type: 'number' }, targetPercent: { type: 'number' } } } },
  { name: 'predict_attendance', domain: 'attendance', description: 'Simulate attendance percentage after missing or attending upcoming classes.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ subject: z.string().optional(), attended: z.number().int().min(0).optional(), total: z.number().int().min(1).optional(), attendNext: z.number().int().min(0).max(50).optional(), missNext: z.number().int().min(0).max(50).optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' }, attended: { type: 'number' }, total: { type: 'number' }, attendNext: { type: 'number' }, missNext: { type: 'number' } } } },

  // ── CGPA & SGPA Intelligence (9) ──
  { name: 'get_saved_grades', domain: 'grades', description: 'Read all saved semester courses and grade points.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_semester_results', domain: 'grades', description: 'Get calculated SGPA and total credits for every saved semester.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_course_credits', domain: 'grades', description: 'Get credit totals across saved semesters.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'calculate_sgpa', domain: 'grades', description: 'Deterministically calculate SGPA from credits and grade points.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ courses: z.array(z.object({ name: z.string().optional(), credits: z.number().min(0.5).max(10), gradePoint: z.number().min(0).max(10) })).min(1).max(20) }), jsonParameters: { type: 'object', required: ['courses'], properties: { courses: { type: 'array', items: { type: 'object' } } } } },
  { name: 'calculate_cgpa', domain: 'grades', description: 'Compute cumulative CGPA and SIT CGPA×10 percentage from saved grades.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'calculate_target_cgpa', domain: 'grades', description: 'Determine if a target CGPA is reachable given upcoming credits.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ targetCgpa: z.number().min(1).max(10), upcomingCredits: z.number().min(1).max(120).optional() }), jsonParameters: { type: 'object', required: ['targetCgpa'], properties: { targetCgpa: { type: 'number' }, upcomingCredits: { type: 'number' } } } },
  { name: 'calculate_required_sgpa', domain: 'grades', description: 'Exact SGPA needed next semester to hit target CGPA.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ targetCgpa: z.number().min(1).max(10), upcomingCredits: z.number().min(1).max(60) }), jsonParameters: { type: 'object', required: ['targetCgpa', 'upcomingCredits'], properties: { targetCgpa: { type: 'number' }, upcomingCredits: { type: 'number' } } } },
  { name: 'simulate_grade_changes', domain: 'grades', description: 'Simulate what happens to CGPA if a specific course grade changes.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ subject: z.string().min(1).max(80), gradePoint: z.number().min(0).max(10) }), jsonParameters: { type: 'object', required: ['subject', 'gradePoint'], properties: { subject: { type: 'string' }, gradePoint: { type: 'number' } } } },
  { name: 'save_grade_records', domain: 'grades', description: 'Save calculated semester courses to the student CGPA calculator after confirmation.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 4000, audit: true, inputSchema: z.object({ label: z.string().min(2).max(60), courses: z.array(z.object({ name: z.string().min(1).max(80), credits: z.number().min(0.5).max(10), gradePoint: z.number().min(0).max(10) })).min(1).max(16) }), jsonParameters: { type: 'object', required: ['label', 'courses'], properties: { label: { type: 'string' }, courses: { type: 'array', items: { type: 'object' } } } } },

  // ── Question Papers (9) ──
  { name: 'search_question_papers', domain: 'library', description: 'Search synced question papers across Supabase archive and Google Drive Academic Library.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ query: z.string().max(100).optional(), year: z.string().max(12).optional(), examType: z.string().max(30).optional() }), jsonParameters: { type: 'object', properties: { query: { type: 'string' }, year: { type: 'string' }, examType: { type: 'string' } } } },
  { name: 'get_subject_question_papers', domain: 'library', description: 'Retrieve question papers for a specific subject (supports aliases like OS, DSA, COA).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: SubjectArg, jsonParameters: { type: 'object', required: ['subject'], properties: { subject: { type: 'string' } } } },
  { name: 'filter_papers_by_year', domain: 'library', description: 'Filter question papers by exam year.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ year: z.string().max(12) }), jsonParameters: { type: 'object', required: ['year'], properties: { year: { type: 'string' } } } },
  { name: 'filter_papers_by_exam_type', domain: 'library', description: 'Filter question papers by exam type (SEE/CIE/Model/Test).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ examType: z.string().max(30) }), jsonParameters: { type: 'object', required: ['examType'], properties: { examType: { type: 'string' } } } },
  { name: 'get_question_paper_content', domain: 'library', description: 'Extract authorized question paper text on demand from Google Drive (never invents unread text).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 20000, audit: false, inputSchema: z.object({ fileId: z.string().min(10).max(128) }), jsonParameters: { type: 'object', required: ['fileId'], properties: { fileId: { type: 'string' } } } },
  { name: 'extract_module_questions', domain: 'library', description: 'Extract module-wise questions only from retrieved document content.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional(), module: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' }, module: { type: 'string' } } } },
  { name: 'analyze_repeated_questions', domain: 'library', description: 'Identify verified repeated questions strictly from attached/extracted papers.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },
  { name: 'identify_question_patterns', domain: 'library', description: 'Analyze question patterns while clearly distinguishing predictions from verified PYQs.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },
  { name: 'recommend_important_questions', domain: 'library', description: 'Recommend important topics/questions based on syllabus and verified papers.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },

  // ── Academic Library & Notes (13) ──
  { name: 'search_academic_resources', domain: 'library', description: 'Search Google Drive Academic Library metadata (notes, labs, syllabus, textbooks, PYQs).', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ query: z.string().max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'get_subject_notes', domain: 'library', description: 'Fetch Academic Library notes for a subject.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: SubjectArg, jsonParameters: { type: 'object', required: ['subject'], properties: { subject: { type: 'string' } } } },
  { name: 'get_module_notes', domain: 'library', description: 'Fetch Academic Library notes for a subject module.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional(), module: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' }, module: { type: 'string' } } } },
  { name: 'find_lab_manuals', domain: 'library', description: 'Find lab manuals in the Academic Library.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },
  { name: 'find_textbooks', domain: 'library', description: 'Find textbooks and reference books in the Academic Library.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },
  { name: 'get_document_metadata', domain: 'library', description: 'Get metadata for an Academic Library resource without claiming to read its body.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 6000, audit: false, inputSchema: z.object({ fileId: z.string().min(10).max(128) }), jsonParameters: { type: 'object', required: ['fileId'], properties: { fileId: { type: 'string' } } } },
  { name: 'get_authorized_document_content', domain: 'library', description: 'Extract authorized text on demand from a Google Drive PDF/doc.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 20000, audit: false, inputSchema: z.object({ fileId: z.string().min(10).max(128) }), jsonParameters: { type: 'object', required: ['fileId'], properties: { fileId: { type: 'string' } } } },
  { name: 'summarize_document', domain: 'library', description: 'Summarize retrieved or attached document text with page citations.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 12000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'generate_flashcards', domain: 'localRecords', description: 'Create concise study flashcards from verified content.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ topic: z.string().max(100).optional() }), jsonParameters: { type: 'object', properties: { topic: { type: 'string' } } } },
  { name: 'generate_quiz', domain: 'localRecords', description: 'Generate exam-style practice questions from verified notes or topics.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ topic: z.string().max(100).optional() }), jsonParameters: { type: 'object', properties: { topic: { type: 'string' } } } },
  { name: 'create_personal_note', domain: 'notes', description: 'Save a personal note on the student device.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 4000, audit: true, inputSchema: z.object({ title: z.string().min(2).max(120), content: z.string().min(2).max(5000), subject: z.string().optional(), category: z.enum(['homework', 'important', 'study', 'reminder']).optional() }), jsonParameters: { type: 'object', required: ['title', 'content'], properties: { title: { type: 'string' }, content: { type: 'string' }, subject: { type: 'string' }, category: { type: 'string', enum: ['homework', 'important', 'study', 'reminder'] } } } },
  { name: 'search_personal_notes', domain: 'notes', description: 'Search personal notes saved on the student device.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ query: z.string().min(1).max(100) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'update_personal_note', domain: 'notes', description: 'Update an existing personal note.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 4000, audit: true, inputSchema: z.object({ query: z.string().min(1).max(100), content: z.string().min(1).max(5000) }), jsonParameters: { type: 'object', required: ['query', 'content'], properties: { query: { type: 'string' }, content: { type: 'string' } } } },

  // ── Timetable & Exams (8) ──
  { name: 'get_today_schedule', domain: 'timetable', description: 'Get today scheduled classes.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_tomorrow_schedule', domain: 'timetable', description: 'Get tomorrow scheduled classes.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_weekly_schedule', domain: 'timetable', description: 'Get weekly timetable summary.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_next_class', domain: 'timetable', description: 'Get the next upcoming class and room.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_subject_schedule', domain: 'timetable', description: 'List weekly slots for a specific subject.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: SubjectArg, jsonParameters: { type: 'object', required: ['subject'], properties: { subject: { type: 'string' } } } },
  { name: 'get_free_time_slots', domain: 'timetable', description: 'Find open study slots between classes for today or tomorrow.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ day: z.enum(['today', 'tomorrow']).optional(), checkTime: z.string().regex(/^\d{2}:\d{2}$/).optional() }), jsonParameters: { type: 'object', properties: { day: { type: 'string', enum: ['today', 'tomorrow'] }, checkTime: { type: 'string' } } } },
  { name: 'get_upcoming_exams', domain: 'timetable', description: 'List recorded upcoming exams and preparation progress.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_upcoming_deadlines', domain: 'tasks', description: 'Combine upcoming task due dates and exam dates.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },

  // ── Allowlisted Navigation (11) ──
  ...(['open_dashboard', 'open_timetable', 'open_attendance', 'open_cgpa_calculator', 'open_tasks', 'open_question_papers', 'open_academic_library', 'open_subject_notes', 'open_profile', 'open_settings', 'open_focus_mode'] as const).map(
    (navName): BuddyToolSpec => ({
      name: navName,
      domain: 'navigation',
      description: `Provide a safe allowlisted button to navigate to ${navName.replace('open_', '').replace(/_/g, ' ')}.`,
      accessType: 'read',
      confirmation: 'never',
      reversible: false,
      timeoutMs: 1000,
      audit: false,
      inputSchema: z.object({ subject: z.string().max(40).optional(), tab: z.string().max(30).optional(), category: z.string().max(30).optional() }),
      jsonParameters: { type: 'object', properties: { subject: { type: 'string' }, tab: { type: 'string' }, category: { type: 'string' } } },
    })
  ),

  // ── Personalization & Settings (9) ──
  { name: 'get_theme', domain: 'appearance', description: 'Get current SIT Lab theme.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 2000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'change_theme', domain: 'appearance', description: 'Switch SIT Lab theme (light, dark, amoled, system).', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 2000, audit: true, inputSchema: z.object({ theme: z.enum(['light', 'dark', 'amoled', 'system']) }), jsonParameters: { type: 'object', required: ['theme'], properties: { theme: { type: 'string', enum: ['light', 'dark', 'amoled', 'system'] } } } },
  { name: 'get_language', domain: 'appearance', description: 'Get preferred Buddy AI language.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 2000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'change_language', domain: 'appearance', description: 'Change Buddy AI preferred language.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: true, timeoutMs: 2000, audit: true, inputSchema: z.object({ language: z.enum(['auto', 'en', 'kn', 'hi', 'kn-en']) }), jsonParameters: { type: 'object', required: ['language'], properties: { language: { type: 'string', enum: ['auto', 'en', 'kn', 'hi', 'kn-en'] } } } },
  { name: 'update_study_preferences', domain: 'appearance', description: 'Update personal attendance target or focus timer length.', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 2000, audit: true, inputSchema: z.object({ targetAttendance: z.number().min(50).max(100).optional(), focusDurationMinutes: z.number().int().min(5).max(120).optional() }), jsonParameters: { type: 'object', properties: { targetAttendance: { type: 'number' }, focusDurationMinutes: { type: 'number' } } } },
  { name: 'get_notification_preferences', domain: 'notifications', description: 'Read notification and class reminder preferences.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 2000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'update_notification_preferences', domain: 'notifications', description: 'Enable/disable notifications or reminder minutes (disabling always asks confirmation).', accessType: 'write', confirmation: 'always', reversible: true, timeoutMs: 2000, audit: true, inputSchema: z.object({ notificationsEnabled: z.boolean().optional(), classReminderMinutes: z.number().int().min(5).max(120).optional() }), jsonParameters: { type: 'object', properties: { notificationsEnabled: { type: 'boolean' }, classReminderMinutes: { type: 'number' } } } },
  { name: 'start_focus_session', domain: 'notifications', description: 'Navigate to Focus Mode with a requested duration and subject.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: false, timeoutMs: 2000, audit: true, inputSchema: z.object({ durationMinutes: z.number().int().min(5).max(120).optional(), subject: z.string().max(40).optional() }), jsonParameters: { type: 'object', properties: { durationMinutes: { type: 'number' }, subject: { type: 'string' } } } },
  { name: 'stop_focus_session', domain: 'notifications', description: 'Stop an active focus session reminder.', accessType: 'write', confirmation: 'auto_if_allowed', reversible: false, timeoutMs: 2000, audit: true, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },

  // ── Institutional Knowledge & Syllabus (4) ──
  { name: 'search_college_knowledge', domain: 'institutional', description: 'Search official SIT regulations, policies, and batch-specific documents in Supabase pgvector.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 8000, audit: false, inputSchema: z.object({ query: z.string().min(2).max(200) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'search_official_website', domain: 'institutional', description: 'Perform SSRF-safe live fetch on allowlisted sit.ac.in pages for fresh announcements/dates.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 10000, audit: false, inputSchema: z.object({ query: z.string().min(2).max(200) }), jsonParameters: { type: 'object', required: ['query'], properties: { query: { type: 'string' } } } },
  { name: 'get_latest_announcements', domain: 'institutional', description: 'Fetch approved cached SIT announcements.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 6000, audit: false, inputSchema: EmptyObj, jsonParameters: { type: 'object', properties: {} } },
  { name: 'get_subject_syllabus', domain: 'localRecords', description: 'Read saved syllabus modules and completion status.', accessType: 'read', confirmation: 'never', reversible: false, timeoutMs: 3000, audit: false, inputSchema: z.object({ subject: z.string().optional() }), jsonParameters: { type: 'object', properties: { subject: { type: 'string' } } } },
];

export const BUDDY_TOOL_MAP = new Map<string, BuddyToolSpec>(
  BUDDY_TOOL_REGISTRY.map((spec) => [spec.name, spec])
);

export function getToolSpec(name: string): BuddyToolSpec | undefined {
  return BUDDY_TOOL_MAP.get(name);
}

/**
 * Curated subset sent to OpenRouter function-calling so prompt token footprint stays lean
 * while exposing all core agentic read, calculation, navigation, and safe write operations.
 */
const OPENROUTER_CORE_TOOL_NAMES = new Set<string>([
  'get_student_dashboard_summary',
  'get_pending_tasks',
  'create_task',
  'complete_task',
  'update_task',
  'delete_task',
  'get_attendance_summary',
  'mark_attendance',
  'calculate_required_classes',
  'calculate_safe_absences',
  'calculate_cgpa',
  'calculate_required_sgpa',
  'simulate_grade_changes',
  'get_today_schedule',
  'get_tomorrow_schedule',
  'get_next_class',
  'get_free_time_slots',
  'get_upcoming_exams',
  'search_question_papers',
  'search_academic_resources',
  'create_personal_note',
  'search_personal_notes',
  'search_college_knowledge',
  'search_official_website',
  'change_theme',
  'change_language',
  'open_tasks',
  'open_attendance',
  'open_cgpa_calculator',
  'open_academic_library',
  'open_question_papers',
  'open_timetable',
]);

export function buildOpenRouterToolDefinitions() {
  return BUDDY_TOOL_REGISTRY.filter((t) => OPENROUTER_CORE_TOOL_NAMES.has(t.name)).map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.jsonParameters,
    },
  }));
}

export function modelSupportsToolCalling(modelId: string): boolean {
  const m = modelId.toLowerCase();
  if (m.includes('llama-3.2-3b') || m.includes('gemma-2') || m.includes('gemma-3-4b')) return false;
  return (
    m.includes('gpt-4') ||
    m.includes('gpt-5') ||
    m.includes('claude-3') ||
    m.includes('claude-4') ||
    m.includes('gemini-2') ||
    m.includes('gemini-1.5') ||
    m.includes('mistral-small') ||
    m.includes('mistral-large') ||
    m.includes('qwen3') ||
    m.includes('qwen-2.5') ||
    m.includes('deepseek-chat')
  );
}
