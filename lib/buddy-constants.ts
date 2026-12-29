// Shared Buddy AI branding, modes, verification statuses, official SIT sources, and policy baselines.

export const BRAND = {
  productName: 'SIT Lab',
  assistantName: 'Buddy AI',
  shortAssistantName: 'Buddy',
  developerName: 'Team Gorkodi',
  tagline: 'Your Intelligent Campus Companion',
  disclaimer:
    'SIT Lab and Buddy AI are developed by Team Gorkodi as an independent student companion — not an official Siddaganga Institute of Technology (SIT) application or administration channel.',
  welcomeMessage:
    "Hey! I'm Buddy, your intelligent campus companion. Ask me about SIT rules, examinations, attendance, notes, placements or anything related to your academic journey.",
} as const;

export type BuddyModeId =
  | 'campus'
  | 'study'
  | 'exam'
  | 'lab'
  | 'attendance'
  | 'career'
  | 'scholarship'
  | 'focus';

export interface BuddyMode {
  id: BuddyModeId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  systemHint: string;
  useReasoningModel: boolean;
}

export const BUDDY_MODES: BuddyMode[] = [
  {
    id: 'campus',
    label: 'Campus Assistant',
    shortLabel: 'Campus',
    description: 'SIT rules, circulars, offices & campus updates',
    accentHex: '#1D5CE5',
    systemHint: 'Prioritize verified SIT institutional sources, citations, batch applicability, and official authority disclaimers.',
    useReasoningModel: false,
  },
  {
    id: 'study',
    label: 'Study Tutor',
    shortLabel: 'Tutor',
    description: 'Clear step-by-step concepts, math & analogies',
    accentHex: '#0DA352',
    systemHint: 'Teach patiently with step-by-step breakdowns, worked examples, formulas in LaTeX, and Kannada-English intuition when helpful.',
    useReasoningModel: true,
  },
  {
    id: 'exam',
    label: 'Exam Coach',
    shortLabel: 'Exams',
    description: 'Revision plans, repeated topics & quizzes',
    accentHex: '#EA580C',
    systemHint: 'Focus on module-wise revision strategy, likely high-weightage patterns from provided papers, active recall quizzes, and strict academic integrity.',
    useReasoningModel: true,
  },
  {
    id: 'lab',
    label: 'Lab Assistant',
    shortLabel: 'Lab',
    description: 'Algorithms, debugging, viva prep & records',
    accentHex: '#6366F1',
    systemHint: 'Provide clean syntax-highlighted code, time/space complexity, test cases, debugging guidance, and common viva questions.',
    useReasoningModel: true,
  },
  {
    id: 'attendance',
    label: 'Attendance Assistant',
    shortLabel: 'Attendance',
    description: '85% rule, condonation & safe-skip math',
    accentHex: '#0284C7',
    systemHint: 'Always evaluate eligibility against SIT official 85% mandatory subject-wise attendance and highlight the 75–84% medical/emergency condonation rule.',
    useReasoningModel: false,
  },
  {
    id: 'career',
    label: 'Career Coach',
    shortLabel: 'Career',
    description: 'Placements, DSA roadmaps & resume tips',
    accentHex: '#7C3AED',
    systemHint: 'Give actionable placement preparation, project critique, DSA practice plans, and interview readiness guidance.',
    useReasoningModel: true,
  },
  {
    id: 'scholarship',
    label: 'Scholarship Assistant',
    shortLabel: 'Scholarships',
    description: 'Eligibility checklists, documents & deadlines',
    accentHex: '#0F766E',
    systemHint: 'Help verify eligibility criteria and required documents carefully. Never guarantee scholarship approval or invent deadlines.',
    useReasoningModel: false,
  },
  {
    id: 'focus',
    label: 'Focus Companion',
    shortLabel: 'Focus',
    description: 'Pomodoro plans, energy pacing & habit wins',
    accentHex: '#DB2777',
    systemHint: 'Keep replies upbeat, concise, and immediately actionable with 25/5 or 50/10 focus blocks tied to pending tasks.',
    useReasoningModel: false,
  },
];

export type BuddyLanguage = 'auto' | 'en' | 'kn' | 'hi' | 'kn-en';

