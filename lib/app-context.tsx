'use client';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  AppData, loadData, saveData, resetData,
  Task, Note, Exam, StudySession, AttendanceRecord, SubjectAttendanceTotal,
  CGPASemester, SyllabusModule, Flashcard,
  ChatMessage, UserSettings, SubjectOverride, CustomSubject, SupportEntry,
  generateId, shouldResetRecurring,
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
  toggleFavoriteNote: (id: string) => void;
  // Exams
  addExam: (e: Omit<Exam, 'id' | 'createdAt'>) => void;
  updateExam: (id: string, updates: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  // Study Sessions
  addStudySession: (s: Omit<StudySession, 'id'>) => void;
  // Attendance
  addAttendance: (a: Omit<AttendanceRecord, 'id'>) => void;
  setSubjectAttendanceTotal: (subjectId: string, totals: SubjectAttendanceTotal) => void;
  removeSubjectAttendanceTotal: (subjectId: string) => void;
  // CGPA
  setCgpaSemesters: (semesters: CGPASemester[]) => void;
  // Syllabus
  toggleSyllabusModule: (id: string) => void;
  addSyllabusModule: (m: Omit<SyllabusModule, 'id'>) => void;
  deleteSyllabusModule: (id: string) => void;
  // Flashcards
  addFlashcard: (c: Omit<Flashcard, 'id' | 'createdAt' | 'mastery'>) => void;
  updateFlashcard: (id: string, updates: Partial<Flashcard>) => void;
  deleteFlashcard: (id: string) => void;
  // Chat
  addChatMessage: (m: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearChat: () => void;
  // Timetable
  updateTimetable: (entries: TimetableEntry[]) => void;
  addTimetableEntry: (e: Omit<TimetableEntry, 'id'>) => void;
  deleteTimetableEntry: (id: string) => void;
  updateTimetableEntry: (id: string, updates: Partial<TimetableEntry>) => void;
  // Subject overrides & custom subjects
  updateSubjectOverride: (subjectId: string, overrides: Partial<SubjectOverride>) => void;
  clearSubjectOverride: (subjectId: string) => void;
  addCustomSubject: (subject: Omit<CustomSubject, 'id'>) => void;
  updateCustomSubject: (id: string, updates: Partial<CustomSubject>) => void;
  deleteCustomSubject: (id: string) => void;
  // Support entries (local bug reports & feedback)
  addSupportEntry: (entry: Omit<SupportEntry, 'id' | 'createdAt'>) => SupportEntry;
  deleteSupportEntry: (id: string) => void;
  // Session & sync
  signOutSession: () => void;
  resumeSession: () => void;
  manualSync: () => Promise<{ ok: boolean; message: string }>;
  // Backup / Reset
  importAllData: (imported: Partial<AppData>) => boolean;
  resetAllData: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>({
    timetable: [],
    tasks: [],
    notes: [],
    exams: [],
    studySessions: [],
    attendance: [],
    attendanceTotals: {},
    cgpaSemesters: [],
    syllabusModules: [],
    flashcards: [],
    chatMessages: [],
    customSubjects: [],
    supportEntries: [],
    settings: {} as UserSettings,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const dataRef = useRef<AppData | null>(null);

  useEffect(() => {
    const loaded = loadData();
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

    const usn = loaded.settings.usn || 'anonymous';
    setDataUserId(usn);

    if (
      typeof window !== 'undefined' &&
      navigator.onLine &&
      !loaded.settings.privacyLocalOnly
    ) {
      setIsSyncing(true);
      pullFromCloud()
        .then(({ tasks: cloudTasks, notes: cloudNotes }) => {
          setData(prev => {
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
            dataRef.current = merged;
            return merged;
          });
          setLastSynced(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        })
        .catch(() => {})
        .finally(() => setIsSyncing(false));
    }
  }, []);

  useEffect(() => {
    const cleanup = addOnlineListener(async () => {
      if (!dataRef.current || dataRef.current.settings.privacyLocalOnly) return;
      setIsSyncing(true);
      try {
        const usn = dataRef.current.settings.usn || 'anonymous';
        setDataUserId(usn);
        await flushOfflineQueue();
        setLastSynced(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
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

  const updateSettings = useCallback((s: Partial<UserSettings>) => {
    setData(prev => {
      const next = { ...prev, settings: { ...prev.settings, ...s } };
      dataRef.current = next;
      saveData(next);
      if (s.usn) setDataUserId(s.usn);
      return next;
    });
  }, []);

  const addTask = useCallback((t: Omit<Task, 'id' | 'createdAt'>) => {
    setData(prev => {
      const newTask: Task = { ...t, id: generateId(), createdAt: new Date().toISOString() };
      const next = { ...prev, tasks: [...prev.tasks, newTask] };
      persist(next);
      if (!prev.settings.privacyLocalOnly) upsertTask(newTask).catch(() => {});
      return next;
    });
  }, [persist]);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    setData(prev => {
      const next = { ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, ...updates } : t) };
      persist(next);
      const updated = next.tasks.find(t => t.id === id);
      if (updated && !prev.settings.privacyLocalOnly) upsertTask(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteTask = useCallback((id: string) => {
    setData(prev => {
      const next = { ...prev, tasks: prev.tasks.filter(t => t.id !== id) };
      persist(next);
      if (!prev.settings.privacyLocalOnly) deleteTaskCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  const completeTask = useCallback((id: string) => {
    setData(prev => {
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
      if (updated && !prev.settings.privacyLocalOnly) upsertTask(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const addNote = useCallback((n: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setData(prev => {
      const newNote: Note = { ...n, id: generateId(), createdAt: now, updatedAt: now };
      const next = { ...prev, notes: [...prev.notes, newNote] };
      persist(next);
      if (!prev.settings.privacyLocalOnly) upsertNote(newNote).catch(() => {});
      return next;
    });
  }, [persist]);

  const updateNote = useCallback((id: string, updates: Partial<Note>) => {
    setData(prev => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n),
      };
      persist(next);
      const updated = next.notes.find(n => n.id === id);
      if (updated && !prev.settings.privacyLocalOnly) upsertNote(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteNote = useCallback((id: string) => {
    setData(prev => {
      const next = { ...prev, notes: prev.notes.filter(n => n.id !== id) };
      persist(next);
      if (!prev.settings.privacyLocalOnly) deleteNoteCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  const pinNote = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, isPinned: !n.isPinned, updatedAt: new Date().toISOString() } : n),
      };
      persist(next);
      const updated = next.notes.find(n => n.id === id);
      if (updated && !prev.settings.privacyLocalOnly) upsertNote(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const toggleFavoriteNote = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, isFavorite: !n.isFavorite, updatedAt: new Date().toISOString() } : n),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const addExam = useCallback((e: Omit<Exam, 'id' | 'createdAt'>) => {
    setData(prev => {
      const newExam: Exam = { ...e, id: generateId(), createdAt: new Date().toISOString() };
      const next = { ...prev, exams: [...prev.exams, newExam] };
      persist(next);
      if (!prev.settings.privacyLocalOnly) upsertExam(newExam).catch(() => {});
      return next;
    });
  }, [persist]);

  const updateExam = useCallback((id: string, updates: Partial<Exam>) => {
    setData(prev => {
      const next = { ...prev, exams: prev.exams.map(e => e.id === id ? { ...e, ...updates } : e) };
      persist(next);
      const updated = next.exams.find(e => e.id === id);
      if (updated && !prev.settings.privacyLocalOnly) upsertExam(updated).catch(() => {});
      return next;
    });
  }, [persist]);

  const deleteExam = useCallback((id: string) => {
    setData(prev => {
      const next = { ...prev, exams: prev.exams.filter(e => e.id !== id) };
      persist(next);
      if (!prev.settings.privacyLocalOnly) deleteExamCloud(id).catch(() => {});
      return next;
    });
  }, [persist]);

  const addStudySession = useCallback((s: Omit<StudySession, 'id'>) => {
    setData(prev => {
      const next = { ...prev, studySessions: [...prev.studySessions, { ...s, id: generateId() }] };
      persist(next);
      return next;
    });
  }, [persist]);

  const addAttendance = useCallback((a: Omit<AttendanceRecord, 'id'>) => {
    setData(prev => {
      const newRecord: AttendanceRecord = { ...a, id: generateId() };
      const next = { ...prev, attendance: [...prev.attendance, newRecord] };
      persist(next);
      if (!prev.settings.privacyLocalOnly) upsertAttendance(newRecord).catch(() => {});
      return next;
    });
  }, [persist]);

  const setSubjectAttendanceTotal = useCallback((subjectId: string, totals: SubjectAttendanceTotal) => {
    setData(prev => {
      const safeTotal = Math.max(0, Math.floor(totals.total));
      const safePresent = Math.max(0, Math.min(safeTotal, Math.floor(totals.present)));
      const next = {
        ...prev,
        attendanceTotals: {
          ...(prev.attendanceTotals ?? {}),
          [subjectId]: { present: safePresent, total: safeTotal },
        },
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const removeSubjectAttendanceTotal = useCallback((subjectId: string) => {
    setData(prev => {
      const copy = { ...(prev.attendanceTotals ?? {}) };
      delete copy[subjectId];
      const next = { ...prev, attendanceTotals: copy };
      persist(next);
      return next;
    });
  }, [persist]);

  const setCgpaSemesters = useCallback((semesters: CGPASemester[]) => {
    setData(prev => {
      const next = { ...prev, cgpaSemesters: semesters };
      persist(next);
      return next;
    });
  }, [persist]);

  const toggleSyllabusModule = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        syllabusModules: (prev.syllabusModules ?? []).map(m =>
          m.id === id ? { ...m, completed: !m.completed } : m
        ),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const addSyllabusModule = useCallback((m: Omit<SyllabusModule, 'id'>) => {
    setData(prev => {
      const next = {
        ...prev,
        syllabusModules: [...(prev.syllabusModules ?? []), { ...m, id: generateId() }],
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const deleteSyllabusModule = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        syllabusModules: (prev.syllabusModules ?? []).filter(m => m.id !== id),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const addFlashcard = useCallback((c: Omit<Flashcard, 'id' | 'createdAt' | 'mastery'>) => {
    setData(prev => {
      const card: Flashcard = {
        ...c,
        id: generateId(),
        mastery: 0,
        createdAt: new Date().toISOString(),
      };
      const next = { ...prev, flashcards: [card, ...(prev.flashcards ?? [])] };
      persist(next);
      return next;
    });
  }, [persist]);

  const updateFlashcard = useCallback((id: string, updates: Partial<Flashcard>) => {
    setData(prev => {
      const next = {
        ...prev,
        flashcards: (prev.flashcards ?? []).map(c => c.id === id ? { ...c, ...updates } : c),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const deleteFlashcard = useCallback((id: string) => {
    setData(prev => {
      const next = { ...prev, flashcards: (prev.flashcards ?? []).filter(c => c.id !== id) };
      persist(next);
      return next;
    });
  }, [persist]);

  const addChatMessage = useCallback((m: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setData(prev => {
      const msg: ChatMessage = { ...m, id: generateId(), timestamp: new Date().toISOString() };
      const next = { ...prev, chatMessages: [...prev.chatMessages, msg] };
      persist(next);
      return next;
    });
  }, [persist]);

  const clearChat = useCallback(() => {
    setData(prev => {
      const next = { ...prev, chatMessages: [] };
      persist(next);
      return next;
    });
  }, [persist]);

  const updateTimetable = useCallback((entries: TimetableEntry[]) => {
    setData(prev => { const next = { ...prev, timetable: entries }; persist(next); return next; });
  }, [persist]);

  const addTimetableEntry = useCallback((e: Omit<TimetableEntry, 'id'>) => {
    setData(prev => {
      const next = { ...prev, timetable: [...prev.timetable, { ...e, id: generateId() }] };
      persist(next);
      return next;
    });
  }, [persist]);

  const deleteTimetableEntry = useCallback((id: string) => {
    setData(prev => {
      const next = { ...prev, timetable: prev.timetable.filter(e => e.id !== id) };
      persist(next);
      return next;
    });
  }, [persist]);

  const updateTimetableEntry = useCallback((id: string, updates: Partial<TimetableEntry>) => {
    setData(prev => {
      const next = { ...prev, timetable: prev.timetable.map(e => e.id === id ? { ...e, ...updates } : e) };
      persist(next);
      return next;
    });
  }, [persist]);

  const updateSubjectOverride = useCallback((subjectId: string, overrides: Partial<SubjectOverride>) => {
    setData(prev => {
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
      persist(next);
      return next;
    });
  }, [persist]);

  const clearSubjectOverride = useCallback((subjectId: string) => {
    setData(prev => {
      const overrides = { ...(prev.settings.subjectOverrides ?? {}) };
      delete overrides[subjectId];
      const next = { ...prev, settings: { ...prev.settings, subjectOverrides: overrides } };
      persist(next);
      return next;
    });
  }, [persist]);

  const addCustomSubject = useCallback((subject: Omit<CustomSubject, 'id'>) => {
    setData(prev => {
      const nextItem: CustomSubject = { ...subject, id: `custom-${generateId()}` };
      const next = { ...prev, customSubjects: [...(prev.customSubjects ?? []), nextItem] };
      persist(next);
      return next;
    });
  }, [persist]);

  const updateCustomSubject = useCallback((id: string, updates: Partial<CustomSubject>) => {
    setData(prev => {
      const next = {
        ...prev,
        customSubjects: (prev.customSubjects ?? []).map(s => s.id === id ? { ...s, ...updates } : s),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const deleteCustomSubject = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        customSubjects: (prev.customSubjects ?? []).filter(s => s.id !== id),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const addSupportEntry = useCallback((entry: Omit<SupportEntry, 'id' | 'createdAt'>): SupportEntry => {
    const created: SupportEntry = {
      ...entry,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    setData(prev => {
      const next = { ...prev, supportEntries: [created, ...(prev.supportEntries ?? [])] };
      persist(next);
      return next;
    });
    return created;
  }, [persist]);

  const deleteSupportEntry = useCallback((id: string) => {
    setData(prev => {
      const next = {
        ...prev,
        supportEntries: (prev.supportEntries ?? []).filter(e => e.id !== id),
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const signOutSession = useCallback(() => {
    setData(prev => {
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          sessionActive: false,
          onboardingCompleted: false,
        },
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const resumeSession = useCallback(() => {
    setData(prev => {
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          sessionActive: true,
          onboardingCompleted: true,
        },
      };
      persist(next);
      return next;
    });
  }, [persist]);

  const manualSync = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (typeof window === 'undefined' || !navigator.onLine) {
      return { ok: false, message: 'You appear to be offline. Changes remain saved on this device.' };
    }
    if (dataRef.current?.settings.privacyLocalOnly) {
      return { ok: false, message: 'Local-Only Mode is active. Turn it off in Privacy & Security to sync.' };
    }
    setIsSyncing(true);
    try {
      const usn = dataRef.current?.settings.usn || 'anonymous';
      setDataUserId(usn);
      await flushOfflineQueue();
      const { tasks: cloudTasks, notes: cloudNotes } = await pullFromCloud();
      setData(prev => {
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
        persist(merged);
        return merged;
      });
      const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSynced(timeLabel);
      return { ok: true, message: `Synchronized at ${timeLabel}.` };
    } catch {
      return { ok: false, message: 'Cloud sync could not reach the server. Local data is safe.' };
    } finally {
      setIsSyncing(false);
    }
  }, [persist]);

  const importAllData = useCallback((imported: Partial<AppData>): boolean => {
    try {
      if (!imported || typeof imported !== 'object') return false;
      setData(prev => {
        const merged: AppData = {
          timetable: Array.isArray(imported.timetable) ? imported.timetable : prev.timetable,
          tasks: Array.isArray(imported.tasks) ? imported.tasks : prev.tasks,
          notes: Array.isArray(imported.notes) ? imported.notes : prev.notes,
          exams: Array.isArray(imported.exams) ? imported.exams : prev.exams,
          studySessions: Array.isArray(imported.studySessions) ? imported.studySessions : prev.studySessions,
          attendance: Array.isArray(imported.attendance) ? imported.attendance : prev.attendance,
          attendanceTotals: imported.attendanceTotals && typeof imported.attendanceTotals === 'object' ? imported.attendanceTotals : prev.attendanceTotals,
          cgpaSemesters: Array.isArray(imported.cgpaSemesters) ? imported.cgpaSemesters : prev.cgpaSemesters,
          syllabusModules: Array.isArray(imported.syllabusModules) ? imported.syllabusModules : prev.syllabusModules,
          flashcards: Array.isArray(imported.flashcards) ? imported.flashcards : prev.flashcards,
          chatMessages: Array.isArray(imported.chatMessages) ? imported.chatMessages : prev.chatMessages,
          customSubjects: Array.isArray(imported.customSubjects) ? imported.customSubjects : (prev.customSubjects ?? []),
          supportEntries: Array.isArray(imported.supportEntries) ? imported.supportEntries : (prev.supportEntries ?? []),
          settings: imported.settings ? { ...prev.settings, ...imported.settings } : prev.settings,
        };
        persist(merged);
        return merged;
      });
      return true;
    } catch {
      return false;
    }
  }, [persist]);

  const resetAllData = useCallback(() => {
    resetData();
    const fresh = loadData();
    persist(fresh);
  }, [persist]);

  return (
    <AppContext.Provider value={{
      data, isLoaded, isSyncing, lastSynced,
      updateSettings,
      addTask, updateTask, deleteTask, completeTask,
      addNote, updateNote, deleteNote, pinNote, toggleFavoriteNote,
      addExam, updateExam, deleteExam,
      addStudySession,
      addAttendance, setSubjectAttendanceTotal, removeSubjectAttendanceTotal,
      setCgpaSemesters,
      toggleSyllabusModule, addSyllabusModule, deleteSyllabusModule,
      addFlashcard, updateFlashcard, deleteFlashcard,
      addChatMessage, clearChat,
      updateTimetable, addTimetableEntry, deleteTimetableEntry, updateTimetableEntry,
      updateSubjectOverride, clearSubjectOverride,
      addCustomSubject, updateCustomSubject, deleteCustomSubject,
      addSupportEntry, deleteSupportEntry,
      signOutSession, resumeSession, manualSync,
      importAllData, resetAllData,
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
