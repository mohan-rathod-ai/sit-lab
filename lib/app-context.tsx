'use client';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  AppData, loadData, saveData,
  Task, Note, Exam, StudySession, AttendanceRecord, ChatMessage, UserSettings, SubjectOverride,
  generateId, shouldResetRecurring
} from './store';
import { TimetableEntry } from './timetable-data';
import {
  setDataUserId,
  upsertTask, deleteTaskCloud,
  upsertNote, deleteNoteCloud,
  upsertExam, deleteExamCloud,
  upsertAttendance,
  pullFromCloud, flushOfflineQueue,
} from './supabase-data';
import { addOnlineListener } from './offline-db';

interface AppContextType {
  data: AppData;
  isLoaded: boolean;
  isSyncing: boolean;
  lastSynced: string | null;
  updateSettings: (s: Partial<UserSettings>) => void;
  // Tasks
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  completeTask: (id: string) => void;
  // Notes
  addNote: (n: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNote: (id: string, updates: Partial<Note>) => void;
  deleteNote: (id: string) => void;
  pinNote: (id: string) => void;
  // Exams
  addExam: (e: Omit<Exam, 'id' | 'createdAt'>) => void;
  updateExam: (id: string, updates: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  // Study Sessions
  addStudySession: (s: Omit<StudySession, 'id'>) => void;
  // Attendance
  addAttendance: (a: Omit<AttendanceRecord, 'id'>) => void;
  // Chat
  addChatMessage: (m: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearChat: () => void;
  // Timetable
  updateTimetable: (entries: TimetableEntry[]) => void;
  addTimetableEntry: (e: Omit<TimetableEntry, 'id'>) => void;
  deleteTimetableEntry: (id: string) => void;
  updateTimetableEntry: (id: string, updates: Partial<TimetableEntry>) => void;
  // Subject overrides (local-only)
  updateSubjectOverride: (subjectId: string, overrides: Partial<SubjectOverride>) => void;
  clearSubjectOverride: (subjectId: string) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>({
    timetable: [], tasks: [], notes: [], exams: [],
    studySessions: [], attendance: [], chatMessages: [],
    settings: {} as UserSettings
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const dataRef = useRef<AppData | null>(null);

  // ── Initial load + cloud merge ──────────────────────────────────────────────
  useEffect(() => {
    const loaded = loadData();

    // Reset recurring tasks
    const today = new Date().toISOString().split('T')[0];
    const updatedTasks = loaded.tasks.map(t => {
      if (shouldResetRecurring(t)) {
        return { ...t, status: 'pending' as const, completedAt: undefined, lastCompletedDate: t.lastCompletedDate };
      }
      return t;
    });
    const initial = { ...loaded, tasks: updatedTasks };
    setData(initial);
    dataRef.current = initial;
    setIsLoaded(true);
    saveData(initial);

    // Set user identity for Supabase sync
    const usn = loaded.settings.usn || 'anonymous';
    setDataUserId(usn);

    // Pull from cloud in background — merge newer cloud data
    if (typeof window !== 'undefined' && navigator.onLine) {
      setIsSyncing(true);
      pullFromCloud()
        .then(({ tasks: cloudTasks, notes: cloudNotes }) => {
          setData(prev => {
            // Merge: cloud items win if they're newer or not in local
            const localTaskIds = new Set(prev.tasks.map(t => t.id));
            const newTasks = cloudTasks.filter(ct => !localTaskIds.has(ct.id));

            const localNoteIds = new Set(prev.notes.map(n => n.id));
            const newNotes = cloudNotes.filter(cn => !localNoteIds.has(cn.id));

            if (newTasks.length === 0 && newNotes.length === 0) return prev;

            const merged = {
              ...prev,
              tasks: [...prev.tasks, ...newTasks],
              notes: [...prev.notes, ...newNotes],
            };
            saveData(merged);
            return merged;
          });
          setLastSynced(new Date().toLocaleTimeString());
        })
        .catch(() => {})
        .finally(() => setIsSyncing(false));
    }
  }, []);

  // ── Reconnect: flush offline queue then pull cloud ──────────────────────────
  useEffect(() => {
    const cleanup = addOnlineListener(async () => {
      if (!dataRef.current) return;
      setIsSyncing(true);
      try {
        const usn = dataRef.current.settings.usn || 'anonymous';
        setDataUserId(usn);
        await flushOfflineQueue();
        setLastSynced(new Date().toLocaleTimeString());
      } catch {
        // silent
      } finally {
        setIsSyncing(false);
      }
    });
    return cleanup;
  }, []);

  const persist = useCallback((newData: AppData) => {
    setData(newData);
    dataRef.current = newData;
    saveData(newData);
  }, []);

  // ── Settings ──────────────────────────────────────────────────────────────
  const updateSettings = useCallback((s: Partial<UserSettings>) => {
    setData((prev) => {
      const next = { ...prev, settings: { ...prev.settings, ...s } };
      dataRef.current = next;
      saveData(next);
      // Update Supabase user identity if USN changed
      if (s.usn) setDataUserId(s.usn);
      return next;
    });
  }, []);

  // ── Tasks ─────────────────────────────────────────────────────────────────
  const addTask = useCallback((t: Omit<Task, 'id' | 'createdAt'>) => {
    setData((prev) => {
      const newTask: Task = { ...t, id: generateId(), createdAt: new Date().toISOString() };
      const next = { ...prev, tasks: [...prev.tasks, newTask] };
      persist(next);
      upsertTask(newTask).catch(() => {}); // Fire-and-forget cloud sync
      return next;
    });
  }, [persist]);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    setData((prev) => {
      const next = { ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, ...updates } : t) };
      persist(next);
      const updated = next.tasks.find(t => t.id === id);
      if (updated) upsertTask(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, tasks: prev.tasks.filter(t => t.id !== id) };
      persist(next);
      deleteTaskCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  const completeTask = useCallback((id: string) => {
    setData((prev) => {
      const today = new Date().toISOString().split('T')[0];
      const next = {
        ...prev,
        tasks: prev.tasks.map(t => {
          if (t.id !== id) return t;
          const newStreak = (t.streakCount ?? 0) + 1;
          return {
            ...t,
            status: 'completed' as const,
            completedAt: new Date().toISOString(),
            lastCompletedDate: today,
            streakCount: t.recurring ? newStreak : t.streakCount,
          };
        }),
      };
      persist(next);
      const updated = next.tasks.find(t => t.id === id);
      if (updated) upsertTask(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  // ── Notes ─────────────────────────────────────────────────────────────────
  const addNote = useCallback((n: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setData((prev) => {
      const newNote: Note = { ...n, id: generateId(), createdAt: now, updatedAt: now };
      const next = { ...prev, notes: [...prev.notes, newNote] };
      persist(next);
      upsertNote(newNote).catch(() => {});
      return next;
    });
  }, [persist]);

  const updateNote = useCallback((id: string, updates: Partial<Note>) => {
    setData((prev) => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n)
      };
      persist(next);
      const updated = next.notes.find(n => n.id === id);
      if (updated) upsertNote(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteNote = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, notes: prev.notes.filter(n => n.id !== id) };
      persist(next);
      deleteNoteCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  const pinNote = useCallback((id: string) => {
    setData((prev) => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, isPinned: !n.isPinned, updatedAt: new Date().toISOString() } : n)
      };
      persist(next);
      const updated = next.notes.find(n => n.id === id);
      if (updated) upsertNote(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  // ── Exams ─────────────────────────────────────────────────────────────────
  const addExam = useCallback((e: Omit<Exam, 'id' | 'createdAt'>) => {
    setData((prev) => {
      const newExam: Exam = { ...e, id: generateId(), createdAt: new Date().toISOString() };
      const next = { ...prev, exams: [...prev.exams, newExam] };
      persist(next);
      upsertExam(newExam).catch(() => {});
      return next;
    });
  }, [persist]);

  const updateExam = useCallback((id: string, updates: Partial<Exam>) => {
    setData((prev) => {
      const next = { ...prev, exams: prev.exams.map(e => e.id === id ? { ...e, ...updates } : e) };
      persist(next);
      const updated = next.exams.find(e => e.id === id);
      if (updated) upsertExam(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteExam = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, exams: prev.exams.filter(e => e.id !== id) };
      persist(next);
      deleteExamCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  // ── Study Sessions ────────────────────────────────────────────────────────
  const addStudySession = useCallback((s: Omit<StudySession, 'id'>) => {
    setData((prev) => {
      const next = { ...prev, studySessions: [...prev.studySessions, { ...s, id: generateId() }] };
      persist(next); return next;
    });
  }, [persist]);

  // ── Attendance ────────────────────────────────────────────────────────────
  const addAttendance = useCallback((a: Omit<AttendanceRecord, 'id'>) => {
    setData((prev) => {
      const newRecord: AttendanceRecord = { ...a, id: generateId() };
      const next = { ...prev, attendance: [...prev.attendance, newRecord] };
      persist(next);
      upsertAttendance(newRecord).catch(() => {});
      return next;
    });
  }, [persist]);

  // ── Chat ──────────────────────────────────────────────────────────────────
  const addChatMessage = useCallback((m: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setData((prev) => {
      const msg: ChatMessage = { ...m, id: generateId(), timestamp: new Date().toISOString() };
      const next = { ...prev, chatMessages: [...prev.chatMessages, msg] };
      persist(next); return next;
    });
  }, [persist]);

  const clearChat = useCallback(() => {
    setData((prev) => {
      const next = { ...prev, chatMessages: [] };
      persist(next); return next;
    });
  }, [persist]);

  // ── Timetable (local only) ────────────────────────────────────────────────
  const updateTimetable = useCallback((entries: TimetableEntry[]) => {
    setData((prev) => { const next = { ...prev, timetable: entries }; persist(next); return next; });
  }, [persist]);

  const addTimetableEntry = useCallback((e: Omit<TimetableEntry, 'id'>) => {
    setData((prev) => {
      const next = { ...prev, timetable: [...prev.timetable, { ...e, id: generateId() }] };
      persist(next); return next;
    });
  }, [persist]);

  const deleteTimetableEntry = useCallback((id: string) => {
    setData((prev) => { const next = { ...prev, timetable: prev.timetable.filter(e => e.id !== id) }; persist(next); return next; });
  }, [persist]);

  const updateTimetableEntry = useCallback((id: string, updates: Partial<TimetableEntry>) => {
    setData((prev) => {
      const next = { ...prev, timetable: prev.timetable.map(e => e.id === id ? { ...e, ...updates } : e) };
      persist(next); return next;
    });
  }, [persist]);

  // ── Subject Overrides (local only) ───────────────────────────────────────
  const updateSubjectOverride = useCallback((subjectId: string, overrides: Partial<SubjectOverride>) => {
    setData((prev) => {
      const existing = prev.settings.subjectOverrides?.[subjectId] ?? {};
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          subjectOverrides: {
            ...(prev.settings.subjectOverrides ?? {}),
            [subjectId]: { ...existing, ...overrides },
          },
        },
      };
      persist(next); return next;
    });
  }, [persist]);

  const clearSubjectOverride = useCallback((subjectId: string) => {
    setData((prev) => {
      const overrides = { ...(prev.settings.subjectOverrides ?? {}) };
      delete overrides[subjectId];
      const next = { ...prev, settings: { ...prev.settings, subjectOverrides: overrides } };
      persist(next); return next;
    });
  }, [persist]);

  return (
    <AppContext.Provider value={{
      data, isLoaded, isSyncing, lastSynced,
      updateSettings,
      addTask, updateTask, deleteTask, completeTask,
      addNote, updateNote, deleteNote, pinNote,
      addExam, updateExam, deleteExam,
      addStudySession,
      addAttendance,
      addChatMessage, clearChat,
      updateTimetable, addTimetableEntry, deleteTimetableEntry, updateTimetableEntry,
      updateSubjectOverride, clearSubjectOverride,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
