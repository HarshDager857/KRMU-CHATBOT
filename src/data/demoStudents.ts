import type {
  CsvRosterRowInput,
  MonthlyAttendanceDay,
  MonthlyAttendanceRecord,
  RosterEntryDoc,
  StudentNoticeItem,
  StudentRecordDoc,
} from '../types/student';
import { NEW_STUDENT_OFFICIAL_LINKS } from './newStudentOnboarding';

export const DEMO_ROLL_NUMBERS = ['DEMO-001', 'DEMO-002', 'DEMO-003'] as const;

export const DEMO_ONLY_AUTH_BANNER =
  "DEMO ONLY. A real deployment would use OTP or the university's single sign-in.";

export const REAL_SYSTEMS_NOTE =
  'Real attendance, timetable, and examination results live in the official KRMU ERP and LMS portals. Never enter your ERP password or university OTP inside this demo app.';

export function isDemoRollNumber(rollNumber: string): boolean {
  return (DEMO_ROLL_NUMBERS as readonly string[]).includes(
    rollNumber.trim().toUpperCase(),
  );
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildSampleMonthDays(
  totalDays: number,
  absentDays: number[],
  holidayDays: number[],
): { days: MonthlyAttendanceDay[]; attendedClasses: number; totalClasses: number } {
  const absentSet = new Set(absentDays);
  const holidaySet = new Set(holidayDays);
  const days: MonthlyAttendanceDay[] = [];
  let attendedClasses = 0;
  let totalClasses = 0;

  for (let d = 1; d <= totalDays; d += 1) {
    const weekday = WEEKDAYS[(d - 1) % 7];
    if (weekday === 'Sun' || holidaySet.has(d)) {
      days.push({
        day: d,
        weekday,
        status: 'H',
        note: weekday === 'Sun' ? 'Sunday' : 'Demo Campus Holiday',
      });
    } else if (absentSet.has(d)) {
      totalClasses += 1;
      days.push({
        day: d,
        weekday,
        status: 'A',
        note: 'Absent (Demo sample)',
      });
    } else {
      totalClasses += 1;
      attendedClasses += 1;
      days.push({
        day: d,
        weekday,
        status: 'P',
        note: 'Present (Demo sample)',
      });
    }
  }

  return { days, attendedClasses, totalClasses };
}

function makeMonthlySet(seedOffset: number): MonthlyAttendanceRecord[] {
  const m1 = buildSampleMonthDays(
    30,
    [4 + seedOffset, 11, 18, 25],
    [2, 15],
  );
  const m2 = buildSampleMonthDays(
    31,
    [3, 9 + seedOffset, 17, 22, 28],
    [14, 26],
  );
  const m3 = buildSampleMonthDays(
    30,
    [5, 13, 20 + seedOffset],
    [1, 19],
  );

  return [
    {
      monthKey: '2026-09',
      monthLabel: 'September 2026 (Demo)',
      attendedClasses: m1.attendedClasses,
      totalClasses: m1.totalClasses,
      days: m1.days,
    },
    {
      monthKey: '2026-10',
      monthLabel: 'October 2026 (Demo)',
      attendedClasses: m2.attendedClasses,
      totalClasses: m2.totalClasses,
      days: m2.days,
    },
    {
      monthKey: '2026-11',
      monthLabel: 'November 2026 (Demo)',
      attendedClasses: m3.attendedClasses,
      totalClasses: m3.totalClasses,
      days: m3.days,
    },
  ];
}

const SHARED_SAMPLE_NOTICES: StudentNoticeItem[] = [
  {
    id: 'notice-attendance-75',
    title: 'Minimum 75% Attendance Rule for Examinations',
    category: 'Examination',
    date: 'Published Rule · KRMU',
    summary:
      'Per the official KRMU examination page, a minimum of 75% attendance is required to appear for university examinations. Check live ERP attendance regularly.',
    officialUrl: NEW_STUDENT_OFFICIAL_LINKS.examination,
  },
  {
    id: 'notice-academic-calendar',
    title: 'Academic Calendar & Semester Schedule Reference',
    category: 'Academic',
    date: 'Academic Year 2026-27',
    summary:
      'Verify official semester start dates, Mid-Term/End-Term windows, and holiday circulars on the KRMU Academic Calendar.',
    officialUrl: NEW_STUDENT_OFFICIAL_LINKS.academicCalendar,
  },
  {
    id: 'notice-erp-lms',
    title: 'Sample Notice: Assignments & Lecture Slides on LMS',
    category: 'Event',
    date: 'Demo Notice · This Week',
    summary:
      'Sample campus reminder: Always check KRMU LMS for weekly lab submissions and KRMU ERP for official timetables and fee receipts.',
    officialUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
  },
  {
    id: 'notice-handbook',
    title: 'Student Handbook 2026-27 & Campus Welfare Support',
    category: 'Campus',
    date: 'Orientation Reference',
    summary:
      'Review anti-ragging norms, library rules, club sign-ups, and Student Welfare / Counselling Cell support contacts.',
    officialUrl: NEW_STUDENT_OFFICIAL_LINKS.studentHandbook,
  },
];

export const DEMO_ROSTER_ENTRIES: Array<
  Omit<RosterEntryDoc, 'createdAt' | 'updatedAt'>
> = [
  {
    rollNumber: 'DEMO-001',
    name: 'Demo Student One',
    programme: 'B.Tech CSE (AI & ML)',
    batch: '2024–2028',
    isDemo: true,
    linkedUid: null,
    linkedEmail: null,
    linkedAtIso: null,
  },
  {
    rollNumber: 'DEMO-002',
    name: 'Demo Student Two',
    programme: 'BBA Honours',
    batch: '2025–2029',
    isDemo: true,
    linkedUid: null,
    linkedEmail: null,
    linkedAtIso: null,
  },
  {
    rollNumber: 'DEMO-003',
    name: 'Demo Student Three',
    programme: 'BA LLB (Hons)',
    batch: '2023–2028',
    isDemo: true,
    linkedUid: null,
    linkedEmail: null,
    linkedAtIso: null,
  },
];

export const DEMO_STUDENT_RECORDS: Record<
  string,
  Omit<StudentRecordDoc, 'createdAt' | 'updatedAt'>
> = {
  'DEMO-001': {
    rollNumber: 'DEMO-001',
    name: 'Demo Student One',
    programme: 'B.Tech CSE (AI & ML)',
    batch: '2024–2028',
    semester: 'Semester IV (Demo)',
    isDemo: true,
    attendanceSummary: [
      {
        courseCode: 'CS-201',
        courseTitle: 'Design & Analysis of Algorithms',
        attended: 29,
        total: 36,
        percentage: 81,
      },
      {
        courseCode: 'AI-204',
        courseTitle: 'Machine Learning Foundations',
        attended: 21,
        total: 31,
        percentage: 68,
      },
      {
        courseCode: 'CS-207',
        courseTitle: 'Database Management Systems',
        attended: 30,
        total: 35,
        percentage: 86,
      },
      {
        courseCode: 'MA-202',
        courseTitle: 'Probability & Statistics for AI',
        attended: 20,
        total: 28,
        percentage: 71,
      },
      {
        courseCode: 'CS-251',
        courseTitle: 'Machine Learning Lab',
        attended: 14,
        total: 16,
        percentage: 88,
      },
    ],
    monthlyAttendance: makeMonthlySet(0),
    timetable: [
      {
        day: 'Monday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'CS-201',
            courseTitle: 'Design & Analysis of Algorithms',
            room: 'Block A · 204 (Demo)',
            faculty: 'Demo Faculty A',
            type: 'Lecture',
          },
          {
            slot: '10:35 – 11:30',
            courseCode: 'AI-204',
            courseTitle: 'Machine Learning Foundations',
            room: 'Block A · 208 (Demo)',
            faculty: 'Demo Faculty B',
            type: 'Lecture',
          },
          {
            slot: '11:40 – 12:35',
            courseCode: 'MA-202',
            courseTitle: 'Probability & Statistics for AI',
            room: 'Block B · 105 (Demo)',
            faculty: 'Demo Faculty C',
            type: 'Tutorial',
          },
        ],
      },
      {
        day: 'Tuesday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'CS-207',
            courseTitle: 'Database Management Systems',
            room: 'Block A · 204 (Demo)',
            faculty: 'Demo Faculty D',
            type: 'Lecture',
          },
          {
            slot: '13:30 – 15:20',
            courseCode: 'CS-251',
            courseTitle: 'Machine Learning Lab',
            room: 'AI Compute Lab 2 (Demo)',
            faculty: 'Demo Faculty B',
            type: 'Lab',
          },
        ],
      },
      {
        day: 'Wednesday',
        sessions: [
          {
            slot: '10:35 – 11:30',
            courseCode: 'CS-201',
            courseTitle: 'Design & Analysis of Algorithms',
            room: 'Block A · 204 (Demo)',
            faculty: 'Demo Faculty A',
            type: 'Lecture',
          },
          {
            slot: '11:40 – 12:35',
            courseCode: 'AI-204',
            courseTitle: 'Machine Learning Foundations',
            room: 'Block A · 208 (Demo)',
            faculty: 'Demo Faculty B',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Thursday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'MA-202',
            courseTitle: 'Probability & Statistics for AI',
            room: 'Block B · 105 (Demo)',
            faculty: 'Demo Faculty C',
            type: 'Lecture',
          },
          {
            slot: '11:40 – 12:35',
            courseCode: 'CS-207',
            courseTitle: 'Database Management Systems',
            room: 'Block A · 204 (Demo)',
            faculty: 'Demo Faculty D',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Friday',
        sessions: [
          {
            slot: '09:30 – 11:20',
            courseCode: 'CS-251',
            courseTitle: 'Machine Learning Lab',
            room: 'AI Compute Lab 2 (Demo)',
            faculty: 'Demo Faculty B',
            type: 'Lab',
          },
          {
            slot: '14:00 – 14:55',
            courseCode: 'CS-201',
            courseTitle: 'Algorithms Problem Tutorial',
            room: 'Block A · 204 (Demo)',
            faculty: 'Demo Faculty A',
            type: 'Tutorial',
          },
        ],
      },
    ],
    courses: [
      {
        courseCode: 'CS-201',
        title: 'Design & Analysis of Algorithms',
        credits: 4,
        faculty: 'Demo Faculty A · SOET',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Theory',
      },
      {
        courseCode: 'AI-204',
        title: 'Machine Learning Foundations',
        credits: 4,
        faculty: 'Demo Faculty B · SOET',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Specialisation Core',
      },
      {
        courseCode: 'CS-207',
        title: 'Database Management Systems',
        credits: 3,
        faculty: 'Demo Faculty D · SOET',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Theory',
      },
      {
        courseCode: 'MA-202',
        title: 'Probability & Statistics for AI',
        credits: 3,
        faculty: 'Demo Faculty C · SBAS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Science Core',
      },
      {
        courseCode: 'CS-251',
        title: 'Machine Learning Lab',
        credits: 2,
        faculty: 'Demo Faculty B · SOET',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Practical / Lab',
      },
    ],
    examSchedule: [
      {
        courseCode: 'CS-201',
        courseTitle: 'Design & Analysis of Algorithms',
        examType: 'End-Term Theory (Demo)',
        date: '14 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'Block A Exam Hall (Confirm ERP)',
      },
      {
        courseCode: 'AI-204',
        courseTitle: 'Machine Learning Foundations',
        examType: 'End-Term Theory (Demo)',
        date: '16 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'Block A Exam Hall (Confirm ERP)',
      },
      {
        courseCode: 'CS-207',
        courseTitle: 'Database Management Systems',
        examType: 'End-Term Theory (Demo)',
        date: '18 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'Block B Exam Hall (Confirm ERP)',
      },
      {
        courseCode: 'CS-251',
        courseTitle: 'Machine Learning Lab',
        examType: 'Practical & Viva (Demo)',
        date: '10 Dec 2026',
        time: '02:00 PM – 04:30 PM',
        venue: 'AI Compute Lab 2 (Confirm ERP)',
      },
    ],
    results: [
      {
        semester: 'Semester III (Sample)',
        courseCode: 'CS-101',
        courseTitle: 'Data Structures',
        credits: 4,
        grade: 'A',
        gradePoints: 9,
        status: 'Sample',
      },
      {
        semester: 'Semester III (Sample)',
        courseCode: 'CS-104',
        courseTitle: 'Object-Oriented Programming',
        credits: 4,
        grade: 'A+',
        gradePoints: 10,
        status: 'Sample',
      },
      {
        semester: 'Semester III (Sample)',
        courseCode: 'EC-109',
        courseTitle: 'Digital Logic Design',
        credits: 3,
        grade: 'B+',
        gradePoints: 8,
        status: 'Sample',
      },
      {
        semester: 'Semester III (Sample)',
        courseCode: 'CS-151',
        courseTitle: 'Data Structures Lab',
        credits: 2,
        grade: 'A+',
        gradePoints: 10,
        status: 'Sample',
      },
    ],
    fees: {
      academicYear: '2026-27 (Demo Sample)',
      totalAnnualFeeInr: 250000,
      paidInr: 175000,
      pendingDueInr: 75000,
      dueDate: '15 Jan 2027 (Sample)',
      schedule: [
        {
          installment: 'Semester III Tuition & Registration (Sample)',
          dueDate: '15 Jul 2026',
          amountInr: 125000,
          status: 'Paid',
        },
        {
          installment: 'Semester IV Part-1 Tuition (Sample)',
          dueDate: '15 Nov 2026',
          amountInr: 50000,
          status: 'Paid',
        },
        {
          installment: 'Semester IV Balance Tuition (Sample)',
          dueDate: '15 Jan 2027',
          amountInr: 75000,
          status: 'Due',
        },
      ],
      receipts: [
        {
          receiptNo: 'DEMO-RCPT-260714',
          date: '14 Jul 2026',
          particulars: 'Odd Semester Tuition Fee (Demo)',
          amountInr: 125000,
          mode: 'Online Portal (Demo)',
        },
        {
          receiptNo: 'DEMO-RCPT-261110',
          date: '10 Nov 2026',
          particulars: 'Even Semester Partial Fee (Demo)',
          amountInr: 50000,
          mode: 'UPI / NetBanking (Demo)',
        },
      ],
    },
    notices: SHARED_SAMPLE_NOTICES,
  },

  'DEMO-002': {
    rollNumber: 'DEMO-002',
    name: 'Demo Student Two',
    programme: 'BBA Honours',
    batch: '2025–2029',
    semester: 'Semester II (Demo)',
    isDemo: true,
    attendanceSummary: [
      {
        courseCode: 'MG-102',
        courseTitle: 'Financial Accounting & Reporting',
        attended: 31,
        total: 35,
        percentage: 89,
      },
      {
        courseCode: 'MG-105',
        courseTitle: 'Marketing Management Principles',
        attended: 27,
        total: 33,
        percentage: 82,
      },
      {
        courseCode: 'EC-104',
        courseTitle: 'Business Economics',
        attended: 25,
        total: 32,
        percentage: 78,
      },
      {
        courseCode: 'MG-108',
        courseTitle: 'Business Communication & Excel',
        attended: 24,
        total: 28,
        percentage: 86,
      },
    ],
    monthlyAttendance: makeMonthlySet(1),
    timetable: [
      {
        day: 'Monday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'MG-102',
            courseTitle: 'Financial Accounting & Reporting',
            room: 'SOMC Block · 112 (Demo)',
            faculty: 'Demo Faculty E',
            type: 'Lecture',
          },
          {
            slot: '10:35 – 11:30',
            courseCode: 'MG-105',
            courseTitle: 'Marketing Management Principles',
            room: 'SOMC Block · 114 (Demo)',
            faculty: 'Demo Faculty F',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Tuesday',
        sessions: [
          {
            slot: '11:40 – 12:35',
            courseCode: 'EC-104',
            courseTitle: 'Business Economics',
            room: 'SOMC Block · 112 (Demo)',
            faculty: 'Demo Faculty G',
            type: 'Lecture',
          },
          {
            slot: '14:00 – 15:50',
            courseCode: 'MG-108',
            courseTitle: 'Business Communication & Excel',
            room: 'Analytics Lab 1 (Demo)',
            faculty: 'Demo Faculty H',
            type: 'Lab',
          },
        ],
      },
      {
        day: 'Wednesday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'MG-102',
            courseTitle: 'Financial Accounting & Reporting',
            room: 'SOMC Block · 112 (Demo)',
            faculty: 'Demo Faculty E',
            type: 'Tutorial',
          },
        ],
      },
      {
        day: 'Thursday',
        sessions: [
          {
            slot: '10:35 – 11:30',
            courseCode: 'MG-105',
            courseTitle: 'Marketing Management Principles',
            room: 'SOMC Block · 114 (Demo)',
            faculty: 'Demo Faculty F',
            type: 'Lecture',
          },
          {
            slot: '11:40 – 12:35',
            courseCode: 'EC-104',
            courseTitle: 'Business Economics',
            room: 'SOMC Block · 112 (Demo)',
            faculty: 'Demo Faculty G',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Friday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'MG-108',
            courseTitle: 'Business Communication & Excel',
            room: 'Analytics Lab 1 (Demo)',
            faculty: 'Demo Faculty H',
            type: 'Tutorial',
          },
        ],
      },
    ],
    courses: [
      {
        courseCode: 'MG-102',
        title: 'Financial Accounting & Reporting',
        credits: 4,
        faculty: 'Demo Faculty E · SOMC',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Theory',
      },
      {
        courseCode: 'MG-105',
        title: 'Marketing Management Principles',
        credits: 4,
        faculty: 'Demo Faculty F · SOMC',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Theory',
      },
      {
        courseCode: 'EC-104',
        title: 'Business Economics',
        credits: 3,
        faculty: 'Demo Faculty G · SOMC',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Theory',
      },
      {
        courseCode: 'MG-108',
        title: 'Business Communication & Excel',
        credits: 3,
        faculty: 'Demo Faculty H · SOMC',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Skill Enhancement',
      },
    ],
    examSchedule: [
      {
        courseCode: 'MG-102',
        courseTitle: 'Financial Accounting & Reporting',
        examType: 'End-Term Theory (Demo)',
        date: '15 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'SOMC Hall 1 (Confirm ERP)',
      },
      {
        courseCode: 'MG-105',
        courseTitle: 'Marketing Management Principles',
        examType: 'End-Term Theory (Demo)',
        date: '17 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'SOMC Hall 1 (Confirm ERP)',
      },
    ],
    results: [
      {
        semester: 'Semester I (Sample)',
        courseCode: 'MG-101',
        courseTitle: 'Principles of Management',
        credits: 4,
        grade: 'A',
        gradePoints: 9,
        status: 'Sample',
      },
      {
        semester: 'Semester I (Sample)',
        courseCode: 'MG-103',
        courseTitle: 'Business Mathematics',
        credits: 4,
        grade: 'A',
        gradePoints: 9,
        status: 'Sample',
      },
      {
        semester: 'Semester I (Sample)',
        courseCode: 'EN-101',
        courseTitle: 'Corporate Communication',
        credits: 2,
        grade: 'A+',
        gradePoints: 10,
        status: 'Sample',
      },
    ],
    fees: {
      academicYear: '2026-27 (Demo Sample)',
      totalAnnualFeeInr: 185000,
      paidInr: 185000,
      pendingDueInr: 0,
      dueDate: 'No Pending Dues (Demo)',
      schedule: [
        {
          installment: 'Annual Tuition Installment 1 (Sample)',
          dueDate: '20 Jul 2026',
          amountInr: 95000,
          status: 'Paid',
        },
        {
          installment: 'Annual Tuition Installment 2 (Sample)',
          dueDate: '10 Nov 2026',
          amountInr: 90000,
          status: 'Paid',
        },
      ],
      receipts: [
        {
          receiptNo: 'DEMO-RCPT-260720',
          date: '20 Jul 2026',
          particulars: 'BBA Hons Fee Installment 1 (Demo)',
          amountInr: 95000,
          mode: 'NetBanking (Demo)',
        },
        {
          receiptNo: 'DEMO-RCPT-261108',
          date: '08 Nov 2026',
          particulars: 'BBA Hons Fee Installment 2 (Demo)',
          amountInr: 90000,
          mode: 'NetBanking (Demo)',
        },
      ],
    },
    notices: SHARED_SAMPLE_NOTICES,
  },

  'DEMO-003': {
    rollNumber: 'DEMO-003',
    name: 'Demo Student Three',
    programme: 'BA LLB (Hons)',
    batch: '2023–2028',
    semester: 'Semester VI (Demo)',
    isDemo: true,
    attendanceSummary: [
      {
        courseCode: 'LW-301',
        courseTitle: 'Constitutional Law II',
        attended: 28,
        total: 35,
        percentage: 80,
      },
      {
        courseCode: 'LW-304',
        courseTitle: 'Code of Criminal Procedure',
        attended: 20,
        total: 29,
        percentage: 69,
      },
      {
        courseCode: 'LW-306',
        courseTitle: 'Corporate & Company Law',
        attended: 25,
        total: 32,
        percentage: 78,
      },
      {
        courseCode: 'LW-352',
        courseTitle: 'Moot Court & Drafting Clinic',
        attended: 15,
        total: 18,
        percentage: 83,
      },
    ],
    monthlyAttendance: makeMonthlySet(2),
    timetable: [
      {
        day: 'Monday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'LW-301',
            courseTitle: 'Constitutional Law II',
            room: 'SOLS Block · 302 (Demo)',
            faculty: 'Demo Faculty I',
            type: 'Lecture',
          },
          {
            slot: '10:35 – 11:30',
            courseCode: 'LW-304',
            courseTitle: 'Code of Criminal Procedure',
            room: 'SOLS Block · 304 (Demo)',
            faculty: 'Demo Faculty J',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Tuesday',
        sessions: [
          {
            slot: '11:40 – 12:35',
            courseCode: 'LW-306',
            courseTitle: 'Corporate & Company Law',
            room: 'SOLS Block · 302 (Demo)',
            faculty: 'Demo Faculty K',
            type: 'Lecture',
          },
        ],
      },
      {
        day: 'Wednesday',
        sessions: [
          {
            slot: '14:00 – 16:00',
            courseCode: 'LW-352',
            courseTitle: 'Moot Court & Drafting Clinic',
            room: 'Moot Court Hall (Demo)',
            faculty: 'Demo Faculty I',
            type: 'Lab',
          },
        ],
      },
      {
        day: 'Thursday',
        sessions: [
          {
            slot: '09:30 – 10:25',
            courseCode: 'LW-304',
            courseTitle: 'Code of Criminal Procedure',
            room: 'SOLS Block · 304 (Demo)',
            faculty: 'Demo Faculty J',
            type: 'Lecture',
          },
          {
            slot: '10:35 – 11:30',
            courseCode: 'LW-306',
            courseTitle: 'Corporate & Company Law',
            room: 'SOLS Block · 302 (Demo)',
            faculty: 'Demo Faculty K',
            type: 'Tutorial',
          },
        ],
      },
      {
        day: 'Friday',
        sessions: [
          {
            slot: '10:35 – 11:30',
            courseCode: 'LW-301',
            courseTitle: 'Constitutional Law II',
            room: 'SOLS Block · 302 (Demo)',
            faculty: 'Demo Faculty I',
            type: 'Lecture',
          },
        ],
      },
    ],
    courses: [
      {
        courseCode: 'LW-301',
        title: 'Constitutional Law II',
        credits: 4,
        faculty: 'Demo Faculty I · SOLS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Law',
      },
      {
        courseCode: 'LW-304',
        title: 'Code of Criminal Procedure',
        credits: 4,
        faculty: 'Demo Faculty J · SOLS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Core Law',
      },
      {
        courseCode: 'LW-306',
        title: 'Corporate & Company Law',
        credits: 4,
        faculty: 'Demo Faculty K · SOLS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Honours Paper',
      },
      {
        courseCode: 'LW-352',
        title: 'Moot Court & Drafting Clinic',
        credits: 3,
        faculty: 'Demo Faculty I · SOLS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Clinical Legal',
      },
    ],
    examSchedule: [
      {
        courseCode: 'LW-301',
        courseTitle: 'Constitutional Law II',
        examType: 'End-Term Theory (Demo)',
        date: '14 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'SOLS Exam Hall (Confirm ERP)',
      },
      {
        courseCode: 'LW-304',
        courseTitle: 'Code of Criminal Procedure',
        examType: 'End-Term Theory (Demo)',
        date: '17 Dec 2026',
        time: '10:00 AM – 01:00 PM',
        venue: 'SOLS Exam Hall (Confirm ERP)',
      },
    ],
    results: [
      {
        semester: 'Semester V (Sample)',
        courseCode: 'LW-201',
        courseTitle: 'Constitutional Law I',
        credits: 4,
        grade: 'A',
        gradePoints: 9,
        status: 'Sample',
      },
      {
        semester: 'Semester V (Sample)',
        courseCode: 'LW-205',
        courseTitle: 'Law of Evidence',
        credits: 4,
        grade: 'B+',
        gradePoints: 8,
        status: 'Sample',
      },
      {
        semester: 'Semester V (Sample)',
        courseCode: 'LW-208',
        courseTitle: 'Administrative Law',
        credits: 4,
        grade: 'A',
        gradePoints: 9,
        status: 'Sample',
      },
    ],
    fees: {
      academicYear: '2026-27 (Demo Sample)',
      totalAnnualFeeInr: 195000,
      paidInr: 130000,
      pendingDueInr: 65000,
      dueDate: '20 Jan 2027 (Sample)',
      schedule: [
        {
          installment: 'Semester V Tuition (Sample)',
          dueDate: '15 Jul 2026',
          amountInr: 130000,
          status: 'Paid',
        },
        {
          installment: 'Semester VI Tuition (Sample)',
          dueDate: '20 Jan 2027',
          amountInr: 65000,
          status: 'Due',
        },
      ],
      receipts: [
        {
          receiptNo: 'DEMO-RCPT-260718',
          date: '18 Jul 2026',
          particulars: 'BA LLB Semester V Fee (Demo)',
          amountInr: 130000,
          mode: 'NEFT / Portal (Demo)',
        },
      ],
    },
    notices: SHARED_SAMPLE_NOTICES,
  },
};

