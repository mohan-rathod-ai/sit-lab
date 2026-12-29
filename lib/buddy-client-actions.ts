// Real client-side action executor for Buddy AI — delegates strictly to existing AppContext methods.
// Enforces permissions, duplicate/idempotency checks, undo snapshots, and honest execution receipts.
import type {
  AppData,
  Task,
  Note,
  AttendanceRecord,
  SubjectAttendanceTotal,
  CGPASemester,
  UserSettings,
  Flashcard,
  StudySession,
} from './store';
import type { SubjectCode } from './timetable-data';
import {
  appendBuddyActivity,
  evaluateWritePermission,
  updateBuddyActivityStatus,
  type BuddyPermissionsMap,
  type BuddyUndoSnapshot,
} from './buddy-permissions';
import { findDuplicateTask } from './buddy-agent-engine';
import type { BuddyProposedAction } from './buddy-agent-registry';

export interface BuddyAppMutators {
  data: AppData;
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  completeTask: (id: string) => void;
  deleteTask: (id: string) => void;
  addNote: (n: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNote: (id: string, updates: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  addAttendance: (a: Omit<AttendanceRecord, 'id'>) => void;
  setSubjectAttendanceTotal: (subjectId: string, totals: SubjectAttendanceTotal) => void;
  removeSubjectAttendanceTotal: (subjectId: string) => void;
  setCgpaSemesters: (semesters: CGPASemester[]) => void;
  updateSettings: (s: Partial<UserSettings>) => void;
  addFlashcard: (c: Omit<Flashcard, 'id' | 'createdAt' | 'mastery'>) => void;
  deleteFlashcard: (id: string) => void;
  addStudySession: (s: Omit<StudySession, 'id'>) => void;
  importAllData: (imported: Partial<AppData>) => boolean;
}

export interface ClientActionResult {
  ok: boolean;
  message: string;
  activityId?: string;
  undoAvailable?: boolean;
  navigateTo?: string;
}

export function executeBuddyClientAction(
  action: BuddyProposedAction,
  ctx: BuddyAppMutators,
  permissions: BuddyPermissionsMap,
  options?: { userConfirmed?: boolean }
): ClientActionResult {
  const decision = evaluateWritePermission({
    permissions,
    domain: action.domain,
    confirmationPolicy: action.confirmationRequired ? 'always' : 'auto_if_allowed',
  });

  if (decision === 'deny') {
    return {
      ok: false,
      message: `Blocked by your Buddy AI permissions (${action.domain} is set to ${permissions[action.domain]}). Update it in Profile -> Buddy AI Permissions.`,
    };
  }

  if (decision === 'confirm' && !options?.userConfirmed) {
    return {
      ok: false,
      message: 'Please tap Confirm to approve this change.',
    };
  }

  const p = action.payload;
  const activityId = `actlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const recordSuccess = (message: string, undoSnapshot?: BuddyUndoSnapshot, route?: string): ClientActionResult => {
    appendBuddyActivity({
      id: activityId,
      toolName: action.toolName,
      domain: action.domain,
      summary: action.summary,
      status: 'executed',
      createdAt: now,
      undoSnapshot,
      route,
    });
    return {
      ok: true,
      message,
      activityId,
      undoAvailable: Boolean(undoSnapshot),
      navigateTo: route,
    };
  };

  const recordFailure = (message: string): ClientActionResult => {
    appendBuddyActivity({
      id: activityId,
      toolName: action.toolName,
      domain: action.domain,
      summary: action.summary,
      status: 'failed',
      createdAt: now,
      error: message,
    });
    return { ok: false, message, activityId };
  };

  try {
    switch (action.toolName) {
      case 'create_task': {
        const title = String(p.title || '').trim();
        if (title.length < 2) return recordFailure('Task title is missing.');
        const subjectId = typeof p.subjectId === 'string' && p.subjectId ? p.subjectId : undefined;
        const dueDate = typeof p.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dueDate) ? p.dueDate : undefined;
        const dueTime = typeof p.dueTime === 'string' && /^\d{2}:\d{2}$/.test(p.dueTime) ? p.dueTime : undefined;
        const priority = p.priority === 'high' || p.priority === 'low' ? p.priority : 'medium';

        // Duplicate prevention (idempotency check)
        const existingDup = findDuplicateTask(ctx.data.tasks, { title, subjectId, dueDate });
        if (existingDup) {
          return recordFailure(`Skipped duplicate — "${existingDup.title}" is already in your pending tasks.`);
        }

        const prevTaskIds = new Set(ctx.data.tasks.map((t) => t.id));
        const newTaskPayload: Omit<Task, 'id' | 'createdAt'> = {
          title,
          subjectId,
          dueDate,
          dueTime,
          priority,
          category: p.category === 'personal' || p.category === 'practice' ? p.category : 'academic',
          description: typeof p.description === 'string' ? p.description.slice(0, 300) : undefined,
          reminderMinutes: typeof p.reminderMinutes === 'number' ? p.reminderMinutes : undefined,
          status: 'pending',
        };
        ctx.addTask(newTaskPayload);

        // Snapshot exact prev tasks for reliable undo
        const undoSnapshot: BuddyUndoSnapshot = {
          kind: 'restore_task',
          task: { __replaceAllTaskIds: Array.from(prevTaskIds), mode: 'create_undo', title },
        };
        return recordSuccess(
          `Added task "${title}"${dueDate ? ` (due ${dueDate})` : ''}.`,
          undoSnapshot,
          '/tasks'
        );
      }

      case 'create_subtasks': {
        const subtasks = Array.isArray(p.subtasks) ? p.subtasks.map(String).filter((s) => s.trim().length >= 2).slice(0, 8) : [];
        if (subtasks.length === 0) return recordFailure('No subtasks provided.');
        const subjectId = typeof p.subjectId === 'string' ? p.subjectId : undefined;
        const dueDate = typeof p.dueDate === 'string' ? p.dueDate : undefined;
        let createdCount = 0;
        let skippedCount = 0;
        for (const sub of subtasks) {
          const title = sub.trim();
          if (findDuplicateTask(ctx.data.tasks, { title, subjectId, dueDate })) {
            skippedCount++;
            continue;
          }
          ctx.addTask({
            title,
            subjectId,
            dueDate,
            priority: p.priority === 'high' ? 'high' : 'medium',
            category: 'academic',
            description: typeof p.parentTitle === 'string' ? `Part of: ${p.parentTitle}` : undefined,
            status: 'pending',
          });
          createdCount++;
        }
        return recordSuccess(
          `Created ${createdCount} study task(s)${skippedCount > 0 ? ` (${skippedCount} duplicate(s) skipped)` : ''}.`,
          undefined,
          '/tasks'
        );
      }

      case 'complete_task': {
        const taskId = String(p.taskId || '');
        const existing = ctx.data.tasks.find((t) => t.id === taskId);
        if (!existing) return recordFailure('Could not find that task anymore.');
        const snapshot: BuddyUndoSnapshot = { kind: 'restore_task', task: { ...existing } };
        ctx.completeTask(existing.id);
        return recordSuccess(`Completed "${existing.title}".`, snapshot, '/tasks');
      }

      case 'reopen_task': {
        const taskId = String(p.taskId || '');
        const existing = ctx.data.tasks.find((t) => t.id === taskId);
        if (!existing) return recordFailure('Could not find that task anymore.');
        const snapshot: BuddyUndoSnapshot = { kind: 'restore_task', task: { ...existing } };
        ctx.updateTask(existing.id, { status: 'pending', completedAt: undefined });
        return recordSuccess(`Reopened "${existing.title}".`, snapshot, '/tasks');
      }

      case 'update_task':
      case 'set_task_priority':
      case 'set_task_reminder': {
        const taskId = String(p.taskId || '');
        const existing = ctx.data.tasks.find((t) => t.id === taskId);
        if (!existing) return recordFailure('Could not find that task to update.');
        const snapshot: BuddyUndoSnapshot = { kind: 'restore_task', task: { ...existing } };
        const updates: Partial<Task> = {};
        if (typeof p.title === 'string' && p.title.trim()) updates.title = p.title.trim().slice(0, 120);
        if (typeof p.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dueDate)) updates.dueDate = p.dueDate;
        if (typeof p.dueTime === 'string' && /^\d{2}:\d{2}$/.test(p.dueTime)) updates.dueTime = p.dueTime;
        if (p.priority === 'high' || p.priority === 'medium' || p.priority === 'low') updates.priority = p.priority;
        if (typeof p.reminderMinutes === 'number') updates.reminderMinutes = p.reminderMinutes;
        ctx.updateTask(existing.id, updates);
        return recordSuccess(`Updated "${existing.title}".`, snapshot, '/tasks');
      }

      case 'delete_task': {
        const taskId = String(p.taskId || '');
        const existing = ctx.data.tasks.find((t) => t.id === taskId);
        if (!existing) return recordFailure('Task was already removed.');
        const snapshot: BuddyUndoSnapshot = { kind: 'restore_task', task: { ...existing } };
        ctx.deleteTask(existing.id);
        return recordSuccess(`Deleted "${existing.title}".`, snapshot, '/tasks');
      }

      case 'mark_attendance': {
        const subjectId = String(p.subjectId || '') as SubjectCode;
        const status = p.status === 'absent' ? 'absent' : 'present';
        const date = typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date)
          ? p.date
          : new Date().toISOString().slice(0, 10);
        const classId = typeof p.classId === 'string' ? p.classId : undefined;
        if (!subjectId) return recordFailure('Subject could not be resolved for attendance.');

        // Duplicate prevention: prevent logging identical subject+date+classId twice
        const dup = ctx.data.attendance.find(
          (a) => a.subjectId === subjectId && a.date === date && (classId ? a.classId === classId : !a.classId)
        );
        if (dup) {
          return recordFailure(
            `Personal attendance for ${subjectId} on ${date} is already logged as ${dup.status}. Ask to "update" it if you want to correct it.`
          );
        }

        const undoSnapshot: BuddyUndoSnapshot = {
          kind: 'restore_attendance',
          prevRecords: ctx.data.attendance.map((r) => ({ ...r })),
          prevTotals: { ...(ctx.data.attendanceTotals || {}) },
        };
        ctx.addAttendance({ subjectId, date, status, classId });
        const cur = ctx.data.attendanceTotals?.[subjectId] ?? { present: 0, total: 0 };
        ctx.setSubjectAttendanceTotal(subjectId, {
          present: cur.present + (status === 'present' ? 1 : 0),
          total: cur.total + 1,
        });
        const newPresent = cur.present + (status === 'present' ? 1 : 0);
        const newTotal = cur.total + 1;
        const pct = newTotal > 0 ? ((newPresent / newTotal) * 100).toFixed(1) : '0.0';
        return recordSuccess(
          `Personal tracker updated: ${subjectId} marked ${status} on ${date} (${newPresent}/${newTotal} = ${pct}%). Official SIT records are unchanged.`,
          undoSnapshot,
          '/attendance'
        );
      }

      case 'update_attendance': {
        const subjectId = String(p.subjectId || '') as SubjectCode;
        if (!subjectId) return recordFailure('Subject missing for attendance correction.');
        const undoSnapshot: BuddyUndoSnapshot = {
          kind: 'restore_attendance',
          prevRecords: ctx.data.attendance.map((r) => ({ ...r })),
          prevTotals: { ...(ctx.data.attendanceTotals || {}) },
        };
        if (typeof p.present === 'number' && typeof p.total === 'number' && p.total >= 0) {
          ctx.setSubjectAttendanceTotal(subjectId, { present: p.present, total: p.total });
          const pct = p.total > 0 ? ((Math.min(p.present, p.total) / p.total) * 100).toFixed(1) : '0.0';
          return recordSuccess(
            `Updated personal attendance for ${subjectId} to ${Math.min(p.present, p.total)}/${p.total} (${pct}%).`,
            undoSnapshot,
            '/attendance'
          );
        }
        const date = typeof p.date === 'string' ? p.date : new Date().toISOString().slice(0, 10);
        const newStatus: 'present' | 'absent' = p.status === 'absent' ? 'absent' : 'present';
        const matchIdx = ctx.data.attendance.findIndex((a) => a.subjectId === subjectId && a.date === date);
        if (matchIdx === -1) return recordFailure(`No personal attendance entry found for ${subjectId} on ${date}.`);
        const prevEntry = ctx.data.attendance[matchIdx];
        if (prevEntry.status === newStatus) return recordSuccess(`${subjectId} on ${date} is already ${newStatus}.`);
        const updatedRecords = ctx.data.attendance.map((r, i) => (i === matchIdx ? { ...r, status: newStatus } : r));
        const cur = ctx.data.attendanceTotals?.[subjectId] ?? { present: 0, total: 1 };
        const nextPresent = Math.max(0, Math.min(cur.total, cur.present + (newStatus === 'present' ? 1 : -1)));
        ctx.importAllData({
          attendance: updatedRecords,
          attendanceTotals: { ...(ctx.data.attendanceTotals || {}), [subjectId]: { present: nextPresent, total: cur.total } },
        });
        return recordSuccess(
          `Corrected ${subjectId} on ${date} from ${prevEntry.status} to ${newStatus} (now ${nextPresent}/${cur.total}).`,
          undoSnapshot,
          '/attendance'
        );
      }

      case 'save_grade_records': {
        const label = String(p.label || '').trim();
        const courses = Array.isArray(p.courses) ? p.courses : [];
        if (!label || courses.length === 0) return recordFailure('Semester label and course list are required.');
        const undoSnapshot: BuddyUndoSnapshot = {
          kind: 'restore_cgpa',
          prevSemesters: JSON.parse(JSON.stringify(ctx.data.cgpaSemesters || [])),
        };
        const nextSem: CGPASemester = {
          id: `sem_${Date.now()}`,
          label,
          courses: courses.map((c: Record<string, unknown>, idx: number) => ({
            id: `c_${Date.now()}_${idx}`,
            name: String(c.name || `Course ${idx + 1}`),
            credits: Number(c.credits) || 3,
            gradePoint: Math.max(0, Math.min(10, Number(c.gradePoint) || 0)),
          })),
        };
        ctx.setCgpaSemesters([...(ctx.data.cgpaSemesters || []), nextSem]);
        return recordSuccess(`Saved "${label}" (${nextSem.courses.length} courses) to your CGPA Calculator.`, undoSnapshot, '/cgpa');
      }

      case 'create_personal_note': {
        const title = String(p.title || '').trim();
        const content = String(p.content || '').trim();
        if (!title || !content) return recordFailure('Note title and content are required.');
        const category = p.category === 'homework' || p.category === 'important' || p.category === 'reminder' ? p.category : 'study';
        ctx.addNote({
          title: title.slice(0, 120),
          content: content.slice(0, 5000),
          category,
          subjectId: typeof p.subjectId === 'string' ? (p.subjectId as SubjectCode) : undefined,
          isPinned: false,
        });
        return recordSuccess(`Saved note "${title}".`, undefined, '/notes');
      }

      case 'update_personal_note': {
        const noteId = String(p.noteId || '');
        const existing = ctx.data.notes.find((n) => n.id === noteId);
        if (!existing) return recordFailure('Could not find that note.');
        const undoSnapshot: BuddyUndoSnapshot = { kind: 'restore_note', note: { ...existing } };
        ctx.updateNote(existing.id, { content: String(p.content || existing.content).slice(0, 5000) });
        return recordSuccess(`Updated note "${existing.title}".`, undoSnapshot, '/notes');
      }

      case 'change_theme': {
        const theme = p.theme;
        if (theme !== 'light' && theme !== 'dark' && theme !== 'amoled' && theme !== 'system') {
          return recordFailure('Unsupported theme value.');
        }
        const undoSnapshot: BuddyUndoSnapshot = {
          kind: 'restore_settings',
          prevSettings: { theme: ctx.data.settings.theme },
        };
        ctx.updateSettings({ theme });
        return recordSuccess(`Switched theme to ${theme}.`, undoSnapshot, '/profile/appearance');
      }

      case 'change_language': {
        const lang = p.language;
        if (lang !== 'auto' && lang !== 'en' && lang !== 'kn' && lang !== 'hi' && lang !== 'kn-en') {
          return recordFailure('Unsupported language option.');
        }
        return recordSuccess(`Preferred Buddy AI language set to ${lang}.`);
      }

      case 'update_study_preferences': {
        const updates: Partial<UserSettings> = {};
        const prev: Record<string, unknown> = {};
        if (typeof p.targetAttendance === 'number') {
          prev.targetAttendance = ctx.data.settings.targetAttendance;
          updates.targetAttendance = Math.min(100, Math.max(50, p.targetAttendance));
        }
        if (typeof p.focusDurationMinutes === 'number') {
          prev.focusDurationMinutes = ctx.data.settings.focusDurationMinutes;
          updates.focusDurationMinutes = Math.min(120, Math.max(5, Math.round(p.focusDurationMinutes)));
        }
        ctx.updateSettings(updates);
        return recordSuccess('Updated study preferences.', { kind: 'restore_settings', prevSettings: prev }, '/profile/attendance');
      }

      case 'update_notification_preferences': {
        const updates: Partial<UserSettings> = {};
        const prev: Record<string, unknown> = {};
        if (typeof p.notificationsEnabled === 'boolean') {
          prev.notificationsEnabled = ctx.data.settings.notificationsEnabled;
          updates.notificationsEnabled = p.notificationsEnabled;
        }
        if (typeof p.classReminderMinutes === 'number') {
          prev.classReminderMinutes = ctx.data.settings.classReminderMinutes;
          updates.classReminderMinutes = Math.min(120, Math.max(5, Math.round(p.classReminderMinutes)));
        }
        ctx.updateSettings(updates);
        return recordSuccess('Updated notification preferences.', { kind: 'restore_settings', prevSettings: prev }, '/profile/notifications');
      }

      case 'start_focus_session': {
        const duration = typeof p.durationMinutes === 'number' ? p.durationMinutes : ctx.data.settings.focusDurationMinutes ?? 25;
        ctx.addStudySession({
          subjectId: (typeof p.subjectId === 'string' && p.subjectId ? p.subjectId : 'OS') as SubjectCode,
          startedAt: new Date().toISOString(),
          durationMinutes: duration,
          type: 'pomodoro',
        });
        return recordSuccess(`Started a ${duration}-minute focus session.`, undefined, '/focus');
      }

      case 'stop_focus_session': {
        return recordSuccess('Ready to stop the active timer in Focus Mode.', undefined, '/focus');
      }

      default:
        return recordFailure(`Unsupported action: ${action.toolName}`);
    }
  } catch (err) {
    return recordFailure(err instanceof Error ? err.message : 'Action failed unexpectedly.');
  }
}

export function undoBuddyActivity(
  activityId: string,
  snapshot: BuddyUndoSnapshot,
  ctx: BuddyAppMutators
): { ok: boolean; message: string } {
  try {
    switch (snapshot.kind) {
      case 'delete_task':
        ctx.deleteTask(snapshot.taskId);
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Undid task creation.' };

      case 'restore_task': {
        const raw = snapshot.task;
        if (raw.mode === 'create_undo' && Array.isArray(raw.__replaceAllTaskIds)) {
          const keepIds = new Set(raw.__replaceAllTaskIds.map(String));
          const removed = ctx.data.tasks.find((t) => !keepIds.has(t.id) && t.title === raw.title);
          if (removed) {
            ctx.deleteTask(removed.id);
            updateBuddyActivityStatus(activityId, 'undone');
            return { ok: true, message: `Removed "${removed.title}".` };
          }
          return { ok: false, message: 'Task was already modified or removed.' };
        }
        const prevTask = raw as unknown as Task;
        const exists = ctx.data.tasks.some((t) => t.id === prevTask.id);
        if (exists) {
          ctx.updateTask(prevTask.id, prevTask);
        } else {
          ctx.importAllData({ tasks: [...ctx.data.tasks, prevTask] });
        }
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: `Restored "${prevTask.title}".` };
      }

      case 'restore_attendance':
        ctx.importAllData({
          attendance: snapshot.prevRecords as unknown as AttendanceRecord[],
          attendanceTotals: snapshot.prevTotals,
        });
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Reverted personal attendance change.' };

      case 'restore_cgpa':
        ctx.setCgpaSemesters(snapshot.prevSemesters as unknown as CGPASemester[]);
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Reverted CGPA records.' };

      case 'restore_note': {
        const prevNote = snapshot.note as unknown as Note;
        const exists = ctx.data.notes.some((n) => n.id === prevNote.id);
        if (exists) ctx.updateNote(prevNote.id, prevNote);
        else ctx.importAllData({ notes: [...ctx.data.notes, prevNote] });
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: `Restored note "${prevNote.title}".` };
      }

      case 'delete_note':
        ctx.deleteNote(snapshot.noteId);
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Removed created note.' };

      case 'restore_settings':
        ctx.updateSettings(snapshot.prevSettings as Partial<UserSettings>);
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Restored previous setting.' };

      case 'delete_flashcard':
        ctx.deleteFlashcard(snapshot.cardId);
        updateBuddyActivityStatus(activityId, 'undone');
        return { ok: true, message: 'Removed flashcard.' };

      default:
        return { ok: false, message: 'This action cannot be undone.' };
    }
  } catch {
    return { ok: false, message: 'Failed to undo action.' };
  }
}
