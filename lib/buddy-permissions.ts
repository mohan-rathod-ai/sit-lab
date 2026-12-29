// Client-persisted Buddy AI permissions, action audit log, undo records, and personalization memory controls.
// Sensitive, destructive, and bulk operations ALWAYS require explicit user confirmation regardless of setting.

export type BuddyPermissionDomain =
  | 'profile'
  | 'timetable'
  | 'tasks'
  | 'attendance'
  | 'grades'
  | 'notes'
  | 'library'
  | 'notifications'
  | 'appearance'
  | 'localRecords';

export type BuddyPermissionLevel =
  | 'disabled'
  | 'read_only'
  | 'ask_before_changes'
  | 'allow_routine';

export type BuddyPermissionsMap = Record<BuddyPermissionDomain, BuddyPermissionLevel>;

export interface BuddyPermissionDomainMeta {
  id: BuddyPermissionDomain;
  label: string;
  description: string;
  supportsWrite: boolean;
  defaultLevel: BuddyPermissionLevel;
}

export const BUDDY_PERMISSION_DOMAINS: BuddyPermissionDomainMeta[] = [
  {
    id: 'profile',
    label: 'Academic Profile',
    description: 'Name, branch, semester, section, lab group, and dashboard summary',
    supportsWrite: false,
    defaultLevel: 'read_only',
  },
  {
    id: 'timetable',
    label: 'Timetable & Exams',
    description: 'Today/tomorrow classes, free slots, upcoming exams, and deadlines',
    supportsWrite: false,
    defaultLevel: 'read_only',
  },
  {
    id: 'tasks',
    label: 'Tasks & Reminders',
    description: 'View, create, update, complete, reopen, and remove tasks',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'attendance',
    label: 'Personal Attendance',
    description: 'View totals, shortage math, and mark/update self-reported classes',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'grades',
    label: 'Grades & CGPA',
    description: 'Read saved semesters, compute SGPA/CGPA, and save grade changes',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'notes',
    label: 'Personal Notes',
    description: 'Search, create, and update notes stored on this device',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'library',
    label: 'Academic Library & Papers',
    description: 'Search Google Drive resources, question papers, and on-demand PDF text',
    supportsWrite: false,
    defaultLevel: 'read_only',
  },
  {
    id: 'notifications',
    label: 'Notifications & Focus',
    description: 'Check reminder preferences, adjust alerts, and start/stop focus timers',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'appearance',
    label: 'Appearance & Language',
    description: 'Theme mode, study preferences, and preferred Buddy AI language',
    supportsWrite: true,
    defaultLevel: 'ask_before_changes',
  },
  {
    id: 'localRecords',
    label: 'Local Academic Records',
    description: 'Syllabus progress, study sessions, and flashcards saved locally',
    supportsWrite: true,
    defaultLevel: 'read_only',
  },
];

export const DEFAULT_BUDDY_PERMISSIONS: BuddyPermissionsMap = BUDDY_PERMISSION_DOMAINS.reduce(
  (acc, domain) => {
    acc[domain.id] = domain.defaultLevel;
    return acc;
  },
  {} as BuddyPermissionsMap
);

export const PERMISSION_LEVEL_LABELS: Record<BuddyPermissionLevel, string> = {
  disabled: 'Disabled',
  read_only: 'Read only',
  ask_before_changes: 'Ask before changes',
  allow_routine: 'Allow routine changes',
};

export const PERMISSIONS_STORAGE_KEY = 'sitlab_buddy_permissions_v1';
export const ACTIVITY_STORAGE_KEY = 'sitlab_buddy_activity_v1';
export const MEMORY_STORAGE_KEY = 'sitlab_buddy_memory_v1';

export type BuddyUndoSnapshot =
  | { kind: 'delete_task'; taskId: string }
  | { kind: 'restore_task'; task: Record<string, unknown> }
  | { kind: 'restore_attendance'; prevRecords: Record<string, unknown>[]; prevTotals: Record<string, { present: number; total: number }> }
  | { kind: 'delete_note'; noteId: string }
  | { kind: 'restore_note'; note: Record<string, unknown> }
  | { kind: 'restore_cgpa'; prevSemesters: Record<string, unknown>[] }
  | { kind: 'restore_settings'; prevSettings: Record<string, unknown> }
  | { kind: 'delete_flashcard'; cardId: string };

export interface BuddyActivityEntry {
  id: string;
  toolName: string;
  domain: BuddyPermissionDomain;
  summary: string;
  status: 'executed' | 'undone' | 'failed' | 'cancelled';
  createdAt: string;
  error?: string;
  undoSnapshot?: BuddyUndoSnapshot;
  route?: string;
}