export const BUDDY_LANGUAGES: { id: BuddyLanguage; label: string; nativeLabel: string }[] = [
  { id: 'auto', label: 'Auto-detect', nativeLabel: 'Auto' },
  { id: 'en', label: 'English', nativeLabel: 'English' },
  { id: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { id: 'kn-en', label: 'Kannada + English', nativeLabel: 'Kanglish' },
];

export type VerificationBadgeId =
  | 'official_verified'
  | 'live_checked'
  | 'cached_info'
  | 'general_guidance'
  | 'unable_to_verify';

export interface VerificationBadgeMeta {
  id: VerificationBadgeId;
  label: string;
  description: string;
  bg: string;
  text: string;
  border: string;
}

export const VERIFICATION_BADGES: Record<VerificationBadgeId, VerificationBadgeMeta> = {
  official_verified: {
    id: 'official_verified',
    label: 'Official Source Verified',
    description: 'Backed by indexed sit.ac.in regulations or official documents with citation metadata.',
    bg: 'rgba(13, 163, 82, 0.12)',
    text: '#0DA352',
    border: 'rgba(13, 163, 82, 0.30)',
  },
  live_checked: {
    id: 'live_checked',
    label: 'Live Source Checked',
    description: 'Retrieved directly from an allowlisted sit.ac.in page during this request.',
    bg: 'rgba(29, 92, 229, 0.12)',
    text: '#1D5CE5',
    border: 'rgba(29, 92, 229, 0.30)',
  },
  cached_info: {
    id: 'cached_info',
    label: 'Cached Information',
    description: 'Served from previously fetched institutional data; live check was unavailable.',
    bg: 'rgba(217, 119, 6, 0.12)',
    text: '#D97706',
    border: 'rgba(217, 119, 6, 0.32)',
  },
  general_guidance: {
    id: 'general_guidance',
    label: 'General AI Guidance',
    description: 'Study help, coaching, or planning not tied to an official SIT regulatory citation.',
    bg: 'rgba(99, 102, 241, 0.12)',
    text: '#6366F1',
    border: 'rgba(99, 102, 241, 0.28)',
  },
  unable_to_verify: {
    id: 'unable_to_verify',
    label: 'Unable to Verify',
    description: 'No verified official evidence was found. Confirm directly with the relevant college office.',
    bg: 'rgba(239, 68, 68, 0.10)',
    text: '#DC2626',
    border: 'rgba(239, 68, 68, 0.28)',
  },
};

export interface QuickActionCard {
  id: string;
  label: string;
  subtitle: string;
  prompt: string;
  mode: BuddyModeId;
  color: string;
}

export const BUDDY_QUICK_ACTIONS: QuickActionCard[] = [
  {
    id: 'ask-sit',
    label: 'Ask about SIT',
    subtitle: 'Rules, CIE & credits',
    prompt: 'Explain SIT attendance eligibility, CIE minimum marks, and CGPA percentage conversion.',
    mode: 'campus',
    color: '#1D5CE5',
  },
  {
    id: 'campus-updates',
    label: 'Latest Campus Updates',
    subtitle: 'Circulars & notices',
    prompt: 'Check the latest official updates and circulars from sit.ac.in.',
    mode: 'campus',
    color: '#0284C7',
  },
  {
    id: 'prep-exams',
    label: 'Prepare for Exams',
    subtitle: 'High-yield plan',
    prompt: 'Help me prepare for my upcoming exams with a smart revision plan and key topics.',
    mode: 'exam',
    color: '#EA580C',
  },
  {
    id: 'check-attendance',
    label: 'Check Attendance',
    subtitle: '85% rule & skips',
    prompt: 'Show my attendance summary and how many classes I can skip or must attend to stay above 85%.',
    mode: 'attendance',
    color: '#0DA352',
  },
  {
    id: 'explain-notes',
    label: 'Explain My Notes',
    subtitle: 'Summarize & quiz',
    prompt: 'Summarize my pinned notes into simple study takeaways and give me 3 practice questions.',
    mode: 'study',
    color: '#6366F1',
  },
  {
    id: 'study-plan',
    label: 'Create Study Plan',
    subtitle: 'Today + focus blocks',
    prompt: 'Build a realistic study plan for today based on my classes, pending tasks, and upcoming exams.',
    mode: 'focus',
    color: '#DB2777',
  },
];

// Official SIT Tumakuru policy baselines (grounded in sit.ac.in public pages)
export const SIT_POLICY_BASELINE = {
  mandatoryAttendancePercent: 85,
  condonationMinPercent: 75,
  condonationMaxPercent: 84.99,
  minCiePercent: 35,
  cgpaToPercentFactor: 10,
  allowedOfficialDomains: ['sit.ac.in', 'www.sit.ac.in'],
  gradePoints: [
    { grade: 'O', label: 'Outstanding', point: 10, range: '90–100' },
    { grade: 'A+', label: 'Excellent', point: 9, range: '80–89' },
    { grade: 'A', label: 'Very Good', point: 8, range: '70–79' },
    { grade: 'B+', label: 'Good', point: 7, range: '60–69' },
    { grade: 'B', label: 'Above Average', point: 6, range: '55–59' },
    { grade: 'C', label: 'Average', point: 5, range: '50–54' },
    { grade: 'P', label: 'Pass', point: 4, range: '40–49' },
    { grade: 'F', label: 'Fail', point: 0, range: '<40' },
  ],
} as const;

export const SIT_SEED_SOURCES = [
  { url: 'https://sit.ac.in/', title: 'SIT Tumakuru Official Home', category: 'general', sourceType: 'webpage', crawlFrequency: 'hourly' },
  { url: 'https://sit.ac.in/academic-procedure/', title: 'Academic Procedure', category: 'regulations', sourceType: 'webpage', crawlFrequency: 'daily' },
  { url: 'https://sit.ac.in/academics/', title: 'Academics Overview', category: 'academics', sourceType: 'webpage', crawlFrequency: 'daily' },
  { url: 'https://sit.ac.in/students/', title: 'Students Portal Info', category: 'students', sourceType: 'webpage', crawlFrequency: 'daily' },
  { url: 'https://sit.ac.in/attendance/', title: 'Attendance Rules & Policy', category: 'attendance', sourceType: 'webpage', crawlFrequency: 'daily' },
  { url: 'https://sit.ac.in/controller-of-examinations/', title: 'Controller of Examinations', category: 'exams', sourceType: 'webpage', crawlFrequency: 'hourly' },
  { url: 'https://sit.ac.in/iqac-2/', title: 'IQAC Quality Assurance', category: 'iqac', sourceType: 'webpage', crawlFrequency: 'weekly' },
  { url: 'https://sit.ac.in/contact-us/', title: 'SIT Contact Directory', category: 'contact', sourceType: 'webpage', crawlFrequency: 'weekly' },
  {
    url: 'https://sit.ac.in/wp-content/uploads/2026/10/Academic_Rules_and_Regulations-2026-27.pdf',
    title: 'Academic Rules & Regulations 2026-27',
    category: 'regulations',
    sourceType: 'pdf',
    crawlFrequency: 'daily',
  },
  {
    url: 'https://sit.ac.in/wp-content/uploads/2026/04/Academic_Rules_and_Regulations_2025-26.pdf',
    title: 'Academic Rules & Regulations 2025-26',
    category: 'regulations',
    sourceType: 'pdf',
    crawlFrequency: 'daily',
  },
] as const;

export interface CitationItem {
  id: string;
  title: string;
  url: string;
  category?: string;
  batch?: string | null;
  academicYear?: string | null;
  pageNumber?: number | null;
  sectionNumber?: string | null;
  publishedDate?: string | null;
  lastCheckedAt?: string | null;
  verificationStatus: 'verified' | 'live_checked' | 'cached' | 'local';
  excerpt?: string;
}

export interface PendingToolAction {
  id: string;
  toolName: 'create_task' | 'create_reminder';
  summary: string;
  payload: {
    title: string;
    subjectId?: string;
    dueDate?: string;
    dueTime?: string;
    priority?: 'high' | 'medium' | 'low';
    description?: string;
  };
  status: 'pending' | 'confirmed' | 'cancelled';
}
