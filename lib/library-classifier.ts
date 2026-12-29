// Conservative academic resource classifier based purely on real folder hierarchy,
// filenames, and administrator-defined folder mappings. Never forces false categories.
import type {
  LibraryFolderMapping,
  LibraryResourceCategory,
  LibraryStudentProfile,
} from './library-types';

export interface ClassificationResult {
  academicYear: string | null;
  department: string | null;
  branch: string | null;
  semester: string | null;
  subject: string | null;
  module: string | null;
  category: LibraryResourceCategory;
  source: 'auto' | 'admin_mapping' | 'uncategorized';
  confidence: number;
}

const DEPARTMENT_PATTERNS: Array<{ code: string; label: string; regex: RegExp }> = [
  { code: 'CSE', label: 'CSE', regex: /\b(cse|cs|computer\s+science(?:\s+and\s+engineering)?|ci|cse\s*\(ai|aiml|ai\s*&\s*ml|is\s*e?)\b/i },
  { code: 'ISE', label: 'ISE', regex: /\b(ise|information\s+science(?:\s+and\s+engineering)?)\b/i },
  { code: 'AIML', label: 'AI & ML', regex: /\b(ai\s*&\s*ml|aiml|ai-ml|artificial\s+intelligence(?:\s+and\s+machine\s+learning)?)\b/i },
  { code: 'ECE', label: 'ECE', regex: /\b(ece|ec|electronics\s+(?:and|&)\s+communication)\b/i },
  { code: 'EEE', label: 'EEE', regex: /\b(eee|ee|electrical\s+(?:and|&)\s+electronics)\b/i },
  { code: 'ME', label: 'ME', regex: /\b(mech|mechanical(?:\s+engineering)?)\b/i },
  { code: 'CV', label: 'Civil', regex: /\b(civil(?:\s+engineering)?|cve)\b/i },
  { code: 'BT', label: 'BT', regex: /\b(biotech|biotechnology)\b/i },
  { code: 'CH', label: 'CH', regex: /\b(chemical(?:\s+engineering)?)\b/i },
  { code: 'IEM', label: 'IEM', regex: /\b(iem|industrial\s+engineering)\b/i },
  { code: 'EIE', label: 'EIE', regex: /\b(eie|instrumentation)\b/i },
  { code: 'MBA', label: 'MBA', regex: /\b(mba|management\s+studies)\b/i },
  { code: 'MCA', label: 'MCA', regex: /\b(mca|computer\s+applications)\b/i },
];

const ROMAN_TO_NUM: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8,
};

const ORDINAL_TO_SEM: Array<{ regex: RegExp; num: number }> = [
  { regex: /\b(first|1st)\s*(?:sem|semester)\b/i, num: 1 },
  { regex: /\b(second|2nd)\s*(?:sem|semester)\b/i, num: 2 },
  { regex: /\b(third|3rd)\s*(?:sem|semester)\b/i, num: 3 },
  { regex: /\b(fourth|4th)\s*(?:sem|semester)\b/i, num: 4 },
  { regex: /\b(fifth|5th)\s*(?:sem|semester)\b/i, num: 5 },
  { regex: /\b(sixth|6th)\s*(?:sem|semester)\b/i, num: 6 },
  { regex: /\b(seventh|7th)\s*(?:sem|semester)\b/i, num: 7 },
  { regex: /\b(eighth|8th)\s*(?:sem|semester)\b/i, num: 8 },
  { regex: /\b(?:sem|semester)[\s_-]*([1-8])\b/i, num: 0 },
  { regex: /\b(i|ii|iii|iv|v|vi|vii|viii)\s*(?:sem|semester)\b/i, num: -1 },
  { regex: /\b(?:sem|semester)[\s_-]*(i|ii|iii|iv|v|vi|vii|viii)\b/i, num: -1 },
  { regex: /\b([1-8])(?:st|nd|rd|th)?\s*sem\b/i, num: 0 },
];

