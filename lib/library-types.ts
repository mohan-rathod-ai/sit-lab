// Shared types, constants, safe Drive URL builders, and client localStorage helpers
// for the SIT Lab Academic Library. Contains zero secrets or server-only imports.

export const DEFAULT_LIBRARY_ROOT_ID = '1Cg8kYHdVB4ZWl_Vv64ervFTJtTLgf9vp';

export const LIBRARY_CATEGORIES = [
  { id: 'notes', label: 'Notes', shortLabel: 'Notes', color: '#1D5CE5' },
  { id: 'question_paper', label: 'Question Papers', shortLabel: 'Papers', color: '#EA580C' },
  { id: 'lab_manual', label: 'Lab Manuals', shortLabel: 'Lab', color: '#6366F1' },
  { id: 'textbook', label: 'Textbooks', shortLabel: 'Books', color: '#0DA352' },
  { id: 'syllabus', label: 'Syllabus', shortLabel: 'Syllabus', color: '#0284C7' },
  { id: 'reference', label: 'Reference Materials', shortLabel: 'Reference', color: '#0F766E' },
  { id: 'assignment', label: 'Assignments', shortLabel: 'Assignments', color: '#D97706' },
  { id: 'important_questions', label: 'Important Questions', shortLabel: 'Imp. Qs', color: '#DB2777' },
  { id: 'uncategorized', label: 'Uncategorized', shortLabel: 'Other', color: '#64748B' },
] as const;

export type LibraryResourceCategory = (typeof LIBRARY_CATEGORIES)[number]['id'];

export type LibraryFileKind =
  | 'pdf'
  | 'doc'
  | 'slides'
  | 'sheet'
  | 'image'
  | 'text'
  | 'archive'
  | 'video'
  | 'other';

export type LibraryAccessibilityStatus = 'accessible' | 'restricted' | 'inaccessible' | 'broken';

export type LibraryBrowseMode = 'my-semester' | 'explore';

export interface LibraryApprovedRoot {
  id: string;
  label: string;
  description: string | null;
  enabled: boolean;
  syncFrequency: 'hourly' | 'daily' | 'weekly' | 'manual';
  maxDepth: number;
  lastSyncedAt: string | null;
  lastStatus: 'pending' | 'running' | 'success' | 'partial' | 'error';
  lastError: string | null;
  folderCount: number;
  fileCount: number;
}

export interface LibraryFolder {
  id: string;
  rootId: string;
  parentId: string | null;
  name: string;
  pathNames: string[];
  pathIds: string[];
  depth: number;
  webViewLink: string | null;
  resourceKey: string | null;
  accessibilityStatus: LibraryAccessibilityStatus;
  academicYear: string | null;
  department: string | null;
  branch: string | null;
  semester: string | null;
  subject: string | null;
  module: string | null;
  defaultCategory: LibraryResourceCategory | null;
  itemCount: number;
  subfolderCount: number;
  isHidden: boolean;
  modifiedTime: string | null;
}

export interface LibraryItem {
  id: string;
  rootId: string;
  parentFolderId: string | null;
  shortcutTargetId: string | null;
  rawName: string;
  title: string;
  mimeType: string;
  fileKind: LibraryFileKind;
  category: LibraryResourceCategory;
  classificationSource: 'auto' | 'admin_mapping' | 'admin_override' | 'uncategorized';
  classificationConfidence: number;
  academicYear: string | null;
  department: string | null;
  branch: string | null;
  semester: string | null;
  subject: string | null;
  module: string | null;
  pathNames: string[];
  pathIds: string[];
  fileSizeBytes: number | null;
  webViewLink: string | null;
  resourceKey: string | null;
  thumbnailLink: string | null;
  accessibilityStatus: LibraryAccessibilityStatus;
  isBrokenLink: boolean;
  brokenReason: string | null;
  isFeatured: boolean;
  isHidden: boolean;
  contentExtractable: boolean;
  driveCreatedTime: string | null;
  driveModifiedTime: string | null;
  firstSeenAt: string;
  syncedAt: string;
}

export interface LibraryBreadcrumb {
  id: string | null; // null = Library root
  name: string;
}

export interface LibraryFacetCounts {
  semesters: string[];
  departments: string[];
  subjects: string[];
  categories: Array<{ id: LibraryResourceCategory; label: string; count: number }>;
  academicYears: string[];
}

