import { KRMU_SCHOOLS, PROGRAMME_OPTIONS } from '../config/helpdeskConfig';

export const NEW_STUDENT_OFFICIAL_LINKS = {
  admissionsPortal: 'https://admissions.krmangalam.edu.in',
  erp: 'https://krmu.icloudems.com/corecampus/index.php',
  erpLegacySerosoft: 'https://krmu.academiaerp.com',
  lms: 'https://lms.krmangalam.edu.in',
  library: 'https://library.krmangalam.edu.in',
  studentHandbook: 'https://www.krmangalam.edu.in/pdfs/student-handbook-26-27.pdf',
  academicCalendar: 'https://www.krmangalam.edu.in/academic-calendar',
  examination: 'https://www.krmangalam.edu.in/examination',
  paymentProcedure: 'https://www.krmangalam.edu.in/payment-procedure',
} as const;

export const ONBOARDING_SCHOOL_OPTIONS: string[] = [
  ...KRMU_SCHOOLS,
  'Hotel Management and Catering Technology',
];

export const ONBOARDING_PROGRAMME_SUGGESTIONS: string[] = Array.from(
  new Set(
    PROGRAMME_OPTIONS.flatMap((group) => [
      group.area,
      ...group.specialisations,
    ]),
  ),
);

export const INTAKE_YEAR_OPTIONS = ['2026-27', '2025-26', '2027-28'] as const;

export interface OnboardingStepItem {
  id: string;
  order: number;
  title: string;
  actionSummary: string;
  whyThisMatters: string;
  officialLink?: {
    label: string;
    url: string;
  };
  pendingNote?: string;
}

export const NEW_STUDENT_ONBOARDING_STEPS: OnboardingStepItem[] = [
  {
    id: 'confirm-admission-fee',
    order: 1,
    title: 'Confirm admission and fee payment through the official portal',
    actionSummary:
      'Log in to the official admissions portal, review your offer letter, and ensure your fee receipt is generated.',
    whyThisMatters:
      'This locks in your seat and creates the payment record needed before your student registration is activated.',
    officialLink: {
      label: 'Official admissions portal',
      url: NEW_STUDENT_OFFICIAL_LINKS.admissionsPortal,
    },
  },
  {
    id: 'document-verification',
    order: 2,
    title: 'Complete document verification',
    actionSummary:
      'Keep your original marksheets, certificates, ID proof, and photographs ready for physical verification by university staff.',
    whyThisMatters:
      'Official verification confirms your eligibility and allows your university enrolment number to be issued.',
    officialLink: {
      label: 'Official admissions portal',
      url: NEW_STUDENT_OFFICIAL_LINKS.admissionsPortal,
    },
    pendingNote: 'Details pending: ask your department for exact reporting counter and dates.',
  },
  {
    id: 'activate-erp',
    order: 3,
    title: 'Activate the student ERP login',
    actionSummary:
      'Sign in with the student credentials issued to you. Note: an older KRMU page lists SEROSOFT (krmu.academiaerp.com) — confirm which login your department uses.',
    whyThisMatters:
      'The ERP holds your official attendance record, fee receipts, exam forms, timetable, and semester results.',
    officialLink: {
      label: 'KRMU ERP (iCloudEMS)',
      url: NEW_STUDENT_OFFICIAL_LINKS.erp,
    },
  },
  {
    id: 'login-lms',
    order: 4,
    title: 'Log in to the LMS',
    actionSummary:
      'Open the Learning Management System to view enrolled courses, lecture slides, recordings, and assignment portals.',
    whyThisMatters:
      'Faculty share daily study materials, quizzes, and submission deadlines on the LMS from week one.',
    officialLink: {
      label: 'KRMU LMS',
      url: NEW_STUDENT_OFFICIAL_LINKS.lms,
    },
  },
  {
    id: 'check-academic-calendar',
    order: 5,
    title: 'Check the academic calendar',
    actionSummary:
      'Note the semester start date, mid-term and end-term exam windows, and university holidays.',
    whyThisMatters:
      'Planning around exam and submission weeks early helps you avoid clashes with travel or internships.',
    officialLink: {
      label: 'Academic Calendar',
      url: NEW_STUDENT_OFFICIAL_LINKS.academicCalendar,
    },
  },
  {
    id: 'read-student-handbook',
    order: 6,
    title: 'Read the Student Handbook 2026-27',
    actionSummary:
      'Review campus rules, anti-ragging norms, library and lab etiquette, and student facilities.',
    whyThisMatters:
      'Understanding university expectations upfront keeps you aligned with academic integrity and campus conduct rules.',
    officialLink: {
      label: 'Student Handbook 2026-27 (PDF)',
      url: NEW_STUDENT_OFFICIAL_LINKS.studentHandbook,
    },
  },
  {
    id: 'learn-attendance-rules',
    order: 7,
    title: 'Learn attendance rules',
    actionSummary:
      'The official KRMU examination page states a minimum of 75% attendance is required to appear for examinations; check your school handbook for programme details.',
    whyThisMatters:
      'Missing the 75% threshold can bar you from End-Term Examinations and affect merit scholarship renewal.',
    officialLink: {
      label: 'KRMU Examination page',
      url: NEW_STUDENT_OFFICIAL_LINKS.examination,
    },
  },
  {
    id: 'join-a-club',
    order: 8,
    title: 'Join a club',
    actionSummary:
      'Explore cultural, technical, sports, or outreach clubs through the Student Welfare office or at the Student Club Fair.',
    whyThisMatters:
      'Clubs help you meet seniors and peers across schools, build soft skills, and settle into campus life.',
    pendingNote: 'Details pending: ask your department or the Student Welfare office for club sign-up schedules.',
  },
  {
    id: 'know-where-to-get-help',
    order: 9,
    title: 'Know where to get help (helpline, Student Welfare, Counselling Cell)',
    actionSummary:
      'Save the helpline (011-4888 4888) and note that Student Welfare handles campus life while the Counselling Cell supports student wellbeing.',
    whyThisMatters:
      'Knowing the right office before you face an issue saves stress during exams, fee queries, or personal challenges.',
    officialLink: {
      label: 'Student Handbook 2026-27 (PDF)',
      url: NEW_STUDENT_OFFICIAL_LINKS.studentHandbook,
    },
    pendingNote: 'Details pending: ask your department for office room numbers and mentor details.',
  },
  {
    id: 'plan-hostel-or-transport',
    order: 10,
    title: 'Plan hostel or transport',
    actionSummary:
      'Confirm on-campus hostel room check-in or Delhi-NCR bus/metro shuttle timings before regular classes begin.',
    whyThisMatters:
      'Sorting out accommodation or your daily commute early ensures you reach morning classes comfortably on time.',
    officialLink: {
      label: 'Student Handbook 2026-27 (PDF)',
      url: NEW_STUDENT_OFFICIAL_LINKS.studentHandbook,
    },
    pendingNote: 'Details pending: ask your department or transport/hostel desk for current bus routes and room reporting times.',
  },
];