const CATEGORY_RULES: Array<{ category: LibraryResourceCategory; regex: RegExp; score: number }> = [
  {
    category: 'question_paper',
    regex: /\b(question\s*papers?|qp|q\.?p\.?|previous\s*year|pyq|model\s*paper|see\s*paper|cie\s*paper|test\s*paper|exam\s*paper|mid\s*sem\s*paper)\b/i,
    score: 0.92,
  },
  {
    category: 'important_questions',
    regex: /\b(important\s*q|imp\.?\s*q|question\s*bank|qb|expected\s*questions|viva\s*questions)\b/i,
    score: 0.9,
  },
  {
    category: 'lab_manual',
    regex: /\b(lab\s*manual|laboratory\s*manual|lab\s*programs?|lab\s*record|practical\s*manual|experiments?\s*manual)\b/i,
    score: 0.92,
  },
  {
    category: 'syllabus',
    regex: /\b(syllabus|course\s*outcome|scheme\s*and\s*syllabus|curriculum|lesson\s*plan)\b/i,
    score: 0.92,
  },
  {
    category: 'textbook',
    regex: /\b(text\s*books?|ebook|e-book|pearson|mcgraw|oreilly|springer|edition)\b/i,
    score: 0.84,
  },
  {
    category: 'assignment',
    regex: /\b(assignments?|homework|tutorial\s*sheet|problem\s*set|activity|mini\s*project)\b/i,
    score: 0.86,
  },
  {
    category: 'reference',
    regex: /\b(reference|handbook|cheat\s*sheet|formula\s*sheet|datasheet|slides?|ppt)\b/i,
    score: 0.8,
  },
  {
    category: 'notes',
    regex: /\b(notes?|handout|lecture|chapter|summary|unit\s*\d|module\s*\d|mod\s*\d)\b/i,
    score: 0.78,
  },
];

export function cleanDisplayTitle(rawName: string): string {
  const withoutExt = rawName.replace(/\.(pdf|docx?|pptx?|xlsx?|csv|txt|md|odt|odp|zip|rar|7z|png|jpe?g|webp)$/i, '');
  const normalized = withoutExt
    .replace(/[_]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-–—.\s]+|[-–—.\s]+$/g, '')
    .trim();
  return normalized || rawName.trim();
}

function normalizeForMatch(text: string): string {
  return text.replace(/[_]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

export function detectAcademicYear(text: string): string | null {
  const clean = normalizeForMatch(text);
  const match = clean.match(/\b(20\d{2})\s*[-–/]\s*(\d{2,4})\b/);
  if (match) {
    const start = match[1];
    const endRaw = match[2];
    const end = endRaw.length === 4 ? endRaw.slice(-2) : endRaw;
    return `${start}-${end}`;
  }
  const singleYear = clean.match(/\b(1st|2nd|3rd|4th|first|second|third|fourth)\s*year\b/i);
  if (singleYear) {
    const token = singleYear[1].toLowerCase();
    const map: Record<string, string> = {
      '1st': '1st Year', first: '1st Year',
      '2nd': '2nd Year', second: '2nd Year',
      '3rd': '3rd Year', third: '3rd Year',
      '4th': '4th Year', fourth: '4th Year',
    };
    return map[token] || null;
  }
  return null;
}

export function detectSemester(text: string): string | null {
  const clean = normalizeForMatch(text);
  for (const rule of ORDINAL_TO_SEM) {
    const m = clean.match(rule.regex);
    if (!m) continue;
    if (rule.num > 0) return `Sem ${rule.num}`;
    if (rule.num === 0) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 8) return `Sem ${n}`;
    }
    if (rule.num === -1) {
      const n = ROMAN_TO_NUM[(m[1] || '').toLowerCase()];
      if (n) return `Sem ${n}`;
    }
  }
  return null;
}

export function detectDepartment(text: string): { department: string | null; branch: string | null } {
  const clean = normalizeForMatch(text);
  for (const dep of DEPARTMENT_PATTERNS) {
    if (dep.regex.test(clean)) {
      return { department: dep.label, branch: dep.code };
    }
  }
  return { department: null, branch: null };
}