export interface BuddyMemoryState {
  enabled: boolean;
  preferredLanguage?: 'auto' | 'en' | 'kn' | 'hi' | 'kn-en';
  lastSubjectId?: string;
  lastExamId?: string;
  lastResourceId?: string;
  notes: string[];
  updatedAt: string;
}

export function loadBuddyPermissions(): BuddyPermissionsMap {
  if (typeof window === 'undefined') return { ...DEFAULT_BUDDY_PERMISSIONS };
  try {
    const raw = window.localStorage.getItem(PERMISSIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BUDDY_PERMISSIONS };
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    const out: BuddyPermissionsMap = { ...DEFAULT_BUDDY_PERMISSIONS };
    const validLevels = new Set<string>(['disabled', 'read_only', 'ask_before_changes', 'allow_routine']);
    for (const meta of BUDDY_PERMISSION_DOMAINS) {
      const candidate = parsed?.[meta.id];
      if (typeof candidate === 'string' && validLevels.has(candidate)) {
        out[meta.id] = candidate as BuddyPermissionLevel;
      }
    }
    return out;
  } catch {
    return { ...DEFAULT_BUDDY_PERMISSIONS };
  }
}

export function saveBuddyPermissions(permissions: BuddyPermissionsMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(permissions));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizePermissionsMap(raw: unknown): BuddyPermissionsMap {
  const out: BuddyPermissionsMap = { ...DEFAULT_BUDDY_PERMISSIONS };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const record = raw as Record<string, unknown>;
  const validLevels = new Set<string>(['disabled', 'read_only', 'ask_before_changes', 'allow_routine']);
  for (const meta of BUDDY_PERMISSION_DOMAINS) {
    const candidate = record[meta.id];
    if (typeof candidate === 'string' && validLevels.has(candidate)) {
      out[meta.id] = candidate as BuddyPermissionLevel;
    }
  }
  return out;
}

export function canReadDomain(permissions: BuddyPermissionsMap, domain: BuddyPermissionDomain): boolean {
  return permissions[domain] !== 'disabled';
}

export function evaluateWritePermission(params: {
  permissions: BuddyPermissionsMap;
  domain: BuddyPermissionDomain;
  confirmationPolicy: 'never' | 'auto_if_allowed' | 'always' | 'ambiguous';
}): 'deny' | 'execute' | 'confirm' {
  const level = params.permissions[params.domain] ?? 'ask_before_changes';
  if (level === 'disabled' || level === 'read_only') return 'deny';
  if (params.confirmationPolicy === 'always' || params.confirmationPolicy === 'ambiguous') return 'confirm';
  if (params.confirmationPolicy === 'auto_if_allowed' && level === 'allow_routine') return 'execute';
  if (params.confirmationPolicy === 'never') return 'execute';
  return 'confirm';
}

export function loadBuddyActivity(): BuddyActivityEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function appendBuddyActivity(entry: BuddyActivityEntry): BuddyActivityEntry[] {
  const current = loadBuddyActivity();
  const next = [entry, ...current].slice(0, 60);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function updateBuddyActivityStatus(
  id: string,
  status: BuddyActivityEntry['status']
): BuddyActivityEntry[] {
  const next = loadBuddyActivity().map((e) => (e.id === id ? { ...e, status } : e));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function clearBuddyActivity(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVITY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadBuddyMemory(): BuddyMemoryState {
  const fallback: BuddyMemoryState = {
    enabled: true,
    notes: [],
    updatedAt: new Date().toISOString(),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BuddyMemoryState>;
    return {
      enabled: parsed.enabled !== false,
      preferredLanguage: parsed.preferredLanguage,
      lastSubjectId: typeof parsed.lastSubjectId === 'string' ? parsed.lastSubjectId : undefined,
      lastExamId: typeof parsed.lastExamId === 'string' ? parsed.lastExamId : undefined,
      lastResourceId: typeof parsed.lastResourceId === 'string' ? parsed.lastResourceId : undefined,
      notes: Array.isArray(parsed.notes)
        ? parsed.notes.filter((n): n is string => typeof n === 'string').slice(0, 20)
        : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : fallback.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveBuddyMemory(state: BuddyMemoryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      MEMORY_STORAGE_KEY,
      JSON.stringify({ ...state, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBuddyMemory(keepEnabled = true): BuddyMemoryState {
  const cleared: BuddyMemoryState = {
    enabled: keepEnabled,
    notes: [],
    updatedAt: new Date().toISOString(),
  };
  saveBuddyMemory(cleared);
  return cleared;
}