export interface LibraryConfigStatus {
  driveKeyConfigured: boolean;
  rootFolderId: string;
  supabaseConfigured: boolean;
  readyForSync: boolean;
  missingEnvVars: string[];
  message: string | null;
}

export interface LibraryStudentProfile {
  department?: string;
  semester?: string;
  year?: string;
  subjects?: string[];
}

export interface LibraryBrowseResponse {
  configured: boolean;
  status: LibraryConfigStatus;
  mode: LibraryBrowseMode;
  currentFolder: LibraryFolder | null;
  breadcrumbs: LibraryBreadcrumb[];
  folders: LibraryFolder[];
  items: LibraryItem[];
  featuredItems: LibraryItem[];
  facets: LibraryFacetCounts;
  totalFolders: number;
  totalItems: number;
  hasMore: boolean;
  page: number;
  pageSize: number;
  lastSyncedAt: string | null;
  error?: string;
}

export interface LibrarySearchResponse {
  configured: boolean;
  status: LibraryConfigStatus;
  query: string;
  searchScope: 'metadata';
  items: LibraryItem[];
  facets: LibraryFacetCounts;
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  error?: string;
}

export interface LibrarySyncResult {
  ok: boolean;
  rootId: string;
  status: 'success' | 'partial' | 'error';
  foldersScanned: number;
  filesScanned: number;
  addedCount: number;
  renamedCount: number;
  movedCount: number;
  updatedCount: number;
  deletedCount: number;
  skippedCount: number;
  brokenCount: number;
  errors: string[];
  errorMessage?: string;
}

export interface LibraryFolderMapping {
  folderId: string;
  academicYear: string | null;
  department: string | null;
  branch: string | null;
  semester: string | null;
  subject: string | null;
  module: string | null;
  category: LibraryResourceCategory | null;
  notes: string | null;
  updatedAt: string;
}

export interface LibraryExtractionResult {
  ok: boolean;
  fileId: string;
  title: string;
  mimeType: string;
  webViewLink: string;
  pageCount: number | null;
  extractedChars: number;
  truncated: boolean;
  isScannedOrEmpty: boolean;
  text: string;
  notice?: string;
  error?: string;
}

export function getCategoryLabel(category: LibraryResourceCategory | string | null | undefined): string {
  const found = LIBRARY_CATEGORIES.find((c) => c.id === category);
  return found ? found.label : 'Uncategorized';
}

export function getCategoryColor(category: LibraryResourceCategory | string | null | undefined): string {
  const found = LIBRARY_CATEGORIES.find((c) => c.id === category);
  return found ? found.color : '#64748B';
}

/**
 * Returns a validated external HTTPS Google Drive URL for opening a single document.
 * Prefers official `webViewLink` with `resourceKey` preserved when missing; falls back
 * strictly to the standard Google Drive file-view URL only for valid Drive file IDs.
 */
export function buildSafeDriveViewUrl(item: {
  id: string;
  shortcutTargetId?: string | null;
  webViewLink?: string | null;
  resourceKey?: string | null;
  mimeType?: string | null;
}): string | null {
  const effectiveId = item.shortcutTargetId || item.id;
  if (item.webViewLink && typeof item.webViewLink === 'string') {
    try {
      const parsed = new URL(item.webViewLink);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        if (item.resourceKey && !parsed.searchParams.has('resourcekey')) {
          parsed.searchParams.set('resourcekey', item.resourceKey);
        }
        return parsed.toString();
      }
    } catch {
      // Fall through to generated Drive view URL
    }
  }

  if (!/^[a-zA-Z0-9_-]{10,}$/.test(effectiveId)) return null;

  if (item.mimeType === 'application/vnd.google-apps.folder') {
    const url = new URL(`https://drive.google.com/drive/folders/${encodeURIComponent(effectiveId)}`);
    if (item.resourceKey) url.searchParams.set('resourcekey', item.resourceKey);
    return url.toString();
  }

  const url = new URL(`https://drive.google.com/file/d/${encodeURIComponent(effectiveId)}/view`);
  if (item.resourceKey) url.searchParams.set('resourcekey', item.resourceKey);
  return url.toString();
}

export function formatFileSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatLibraryDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return null;
  }
}

