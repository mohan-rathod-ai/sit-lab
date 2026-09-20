/**
 * ClassFlow AI — Supabase Data Sync Layer
 *
 * Dual-sync: every operation saves locally first, then pushes to Supabase.
 * If Supabase is unavailable, changes are queued in IndexedDB for later sync.
 * On reconnect, the queue is flushed automatically via the Service Worker.
 */

import { supabase, SupabaseTask, SupabaseNote, SupabaseExam, SupabaseAttendance } from './supabase';
import { Task, Note, Exam, AttendanceRecord } from './store';
import { queueOfflineChange, isOnline } from './offline-db';

// ─── User Identity ────────────────────────────────────────────────────────────

// We use the USN as the user_id (no auth needed — RLS uses this)
let _userId = 'anonymous';
export function setDataUserId(usn: string) {
  _userId = usn || 'anonymous';
}
export function getDataUserId() { return _userId; }

// ─── Tasks ────────────────────────────────────────────────────────────────────

function taskToSupabase(task: Task): SupabaseTask {
  return {
    id: task.id,
    user_id: _userId,
    title: task.title,
    subject_id: task.subjectId,
    description: task.description,
    priority: task.priority,
    category: task.category,
    due_date: task.dueDate,
    due_time: task.dueTime,
    estimated_minutes: task.estimatedMinutes,
    status: task.status,
    reminder_minutes: task.reminderMinutes,
    recurring: task.recurring,
    streak_count: task.streakCount,
    last_completed_date: task.lastCompletedDate,
    is_morning_task: task.isMorningTask,
    completed_at: task.completedAt,
    created_at: task.createdAt,
    updated_at: new Date().toISOString(),
  };
}

