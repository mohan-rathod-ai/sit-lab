// ClassFlow AI — App-wide data store using localStorage
// Full offline-first implementation with backward-compatible schema extensions

import { DEFAULT_TIMETABLE, SUBJECTS, TimetableEntry, SubjectCode } from './timetable-data';

export type Priority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'completed';
export type TaskCategory = 'academic' | 'practice' | 'personal';

export const APP_VERSION = '0.1.0';

export interface Task {
  id: string;
  title: string;
  subjectId?: SubjectCode | (string & {});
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

export interface NoteAttachment {
  name: string;
  size: number;
  dataUrl: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: 'homework' | 'important' | 'study' | 'reminder';
  subjectId?: SubjectCode;
  isPinned: boolean;
  isFavorite?: boolean;
  imageBase64?: string;
  pdfAttachment?: NoteAttachment;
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

export interface SubjectAttendanceTotal {
  present: number;
  total: number;
}

export interface CGPACourse {
  id: string;
  name: string;
  credits: number;
  gradePoint: number; // 0 to 10 (VTU/SIT 10-point scale)
}

export interface CGPASemester {
  id: string;
  label: string;
  courses: CGPACourse[];
}

export interface SyllabusModule {
  id: string;
  subjectId: string;
  moduleNumber: number;
  title: string;
  completed: boolean;
  notes?: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  front: string;
  back: string;
  mastery: number; // 0 = learning, 1+ = reviewed/known
  lastReviewed?: string;
  createdAt: string;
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

export type SubjectCategory = 'theory' | 'lab';

export interface CustomSubject {
  id: string;
  name: string;
  shortName: string;
  code: string;
  faculty: string;
  room: string;
  type: SubjectCategory;
  colorHex: string;
  icon: string;
}

export interface SupportEntry {
  id: string;
  kind: 'bug' | 'feedback';
  category: string;
  title: string;
  message: string;
  email?: string;
  rating?: number;
  createdAt: string;
}

export interface SoundSettings {
  alarmSoundBase64?: string;
  alarmSoundName?: string;
  alarmSoundType?: string;
  notifSoundBase64?: string;
  notifSoundName?: string;
  notifSoundType?: string;
}

export interface UserSettings {
  // Personal
  name: string;
  usn: string;
  dob: string;
  college: string;
  department: string;
  semester: string;
  section: string;
  group: 'M1' | 'M2';
  year: string;

  // Portal
  portalUrl: string;
  portalAutoLogin: boolean;

  // Alarm & Sleep & Focus
  alarmEnabled: boolean;
  alarmTime: string;
  alarmVibrationEnabled?: boolean;
  sleepModeEnabled: boolean;
  sleepReminderEnabled?: boolean;
  sleepTime: string;
  wakeTime: string;
  focusDurationMinutes?: number;

  // Sounds
  sounds: SoundSettings;

  // Notifications
  defaultReminderMinutes: number;
  notificationsEnabled: boolean;
  notificationsPermission: 'default' | 'granted' | 'denied' | 'dismissed';
  classReminderMinutes: number;

  // AI Assistant
  aiProvider: 'openrouter' | 'openai' | 'gemini' | 'custom';
  aiApiKey: string;
  aiModel: string;
  aiEndpoint: string;
  aiBotPosition?: 'right' | 'left' | 'minimized';

  // Appearance
  theme: 'light' | 'dark' | 'amoled' | 'system';
  accentColor: string;
  animationsEnabled: boolean;
  onboardingCompleted: boolean;
  sessionActive?: boolean;
  targetAttendance: number;
  lowAttendanceAlertThreshold?: number;

  // Privacy & Security
  privacyHideUsn?: boolean;
  privacyLocalOnly?: boolean;

  // Supabase / Collaborative Timetable
  supabaseEnabled: boolean;
  sectionId: string;
  timetableRole: string;