export function buildDefaultStudentRecordFromRoster(
  row: CsvRosterRowInput,
): Omit<StudentRecordDoc, 'createdAt' | 'updatedAt'> {
  const existingDemo = DEMO_STUDENT_RECORDS[row.rollNumber];
  if (existingDemo) {
    return existingDemo;
  }

  return {
    rollNumber: row.rollNumber,
    name: row.name,
    programme: row.programme,
    batch: row.batch,
    semester: 'Current Semester (Demo Sync)',
    isDemo: false,
    attendanceSummary: [
      {
        courseCode: 'CORE-101',
        courseTitle: `${row.programme} Foundation`,
        attended: 0,
        total: 0,
        percentage: 100,
      },
    ],
    monthlyAttendance: makeMonthlySet(0),
    timetable: [
      {
        day: 'Monday',
        sessions: [
          {
            slot: 'Confirm on ERP',
            courseCode: 'ERP-LIVE',
            courseTitle: 'Check live timetable on KRMU ERP',
            room: 'Official ERP Portal',
            faculty: 'Department Faculty',
            type: 'Lecture',
          },
        ],
      },
    ],
    courses: [
      {
        courseCode: 'CORE-101',
        title: `${row.programme} Curriculum`,
        credits: 4,
        faculty: 'Confirm on LMS',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Programme Core',
      },
    ],
    examSchedule: [],
    results: [],
    fees: {
      academicYear: '2026-27',
      totalAnnualFeeInr: 0,
      paidInr: 0,
      pendingDueInr: 0,
      dueDate: 'Check KRMU ERP',
      schedule: [],
      receipts: [],
    },
    notices: SHARED_SAMPLE_NOTICES,
  };
}

