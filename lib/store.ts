// ClassFlow AI — App-wide data store using localStorage
// Full offline-first implementation with extended student profile

import { DEFAULT_TIMETABLE, SUBJECTS, TimetableEntry, SubjectCode } from './timetable-data';

export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'completed';
export type TaskCategory = 'academic' | 'practice' | 'personal';

export interface Task {
  id: string;
  title: string;
  subjectId?: SubjectCode;
  description?: string;
  priority: Priority;
  category: TaskCategory;
  dueDate?: string;       // ISO date string YYYY-MM-DD
  dueTime?: string;       // HH:MM
  estimatedMinutes?: number;
  status: TaskStatus;
  reminderMinutes?: number;
  recurring?: 'daily' | 'weekly' | null;
  streakCount?: number;
  lastCompletedDate?: string;
  isMorningTask?: boolean; // Required for alarm dismissal
  createdAt: string;
  completedAt?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: 'homework' | 'important' | 'study' | 'reminder';
  isPinned: boolean;
  imageBase64?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Exam {
  id: string;
  title: string;
  subjectId: SubjectCode;
  date: string;
  time?: string;
  room?: string;
  syllabus?: string;
  preparationPercent: number;
  createdAt: string;
}

export interface StudySession {
  id: string;
  subjectId: SubjectCode;
  taskId?: string;
  startedAt: string;
  endedAt?: string;
  durationMinutes: number;
  type: 'pomodoro' | 'free';
}

export interface AttendanceRecord {
  id: string;
  subjectId: SubjectCode;
  date: string;
  status: 'present' | 'absent';
  classId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface SubjectOverride {
  shortName?: string;
  faculty?: string;
  room?: string;
}

export interface SoundSettings {
  alarmSoundBase64?: string;   // base64 encoded audio
  alarmSoundName?: string;
  alarmSoundType?: string;     // MIME type
  notifSoundBase64?: string;
  notifSoundName?: string;
  notifSoundType?: string;
}

export interface UserSettings {
  // Personal
  name: string;
  usn: string;             // University Seat Number
  dob: string;             // Date of Birth (YYYY-MM-DD)
  college: string;
  department: string;
  semester: string;
  section: string;
  group: 'M1' | 'M2';
  year: string;            // e.g. "3rd Year"

  // Portal
  portalUrl: string;
  portalAutoLogin: boolean;

  // Alarm & Sleep
  alarmEnabled: boolean;
  alarmTime: string;       // HH:MM
  sleepModeEnabled: boolean;
  sleepTime: string;       // HH:MM
  wakeTime: string;        // HH:MM

  // Sounds
  sounds: SoundSettings;

  // Notifications
  defaultReminderMinutes: number;
  notificationsEnabled: boolean;

  // AI
  aiProvider: 'openrouter' | 'openai' | 'gemini' | 'custom';
  aiApiKey: string;
  aiModel: string;
  aiEndpoint: string;

  // Appearance
  theme: 'light' | 'dark' | 'amoled' | 'system';
  accentColor: string;
  animationsEnabled: boolean;
  onboardingCompleted: boolean;
  targetAttendance: number;

  // Supabase
  supabaseEnabled: boolean;

  // Collaborative Timetable — shared section identity
  sectionId: string;           // e.g. 'sit-cse-iii-m' (matches sections.id in Supabase)
  timetableRole: string;       // UserRole: 'STUDENT' | 'CLASS_REP' | 'FACULTY' | 'DEPT_ADMIN' | 'SUPER_ADMIN'

  // Local subject overrides (per-device, does NOT affect shared timetable)
  subjectOverrides: Record<string, SubjectOverride>;