export async function upsertTask(task: Task): Promise<void> {
  const row = taskToSupabase(task);
  if (!isOnline()) {
    await queueOfflineChange({ id: `task-${task.id}-${Date.now()}`, table: 'tasks', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
    return;
  }
  try {
    await supabase.from('tasks').upsert(row, { onConflict: 'id' });
  } catch {
    await queueOfflineChange({ id: `task-${task.id}-${Date.now()}`, table: 'tasks', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
  }
}

export async function deleteTaskCloud(id: string): Promise<void> {
  if (!isOnline()) {
    await queueOfflineChange({ id: `del-task-${id}-${Date.now()}`, table: 'tasks', action: 'DELETE', payload: { id } });
    return;
  }
  try {
    await supabase.from('tasks').delete().eq('id', id).eq('user_id', _userId);
  } catch {
    await queueOfflineChange({ id: `del-task-${id}-${Date.now()}`, table: 'tasks', action: 'DELETE', payload: { id } });
  }
}

export async function fetchCloudTasks(): Promise<Task[]> {
  try {
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', _userId)
      .order('created_at', { ascending: false });
    if (error || !data) return [];
    return data.map((r: SupabaseTask): Task => ({
      id: r.id,
      title: r.title,
      subjectId: r.subject_id as Task['subjectId'],
      description: r.description,
      priority: r.priority,
      category: r.category,
      dueDate: r.due_date,
      dueTime: r.due_time,
      estimatedMinutes: r.estimated_minutes,
      status: r.status,
      reminderMinutes: r.reminder_minutes,
      recurring: r.recurring,
      streakCount: r.streak_count,
      lastCompletedDate: r.last_completed_date,
      isMorningTask: r.is_morning_task,
      completedAt: r.completed_at,
      createdAt: r.created_at,
    }));
  } catch {
    return [];
  }
}

// ─── Notes ────────────────────────────────────────────────────────────────────

function noteToSupabase(note: Note): SupabaseNote {
  return {
    id: note.id,
    user_id: _userId,
    title: note.title,
    content: note.content,
    category: note.category,
    is_pinned: note.isPinned,
    image_url: note.imageBase64 ? '[base64-local-only]' : undefined, // Don't upload base64 to cloud
    created_at: note.createdAt,
    updated_at: note.updatedAt,
  };
}

export async function upsertNote(note: Note): Promise<void> {
  const row = noteToSupabase(note);
  if (!isOnline()) {
    await queueOfflineChange({ id: `note-${note.id}-${Date.now()}`, table: 'notes', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
    return;
  }
  try {
    await supabase.from('notes').upsert(row, { onConflict: 'id' });
  } catch {
    await queueOfflineChange({ id: `note-${note.id}-${Date.now()}`, table: 'notes', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
  }
}

export async function deleteNoteCloud(id: string): Promise<void> {
  if (!isOnline()) {
    await queueOfflineChange({ id: `del-note-${id}-${Date.now()}`, table: 'notes', action: 'DELETE', payload: { id } });
    return;
  }
  try {
    await supabase.from('notes').delete().eq('id', id).eq('user_id', _userId);
  } catch {
    await queueOfflineChange({ id: `del-note-${id}-${Date.now()}`, table: 'notes', action: 'DELETE', payload: { id } });
  }
}

export async function fetchCloudNotes(): Promise<Note[]> {
  try {
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', _userId)
      .order('updated_at', { ascending: false });
    if (error || !data) return [];
    return data.map((r: SupabaseNote): Note => ({
      id: r.id,
      title: r.title,
      content: r.content,
      category: r.category,
      isPinned: r.is_pinned,
      imageBase64: undefined, // base64 stored locally only
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  } catch {
    return [];
  }
}

// ─── Exams ────────────────────────────────────────────────────────────────────

function examToSupabase(exam: Exam): SupabaseExam {
  return {
    id: exam.id,
    user_id: _userId,
    title: exam.title,
    subject_id: exam.subjectId,
    date: exam.date,
    time: exam.time,
    room: exam.room,
    syllabus: exam.syllabus,
    preparation_percent: exam.preparationPercent,
    created_at: exam.createdAt,
    updated_at: new Date().toISOString(),
  };
}

export async function upsertExam(exam: Exam): Promise<void> {
  const row = examToSupabase(exam);
  if (!isOnline()) {
    await queueOfflineChange({ id: `exam-${exam.id}-${Date.now()}`, table: 'exams', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
    return;
  }
  try {
    await supabase.from('exams').upsert(row, { onConflict: 'id' });
  } catch {
    await queueOfflineChange({ id: `exam-${exam.id}-${Date.now()}`, table: 'exams', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
  }
}

export async function deleteExamCloud(id: string): Promise<void> {
  if (!isOnline()) {
    await queueOfflineChange({ id: `del-exam-${id}-${Date.now()}`, table: 'exams', action: 'DELETE', payload: { id } });
    return;
  }
  try {
    await supabase.from('exams').delete().eq('id', id).eq('user_id', _userId);
  } catch {
    await queueOfflineChange({ id: `del-exam-${id}-${Date.now()}`, table: 'exams', action: 'DELETE', payload: { id } });
  }
}

// ─── Attendance ───────────────────────────────────────────────────────────────

function attendanceToSupabase(a: AttendanceRecord): SupabaseAttendance {
  return {
    id: a.id,
    user_id: _userId,
    subject_id: a.subjectId,
    date: a.date,
    status: a.status,
    class_id: a.classId,
    created_at: new Date().toISOString(),
  };
}

export async function upsertAttendance(record: AttendanceRecord): Promise<void> {
  const row = attendanceToSupabase(record);
  if (!isOnline()) {
    await queueOfflineChange({ id: `att-${record.id}-${Date.now()}`, table: 'attendance_records', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
    return;
  }
  try {
    await supabase.from('attendance_records').upsert(row, { onConflict: 'id' });
  } catch {
    await queueOfflineChange({ id: `att-${record.id}-${Date.now()}`, table: 'attendance_records', action: 'INSERT', payload: row as unknown as Record<string, unknown> });
  }
}

// ─── Full Cloud Sync (called on reconnect / app start) ────────────────────────

export interface CloudSyncResult {
  tasks: number;
  notes: number;
  synced: boolean;
}

export async function pullFromCloud(): Promise<{
  tasks: Task[];
  notes: Note[];
}> {
  const [tasks, notes] = await Promise.all([
    fetchCloudTasks(),
    fetchCloudNotes(),
  ]);
  return { tasks, notes };
}

export async function flushOfflineQueue(): Promise<CloudSyncResult> {
  const { getPendingSync, removeSyncItem } = await import('./offline-db');
  const pending = await getPendingSync();
  let synced = 0;

  for (const item of pending) {
    try {
      if (item.action === 'INSERT') {
        const { error } = await supabase.from(item.table).upsert(item.payload as Record<string, unknown>, { onConflict: 'id' });
        if (!error) { await removeSyncItem(item.id); synced++; }
      } else if (item.action === 'DELETE') {
        const { error } = await supabase.from(item.table).delete().eq('id', item.payload.id).eq('user_id', _userId);
        if (!error) { await removeSyncItem(item.id); synced++; }
      }
    } catch { /* leave in queue */ }
  }

  return { tasks: 0, notes: 0, synced: synced > 0 };
}
