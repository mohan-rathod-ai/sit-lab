/**
 * ClassFlow AI — Question Papers Data Layer
 *
 * Connects to Supabase `public.question_papers` using the official SDK.
 * - Strictly zero hardcoded papers or dummy data.
 * - Handles NULL/missing values gracefully without hiding records.
 * - Supports server-side filtering, sorting, and pagination.
 * - Uses RPC aggregation when installed, with automatic lightweight fallback.
 * - Caches facets & recent queries in memory + IndexedDB (offline-db).
 */

import { supabase, isSupabaseConfigured } from './supabase';
import { getCacheItem, setCacheItem } from './offline-db';

// ─── Constants ────────────────────────────────────────────────────────────────

export const TABLE_NAME = 'question_papers';
export const SELECT_COLUMNS = [
  'id',
  'catalogue_id',
  'department_search',
  'title',
  'branch',
  'semester',
  'subject_name',
  'subject_code',
  'exam_year',
  'exam_month',
  'filename',
  'resource_id',
  'record_url',
  'pdf_url',
].join(',');

export const UNCLASSIFIED_LABEL = 'Unclassified';
export const DATE_UNAVAILABLE_LABEL = 'Date unavailable';
export const DEFAULT_PAGE_SIZE = 20;

const FACETS_CACHE_KEY = 'qp_facets_v1';
const FACETS_TTL_MINUTES = 15;
const PAGE_CACHE_TTL_MINUTES = 5;
const BOOKMARKS_STORAGE_KEY = 'classflow_qp_bookmarks_v1';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Raw shape matching `public.question_papers` columns */
export interface QuestionPaperRow {
  id: string | number;
  catalogue_id: string | number | null;
  department_search: string | null;
  title: string | null;
  branch: string | null;
  semester: string | number | null;
  subject_name: string | null;
  subject_code: string | null;
  exam_year: string | number | null;
  exam_month: string | null;
  filename: string | null;
  resource_id: string | number | null;
  record_url: string | null;
  pdf_url: string | null;
}

/** Normalized paper ready for display (never invents missing metadata) */
export interface QuestionPaper {
  id: string;
  catalogueId: string | null;
  departmentSearch: string | null;
  rawTitle: string | null;
  rawBranch: string | null;
  /** subject_name -> title -> 'Untitled Paper' */
  subjectName: string;
  /** True when title was used because subject_name was NULL/empty */
  usedTitleFallback: boolean;
  /** Only non-empty when present in DB */
  subjectCode: string | null;
  /** branch -> department_search -> 'Unclassified' */
  department: string;
  /** True when department_search was used as group label because branch was NULL */
  usedDepartmentSearchFallback: boolean;
  /** Non-empty semester label or 'Unclassified' */
  semester: string;
  examYear: string | null;
  examMonth: string | null;
  /** Formatted month + year, or 'Date unavailable' when both missing */
  examDateLabel: string;
  filename: string | null;
  resourceId: string | null;
  /** Validated http(s) record URL, or null */
  recordUrl: string | null;
  /** Validated http(s) PDF URL, or null */
  pdfUrl: string | null;
  /** True only when a valid http(s) pdf_url exists */
  hasPdf: boolean;
}

export type QuestionPaperSort = 'latest' | 'oldest';

export interface QuestionPaperFilters {
  search?: string;
  subjectCode?: string;
  department?: string;
  semester?: string;
  examYear?: string;
  examMonth?: string;
  sort?: QuestionPaperSort;
}

export interface FacetCount {
  name: string;
  count: number;
  pdfCount?: number;
}

export interface DepartmentSemesterCount {
  department: string;
  semester: string;
  count: number;
  pdfCount: number;
}

export interface QuestionPaperFacets {
  total: number;
  withPdf: number;
  departments: FacetCount[];
  semesters: FacetCount[];
  years: FacetCount[];
  months: FacetCount[];
  departmentSemesters: DepartmentSemesterCount[];
  /** Detected schema traits to avoid PostgREST type errors on empty-string checks */
  schema: {
    semesterIsText: boolean;
    yearIsText: boolean;
    hasEmptySemesterString: boolean;
    hasEmptyYearString: boolean;
  };
  source: 'rpc' | 'scan' | 'cache';
  cachedAt: string;
}

export type QuestionPaperErrorKind =
  | 'not_configured'
  | 'network'
  | 'permission'
  | 'missing_table'
  | 'unknown';