export function detectModule(text: string): string | null {
  const clean = normalizeForMatch(text);
  const m = clean.match(/\b(?:module|mod|unit|chapter|ch)[\s._-]*([1-6])\b/i);
  if (m) return `Module ${m[1]}`;
  return null;
}

function isGenericFolderName(name: string): boolean {
  const clean = name.trim().toLowerCase();
  if (clean.length < 2) return true;
  if (/^(notes?|papers?|question\s*papers?|qp|pyq|lab|labs?|lab\s*manuals?|syllabus|textbooks?|books?|references?|assignments?|important\s*questions?|drive|root|library|academic\s*library|resources?|materials?|files?|misc|other|general|sit\s*lab)$/i.test(clean)) {
    return true;
  }
  if (/^(sem|semester)\s*[1-8ivx]+$/i.test(clean)) return true;
  if (/^[1-8](st|nd|rd|th)?\s*(sem|semester|year)$/i.test(clean)) return true;
  if (/^(module|mod|unit|chapter)\s*[1-6]$/i.test(clean)) return true;
  if (/^20\d{2}[-–/\s]*(\d{2,4})?$/.test(clean)) return true;
  if (DEPARTMENT_PATTERNS.some((d) => d.regex.test(clean) && clean.split(/\s+/).length <= 3)) return true;
  return false;
}

/**
 * Classifies a resource conservatively using admin overrides first, then folder ancestry,
 * then the filename. Leaves fields null (or category 'uncategorized') when ambiguous.
 */
export function classifyLibraryResource(params: {
  name: string;
  pathNames: string[];
  pathIds: string[];
  isFolder?: boolean;
  mappingsByFolderId?: Map<string, LibraryFolderMapping>;
}): ClassificationResult {
  const { name, pathNames, pathIds, isFolder = false, mappingsByFolderId } = params;

  let academicYear: string | null = null;
  let department: string | null = null;
  let branch: string | null = null;
  let semester: string | null = null;
  let subject: string | null = null;
  let moduleLabel: string | null = null;
  let category: LibraryResourceCategory = 'uncategorized';
  let confidence = 0;
  let source: ClassificationResult['source'] = 'uncategorized';

  // 1. Apply admin-defined mappings from nearest ancestor upward (most specific wins)
  if (mappingsByFolderId && pathIds.length > 0) {
    for (let i = pathIds.length - 1; i >= 0; i--) {
      const mapping = mappingsByFolderId.get(pathIds[i]);
      if (!mapping) continue;
      if (!academicYear && mapping.academicYear) academicYear = mapping.academicYear;
      if (!department && mapping.department) department = mapping.department;
      if (!branch && mapping.branch) branch = mapping.branch;
      if (!semester && mapping.semester) semester = mapping.semester;
      if (!subject && mapping.subject) subject = mapping.subject;
      if (!moduleLabel && mapping.module) moduleLabel = mapping.module;
      if (category === 'uncategorized' && mapping.category) {
        category = mapping.category;
        confidence = 1;
      }
      source = 'admin_mapping';
    }
  }

  // 2. Scan folder ancestry (nearest folder first) and filename separately for precision
  const ancestrySegments = [...pathNames].reverse();
  const segmentsToScan = isFolder ? [name, ...ancestrySegments] : [...ancestrySegments, name];

  for (const seg of segmentsToScan) {
    if (!academicYear) academicYear = detectAcademicYear(seg);
    if (!semester) semester = detectSemester(seg);
    if (!department) {
      const dep = detectDepartment(seg);
      if (dep.department) {
        department = dep.department;
        if (!branch) branch = dep.branch;
      }
    }
    if (!moduleLabel) moduleLabel = detectModule(seg);
  }

  // 3. Infer subject conservatively from a meaningful folder name (never guess from ambiguous filenames)
  if (!subject) {
    const candidateFolders = isFolder ? [name, ...ancestrySegments] : ancestrySegments;
    for (const folder of candidateFolders) {
      const cleaned = folder.trim();
      if (isGenericFolderName(cleaned)) continue;
      if (detectSemester(cleaned) && cleaned.split(/\s+/).length <= 2) continue;
      if (detectAcademicYear(cleaned) && cleaned.split(/\s+/).length <= 2) continue;
      if (detectModule(cleaned) && cleaned.split(/\s+/).length <= 2) continue;
      // Clean leading course codes or dashes only lightly, preserve original subject readability
      subject = cleaned.slice(0, 80);
      break;
    }
  }

  // 4. Category classification: check filename first, then nearest ancestor folder
  if (category === 'uncategorized') {
    const orderedForCategory = isFolder ? [name, ...ancestrySegments] : [name, ...ancestrySegments];
    for (let i = 0; i < orderedForCategory.length; i++) {
      const text = normalizeForMatch(orderedForCategory[i]);
      let bestMatch: { category: LibraryResourceCategory; score: number } | null = null;
      for (const rule of CATEGORY_RULES) {
        if (rule.regex.test(text)) {
          // Slight preference for filename / immediate parent over distant folders
          const adjusted = i === 0 ? rule.score : Math.max(0.6, rule.score - i * 0.05);
          if (!bestMatch || adjusted > bestMatch.score) {
            bestMatch = { category: rule.category, score: adjusted };
          }
        }
      }
      if (bestMatch) {
        category = bestMatch.category;
        confidence = Number(bestMatch.score.toFixed(3));
        if (source !== 'admin_mapping') source = 'auto';
        break;
      }
    }
  }

  if (source === 'uncategorized' && (academicYear || department || semester || subject || moduleLabel)) {
    source = 'auto';
    if (confidence === 0) confidence = 0.55;
  }

  return {
    academicYear,
    department,
    branch,
    semester,
    subject,
    module: moduleLabel,
    category,
    source,
    confidence,
  };
}

