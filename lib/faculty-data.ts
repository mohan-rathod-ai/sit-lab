/**
 * ClassFlow AI — Faculty Data
 * Institution: Siddaganga Institute of Technology, Tumakuru
 * Department: Computer Science and Engineering
 * Source: Official SIT Timetable — III Semester 2026-27 (Section M)
 *
 * DATA INTEGRITY NOTE:
 * All information here is extracted ONLY from official SIT documents.
 * Phone numbers, emails and office rooms not present in the source document
 * are explicitly marked as null. No data has been invented or assumed.
 *
 * Multi-section support: Currently only Section M timetable is available.
 * The engine is designed to handle multiple sections; add other sections
 * when official timetables for them are obtained.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type SlotType = 'CLASS' | 'LAB' | 'BREAK' | 'LUNCH' | 'FREE' | 'HOLIDAY' | 'EVENT' | 'NO_WORKING_PERIOD';
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sun, 1=Mon … 6=Sat

export interface FacultyProfile {
  id: string;
  name: string;
  department: string;
  designation: string | null;           // null if not in official docs
  email: string | null;                 // null if not in official docs
  phone: string | null;                 // null if not in official docs
  office: string | null;                // null if not in official docs
  photoUrl: string | null;              // null if not in official docs
  sourceDocument: string;
}

export interface SubjectRecord {
  id: string;
  code: string;
  name: string;
  shortName: string;
  semester: number;
  department: string;
  classification: 'theory' | 'lab' | 'tutorial';
  facultyId: string;
  sections: string[];                   // e.g. ['M'] — expand when other sections are available
  credits: number | null;
  hoursPerWeek: number | null;
  icon: string;
  colorHex: string;
}

export interface FacultyTimetableSlot {
  id: string;
  facultyId: string;
  day: DayOfWeek;
  startTime: string;                    // 'HH:MM' 24h
  endTime: string;                      // 'HH:MM' 24h
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  room: string | null;
  section: string;
  semester: number;
  batch: string;
  department: string;
  slotType: 'CLASS' | 'LAB';
  labGroup: string | null;              // e.g. 'M1', 'M2', null = Both
  sourceDocument: string;
}

export interface CollegeBreakPeriod {
  name: string;
  startTime: string;
  endTime: string;
  type: 'BREAK' | 'LUNCH';
}

export interface CollegeWorkingHours {
  startTime: string;                    // first period start
  endTime: string;                      // last period end
  workingDays: DayOfWeek[];
  breaks: CollegeBreakPeriod[];
}

// ─── College Working Hours ────────────────────────────────────────────────────
// Source: SIT timetable structure (TIME_SLOTS in timetable-data.ts)

export const COLLEGE_WORKING_HOURS: CollegeWorkingHours = {
  startTime: '08:00',
  endTime: '16:00',
  workingDays: [1, 2, 3, 4, 5, 6],     // Mon–Sat
  breaks: [
    { name: 'Morning Break', startTime: '10:00', endTime: '10:30', type: 'BREAK' },
    { name: 'Lunch Break',   startTime: '12:30', endTime: '14:00', type: 'LUNCH' },
  ],
};

// ─── Faculty Profiles ─────────────────────────────────────────────────────────
// Source: SUBJECTS record in timetable-data.ts (official SIT timetable document)

export const FACULTY_PROFILES: FacultyProfile[] = [
  {
    id: 'pramodh_tc',
    name: 'Dr. T C Pramodh',
    department: 'Computer Science and Engineering',
    designation: null,                  // not specified in source document
    email: null,                        // not in source document
    phone: null,                        // not in source document
    office: null,                       // not in source document
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'poornima_as',
    name: 'Dr. A S Poornima',
    department: 'Computer Science and Engineering',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'suprith_ms',
    name: 'Mr. M S Suprith',
    department: 'Computer Science and Engineering',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'suresh_s',
    name: 'Dr. S Suresh Kumar',
    department: 'Mathematics',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'rajeshwari_kr',
    name: 'Ms. Rajeshwari K R',
    department: 'Computer Science and Engineering',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'sunitha_nr',
    name: 'Dr. N R Sunitha',
    department: 'Computer Science and Engineering',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'vanitha_gp',
    name: 'Dr. Vanitha G P',
    department: 'Mathematics',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
  {
    id: 'shakunthala_devi',
    name: 'Shakunthala Devi',
    department: 'Computer Science and Engineering',
    designation: null,
    email: null,
    phone: null,
    office: null,
    photoUrl: null,
    sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)',
  },
];

// Lookup by id
export const FACULTY_BY_ID: Record<string, FacultyProfile> =
  Object.fromEntries(FACULTY_PROFILES.map(f => [f.id, f]));

// ─── Subject Records ──────────────────────────────────────────────────────────

export const SUBJECT_RECORDS: SubjectRecord[] = [
  {
    id: 'coa',
    code: 'P3CII1',
    name: 'Computer Organization and Architecture',
    shortName: 'COA',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'theory',
    facultyId: 'pramodh_tc',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🖥️',
    colorHex: '#7C3AED',
  },
  {
    id: 'os',
    code: 'P3CI3',
    name: 'Operating Systems',
    shortName: 'OS',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'theory',
    facultyId: 'poornima_as',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '⚙️',
    colorHex: '#2563EB',
  },
  {
    id: 'java',
    code: 'P3CI1',
    name: 'Object Oriented Programming with Java',
    shortName: 'Java',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'theory',
    facultyId: 'suprith_ms',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '☕',
    colorHex: '#EA580C',
  },
  {
    id: 'sp',
    code: 'P3MAT1',
    name: 'Statistics and Probability',
    shortName: 'Statistics & Prob.',
    semester: 3,
    department: 'Mathematics',
    classification: 'theory',
    facultyId: 'suresh_s',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '📊',
    colorHex: '#0D9488',
  },
  {
    id: 'ds',
    code: 'P3CI2',
    name: 'Data Structures and Applications',
    shortName: 'Data Structures',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'theory',
    facultyId: 'rajeshwari_kr',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🌳',
    colorHex: '#DC2626',
  },
  {
    id: 'usp',
    code: 'P3CIA4',
    name: 'Unix System Programming',
    shortName: 'Unix Sys. Prog.',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'theory',
    facultyId: 'sunitha_nr',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🐧',
    colorHex: '#D97706',
  },
  {
    id: 'dipmat',
    code: 'P3MATDIP',
    name: 'Foundations of Engineering Mathematics-I',
    shortName: 'Dip. Maths',
    semester: 3,
    department: 'Mathematics',
    classification: 'theory',
    facultyId: 'vanitha_gp',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '📐',
    colorHex: '#475569',
  },
  {
    id: 'ds_lab',
    code: 'P3CIL1',
    name: 'Data Structures Laboratory',
    shortName: 'DS Lab',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'lab',
    facultyId: 'rajeshwari_kr',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🧪',
    colorHex: '#BE123C',
  },
  {
    id: 'java_lab',
    code: 'P3CIL2',
    name: 'Java Laboratory',
    shortName: 'Java Lab',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'lab',
    facultyId: 'suprith_ms',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🧪',
    colorHex: '#C2410C',
  },
  {
    id: 'coa_lab',
    code: 'P3CIIL1',
    name: 'COA Laboratory',
    shortName: 'COA Lab',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'lab',
    facultyId: 'shakunthala_devi',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🔬',
    colorHex: '#6D28D9',
  },
  {
    id: 'usp_lab',
    code: 'P3CIAL4',
    name: 'Unix System Programming Lab',
    shortName: 'USP Lab',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'lab',
    facultyId: 'sunitha_nr',
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '🔬',
    colorHex: '#B45309',
  },
  // C++ Lab has TBA faculty — included with null facultyId
  {
    id: 'cpp_lab',
    code: 'P3CIL3',
    name: 'C++ Laboratory',
    shortName: 'C++ Lab',
    semester: 3,
    department: 'Computer Science and Engineering',
    classification: 'lab',
    facultyId: '',                      // TBA in official document
    sections: ['M'],
    credits: null,
    hoursPerWeek: null,
    icon: '⌨️',
    colorHex: '#0891B2',
  },
];

export const SUBJECT_BY_ID: Record<string, SubjectRecord> =
  Object.fromEntries(SUBJECT_RECORDS.map(s => [s.id, s]));

// ─── Faculty Timetable Slots ──────────────────────────────────────────────────
// Derived from DEFAULT_TIMETABLE in timetable-data.ts
// Only entries with known faculty are included.
// labGroup null = applies to ALL groups (Both M1 and M2)

export const FACULTY_TIMETABLE_SLOTS: FacultyTimetableSlot[] = [
  // ── Dr. T C Pramodh (COA) ───────────────────────────────────────────────────
  { id: 'f-mon-0800-coa',    facultyId: 'pramodh_tc',      day: 1, startTime: '08:00', endTime: '09:00', subjectId: 'coa',     subjectName: 'Computer Organization and Architecture', subjectCode: 'P3CII1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-mon-1030-java',   facultyId: 'suprith_ms',      day: 1, startTime: '10:30', endTime: '11:30', subjectId: 'java',    subjectName: 'Object Oriented Programming with Java',  subjectCode: 'P3CI1',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-wed-1030-coa',    facultyId: 'pramodh_tc',      day: 3, startTime: '10:30', endTime: '11:30', subjectId: 'coa',     subjectName: 'Computer Organization and Architecture', subjectCode: 'P3CII1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-thu-1400-coa',    facultyId: 'pramodh_tc',      day: 4, startTime: '14:00', endTime: '15:00', subjectId: 'coa',     subjectName: 'Computer Organization and Architecture', subjectCode: 'P3CII1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-fri-1400-coa',    facultyId: 'pramodh_tc',      day: 5, startTime: '14:00', endTime: '15:00', subjectId: 'coa',     subjectName: 'Computer Organization and Architecture', subjectCode: 'P3CII1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Dr. A S Poornima (OS) ────────────────────────────────────────────────────
  { id: 'f-mon-0900-os',     facultyId: 'poornima_as',     day: 1, startTime: '09:00', endTime: '10:00', subjectId: 'os',      subjectName: 'Operating Systems',                      subjectCode: 'P3CI3',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-tue-0900-os',     facultyId: 'poornima_as',     day: 2, startTime: '09:00', endTime: '10:00', subjectId: 'os',      subjectName: 'Operating Systems',                      subjectCode: 'P3CI3',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-wed-0800-os',     facultyId: 'poornima_as',     day: 3, startTime: '08:00', endTime: '09:00', subjectId: 'os',      subjectName: 'Operating Systems',                      subjectCode: 'P3CI3',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-thu-0900-os',     facultyId: 'poornima_as',     day: 4, startTime: '09:00', endTime: '10:00', subjectId: 'os',      subjectName: 'Operating Systems',                      subjectCode: 'P3CI3',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Mr. M S Suprith (Java + Java Lab) ────────────────────────────────────────
  // Java Lectures
  { id: 'f-wed-0900-java',   facultyId: 'suprith_ms',      day: 3, startTime: '09:00', endTime: '10:00', subjectId: 'java',    subjectName: 'Object Oriented Programming with Java',  subjectCode: 'P3CI1',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-thu-1500-java',   facultyId: 'suprith_ms',      day: 4, startTime: '15:00', endTime: '16:00', subjectId: 'java',    subjectName: 'Object Oriented Programming with Java',  subjectCode: 'P3CI1',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-fri-0900-java-m1',facultyId: 'suprith_ms',      day: 5, startTime: '09:00', endTime: '10:00', subjectId: 'java',    subjectName: 'Object Oriented Programming with Java',  subjectCode: 'P3CI1',  room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: 'M1', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // Java Lab — Saturday M2
  { id: 'f-sat-0800-javalab-m2', facultyId: 'suprith_ms',  day: 6, startTime: '08:00', endTime: '09:00', subjectId: 'java_lab', subjectName: 'Java Laboratory',                       subjectCode: 'P3CIL2', room: 'RCC Laboratory',        section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB',   labGroup: 'M2', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Dr. S Suresh Kumar (Statistics & Probability) ─────────────────────────────
  { id: 'f-mon-1130-sp',     facultyId: 'suresh_s',        day: 1, startTime: '11:30', endTime: '12:30', subjectId: 'sp',      subjectName: 'Statistics and Probability',             subjectCode: 'P3MAT1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-tue-0800-sp',     facultyId: 'suresh_s',        day: 2, startTime: '08:00', endTime: '09:00', subjectId: 'sp',      subjectName: 'Statistics and Probability',             subjectCode: 'P3MAT1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-tue-1400-sp',     facultyId: 'suresh_s',        day: 2, startTime: '14:00', endTime: '15:00', subjectId: 'sp',      subjectName: 'Statistics and Probability',             subjectCode: 'P3MAT1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-thu-0800-sp',     facultyId: 'suresh_s',        day: 4, startTime: '08:00', endTime: '09:00', subjectId: 'sp',      subjectName: 'Statistics and Probability',             subjectCode: 'P3MAT1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-fri-1030-sp',     facultyId: 'suresh_s',        day: 5, startTime: '10:30', endTime: '11:30', subjectId: 'sp',      subjectName: 'Statistics and Probability',             subjectCode: 'P3MAT1', room: 'CSL-002',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Ms. Rajeshwari K R (Data Structures + DS Lab) ────────────────────────────
  { id: 'f-tue-1030-ds',     facultyId: 'rajeshwari_kr',   day: 2, startTime: '10:30', endTime: '11:30', subjectId: 'ds',      subjectName: 'Data Structures and Applications',       subjectCode: 'P3CI2',  room: 'E-Learning Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-thu-1130-ds',     facultyId: 'rajeshwari_kr',   day: 4, startTime: '11:30', endTime: '12:30', subjectId: 'ds',      subjectName: 'Data Structures and Applications',       subjectCode: 'P3CI2',  room: 'E-Learning Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-fri-0800-ds',     facultyId: 'rajeshwari_kr',   day: 5, startTime: '08:00', endTime: '09:00', subjectId: 'ds',      subjectName: 'Data Structures and Applications',       subjectCode: 'P3CI2',  room: 'E-Learning Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // DS Lab — Friday M2
  { id: 'f-fri-0900-dslab-m2', facultyId: 'rajeshwari_kr', day: 5, startTime: '09:00', endTime: '10:00', subjectId: 'ds_lab',  subjectName: 'Data Structures Laboratory',             subjectCode: 'P3CIL1', room: 'E-Learning Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB',   labGroup: 'M2', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // DS Lab — Saturday M1
  { id: 'f-sat-0800-dslab-m1', facultyId: 'rajeshwari_kr', day: 6, startTime: '08:00', endTime: '09:00', subjectId: 'ds_lab',  subjectName: 'Data Structures Laboratory',             subjectCode: 'P3CIL1', room: 'E-Learning Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB',   labGroup: 'M1', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Dr. N R Sunitha (USP + USP Lab) ──────────────────────────────────────────
  { id: 'f-tue-1130-usp',    facultyId: 'sunitha_nr',      day: 2, startTime: '11:30', endTime: '12:30', subjectId: 'usp',     subjectName: 'Unix System Programming',                subjectCode: 'P3CIA4', room: 'Project Laboratory',    section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // USP Lab — Wednesday M2 slot
  { id: 'f-wed-1130-usplab-m2', facultyId: 'sunitha_nr',   day: 3, startTime: '11:30', endTime: '12:30', subjectId: 'usp_lab', subjectName: 'Unix System Programming Lab',            subjectCode: 'P3CIAL4',room: 'Project Laboratory',    section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB',   labGroup: 'M2', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // USP Lab — Thursday M1 slot
  { id: 'f-thu-1030-usplab-m1', facultyId: 'sunitha_nr',   day: 4, startTime: '10:30', endTime: '11:30', subjectId: 'usp_lab', subjectName: 'Unix System Programming Lab',            subjectCode: 'P3CIAL4',room: 'Project Laboratory',    section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB',   labGroup: 'M1', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Dr. Vanitha G P (Foundations of Engineering Mathematics-I) ────────────────
  { id: 'f-mon-1500-dipmat', facultyId: 'vanitha_gp',      day: 1, startTime: '15:00', endTime: '16:00', subjectId: 'dipmat',  subjectName: 'Foundations of Engineering Mathematics-I',subjectCode: 'P3MATDIP',room: 'CSL001',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-tue-1500-dipmat', facultyId: 'vanitha_gp',      day: 2, startTime: '15:00', endTime: '16:00', subjectId: 'dipmat',  subjectName: 'Foundations of Engineering Mathematics-I',subjectCode: 'P3MATDIP',room: 'CSL001',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  { id: 'f-wed-1400-dipmat', facultyId: 'vanitha_gp',      day: 3, startTime: '14:00', endTime: '15:00', subjectId: 'dipmat',  subjectName: 'Foundations of Engineering Mathematics-I',subjectCode: 'P3MATDIP',room: 'CSL001',               section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'CLASS', labGroup: null, sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },

  // ── Shakunthala Devi (COA Lab) ────────────────────────────────────────────────
  // COA Lab — Wednesday M1
  { id: 'f-wed-1130-coalab-m1', facultyId: 'shakunthala_devi', day: 3, startTime: '11:30', endTime: '12:30', subjectId: 'coa_lab', subjectName: 'COA Laboratory', subjectCode: 'P3CIIL1', room: 'Hardware Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB', labGroup: 'M1', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
  // COA Lab — Thursday M2
  { id: 'f-thu-1030-coalab-m2', facultyId: 'shakunthala_devi', day: 4, startTime: '10:30', endTime: '11:30', subjectId: 'coa_lab', subjectName: 'COA Laboratory', subjectCode: 'P3CIIL1', room: 'Hardware Laboratory', section: 'M', semester: 3, batch: '2024-28', department: 'CSE', slotType: 'LAB', labGroup: 'M2', sourceDocument: 'SIT CSE III Sem Timetable 2026-27 (Section M)' },
];

// Convenience: get all slots for a specific faculty
export function getFacultySlots(facultyId: string): FacultyTimetableSlot[] {
  return FACULTY_TIMETABLE_SLOTS.filter(s => s.facultyId === facultyId);
}

// Get subjects taught by a faculty
export function getFacultySubjects(facultyId: string): SubjectRecord[] {
  return SUBJECT_RECORDS.filter(s => s.facultyId === facultyId);
}

// Get faculty by subject name or code (case-insensitive partial match)
export function searchFacultyBySubject(query: string): { faculty: FacultyProfile; subject: SubjectRecord }[] {
  const q = query.toLowerCase().trim();
  const matches: { faculty: FacultyProfile; subject: SubjectRecord }[] = [];
  for (const sub of SUBJECT_RECORDS) {
    if (
      sub.name.toLowerCase().includes(q) ||
      sub.shortName.toLowerCase().includes(q) ||
      sub.code.toLowerCase().includes(q)
    ) {
      const faculty = FACULTY_BY_ID[sub.facultyId];
      if (faculty) matches.push({ faculty, subject: sub });
    }
  }
  return matches;
}

// Search faculty by name (case-insensitive partial match)
export function searchFacultyByName(query: string): FacultyProfile[] {
  const q = query.toLowerCase().trim();
  return FACULTY_PROFILES.filter(f =>
    f.name.toLowerCase().includes(q) ||
    f.department.toLowerCase().includes(q) ||
    (f.designation ?? '').toLowerCase().includes(q)
  );
}
