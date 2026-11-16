export type StudentDashboardTab =
  | 'profile'
  | 'attendance'
  | 'timetable'
  | 'courses'
  | 'results'
  | 'fees'
  | 'notices'
  | 'services'
  | 'kavya';

export interface RosterLookupDoc {
  rollNumber: string;
  isDemo: boolean;
  updatedAt?: unknown;
}

export interface RosterEntryDoc {
  rollNumber: string;
  name: string;
  programme: string;
  batch: string;
  isDemo: boolean;
  linkedUid: string | null;
  linkedEmail: string | null;
  linkedAtIso: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentLinkDoc {
  userId: string;
  rollNumber: string;
  isDemo: boolean;
  verifiedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubjectAttendanceItem {
  courseCode: string;
  courseTitle: string;
  attended: number;
  total: number;
  percentage: number;
}

export type DayAttendanceStatus = 'P' | 'A' | 'H';

export interface MonthlyAttendanceDay {
  day: number;
  weekday: string;
  status: DayAttendanceStatus;
  note?: string;
}

export interface MonthlyAttendanceRecord {
  monthKey: string;
  monthLabel: string;
  attendedClasses: number;
  totalClasses: number;
  days: MonthlyAttendanceDay[];
}

export interface TimetableSessionItem {
  slot: string;
  courseCode: string;
  courseTitle: string;
  room: string;
  faculty: string;
  type: 'Lecture' | 'Lab' | 'Tutorial';
}

export interface TimetableDaySchedule {
  day: string;
  sessions: TimetableSessionItem[];
}

export interface StudentCourseItem {
  courseCode: string;
  title: string;
  credits: number;
  faculty: string;
  syllabusUrl: string;
  category: string;
}

export interface StudentExamDateItem {
  courseCode: string;
  courseTitle: string;
  examType: string;
  date: string;
  time: string;
  venue: string;
}

export interface StudentResultItem {
  semester: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  grade: string;
  gradePoints: number;
  status: 'Pass' | 'Sample';
}

export interface FeeScheduleEntry {
  installment: string;
  dueDate: string;
  amountInr: number;
  status: 'Paid' | 'Due' | 'Upcoming';
}

export interface FeeReceiptEntry {
  receiptNo: string;
  date: string;
  particulars: string;
  amountInr: number;
  mode: string;
}

export interface StudentFeeSummary {
  academicYear: string;
  totalAnnualFeeInr: number;
  paidInr: number;
  pendingDueInr: number;
  dueDate: string;
  schedule: FeeScheduleEntry[];
  receipts: FeeReceiptEntry[];
}

export interface StudentNoticeItem {
  id: string;
  title: string;
  category: 'Academic' | 'Examination' | 'Event' | 'Campus';
  date: string;
  summary: string;
  officialUrl?: string;
}

export interface StudentRecordDoc {
  rollNumber: string;
  name: string;
  programme: string;
  batch: string;
  semester: string;
  isDemo: boolean;
  attendanceSummary: SubjectAttendanceItem[];
  monthlyAttendance: MonthlyAttendanceRecord[];
  timetable: TimetableDaySchedule[];
  courses: StudentCourseItem[];
  examSchedule: StudentExamDateItem[];
  results: StudentResultItem[];
  fees: StudentFeeSummary;
  notices: StudentNoticeItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ServiceTicketType = 'certificate' | 'grievance';
export type ServiceTicketStatus = 'Submitted' | 'In Review' | 'Resolved';

export interface StudentServiceTicketDoc {
  id: string;
  referenceNumber: string;
  userId: string;
  rollNumber: string;
  type: ServiceTicketType;
  category: string;
  subject: string;
  description: string;
  status: ServiceTicketStatus;
  isDemo: boolean;
  createdAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CsvRosterRowInput {
  rollNumber: string;
  name: string;
  programme: string;
  batch: string;
}

export interface EnrollmentRecordDoc {
  userId: string;
  email: string;
  displayName: string;
  selectedCourseId: string;
  selectedProgrammeName: string;
  annualFeeInr: number;
  paymentMode: string;
  paymentRef: string;
  rollNumberHash: string;
  codeSalt: string;
  feeStatus: 'simulated_paid';
  issuedAtIso: string;
  expiresAtIso: string;
  lastSentAtIso: string;
  attemptsUsed: number;
  lockedUntilIso: string;
  resendTimestampsIso: string[];
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