function normalizeSemesterToken(raw?: string | null): number | null {
  if (!raw) return null;
  const detected = detectSemester(raw);
  if (detected) return Number(detected.replace(/\D/g, '')) || null;
  const num = Number(raw.replace(/\D/g, ''));
  return num >= 1 && num <= 8 ? num : null;
}

/**
 * Scores how closely a library item matches the authenticated student's profile.
 * Never hides resources permanently — only ranks & powers the My Semester view.
 */
export function scoreItemForStudent(
  item: {
    department: string | null;
    branch: string | null;
    semester: string | null;
    subject: string | null;
    academicYear: string | null;
    isFeatured?: boolean;
  },
  profile?: LibraryStudentProfile | null
): number {
  if (!profile) return item.isFeatured ? 5 : 0;
  let score = item.isFeatured ? 5 : 0;

  const studentSem = normalizeSemesterToken(profile.semester);
  const itemSem = normalizeSemesterToken(item.semester);
  if (studentSem && itemSem) {
    if (studentSem === itemSem) score += 40;
    else score -= 10;
  }

  if (profile.department && (item.department || item.branch)) {
    const depCheck = detectDepartment(profile.department);
    const matchesDep =
      (depCheck.department && item.department?.toLowerCase() === depCheck.department.toLowerCase()) ||
      (depCheck.branch && item.branch?.toLowerCase() === depCheck.branch.toLowerCase()) ||
      (item.department && profile.department.toLowerCase().includes(item.department.toLowerCase()));
    if (matchesDep) score += 30;
  }

  if (profile.subjects && profile.subjects.length > 0 && item.subject) {
    const itemSubj = item.subject.toLowerCase();
    const matched = profile.subjects.some((s) => {
      const needle = s.trim().toLowerCase();
      return needle.length >= 2 && (itemSubj.includes(needle) || needle.includes(itemSubj));
    });
    if (matched) score += 25;
  }

  if (profile.year && item.academicYear) {
    if (item.academicYear.toLowerCase().includes(profile.year.toLowerCase())) {
      score += 10;
    }
  }

  return score;
}
