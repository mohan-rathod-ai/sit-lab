// ClassFlow AI — Pre-seeded SIT CSE III Sem M Section Timetable
// Institution: Siddaganga Institute of Technology, Tumakuru
// Department: Computer Science and Engineering
// Semester: III Semester — Odd Semester 2026–2027
// Section: M | Lecture Hall: CSL-002

export type SubjectCode = 'COA' | 'OS' | 'Java' | 'SP' | 'DS' | 'USP' | 'DipMAT' | 'CppLab' | 'DSLab' | 'JavaLab' | 'COALab' | 'USPLab';
export type ClassType = 'Lecture' | 'Lab' | 'Tutorial' | 'Study Hour';
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sun, 1=Mon ... 6=Sat

export interface Subject {
  id: SubjectCode;
  name: string;
  shortName: string;
  code: string;
  faculty: string;
  room: string;
  color: string;        // Tailwind gradient from/to classes embedded as hex
  colorHex: string;
  colorLight: string;
  icon: string;
}

export interface TimetableEntry {
  id: string;
  subjectId: SubjectCode;
  day: DayOfWeek;
  startTime: string;   // "HH:MM" 24h
  endTime: string;
  type: ClassType;
  room?: string;
  faculty?: string;
  group?: 'M1' | 'M2' | 'Both';  // for labs
  notes?: string;
  reminderMinutes: number;
  active: boolean;
}

export const SUBJECTS: Record<SubjectCode, Subject> = {
  COA: {
    id: 'COA',
    name: 'Computer Organization and Architecture',
    shortName: 'COA',
    code: 'P3CII1',
    faculty: 'Dr. T C Pramodh',
    room: 'CSL-002',
    color: '#7C3AED',
    colorHex: '#7C3AED',
    colorLight: '#EDE9FE',
    icon: '🖥️',
  },
  OS: {
    id: 'OS',
    name: 'Operating Systems',
    shortName: 'OS',
    code: 'P3CI3',
    faculty: 'Dr. A S Poornima',
    room: 'CSL-002',
    color: '#2563EB',
    colorHex: '#2563EB',
    colorLight: '#DBEAFE',
    icon: '⚙️',
  },
  Java: {
    id: 'Java',
    name: 'Object Oriented Programming with Java',
    shortName: 'Java',
    code: 'P3CI1',
    faculty: 'Mr. M S Suprith',
    room: 'CSL-002',
    color: '#EA580C',
    colorHex: '#EA580C',
    colorLight: '#FED7AA',
    icon: '☕',
  },
  SP: {
    id: 'SP',
    name: 'Statistics and Probability',
    shortName: 'Statistics & Prob.',
    code: 'P3MAT1',
    faculty: 'Dr. S Suresh Kumar',
    room: 'CSL-002',
    color: '#0D9488',
    colorHex: '#0D9488',
    colorLight: '#CCFBF1',
    icon: '📊',
  },
  DS: {
    id: 'DS',
    name: 'Data Structures and Applications',
    shortName: 'Data Structures',
    code: 'P3CI2',
    faculty: 'Ms. Rajeshwari K R',
    room: 'E-Learning Laboratory',
    color: '#DC2626',
    colorHex: '#DC2626',
    colorLight: '#FEE2E2',
    icon: '🌳',
  },
  USP: {
    id: 'USP',
    name: 'Unix System Programming',
    shortName: 'Unix Sys. Prog.',
    code: 'P3CIA4',
    faculty: 'Dr. N R Sunitha',
    room: 'Project Laboratory',
    color: '#D97706',
    colorHex: '#D97706',
    colorLight: '#FEF3C7',
    icon: '🐧',
  },
  DipMAT: {
    id: 'DipMAT',
    name: 'Foundations of Engineering Mathematics-I',
    shortName: 'Dip. Maths',
    code: 'P3MATDIP',
    faculty: 'Dr. Vanitha G P',
    room: 'CSL001',
    color: '#475569',
    colorHex: '#475569',
    colorLight: '#F1F5F9',
    icon: '📐',
  },
  CppLab: {
    id: 'CppLab',
    name: 'C++ Laboratory',
    shortName: 'C++ Lab',
    code: 'P3CIL3',
    faculty: 'TBA',
    room: 'RCC Laboratory',
    color: '#0891B2',
    colorHex: '#0891B2',
    colorLight: '#CFFAFE',
    icon: '⌨️',
  },
  DSLab: {
    id: 'DSLab',
    name: 'Data Structures Laboratory',
    shortName: 'DS Lab',
    code: 'P3CIL1',
    faculty: 'Ms. Rajeshwari K R',
    room: 'E-Learning Laboratory',
    color: '#BE123C',
    colorHex: '#BE123C',
    colorLight: '#FFE4E6',
    icon: '🧪',
  },
  JavaLab: {
    id: 'JavaLab',
    name: 'Java Laboratory',
    shortName: 'Java Lab',
    code: 'P3CIL2',
    faculty: 'Mr. M S Suprith',
    room: 'RCC Laboratory',
    color: '#C2410C',
    colorHex: '#C2410C',
    colorLight: '#FFEDD5',
    icon: '🧪',
  },
  COALab: {
    id: 'COALab',
    name: 'COA Laboratory',
    shortName: 'COA Lab',
    code: 'P3CIIL1',
    faculty: 'Shakunthala Devi',
    room: 'Hardware Laboratory',
    color: '#6D28D9',
    colorHex: '#6D28D9',
    colorLight: '#EDE9FE',
    icon: '🔬',
  },
  USPLab: {
    id: 'USPLab',
    name: 'Unix System Programming Lab',
    shortName: 'USP Lab',
    code: 'P3CIAL4',
    faculty: 'Dr. N R Sunitha',
    room: 'Project Laboratory',
    color: '#B45309',
    colorHex: '#B45309',
    colorLight: '#FEF3C7',
    icon: '🔬',
  },
};