export function isNewLibraryItem(item: { firstSeenAt?: string | null; driveModifiedTime?: string | null }): boolean {
  const ref = item.driveModifiedTime || item.firstSeenAt;
  if (!ref) return false;
  const ts = new Date(ref).getTime();
  if (Number.isNaN(ts)) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return Date.now() - ts < sevenDaysMs;
}

export function detectFileKind(mimeType: string, name = ''): LibraryFileKind {
  const m = mimeType.toLowerCase();
  const n = name.toLowerCase();
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (
    m === 'application/vnd.google-apps.document' ||
    m.includes('wordprocessingml') ||
    m === 'application/msword' ||
    /\.(docx?|odt|rtf)$/i.test(n)
  ) {
    return 'doc';
  }
  if (
    m === 'application/vnd.google-apps.presentation' ||
    m.includes('presentationml') ||
    m === 'application/vnd.ms-powerpoint' ||
    /\.(pptx?|odp)$/i.test(n)
  ) {
    return 'slides';
  }
  if (
    m === 'application/vnd.google-apps.spreadsheet' ||
    m.includes('spreadsheetml') ||
    m === 'application/vnd.ms-excel' ||
    /\.(xlsx?|csv|ods)$/i.test(n)
  ) {
    return 'sheet';
  }
  if (m.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(n)) return 'image';
  if (m.startsWith('text/') || /\.(txt|md|json|c|cpp|java|py|js|ts|sql|html|css)$/i.test(n)) return 'text';
  if (m.includes('zip') || m.includes('rar') || m.includes('7z') || m.includes('tar') || /\.(zip|rar|7z|tar\.gz)$/i.test(n)) {
    return 'archive';
  }
  if (m.startsWith('video/') || /\.(mp4|mkv|webm|mov)$/i.test(n)) return 'video';
  return 'other';
}

export function isContentExtractable(mimeType: string): boolean {
  const m = mimeType.toLowerCase();
  return (
    m === 'application/pdf' ||
    m === 'application/vnd.google-apps.document' ||
    m === 'text/plain' ||
    m === 'text/markdown' ||
    m === 'text/csv'
  );
}

// ── Client-side Bookmarks & Recently Opened Persistence (localStorage) ────────
const BOOKMARKS_KEY = 'sitlab_library_bookmarks_v1';
const RECENT_KEY = 'sitlab_library_recent_v1';
const LAST_POS_KEY = 'sitlab_library_last_pos_v1';

export function readLibraryBookmarkIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function writeLibraryBookmarkIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(new Set(ids)).slice(0, 200)));
  } catch {
    // Ignore storage quota / private mode
  }
}

export function toggleLibraryBookmarkId(fileId: string): string[] {
  const current = readLibraryBookmarkIds();
  const next = current.includes(fileId)
    ? current.filter((id) => id !== fileId)
    : [fileId, ...current];
  writeLibraryBookmarkIds(next);
  return next;
}

export interface RecentLibraryEntry {
  id: string;
  title: string;
  fileKind: LibraryFileKind;
  category: LibraryResourceCategory;
  subject: string | null;
  module: string | null;
  webViewLink: string | null;
  openedAt: string;
}

export function readRecentLibraryItems(): RecentLibraryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function recordRecentLibraryItem(item: LibraryItem): RecentLibraryEntry[] {
  const current = readRecentLibraryItems().filter((e) => e.id !== item.id);
  const entry: RecentLibraryEntry = {
    id: item.id,
    title: item.title,
    fileKind: item.fileKind,
    category: item.category,
    subject: item.subject,
    module: item.module,
    webViewLink: buildSafeDriveViewUrl(item),
    openedAt: new Date().toISOString(),
  };
  const next = [entry, ...current].slice(0, 12);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / private mode
    }
  }
  return next;
}

export function saveLastLibraryPosition(folderId: string | null, mode: LibraryBrowseMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(LAST_POS_KEY, JSON.stringify({ folderId, mode }));
  } catch {
    // Ignore blocked sessionStorage
  }
}

export function readLastLibraryPosition(): { folderId: string | null; mode: LibraryBrowseMode } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LAST_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { folderId?: unknown; mode?: unknown };
    return {
      folderId: typeof parsed.folderId === 'string' ? parsed.folderId : null,
      mode: parsed.mode === 'explore' ? 'explore' : 'my-semester',
    };
  } catch {
    return null;
  }
}