export interface NewStudentOnboardingState {
  programme: string;
  school: string;
  intakeYear: string;
  profileSaved: boolean;
  completedStepIds: Record<string, boolean>;
  updatedAt: string;
}

const STORAGE_KEY = 'krmu_new_student_onboarding_v1';

export function createDefaultOnboardingState(): NewStudentOnboardingState {
  return {
    programme: '',
    school: '',
    intakeYear: '2026-27',
    profileSaved: false,
    completedStepIds: {},
    updatedAt: new Date().toISOString(),
  };
}

export function loadNewStudentOnboardingState(): NewStudentOnboardingState {
  if (typeof window === 'undefined') return createDefaultOnboardingState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultOnboardingState();
    const parsed = JSON.parse(raw) as Partial<NewStudentOnboardingState>;
    const completedStepIds: Record<string, boolean> = {};
    if (parsed.completedStepIds && typeof parsed.completedStepIds === 'object') {
      for (const step of NEW_STUDENT_ONBOARDING_STEPS) {
        if (parsed.completedStepIds[step.id] === true) {
          completedStepIds[step.id] = true;
        }
      }
    }
    return {
      programme: typeof parsed.programme === 'string' ? parsed.programme : '',
      school: typeof parsed.school === 'string' ? parsed.school : '',
      intakeYear:
        typeof parsed.intakeYear === 'string' && parsed.intakeYear.trim()
          ? parsed.intakeYear.trim()
          : '2026-27',
      profileSaved: Boolean(parsed.profileSaved),
      completedStepIds,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createDefaultOnboardingState();
  }
}

export function saveNewStudentOnboardingState(state: NewStudentOnboardingState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...state,
        updatedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // Ignore localStorage quota issues
  }
}

export function clearNewStudentOnboardingState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