export function buildEnrolledStudentRecord(params: {
  rollNumber: string;
  name: string;
  programme: string;
  annualFeeInr: number;
  paymentMode: string;
  paymentRef: string;
  issuedAtIso: string;
}): Omit<StudentRecordDoc, 'createdAt' | 'updatedAt'> {
  const cleanProgramme = params.programme.trim() || 'B.Tech Computer Science and Engineering';
  const feeAmount = Math.max(0, Math.round(params.annualFeeInr || 0));
  const issuedDate = params.issuedAtIso.slice(0, 10);

  return {
    rollNumber: params.rollNumber.trim(),
    name: params.name.trim() || 'KRMU Student',
    programme: cleanProgramme,
    batch: '2026–2030',
    semester: 'Semester I (Enrolled)',
    isDemo: false,
    attendanceSummary: [
      {
        courseCode: 'KRMU-101',
        courseTitle: `${cleanProgramme} Core I`,
        attended: 18,
        total: 20,
        percentage: 90,
      },
      {
        courseCode: 'KRMU-102',
        courseTitle: 'Communication & Academic Skills',
        attended: 15,
        total: 18,
        percentage: 83,
      },
      {
        courseCode: 'KRMU-103',
        courseTitle: 'Applied Computing & Quantitative Lab',
        attended: 14,
        total: 16,
        percentage: 88,
      },
    ],
    monthlyAttendance: makeMonthlySet(1),
    timetable: [
      {
        day: 'Monday',
        sessions: [
          {
            slot: '09:30 – 10:30 AM',
            courseCode: 'KRMU-101',
            courseTitle: `${cleanProgramme} Core I`,
            room: 'Block A · 204',
            faculty: 'Department Faculty',
            type: 'Lecture',
          },
          {
            slot: '11:00 – 12:00 PM',
            courseCode: 'KRMU-102',
            courseTitle: 'Communication & Academic Skills',
            room: 'Block B · 108',
            faculty: 'Humanities Faculty',
            type: 'Tutorial',
          },
        ],
      },
      {
        day: 'Tuesday',
        sessions: [
          {
            slot: '10:00 – 12:00 PM',
            courseCode: 'KRMU-103',
            courseTitle: 'Applied Computing & Quantitative Lab',
            room: 'Innovation Lab 2',
            faculty: 'Lab Mentor',
            type: 'Lab',
          },
        ],
      },
    ],
    courses: [
      {
        courseCode: 'KRMU-101',
        title: `${cleanProgramme} — Core Foundation`,
        credits: 4,
        faculty: 'School Programme Coordinator',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Programme Core',
      },
      {
        courseCode: 'KRMU-102',
        title: 'Academic Writing & Communication',
        credits: 3,
        faculty: 'Ability Enhancement Faculty',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'AECC',
      },
      {
        courseCode: 'KRMU-103',
        title: 'Applied Quantitative & Digital Lab',
        credits: 2,
        faculty: 'Skill Lab Faculty',
        syllabusUrl: NEW_STUDENT_OFFICIAL_LINKS.lms,
        category: 'Skill Enhancement',
      },
    ],
    examSchedule: [
      {
        courseCode: 'KRMU-101',
        courseTitle: `${cleanProgramme} — Core Foundation`,
        examType: 'Mid-Term (Sample)',
        date: '14 Oct 2026',
        time: '10:00 AM – 12:00 PM',
        venue: 'Exam Block A',
      },
    ],
    results: [
      {
        semester: 'Bridge / Orientation',
        courseCode: 'KRMU-100',
        courseTitle: 'University Orientation & NEP Induction',
        credits: 2,
        grade: 'A+',
        gradePoints: 9.5,
        status: 'Sample',
      },
    ],
    fees: {
      academicYear: '2026-27',
      totalAnnualFeeInr: feeAmount,
      paidInr: feeAmount,
      pendingDueInr: 0,
      dueDate: 'Simulated Payment Complete',
      schedule: [
        {
          installment: `${cleanProgramme} — Annual Fee (Simulated Demo)`,
          dueDate: issuedDate,
          amountInr: feeAmount,
          status: 'Paid',
        },
      ],
      receipts: [
        {
          receiptNo: params.paymentRef,
          date: issuedDate,
          particulars: `${cleanProgramme} (Simulated Payment — No Real Charge)`,
          amountInr: feeAmount,
          mode: params.paymentMode,
        },
      ],
    },
    notices: SHARED_SAMPLE_NOTICES,
  };
}