  // Notifications
  notificationsPermission: 'default' | 'granted' | 'denied' | 'dismissed';
  classReminderMinutes: number;  // minutes before class to send reminder
}

export interface AppData {
  timetable: TimetableEntry[];
  tasks: Task[];
  notes: Note[];
  exams: Exam[];
  studySessions: StudySession[];
  attendance: AttendanceRecord[];
  chatMessages: ChatMessage[];
  settings: UserSettings;
}

const STORAGE_KEY = 'classflow_ai_data_v2';

const DEFAULT_SETTINGS: UserSettings = {
  name: 'Mohan Rathod',
  usn: '1SI24CI035',
  dob: '2006-05-07',
  college: 'Siddaganga Institute of Technology',
  department: 'Computer Science and Engineering (CI)',
  semester: 'V Semester',
  section: 'M',
  group: 'M1',
  year: '3rd Year',
  portalUrl: 'https://sims.sit.ac.in/parentsodd/',
  portalAutoLogin: true,
  alarmEnabled: false,
  alarmTime: '06:30',
  sleepModeEnabled: false,
  sleepTime: '23:00',
  wakeTime: '06:00',
  sounds: {},
  defaultReminderMinutes: 30,
  notificationsEnabled: true,
  aiProvider: 'openrouter',
  aiApiKey: '',
  aiModel: 'meta-llama/llama-3.2-3b-instruct:free',
  aiEndpoint: 'https://openrouter.ai/api/v1',
  theme: 'system',
  accentColor: '#0DA352',
  animationsEnabled: true,
  onboardingCompleted: false,
  targetAttendance: 75,
  supabaseEnabled: false,
  sectionId: 'sit-cse-iii-m',
  timetableRole: 'STUDENT',
  subjectOverrides: {},
  notificationsPermission: 'default',
  classReminderMinutes: 15,
};

const DEFAULT_DATA: AppData = {
  timetable: DEFAULT_TIMETABLE,
  tasks: [
    {
      id: 'task-1',
      title: 'Complete DS Lab Record',
      subjectId: 'DS',
      category: 'academic',
      priority: 'high',
      dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      dueTime: '19:00',
      estimatedMinutes: 60,
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'task-2',
      title: 'Revise COA Chapter 3 — Instruction Set',
      subjectId: 'COA',
      category: 'academic',
      priority: 'medium',
      dueDate: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
      estimatedMinutes: 45,
      status: 'pending',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'practice-1',
      title: 'Practice DSA Problems (LeetCode)',
      category: 'practice',
      priority: 'high',
      estimatedMinutes: 45,
      status: 'pending',
      recurring: 'daily',
      streakCount: 0,
      isMorningTask: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: 'practice-2',
      title: 'Morning Exercise / Walk',
      category: 'practice',
      priority: 'medium',
      estimatedMinutes: 30,
      status: 'pending',
      recurring: 'daily',
      streakCount: 0,
      isMorningTask: true,
      createdAt: new Date().toISOString(),
    },
  ],
  notes: [
    {
      id: 'note-1',
      title: 'Important Dates — Sem 2026-27',
      content: '📅 I Test: Oct 29-31\n📅 II Test: Dec 14-16\n📅 Sem End Exam: Jan 2-23\n📅 Results: Feb 6',
      category: 'important',
      isPinned: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  exams: [
    {
      id: 'exam-1',
      title: 'I Test — All Subjects',
      subjectId: 'COA',
      date: '2026-10-29',
      time: '10:00',
      preparationPercent: 15,
      createdAt: new Date().toISOString(),
    },
  ],
  studySessions: [],
  attendance: [],
  chatMessages: [],
  settings: DEFAULT_SETTINGS,
};

export function loadData(): AppData {
  if (typeof window === 'undefined') return DEFAULT_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATA;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      timetable: parsed.timetable ?? DEFAULT_DATA.timetable,
      tasks: parsed.tasks ?? DEFAULT_DATA.tasks,
      notes: parsed.notes ?? DEFAULT_DATA.notes,
      exams: parsed.exams ?? DEFAULT_DATA.exams,
      studySessions: parsed.studySessions ?? [],
      attendance: parsed.attendance ?? [],
      chatMessages: parsed.chatMessages ?? [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        sounds: {
          ...DEFAULT_SETTINGS.sounds,
          ...(parsed.settings?.sounds ?? {}),
        },
      },
    };
  } catch {
    return DEFAULT_DATA;
  }
}

export function saveData(data: AppData): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function resetData(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getSubjectById(id: SubjectCode) {
  return SUBJECTS[id];
}

/** Check if a recurring task needs to be reset for today */
export function shouldResetRecurring(task: Task): boolean {
  if (!task.recurring) return false;
  if (task.status !== 'completed') return false;
  const today = new Date().toISOString().split('T')[0];
  if (!task.lastCompletedDate) return true;
  if (task.recurring === 'daily') {
    return task.lastCompletedDate < today;
  }
  if (task.recurring === 'weekly') {
    const lastDate = new Date(task.lastCompletedDate);
    const todayDate = new Date(today);
    const diff = (todayDate.getTime() - lastDate.getTime()) / 86400000;
    return diff >= 7;
  }
  return false;
}
