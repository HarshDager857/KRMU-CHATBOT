export const UNIVERSITY_SETUP_OFFICIAL_LINKS = [
  {
    id: 'erp',
    label: 'ERP Portal (iCloudEMS)',
    url: 'https://krmu.icloudems.com/corecampus/index.php',
  },
  {
    id: 'lms',
    label: 'Learning Management System (LMS)',
    url: 'https://lms.krmangalam.edu.in',
  },
  {
    id: 'library',
    label: 'Central Library Portal',
    url: 'https://library.krmangalam.edu.in',
  },
  {
    id: 'handbook',
    label: 'Student Handbook 2026-27',
    url: 'https://www.krmangalam.edu.in/pdfs/student-handbook-26-27.pdf',
  },
  {
    id: 'calendar',
    label: 'Academic Calendar',
    url: 'https://www.krmangalam.edu.in/academic-calendar',
  },
  {
    id: 'examination',
    label: 'Examination',
    url: 'https://www.krmangalam.edu.in/examination',
  },
] as const;

export interface SetupGuideItem {
  id: 'erp' | 'lms' | 'email' | 'student_id' | 'library';
  title: string;
  subtitle: string;
  officialUrl?: string;
  officialLinkLabel?: string;
  secondaryNote?: string;
  steps: string[];
  sourceNote: string;
}

export const UNIVERSITY_SETUP_GUIDES: SetupGuideItem[] = [
  {
    id: 'erp',
    title: 'Student ERP Login',
    subtitle: 'Attendance, fee receipts, schedules, exam forms & results',
    officialUrl: 'https://krmu.icloudems.com/corecampus/index.php',
    officialLinkLabel: 'Open KRMU ERP',
    secondaryNote:
      'Important: an older university page names the ERP "SEROSOFT" (krmu.academiaerp.com). Please confirm with your school or department which login portal your batch uses before entering credentials.',
    steps: [
      'Confirm with your department whether your programme batch uses iCloudEMS (krmu.icloudems.com) or SEROSOFT (krmu.academiaerp.com).',
      'Open the official ERP portal link and keep the student ID / roll number issued after admission confirmation ready.',
      'Use the temporary password or activation instructions provided by the university IT/admissions communication, then set your own password immediately.',
      'Check that your name, programme, semester subjects, and attendance view load properly.',
    ],
    sourceNote: 'Official KRMU ERP link + School of Education Handbook 2025-26, p. 23.',
  },
  {
    id: 'lms',
    title: 'Learning Management System (LMS)',
    subtitle: 'Course materials, lecture recordings, quizzes & assignment uploads',
    officialUrl: 'https://lms.krmangalam.edu.in',
    officialLinkLabel: 'Open KRMU LMS',
    steps: [
      'Visit the official LMS portal after your university credentials are issued.',
      'Sign in using the university account or login ID shared during induction.',
      'Confirm that all courses for your current semester appear on your dashboard; if a course is missing, inform your programme coordinator or school office.',
      'Check announcements and assignment submission sections regularly.',
    ],
    sourceNote: 'Official KRMU LMS link + School of Education Handbook 2025-26, p. 22.',
  },
  {
    id: 'email',
    title: 'University Email Account',
    subtitle: 'Official correspondence, library database access & faculty communication',
    officialUrl: 'https://www.krmangalam.edu.in/pdfs/student-handbook-26-27.pdf',
    officialLinkLabel: 'Check Student Handbook 2026-27',
    steps: [
      'Every enrolled student is provided with a university-specific email account as the primary mode of official communication (School of Education Handbook 2025-26, p. 22).',
      'Use this email for official notifications, library e-resource requests, and emailing faculty or mentors.',
      'Details pending: ask your department or IT helpdesk for your university email address format and first-time activation schedule if you have not received it yet.',
    ],
    sourceNote: 'School of Education Handbook 2025-26, p. 22; Student Handbook 2026-27.',
  },
  {
    id: 'student_id',
    title: 'Student ID Card',
    subtitle: 'Campus entry, library borrowing & examination identification',
    officialUrl: 'https://www.krmangalam.edu.in/pdfs/student-handbook-26-27.pdf',
    officialLinkLabel: 'Check Student Handbook 2026-27',
    steps: [
      'Carry your fee receipt and provisional admission/enrolment details during document verification.',
      'Confirm with your school office or university administration when and where ID card photographs/cards are collected.',
      'Details pending: ask your department for the exact ID card issuance counter and collection dates for your intake.',
    ],
    sourceNote: 'KRMU knowledge base + Student Handbook 2026-27.',
  },
  {
    id: 'library',
    title: 'Central Library & Digital Resources',
    subtitle: '24x7 online e-books, journals, databases, DELNET, INFLIBNET & SWAYAM',
    officialUrl: 'https://library.krmangalam.edu.in',
    officialLinkLabel: 'Open KRMU Library Portal',
    steps: [
      'Open the Central Library portal for 24x7 access to e-books, e-journals, and subscribed databases.',
      'Use your university email / student credentials when prompted for remote database access or book renewal requests.',
      'For physical book borrowing limits and reading hall timings, check the Student Handbook or ask at the Central Library helpdesk.',
    ],
    sourceNote:
      'Official Library portal + School Prospectuses (Center of Wisdom Digital Library) & SOED Handbook 2025-26, p. 24.',
  },
];

export const GENERIC_LOGIN_TROUBLESHOOTING_STEPS = [
  'Check your Student ID / Roll Number or university email format carefully (make sure there are no leading/trailing spaces and Caps Lock is off).',
  'Verify which ERP portal your department uses — some notices reference iCloudEMS (krmu.icloudems.com) while an older page mentions SEROSOFT (krmu.academiaerp.com).',
  'Use the official "Forgot Password" or password reset link directly on the ERP or LMS login page (never share your password or OTP with anyone, including chatbots).',
  'Try opening the portal in a different browser or an incognito/private window, or clear your browser cache and cookies.',
  'If your account is newly created, confirm with your school office or IT support that your enrolment activation has been processed.',
];