// Default timetable for M1 group
export const DEFAULT_TIMETABLE: TimetableEntry[] = [
  // Monday
  { id: 'mon-0800-coa', subjectId: 'COA', day: 1, startTime: '08:00', endTime: '09:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'mon-0900-os', subjectId: 'OS', day: 1, startTime: '09:00', endTime: '10:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'mon-1030-java', subjectId: 'Java', day: 1, startTime: '10:30', endTime: '11:30', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'mon-1130-sp', subjectId: 'SP', day: 1, startTime: '11:30', endTime: '12:30', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'mon-1400-ds', subjectId: 'DS', day: 1, startTime: '14:00', endTime: '15:00', type: 'Study Hour', group: 'Both', notes: 'Study Hour', reminderMinutes: 30, active: true },
  { id: 'mon-1500-dipmat', subjectId: 'DipMAT', day: 1, startTime: '15:00', endTime: '16:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },

  // Tuesday
  { id: 'tue-0800-sp', subjectId: 'SP', day: 2, startTime: '08:00', endTime: '09:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'tue-0900-os', subjectId: 'OS', day: 2, startTime: '09:00', endTime: '10:00', type: 'Study Hour', group: 'Both', notes: 'Study Hour', reminderMinutes: 30, active: true },
  { id: 'tue-1030-ds', subjectId: 'DS', day: 2, startTime: '10:30', endTime: '11:30', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'tue-1130-usp', subjectId: 'USP', day: 2, startTime: '11:30', endTime: '12:30', type: 'Lecture', group: 'Both', notes: 'Internship', reminderMinutes: 30, active: true },
  { id: 'tue-1400-sp', subjectId: 'SP', day: 2, startTime: '14:00', endTime: '15:00', type: 'Tutorial', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'tue-1500-dipmat', subjectId: 'DipMAT', day: 2, startTime: '15:00', endTime: '16:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },

  // Wednesday
  { id: 'wed-0800-os', subjectId: 'OS', day: 3, startTime: '08:00', endTime: '09:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'wed-0900-java', subjectId: 'Java', day: 3, startTime: '09:00', endTime: '10:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'wed-1030-coa', subjectId: 'COA', day: 3, startTime: '10:30', endTime: '11:30', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'wed-1130-coalab-m1', subjectId: 'COALab', day: 3, startTime: '11:30', endTime: '12:30', type: 'Lab', group: 'M1', reminderMinutes: 30, active: true },
  { id: 'wed-1130-usplab-m2', subjectId: 'USPLab', day: 3, startTime: '11:30', endTime: '12:30', type: 'Lab', group: 'M2', reminderMinutes: 30, active: false }, // M2 only
  { id: 'wed-1400-dipmat', subjectId: 'DipMAT', day: 3, startTime: '14:00', endTime: '15:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },

  // Thursday
  { id: 'thu-0800-sp', subjectId: 'SP', day: 4, startTime: '08:00', endTime: '09:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'thu-0900-os', subjectId: 'OS', day: 4, startTime: '09:00', endTime: '10:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'thu-1030-coalab-m2', subjectId: 'COALab', day: 4, startTime: '10:30', endTime: '11:30', type: 'Lab', group: 'M2', reminderMinutes: 30, active: false }, // M2
  { id: 'thu-1030-usplab-m1', subjectId: 'USPLab', day: 4, startTime: '10:30', endTime: '11:30', type: 'Lab', group: 'M1', reminderMinutes: 30, active: true }, // M1
  { id: 'thu-1130-ds', subjectId: 'DS', day: 4, startTime: '11:30', endTime: '12:30', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'thu-1400-coa', subjectId: 'COA', day: 4, startTime: '14:00', endTime: '15:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'thu-1500-java', subjectId: 'Java', day: 4, startTime: '15:00', endTime: '16:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },

  // Friday
  { id: 'fri-0800-ds', subjectId: 'DS', day: 5, startTime: '08:00', endTime: '09:00', type: 'Lecture', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'fri-0900-dslab-m2', subjectId: 'DSLab', day: 5, startTime: '09:00', endTime: '10:00', type: 'Lab', group: 'M2', reminderMinutes: 30, active: false }, // M2
  { id: 'fri-0900-java-m1', subjectId: 'Java', day: 5, startTime: '09:00', endTime: '10:00', type: 'Lecture', group: 'M1', reminderMinutes: 30, active: true }, // M1
  { id: 'fri-1030-sp', subjectId: 'SP', day: 5, startTime: '10:30', endTime: '11:30', type: 'Tutorial', group: 'Both', reminderMinutes: 30, active: true },
  { id: 'fri-1130-java', subjectId: 'Java', day: 5, startTime: '11:30', endTime: '12:30', type: 'Study Hour', group: 'Both', notes: 'Study Hour', reminderMinutes: 30, active: true },
  { id: 'fri-1400-coa', subjectId: 'COA', day: 5, startTime: '14:00', endTime: '15:00', type: 'Study Hour', group: 'Both', notes: 'Study Hour', reminderMinutes: 30, active: true },

  // Saturday
  { id: 'sat-0800-dslab-m1', subjectId: 'DSLab', day: 6, startTime: '08:00', endTime: '09:00', type: 'Lab', group: 'M1', reminderMinutes: 30, active: true }, // M1
  { id: 'sat-0800-javalab-m2', subjectId: 'JavaLab', day: 6, startTime: '08:00', endTime: '09:00', type: 'Lab', group: 'M2', reminderMinutes: 30, active: false }, // M2
  { id: 'sat-0900-cpplab', subjectId: 'CppLab', day: 6, startTime: '09:00', endTime: '10:00', type: 'Lab', group: 'Both', reminderMinutes: 30, active: true },
];

export const TIME_SLOTS = [
  { start: '08:00', end: '09:00' },
  { start: '09:00', end: '10:00' },
  // Break: 10:00 - 10:30
  { start: '10:30', end: '11:30' },
  { start: '11:30', end: '12:30' },
  // Lunch: 12:30 - 14:00
  { start: '14:00', end: '15:00' },
  { start: '15:00', end: '16:00' },
  { start: '16:00', end: '17:00' },
];

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const COLLEGE_INFO = {
  name: 'Siddaganga Institute of Technology',
  shortName: 'SIT Tumakuru',
  department: 'Computer Science and Engineering',
  semester: 'III Semester',
  section: 'M',
  academicYear: '2026–2027',
  lectureHall: 'CSL-002',
};