  // Local subject overrides
  subjectOverrides: Record<string, SubjectOverride>;
}

export interface AppData {
  timetable: TimetableEntry[];
  tasks: Task[];
  notes: Note[];
  exams: Exam[];
  studySessions: StudySession[];
  attendance: AttendanceRecord[];
  attendanceTotals: Record<string, SubjectAttendanceTotal>;
  cgpaSemesters: CGPASemester[];
  syllabusModules: SyllabusModule[];
  flashcards: Flashcard[];
  chatMessages: ChatMessage[];
  customSubjects: CustomSubject[];
  supportEntries: SupportEntry[];
  settings: UserSettings;
}

export const STORAGE_KEY = 'classflow_ai_data_v2';

export const DEFAULT_SETTINGS: UserSettings = {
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
  alarmVibrationEnabled: true,
  sleepModeEnabled: false,
  sleepReminderEnabled: true,
  sleepTime: '23:00',
  wakeTime: '06:00',
  focusDurationMinutes: 25,
  sounds: {},
  defaultReminderMinutes: 30,
  notificationsEnabled: true,
  aiProvider: 'openrouter',
  aiApiKey: '',
  aiModel: 'meta-llama/llama-3.2-3b-instruct:free',
  aiEndpoint: 'https://openrouter.ai/api/v1',
  aiBotPosition: 'right',
  theme: 'light',
  accentColor: '#1D5CE5',
  animationsEnabled: true,
  onboardingCompleted: false,
  sessionActive: true,
  targetAttendance: 75,
  lowAttendanceAlertThreshold: 80,
  privacyHideUsn: false,
  privacyLocalOnly: false,
  supabaseEnabled: false,
  sectionId: 'sit-cse-iii-m',
  timetableRole: 'STUDENT',
  subjectOverrides: {},
  notificationsPermission: 'default',
  classReminderMinutes: 15,
};

const DEFAULT_SYLLABUS: SyllabusModule[] = [
  { id: 'syl-ds-1', subjectId: 'DS', moduleNumber: 1, title: 'Arrays, Stacks & Queues', completed: false },
  { id: 'syl-ds-2', subjectId: 'DS', moduleNumber: 2, title: 'Linked Lists & Applications', completed: false },
  { id: 'syl-ds-3', subjectId: 'DS', moduleNumber: 3, title: 'Trees & Binary Search Trees', completed: false },
  { id: 'syl-ds-4', subjectId: 'DS', moduleNumber: 4, title: 'Graphs & Traversals (BFS/DFS)', completed: false },
  { id: 'syl-ds-5', subjectId: 'DS', moduleNumber: 5, title: 'Hashing & Sorting Algorithms', completed: false },
  { id: 'syl-os-1', subjectId: 'OS', moduleNumber: 1, title: 'OS Structures & System Calls', completed: false },
  { id: 'syl-os-2', subjectId: 'OS', moduleNumber: 2, title: 'Processes, Threads & CPU Scheduling', completed: false },
  { id: 'syl-os-3', subjectId: 'OS', moduleNumber: 3, title: 'Synchronization & Deadlocks', completed: false },
  { id: 'syl-os-4', subjectId: 'OS', moduleNumber: 4, title: 'Memory Management & Paging', completed: false },
  { id: 'syl-os-5', subjectId: 'OS', moduleNumber: 5, title: 'File Systems & Disk Scheduling', completed: false },
  { id: 'syl-coa-1', subjectId: 'COA', moduleNumber: 1, title: 'Basic Structure & Addressing Modes', completed: false },
  { id: 'syl-coa-2', subjectId: 'COA', moduleNumber: 2, title: 'Machine Instructions & Arithmetic', completed: false },
  { id: 'syl-coa-3', subjectId: 'COA', moduleNumber: 3, title: 'Input/Output Organization & Interrupts', completed: false },
  { id: 'syl-coa-4', subjectId: 'COA', moduleNumber: 4, title: 'Memory Hierarchy & Cache Mapping', completed: false },
  { id: 'syl-coa-5', subjectId: 'COA', moduleNumber: 5, title: 'Pipelining & Control Unit Design', completed: false },
  { id: 'syl-java-1', subjectId: 'Java', moduleNumber: 1, title: 'OOP Fundamentals & Classes', completed: false },
  { id: 'syl-java-2', subjectId: 'Java', moduleNumber: 2, title: 'Inheritance, Packages & Interfaces', completed: false },
  { id: 'syl-java-3', subjectId: 'Java', moduleNumber: 3, title: 'Exception Handling & Multithreading', completed: false },
  { id: 'syl-java-4', subjectId: 'Java', moduleNumber: 4, title: 'Collections Framework & Generics', completed: false },
  { id: 'syl-java-5', subjectId: 'Java', moduleNumber: 5, title: 'Java I/O, Streams & JDBC Basics', completed: false },
];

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
      content: 'I Test: Oct 29-31\nII Test: Dec 14-16\nSem End Exam: Jan 2-23\nResults: Feb 6',
      category: 'important',
      isPinned: true,
      isFavorite: true,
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
  attendanceTotals: {},
  cgpaSemesters: [
    {
      id: 'sem-1',
      label: 'Semester 1',
      courses: [
        { id: 'c-1', name: 'Data Structures', credits: 4, gradePoint: 9 },
        { id: 'c-2', name: 'Operating Systems', credits: 4, gradePoint: 8 },
        { id: 'c-3', name: 'COA', credits: 3, gradePoint: 9 },
      ],
    },
  ],
  syllabusModules: DEFAULT_SYLLABUS,
  flashcards: [],
  chatMessages: [],
  customSubjects: [],
  supportEntries: [],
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
      attendanceTotals: parsed.attendanceTotals ?? {},
      cgpaSemesters:
        parsed.cgpaSemesters && parsed.cgpaSemesters.length > 0
          ? parsed.cgpaSemesters
          : DEFAULT_DATA.cgpaSemesters,
      syllabusModules:
        parsed.syllabusModules && parsed.syllabusModules.length > 0
          ? parsed.syllabusModules
          : DEFAULT_DATA.syllabusModules,
      flashcards: parsed.flashcards ?? [],
      chatMessages: parsed.chatMessages ?? [],
      customSubjects: Array.isArray(parsed.customSubjects) ? parsed.customSubjects : [],
      supportEntries: Array.isArray(parsed.supportEntries) ? parsed.supportEntries : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        sessionActive: parsed.settings?.sessionActive ?? true,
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Handle storage quota exceeded silently so UI never crashes
  }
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