export interface QueryResult<T> {
  data: T | null;
  error: string | null;
  errorKind: QuestionPaperErrorKind | null;
  fromCache?: boolean;
}

export interface PaginatedPapersResult {
  items: QuestionPaper[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface HierarchyYearGroup {
  yearLabel: string;
  papers: QuestionPaper[];
}

export interface HierarchySubjectGroup {
  subjectKey: string;
  subjectName: string;
  subjectCode: string | null;
  paperCount: number;
  pdfCount: number;
  years: HierarchyYearGroup[];
}

// ─── Safe String & URL Helpers ────────────────────────────────────────────────

function cleanText(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s.length > 0 ? s : null;
}

/** Allow only http:// and https:// URLs (prevents javascript: / data: injection) */
export function isSafeHttpUrl(url: string | null | undefined): url is string {
  const cleaned = cleanText(url);
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function escapePostgrestQuoted(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function sanitizeIlikeTerm(value: string): string {
  // Strip PostgREST logic delimiters and escape SQL LIKE wildcards
  return value
    .trim()
    .replace(/[%_\\]/g, '\\$&')
    .replace(/[(),]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatExamDate(
  examMonth: string | null | undefined,
  examYear: string | number | null | undefined
): string {
  const month = cleanText(examMonth);
  const year = cleanText(examYear);
  if (month && year) return `${month} ${year}`;
  if (year) return year;
  if (month) return month;
  return DATE_UNAVAILABLE_LABEL;
}

export function normalizeQuestionPaper(row: QuestionPaperRow): QuestionPaper {
  const rawSubject = cleanText(row.subject_name);
  const rawTitle = cleanText(row.title);
  const rawBranch = cleanText(row.branch);
  const rawDeptSearch = cleanText(row.department_search);
  const rawSemester = cleanText(row.semester);
  const rawYear = cleanText(row.exam_year);
  const rawMonth = cleanText(row.exam_month);
  const rawCode = cleanText(row.subject_code);
  const rawFilename = cleanText(row.filename);
  const rawRecordUrl = cleanText(row.record_url);
  const rawPdfUrl = cleanText(row.pdf_url);

  const safePdfUrl = isSafeHttpUrl(rawPdfUrl) ? rawPdfUrl : null;
  const safeRecordUrl = isSafeHttpUrl(rawRecordUrl) ? rawRecordUrl : null;

  return {
    id: String(row.id),
    catalogueId: cleanText(row.catalogue_id),
    departmentSearch: rawDeptSearch,
    rawTitle,
    rawBranch,
    subjectName: rawSubject ?? rawTitle ?? 'Untitled Paper',
    usedTitleFallback: !rawSubject && Boolean(rawTitle),
    subjectCode: rawCode,
    department: rawBranch ?? rawDeptSearch ?? UNCLASSIFIED_LABEL,
    usedDepartmentSearchFallback: !rawBranch && Boolean(rawDeptSearch),
    semester: rawSemester ?? UNCLASSIFIED_LABEL,
    examYear: rawYear,
    examMonth: rawMonth,
    examDateLabel: formatExamDate(rawMonth, rawYear),
    filename: rawFilename,
    resourceId: cleanText(row.resource_id),
    recordUrl: safeRecordUrl,
    pdfUrl: safePdfUrl,
    hasPdf: safePdfUrl !== null,
  };
}

// ─── Sorting & Presentation Helpers ───────────────────────────────────────────

const MONTH_ORDER: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function monthNumericRank(month: string | null): number {
  if (!month) return 0;
  const token = month.trim().toLowerCase().split(/[\s/-]+/)[0] ?? '';
  return MONTH_ORDER[token] ?? 0;
}

function semesterNumericRank(sem: string): number {
  if (sem === UNCLASSIFIED_LABEL) return 999;
  const match = sem.match(/\d+/);
  if (match) return parseInt(match[0], 10);
  const roman: Record<string, number> = {
    i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10,
  };
  const key = sem.trim().toLowerCase().replace(/^sem(ester)?\s*/i, '');
  return roman[key] ?? 500;
}

export function compareSemesters(a: string, b: string): number {
  const ra = semesterNumericRank(a);
  const rb = semesterNumericRank(b);
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function compareYears(a: string, b: string, dir: 'desc' | 'asc' = 'desc'): number {
  const aMissing = a === DATE_UNAVAILABLE_LABEL;
  const bMissing = b === DATE_UNAVAILABLE_LABEL;
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;
  const na = parseInt(a.match(/\d{4}/)?.[0] ?? '', 10);
  const nb = parseInt(b.match(/\d{4}/)?.[0] ?? '', 10);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) {
    return dir === 'desc' ? nb - na : na - nb;
  }
  return dir === 'desc'
    ? b.localeCompare(a, undefined, { numeric: true })
    : a.localeCompare(b, undefined, { numeric: true });
}

export interface DepartmentVisualMeta {
  shortCode: string;
  accentHex: string;
}

/**
 * Purely visual badge metadata for common SIT department names.
 * Does NOT filter, add, or restrict departments shown — all departments
 * come strictly from live Supabase records.
 */
export function getDepartmentVisualMeta(name: string): DepartmentVisualMeta {
  const lower = name.toLowerCase();
  if (name === UNCLASSIFIED_LABEL) return { shortCode: 'UNC', accentHex: '#64748B' };
  if (lower.includes('ai') && (lower.includes('ml') || lower.includes('machine'))) {
    return { shortCode: 'AIML', accentHex: '#7C3AED' };
  }
  if (lower.includes('information science') || /\bise\b/.test(lower)) {
    return { shortCode: 'ISE', accentHex: '#2563EB' };
  }
  if (lower.includes('computer science') || /\bcse\b/.test(lower) || /\bcs\b/.test(lower)) {
    return { shortCode: 'CSE', accentHex: '#4F46E5' };
  }
  if (lower.includes('electronics') && lower.includes('comm') || /\bece\b/.test(lower)) {
    return { shortCode: 'ECE', accentHex: '#0891B2' };
  }
  if (lower.includes('electrical') || /\beee\b/.test(lower)) {
    return { shortCode: 'EEE', accentHex: '#D97706' };
  }
  if (lower.includes('mechanical') || /\bme\b/.test(lower) || /\bmech\b/.test(lower)) {
    return { shortCode: 'ME', accentHex: '#EA580C' };
  }
  if (lower.includes('civil') || /\bce\b/.test(lower) || /\bcv\b/.test(lower)) {
    return { shortCode: 'CV', accentHex: '#059669' };
  }
  if (lower.includes('chemical') || /\bch\b/.test(lower)) {
    return { shortCode: 'CH', accentHex: '#DB2777' };
  }
  if (lower.includes('biotech') || /\bbt\b/.test(lower)) {
    return { shortCode: 'BT', accentHex: '#16A34A' };
  }
  if (lower.includes('industrial') || /\biem\b/.test(lower)) {
    return { shortCode: 'IEM', accentHex: '#9333EA' };
  }
  if (lower.includes('telecomm') || /\betc\b/.test(lower) || /\bete\b/.test(lower)) {
    return { shortCode: 'ETE', accentHex: '#0284C7' };
  }
  if (lower.includes('architecture') || /\barch\b/.test(lower)) {
    return { shortCode: 'ARCH', accentHex: '#475569' };
  }
  if (lower.includes('mba') || lower.includes('management')) {
    return { shortCode: 'MBA', accentHex: '#B45309' };
  }
  if (lower.includes('mca') || lower.includes('applications')) {
    return { shortCode: 'MCA', accentHex: '#6366F1' };
  }
  // Generate short code strictly from words of the database label
  const words = name
    .replace(/&/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 0 && !['of', 'and', 'in', 'the', 'engineering', 'department'].includes(w.toLowerCase()));
  const code = words.length > 1
    ? words.slice(0, 4).map(w => w[0].toUpperCase()).join('')
    : name.slice(0, 4).toUpperCase().trim() || 'DEPT';
  return { shortCode: code, accentHex: '#6D28D9' };
}

export function formatSemesterLabel(semester: string): string {
  if (semester === UNCLASSIFIED_LABEL) return UNCLASSIFIED_LABEL;
  if (/^\d+$/.test(semester)) return `Semester ${semester}`;
  if (/^sem(ester)?\b/i.test(semester)) return semester;
  return `Semester ${semester}`;
}

// ─── Error Classification ─────────────────────────────────────────────────────

function classifySupabaseError(err: unknown): { kind: QuestionPaperErrorKind; message: string } {
  if (!err) return { kind: 'unknown', message: 'An unexpected error occurred.' };
  const e = err as { message?: string; code?: string; status?: number; details?: string };
  const code = e.code ?? '';
  const msg = e.message ?? String(err);
  const lower = msg.toLowerCase();

  if (code === '42P01' || code === 'PGRST205' || lower.includes('relation') && lower.includes('does not exist')) {
    return {
      kind: 'missing_table',
      message: 'The table public.question_papers was not found in your Supabase project.',
    };
  }
  if (code === '42501' || e.status === 401 || e.status === 403 || lower.includes('permission denied') || lower.includes('jwt')) {
    return {
      kind: 'permission',
      message: 'Access denied. Check your Supabase anon/publishable key and Row Level Security SELECT policy.',
    };
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed') || lower.includes('offline')) {
    return {
      kind: 'network',
      message: 'Unable to reach Supabase right now. Check your internet connection and try again.',
    };
  }
  return { kind: 'unknown', message: msg || 'Failed to load question papers.' };
}

function notConfiguredResult<T>(): QueryResult<T> {
  return {
    data: null,
    errorKind: 'not_configured',
    error: 'Supabase environment variables are not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.',
  };
}

// ─── In-Memory Cache ──────────────────────────────────────────────────────────

const memoryPageCache = new Map<string, { timestamp: number; data: PaginatedPapersResult }>();
let memoryFacetsCache: { timestamp: number; data: QuestionPaperFacets } | null = null;

function buildPageCacheKey(filters: QuestionPaperFilters, page: number, pageSize: number): string {
  return `qp_page_v1_${JSON.stringify({
    q: (filters.search ?? '').trim().toLowerCase(),
    c: (filters.subjectCode ?? '').trim().toLowerCase(),
    d: filters.department ?? '',
    s: filters.semester ?? '',
    y: filters.examYear ?? '',
    m: filters.examMonth ?? '',
    o: filters.sort ?? 'latest',
    p: page,
    sz: pageSize,
  })}`;
}

export function clearQuestionPapersCache(): void {
  memoryPageCache.clear();
  memoryFacetsCache = null;
}

// ─── Facets & Hierarchy Counts (RPC with Lightweight Scan Fallback) ──────────

interface RawFacetRpcResponse {
  total: number;
  with_pdf: number;
  departments: Array<{ name: string; count: number; pdf_count?: number }>;
  semesters: Array<{ name: string; count: number }>;
  years: Array<{ name: string; count: number }>;
  months: Array<{ name: string; count: number }>;
}

interface RawHierarchyRpcRow {
  department: string;
  semester: string;
  paper_count: number;
  pdf_count: number;
}

export async function fetchQuestionPaperFacets(options?: {
  forceRefresh?: boolean;
}): Promise<QueryResult<QuestionPaperFacets>> {
  if (!isSupabaseConfigured()) {
    return notConfiguredResult();
  }

  const force = options?.forceRefresh === true;

  // 1. Memory cache check
  if (!force && memoryFacetsCache && Date.now() - memoryFacetsCache.timestamp < FACETS_TTL_MINUTES * 60_000) {
    return { data: memoryFacetsCache.data, error: null, errorKind: null, fromCache: true };
  }

  // 2. IndexedDB cache check
  if (!force) {
    const cached = await getCacheItem<QuestionPaperFacets>(FACETS_CACHE_KEY);
    if (cached) {
      const normalized = { ...cached, source: 'cache' as const };
      memoryFacetsCache = { timestamp: Date.now(), data: normalized };
      return { data: normalized, error: null, errorKind: null, fromCache: true };
    }
  }

  // 3. Try server-side RPCs first (single roundtrip even for 50,000+ rows)
  try {
    const [facetsRes, hierarchyRes] = await Promise.all([
      supabase.rpc('get_question_paper_facets'),
      supabase.rpc('get_question_paper_hierarchy', { p_department: null }),
    ]);

    if (!facetsRes.error && facetsRes.data && !hierarchyRes.error && Array.isArray(hierarchyRes.data)) {
      const f = facetsRes.data as RawFacetRpcResponse;
      const hRows = hierarchyRes.data as RawHierarchyRpcRow[];

      const facets: QuestionPaperFacets = {
        total: Number(f.total ?? 0),
        withPdf: Number(f.with_pdf ?? 0),
        departments: (f.departments ?? []).map(d => ({
          name: d.name || UNCLASSIFIED_LABEL,
          count: Number(d.count ?? 0),
          pdfCount: Number(d.pdf_count ?? 0),
        })),
        semesters: (f.semesters ?? [])
          .map(s => ({ name: s.name || UNCLASSIFIED_LABEL, count: Number(s.count ?? 0) }))
          .sort((a, b) => compareSemesters(a.name, b.name)),
        years: (f.years ?? [])
          .map(y => ({ name: y.name || DATE_UNAVAILABLE_LABEL, count: Number(y.count ?? 0) }))
          .sort((a, b) => compareYears(a.name, b.name, 'desc')),
        months: (f.months ?? [])
          .map(m => ({ name: m.name, count: Number(m.count ?? 0) }))
          .sort((a, b) => {
            const ra = monthNumericRank(a.name);
            const rb = monthNumericRank(b.name);
            if (ra && rb && ra !== rb) return ra - rb;
            return a.name.localeCompare(b.name);
          }),
        departmentSemesters: hRows.map(r => ({
          department: r.department || UNCLASSIFIED_LABEL,
          semester: r.semester || UNCLASSIFIED_LABEL,
          count: Number(r.paper_count ?? 0),
          pdfCount: Number(r.pdf_count ?? 0),
        })),
        schema: {
          semesterIsText: false,
          yearIsText: false,
          hasEmptySemesterString: false,
          hasEmptyYearString: false,
        },
        source: 'rpc',
        cachedAt: new Date().toISOString(),
      };

      memoryFacetsCache = { timestamp: Date.now(), data: facets };
      await setCacheItem(FACETS_CACHE_KEY, facets, FACETS_TTL_MINUTES);
      return { data: facets, error: null, errorKind: null };
    }
  } catch {
    // RPC not installed — fall through to lightweight projected scan
  }

  // 4. Fallback: lightweight projected scan (only facet columns, paginated in chunks of 1000)
  try {
    const CHUNK = 1000;
    const deptCounts = new Map<string, { count: number; pdfCount: number }>();
    const semCounts = new Map<string, number>();
    const yearCounts = new Map<string, number>();
    const monthCounts = new Map<string, number>();
    const deptSemCounts = new Map<string, DepartmentSemesterCount>();

    let total = 0;
    let withPdf = 0;
    let offset = 0;
    let semesterIsText = false;
    let yearIsText = false;
    let hasEmptySemesterString = false;
    let hasEmptyYearString = false;

    while (true) {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .select('branch,department_search,semester,exam_year,exam_month,pdf_url')
        .range(offset, offset + CHUNK - 1);

      if (error) {
        const classified = classifySupabaseError(error);
        return { data: null, error: classified.message, errorKind: classified.kind };
      }

      const rows = (data ?? []) as Array<{
        branch: string | null;
        department_search: string | null;
        semester: string | number | null;
        exam_year: string | number | null;
        exam_month: string | null;
        pdf_url: string | null;
      }>;

      for (const row of rows) {
        total++;
        const hasPdf = isSafeHttpUrl(row.pdf_url);
        if (hasPdf) withPdf++;

        if (typeof row.semester === 'string') {
          semesterIsText = true;
          if (row.semester.trim() === '') hasEmptySemesterString = true;
        }
        if (typeof row.exam_year === 'string') {
          yearIsText = true;
          if (row.exam_year.trim() === '') hasEmptyYearString = true;
        }

        const dept = cleanText(row.branch) ?? cleanText(row.department_search) ?? UNCLASSIFIED_LABEL;
        const sem = cleanText(row.semester) ?? UNCLASSIFIED_LABEL;
        const year = cleanText(row.exam_year) ?? DATE_UNAVAILABLE_LABEL;
        const month = cleanText(row.exam_month);

        const prevDept = deptCounts.get(dept) ?? { count: 0, pdfCount: 0 };
        deptCounts.set(dept, {
          count: prevDept.count + 1,
          pdfCount: prevDept.pdfCount + (hasPdf ? 1 : 0),
        });

        semCounts.set(sem, (semCounts.get(sem) ?? 0) + 1);
        yearCounts.set(year, (yearCounts.get(year) ?? 0) + 1);
        if (month) monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);

        const dsKey = `${dept}\u0000${sem}`;
        const prevDs = deptSemCounts.get(dsKey) ?? { department: dept, semester: sem, count: 0, pdfCount: 0 };
        prevDs.count += 1;
        if (hasPdf) prevDs.pdfCount += 1;
        deptSemCounts.set(dsKey, prevDs);
      }

      if (rows.length < CHUNK) break;
      offset += CHUNK;
      // Safety ceiling for fallback scan (use RPC migration for 20k+ rows)
      if (offset >= 20000) break;
    }

    const facets: QuestionPaperFacets = {
      total,
      withPdf,
      departments: Array.from(deptCounts.entries())
        .map(([name, info]) => ({ name, count: info.count, pdfCount: info.pdfCount }))
        .sort((a, b) => {
          if (a.name === UNCLASSIFIED_LABEL) return 1;
          if (b.name === UNCLASSIFIED_LABEL) return -1;
          if (b.count !== a.count) return b.count - a.count;
          return a.name.localeCompare(b.name);
        }),
      semesters: Array.from(semCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => compareSemesters(a.name, b.name)),
      years: Array.from(yearCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => compareYears(a.name, b.name, 'desc')),
      months: Array.from(monthCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => {
          const ra = monthNumericRank(a.name);
          const rb = monthNumericRank(b.name);
          if (ra && rb && ra !== rb) return ra - rb;
          return a.name.localeCompare(b.name);
        }),
      departmentSemesters: Array.from(deptSemCounts.values()).sort((a, b) => {
        if (a.department !== b.department) return a.department.localeCompare(b.department);
        return compareSemesters(a.semester, b.semester);
      }),
      schema: {
        semesterIsText,
        yearIsText,
        hasEmptySemesterString,
        hasEmptyYearString,
      },
      source: 'scan',
      cachedAt: new Date().toISOString(),
    };

    memoryFacetsCache = { timestamp: Date.now(), data: facets };
    await setCacheItem(FACETS_CACHE_KEY, facets, FACETS_TTL_MINUTES);
    return { data: facets, error: null, errorKind: null };
  } catch (err) {
    // Serve stale IndexedDB cache if offline
    const stale = await getCacheItem<QuestionPaperFacets>(FACETS_CACHE_KEY);
    if (stale) {
      return {
        data: { ...stale, source: 'cache' },
        error: null,
        errorKind: null,
        fromCache: true,
      };
    }
    const classified = classifySupabaseError(err);
    return { data: null, error: classified.message, errorKind: classified.kind };
  }
}

// ─── Server-Side Filtered & Paginated Query ───────────────────────────────────

export async function fetchQuestionPapers(params: {
  filters: QuestionPaperFilters;
  page?: number;
  pageSize?: number;
  facetsSchema?: QuestionPaperFacets['schema'];
  forceRefresh?: boolean;
}): Promise<QueryResult<PaginatedPapersResult>> {
  if (!isSupabaseConfigured()) {
    return notConfiguredResult();
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE;
  const { filters, facetsSchema } = params;
  const cacheKey = buildPageCacheKey(filters, page, pageSize);

  // Check memory cache first
  if (!params.forceRefresh) {
    const memHit = memoryPageCache.get(cacheKey);
    if (memHit && Date.now() - memHit.timestamp < PAGE_CACHE_TTL_MINUTES * 60_000) {
      return { data: memHit.data, error: null, errorKind: null, fromCache: true };
    }
  }

  try {
    let query = supabase
      .from(TABLE_NAME)
      .select(SELECT_COLUMNS, { count: 'exact' });

    // 1. Combined search (subject_name, title fallback, subject_code, filename)
    const searchTerm = filters.search ? sanitizeIlikeTerm(filters.search) : '';
    if (searchTerm) {
      const pattern = `"*${escapePostgrestQuoted(searchTerm)}*"`;
      query = query.or(
        `subject_name.ilike.${pattern},title.ilike.${pattern},subject_code.ilike.${pattern},filename.ilike.${pattern}`
      );
    }

    // 2. Targeted subject code search
    const codeTerm = filters.subjectCode ? sanitizeIlikeTerm(filters.subjectCode) : '';
    if (codeTerm) {
      query = query.ilike('subject_code', `%${codeTerm}%`);
    }

    // 3. Department filter (uses branch, falling back to department_search, or Unclassified)
    if (filters.department && filters.department !== 'all') {
      if (filters.department === UNCLASSIFIED_LABEL) {
        query = query
          .or('branch.is.null,branch.eq.""')
          .or('department_search.is.null,department_search.eq.""');
      } else {
        const quoted = `"${escapePostgrestQuoted(filters.department)}"`;
        query = query.or(
          `branch.eq.${quoted},and(or(branch.is.null,branch.eq.""),department_search.eq.${quoted})`
        );
      }
    }

    // 4. Semester filter (supports integer or text column safely)
    if (filters.semester && filters.semester !== 'all') {
      if (filters.semester === UNCLASSIFIED_LABEL) {
        if (facetsSchema?.hasEmptySemesterString) {
          query = query.or('semester.is.null,semester.eq.""');
        } else {
          query = query.is('semester', null);
        }
      } else {
        query = query.eq('semester', filters.semester);
      }
    }

    // 5. Examination year filter
    if (filters.examYear && filters.examYear !== 'all') {
      if (filters.examYear === DATE_UNAVAILABLE_LABEL) {
        if (facetsSchema?.hasEmptyYearString) {
          query = query.or('exam_year.is.null,exam_year.eq.""');
        } else {
          query = query.is('exam_year', null);
        }
      } else {
        query = query.eq('exam_year', filters.examYear);
      }
    }

    // 6. Examination month filter
    if (filters.examMonth && filters.examMonth !== 'all') {
      query = query.eq('exam_month', filters.examMonth);
    }

    // 7. Sorting (NULL dates always last)
    const ascending = filters.sort === 'oldest';
    query = query
      .order('exam_year', { ascending, nullsFirst: false })
      .order('exam_month', { ascending, nullsFirst: false })
      .order('id', { ascending: false });

    // 8. Pagination
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) {
      const classified = classifySupabaseError(error);
      return { data: null, error: classified.message, errorKind: classified.kind };
    }

    const items = ((data ?? []) as unknown as QuestionPaperRow[]).map(normalizeQuestionPaper);
    const totalCount = count ?? items.length;
    const result: PaginatedPapersResult = {
      items,
      totalCount,
      page,
      pageSize,
      hasMore: from + items.length < totalCount,
    };

    // Keep memory cache bounded
    if (memoryPageCache.size > 40) {
      const oldestKey = memoryPageCache.keys().next().value;
      if (oldestKey) memoryPageCache.delete(oldestKey);
    }
    memoryPageCache.set(cacheKey, { timestamp: Date.now(), data: result });
    if (page === 1 && !searchTerm && !codeTerm) {
      await setCacheItem(cacheKey, result, PAGE_CACHE_TTL_MINUTES);
    }

    return { data: result, error: null, errorKind: null };
  } catch (err) {
    // Offline fallback from IndexedDB
    const cached = await getCacheItem<PaginatedPapersResult>(cacheKey);
    if (cached) {
      return { data: cached, error: null, errorKind: null, fromCache: true };
    }
    const classified = classifySupabaseError(err);
    return { data: null, error: classified.message, errorKind: classified.kind };
  }
}

/**
 * Fetch papers for a specific Department + Semester hierarchy view.
 * Groups results by Subject → Examination Year → Question Papers.
 */
export async function fetchHierarchyPapers(params: {
  department: string;
  semester: string;
  sort?: QuestionPaperSort;
  facetsSchema?: QuestionPaperFacets['schema'];
}): Promise<QueryResult<QuestionPaper[]>> {
  if (!isSupabaseConfigured()) return notConfiguredResult();

  const all: QuestionPaper[] = [];
  const PAGE_SIZE = 200;
  let page = 1;

  while (page <= 10) {
    const res = await fetchQuestionPapers({
      filters: {
        department: params.department,
        semester: params.semester,
        sort: params.sort ?? 'latest',
      },
      page,
      pageSize: PAGE_SIZE,
      facetsSchema: params.facetsSchema,
    });
    if (res.error || !res.data) {
      if (all.length > 0) break;
      return { data: null, error: res.error, errorKind: res.errorKind };
    }
    all.push(...res.data.items);
    if (!res.data.hasMore) break;
    page++;
  }

  return { data: all, error: null, errorKind: null };
}

export function groupPapersBySubjectAndYear(
  papers: QuestionPaper[],
  sort: QuestionPaperSort = 'latest'
): HierarchySubjectGroup[] {
  const subjectMap = new Map<
    string,
    {
      subjectKey: string;
      subjectName: string;
      subjectCode: string | null;
      yearMap: Map<string, QuestionPaper[]>;
      pdfCount: number;
      paperCount: number;
    }
  >();

  for (const paper of papers) {
    // Group by normalized subject code (when available) + subject name so duplicates merge cleanly
    const subjectKey = paper.subjectCode
      ? `${paper.subjectCode.toUpperCase()}__${paper.subjectName.toLowerCase()}`
      : `NAME__${paper.subjectName.toLowerCase()}`;

    let group = subjectMap.get(subjectKey);
    if (!group) {
      group = {
        subjectKey,
        subjectName: paper.subjectName,
        subjectCode: paper.subjectCode,
        yearMap: new Map(),
        pdfCount: 0,
        paperCount: 0,
      };
      subjectMap.set(subjectKey, group);
    }
    if (!group.subjectCode && paper.subjectCode) {
      group.subjectCode = paper.subjectCode;
    }
    group.paperCount += 1;
    if (paper.hasPdf) group.pdfCount += 1;

    const yearLabel = paper.examYear ?? DATE_UNAVAILABLE_LABEL;
    const yearPapers = group.yearMap.get(yearLabel) ?? [];
    yearPapers.push(paper);
    group.yearMap.set(yearLabel, yearPapers);
  }

  const dir = sort === 'oldest' ? 'asc' : 'desc';

  return Array.from(subjectMap.values())
    .map(g => ({
      subjectKey: g.subjectKey,
      subjectName: g.subjectName,
      subjectCode: g.subjectCode,
      paperCount: g.paperCount,
      pdfCount: g.pdfCount,
      years: Array.from(g.yearMap.entries())
        .sort(([ya], [yb]) => compareYears(ya, yb, dir))
        .map(([yearLabel, list]) => ({
          yearLabel,
          papers: list.sort((a, b) => {
            const ma = monthNumericRank(a.examMonth);
            const mb = monthNumericRank(b.examMonth);
            if (ma !== mb) return dir === 'desc' ? mb - ma : ma - mb;
            return a.subjectName.localeCompare(b.subjectName);
          }),
        })),
    }))
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName, undefined, { sensitivity: 'base' }));
}

export async function fetchQuestionPaperById(id: string): Promise<QueryResult<QuestionPaper>> {
  if (!isSupabaseConfigured()) return notConfiguredResult();
  try {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(SELECT_COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      const classified = classifySupabaseError(error);
      return { data: null, error: classified.message, errorKind: classified.kind };
    }
    if (!data) {
      return { data: null, error: 'Question paper not found.', errorKind: 'unknown' };
    }
    return {
      data: normalizeQuestionPaper(data as unknown as QuestionPaperRow),
      error: null,
      errorKind: null,
    };
  } catch (err) {
    const classified = classifySupabaseError(err);
    return { data: null, error: classified.message, errorKind: classified.kind };
  }
}

export async function fetchQuestionPapersByIds(ids: string[]): Promise<QueryResult<QuestionPaper[]>> {
  if (!isSupabaseConfigured()) return notConfiguredResult();
  if (ids.length === 0) return { data: [], error: null, errorKind: null };

  try {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(SELECT_COLUMNS)
      .in('id', ids.slice(0, 200));

    if (error) {
      const classified = classifySupabaseError(error);
      return { data: null, error: classified.message, errorKind: classified.kind };
    }
    const items = ((data ?? []) as unknown as QuestionPaperRow[]).map(normalizeQuestionPaper);
    // Preserve bookmark order
    const byId = new Map(items.map(item => [item.id, item]));
    return {
      data: ids.map(id => byId.get(id)).filter((p): p is QuestionPaper => Boolean(p)),
      error: null,
      errorKind: null,
    };
  } catch (err) {
    const classified = classifySupabaseError(err);
    return { data: null, error: classified.message, errorKind: classified.kind };
  }
}

// ─── Bookmarks (Local-First Persistence) ──────────────────────────────────────

export function getBookmarkedPaperIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function setBookmarkedPaperIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function isMixedContentUrl(url: string | null | undefined): boolean {
  if (typeof window === 'undefined') return false;
  if (!isSafeHttpUrl(url)) return false;
  try {
    return window.location.protocol === 'https:' && new URL(url).protocol === 'http:';
  } catch {
    return false;
  }
}

export function getPaperShareUrl(paper: QuestionPaper): string {
  // Prefer direct PDF URL when available; fall back to app record deep-link only when pdf_url is NULL
  if (paper.hasPdf && paper.pdfUrl) {
    return paper.pdfUrl;
  }
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('paper', paper.id);
  return url.toString();
}
