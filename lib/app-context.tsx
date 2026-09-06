'use client';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  AppData, loadData, saveData,
  Task, Note, Exam, StudySession, AttendanceRecord, ChatMessage, UserSettings,
  generateId, shouldResetRecurring
} from './store';
import { TimetableEntry } from './timetable-data';

interface AppContextType {
  data: AppData;
  isLoaded: boolean;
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
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>({
    timetable: [], tasks: [], notes: [], exams: [],
    studySessions: [], attendance: [], chatMessages: [],
    settings: {} as UserSettings
  });
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loaded = loadData();
    // Reset recurring tasks that are due today
    const today = new Date().toISOString().split('T')[0];
    const updatedTasks = loaded.tasks.map(t => {
      if (shouldResetRecurring(t)) {
        return { ...t, status: 'pending' as const, completedAt: undefined, lastCompletedDate: t.lastCompletedDate };
      }
      return t;
    });
    const final = { ...loaded, tasks: updatedTasks };
    setData(final);
    setIsLoaded(true);
    saveData(final);
  }, []);

  const persist = useCallback((newData: AppData) => {
    setData(newData);
    saveData(newData);
  }, []);

  const updateSettings = useCallback((s: Partial<UserSettings>) => {
    setData((prev) => {
      const next = { ...prev, settings: { ...prev.settings, ...s } };
      saveData(next);
      return next;
    });
  }, []);

  // ── Tasks ──
  const addTask = useCallback((t: Omit<Task, 'id' | 'createdAt'>) => {
    setData((prev) => {
      const next = { ...prev, tasks: [...prev.tasks, { ...t, id: generateId(), createdAt: new Date().toISOString() }] };
      saveData(next); return next;
    });
  }, []);

  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    setData((prev) => {
      const next = { ...prev, tasks: prev.tasks.map(t => t.id === id ? { ...t, ...updates } : t) };
      saveData(next); return next;
    });
  }, []);

  const deleteTask = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, tasks: prev.tasks.filter(t => t.id !== id) };
      saveData(next); return next;
    });
  }, []);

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
      saveData(next); return next;
    });
  }, []);

  // ── Notes ──
  const addNote = useCallback((n: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    setData((prev) => {
      const next = { ...prev, notes: [...prev.notes, { ...n, id: generateId(), createdAt: now, updatedAt: now }] };
      saveData(next); return next;
    });
  }, []);

  const updateNote = useCallback((id: string, updates: Partial<Note>) => {
    setData((prev) => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, ...updates, updatedAt: new Date().toISOString() } : n)
      };
      saveData(next); return next;
    });
  }, []);

  const deleteNote = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, notes: prev.notes.filter(n => n.id !== id) };
      saveData(next); return next;
    });
  }, []);

  const pinNote = useCallback((id: string) => {
    setData((prev) => {
      const next = {
        ...prev,
        notes: prev.notes.map(n => n.id === id ? { ...n, isPinned: !n.isPinned } : n)
      };
      saveData(next); return next;
    });
  }, []);

  // ── Exams ──
  const addExam = useCallback((e: Omit<Exam, 'id' | 'createdAt'>) => {
    setData((prev) => {
      const next = { ...prev, exams: [...prev.exams, { ...e, id: generateId(), createdAt: new Date().toISOString() }] };
      saveData(next); return next;
    });
  }, []);

  const updateExam = useCallback((id: string, updates: Partial<Exam>) => {
    setData((prev) => {
      const next = { ...prev, exams: prev.exams.map(e => e.id === id ? { ...e, ...updates } : e) };
      saveData(next); return next;
    });
  }, []);

  const deleteExam = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, exams: prev.exams.filter(e => e.id !== id) };
      saveData(next); return next;
    });
  }, []);

  // ── Study ──
  const addStudySession = useCallback((s: Omit<StudySession, 'id'>) => {
    setData((prev) => {
      const next = { ...prev, studySessions: [...prev.studySessions, { ...s, id: generateId() }] };
      saveData(next); return next;
    });
  }, []);

  // ── Attendance ──
  const addAttendance = useCallback((a: Omit<AttendanceRecord, 'id'>) => {
    setData((prev) => {
      const next = { ...prev, attendance: [...prev.attendance, { ...a, id: generateId() }] };
      saveData(next); return next;
    });
  }, []);

  // ── Chat ──
  const addChatMessage = useCallback((m: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    setData((prev) => {
      const msg: ChatMessage = { ...m, id: generateId(), timestamp: new Date().toISOString() };
      const next = { ...prev, chatMessages: [...prev.chatMessages, msg] };
      saveData(next); return next;
    });
  }, []);

  const clearChat = useCallback(() => {
    setData((prev) => {
      const next = { ...prev, chatMessages: [] };
      saveData(next); return next;
    });
  }, []);

  // ── Timetable ──
  const updateTimetable = useCallback((entries: TimetableEntry[]) => {
    setData((prev) => {
      const next = { ...prev, timetable: entries };
      saveData(next); return next;
    });
  }, []);

  const addTimetableEntry = useCallback((e: Omit<TimetableEntry, 'id'>) => {
    setData((prev) => {
      const next = { ...prev, timetable: [...prev.timetable, { ...e, id: generateId() }] };
      saveData(next); return next;
    });
  }, []);

  const deleteTimetableEntry = useCallback((id: string) => {
    setData((prev) => {
      const next = { ...prev, timetable: prev.timetable.filter(e => e.id !== id) };
      saveData(next); return next;
    });
  }, []);

  const updateTimetableEntry = useCallback((id: string, updates: Partial<TimetableEntry>) => {
    setData((prev) => {
      const next = { ...prev, timetable: prev.timetable.map(e => e.id === id ? { ...e, ...updates } : e) };
      saveData(next); return next;
    });
  }, []);

  return (
    <AppContext.Provider value={{
      data, isLoaded,
      updateSettings,
      addTask, updateTask, deleteTask, completeTask,
      addNote, updateNote, deleteNote, pinNote,
      addExam, updateExam, deleteExam,
      addStudySession,
      addAttendance,
      addChatMessage, clearChat,
      updateTimetable, addTimetableEntry, deleteTimetableEntry, updateTimetableEntry,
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
