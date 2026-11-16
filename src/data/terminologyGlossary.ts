export type TerminologySourceLabel =
  | 'Official KRMU definition'
  | 'General explanation, confirm in the handbook';

export interface GlossaryEntry {
  id: string;
  term: string;
  shortTitle?: string;
  aliases: string[];
  definition: string;
  krmuExample: string;
  sourceLabel: TerminologySourceLabel;
  sourceCitation: string;
}

export const UNIVERSITY_TERMINOLOGY_GLOSSARY: GlossaryEntry[] = [
  {
    id: 'erp',
    term: 'ERP',
    shortTitle: 'Enterprise Resource Planning / Student Portal',
    aliases: ['erp', 'student portal', 'icloudems', 'serosoft', 'academiaerp'],
    definition:
      'KRMU’s online student administration portal for accessing course schedules, syllabi, attendance records, grades, exam schedules, results, course registration, and official notifications.',
    krmuExample:
      'You log in to KRMU’s ERP (iCloudEMS at krmu.icloudems.com, or SEROSOFT if confirmed by your department) before exams to verify your 75% attendance and download your schedule.',
    sourceLabel: 'Official KRMU definition',
    sourceCitation: 'School of Education (SOED) Handbook 2025-26, p. 23 & Official KRMU ERP URL',
  },
  {
    id: 'lms',
    term: 'LMS',
    shortTitle: 'Learning Management System',
    aliases: ['lms', 'learning management system'],
    definition:
      'KRMU’s centralized digital learning platform where students access course materials, lecture recordings, assignments, quizzes, and discussion forums.',
    krmuExample:
      'After class, you open lms.krmangalam.edu.in to download your professor’s lecture slides and upload your weekly assignment.',
    sourceLabel: 'Official KRMU definition',
    sourceCitation: 'School of Education (SOED) Handbook 2025-26, pp. 22, 24 & Official KRMU LMS URL',
  },
  {
    id: 'cbcs',
    term: 'CBCS',
    shortTitle: 'Choice Based Credit System',
    aliases: ['cbcs', 'choice based credit system'],
    definition:
      'An academic framework where programmes combine core courses with elective, skill, and ability-enhancement courses measured in credits, giving students flexibility in course selection.',
    krmuExample:
      'Under KRMU’s NEP-aligned credit framework, a BBA or B.Tech student combines mandatory core subjects with chosen electives or minor courses.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation: 'Exact CBCS rules and elective baskets vary by programme — confirm in your school handbook.',
  },
  {
    id: 'cgpa',
    term: 'CGPA',
    shortTitle: 'Cumulative Grade Point Average',
    aliases: ['cgpa', 'cumulative grade point average'],
    definition:
      'The credit-weighted average of grade points earned across all completed semesters of a programme: total (credits × grade points) across all semesters divided by total credits.',
    krmuExample:
      'If you complete 22 credits in Sem 1 (SGPA 8.0) and 24 credits in Sem 2 (SGPA 8.5), your CGPA across 46 credits is 8.26 (SOED Handbook 2025-26, p. 42 references a 10-point CGPA scale).',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation:
      'Formula & general meaning; check the KRMU Examination Rules for the official letter-grade to grade-point table.',
  },
  {
    id: 'sgpa',
    term: 'SGPA',
    shortTitle: 'Semester Grade Point Average',
    aliases: ['sgpa', 'semester grade point average'],
    definition:
      'The credit-weighted average of grade points earned in a single semester: sum of (course credits × grade points) divided by total credits in that semester.',
    krmuExample:
      'If your Semester 1 subjects total 20 credits and your earned credit points sum to 164, your Semester 1 SGPA is 164 / 20 = 8.20.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation:
      'Check the KRMU Examination Rules or your school handbook for the official grade-point scale.',
  },
  {
    id: 'credit-points',
    term: 'Credit points',
    aliases: ['credit points', 'credit point', 'credits'],
    definition:
      'The numerical score obtained for a course by multiplying its assigned credit weightage by the grade point you earned in that course.',
    krmuExample:
      'If a 4-credit Data Structures course earns a grade point of 9, it contributes 4 × 9 = 36 credit points toward your semester total.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation: 'Check the KRMU Examination Rules or your school handbook for credit & rounding rules.',
  },
  {
    id: 'internal-assessment',
    term: 'Internal assessment',
    shortTitle: 'Continuous Assessment + Mid-Term (IA)',
    aliases: ['internal assessment', 'internal marks', 'continuous assessment', 'ia'],
    definition:
      'Ongoing semester evaluation combining class assignments, quizzes, projects, presentations, attendance (where applicable), and the Mid-Term Examination, scored separately from the End-Term Exam.',
    krmuExample:
      'In SOET Handbook 2025-26 (p. 23), theory Internal Assessment totals 60 marks (40 Continuous Assessment + 20 Mid-Term), while in SOAD (p. 12) and SOED (p. 34) it totals 50% (20% Continuous + 20% Mid-Term + 10% Attendance).',
    sourceLabel: 'Official KRMU definition',
    sourceCitation:
      'SOET Handbook 2025-26 p. 23, SOAD Handbook 2024-25 p. 12, SOED Handbook 2025-26 p. 34',
  },
  {
    id: 'end-term-examination',
    term: 'End-Term Examination',
    shortTitle: 'ETE / External Assessment',
    aliases: ['end-term examination', 'end term examination', 'end term exam', 'ete'],
    definition:
      'The formal written or practical examination conducted by the university at the end of each semester, carrying external marks (typically 40% or 50% depending on the school scheme).',
    krmuExample:
      'In December and May exam windows, you sit for ETEs; SOET Handbook 2025-26 (p. 23) requires securing at least 40% separately in both Internal and ETE to pass.',
    sourceLabel: 'Official KRMU definition',
    sourceCitation:
      'SOET Handbook 2025-26 p. 23, SOED Handbook 2025-26 p. 34, SOAD Handbook 2024-25 p. 12',
  },
  {
    id: 'backlog',
    term: 'Backlog',
    aliases: ['backlog', 'backlogs', 'arrear', 'carry paper'],
    definition:
      'An academic course from a previous semester that a student has not yet passed or cleared and must complete in a subsequent examination cycle.',
    krmuExample:
      'If you do not meet the passing marks in a Semester 2 Mathematics paper, it stays on your record as a backlog until you pass its re-appear exam.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation:
      'Exact backlog limits, promotion rules, and fee policies are in the KRMU Examination Rules / school handbook.',
  },
  {
    id: 're-appear-exam',
    term: 'Re-appear exam',
    shortTitle: 'Supplementary / Backlog Attempt',
    aliases: ['re-appear exam', 'reappear exam', 're-appear', 'reappear', 're appear'],
    definition:
      'A follow-up examination attempt offered in a later exam cycle so students can clear an uncleared (backlog) course or improve according to university rules.',
    krmuExample:
      'When KRMU’s examination office opens re-appear registration forms before the End-Term cycle, a student with an Odd-semester backlog submits the form to sit for that paper again.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation:
      'Check the KRMU Examination page, Examination Rules, or your school office for exact schedules and fees.',
  },
  {
    id: 'no-dues-certificate',
    term: 'No-dues certificate',
    shortTitle: 'Clearance Form / No-Dues',
    aliases: ['no-dues certificate', 'no dues certificate', 'no dues', 'no-dues'],
    definition:
      'An official clearance confirmation showing that a student has no pending library books, lab equipment charges, hostel dues, or tuition fee balances with university departments.',
    krmuExample:
      'Before collecting your final degree, migration certificate, or caution-money refund at graduation or withdrawal, departments sign off on your No-Dues clearance.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation: 'Confirm the exact no-dues workflow with your school office and Accounts team.',
  },
  {
    id: 'attendance-shortage',
    term: 'Attendance shortage',
    aliases: ['attendance shortage', 'shortage of attendance', 'detained', 'short attendance'],
    definition:
      'A status where a student’s class attendance falls below the official KRMU minimum requirement of 75% required to appear for university examinations.',
    krmuExample:
      'If your ERP shows 68% attendance in a subject before End-Term Examinations, you have an attendance shortage under the 75% rule and should speak with your mentor/Dean immediately.',
    sourceLabel: 'Official KRMU definition',
    sourceCitation:
      'Official KRMU Examination Page (minimum 75% attendance required to appear for examinations)',
  },
  {
    id: 'swayam',
    term: 'SWAYAM',
    shortTitle: 'Study Webs of Active Learning for Young Aspiring Minds',
    aliases: ['swayam', 'nptel', 'moocs', 'mooc'],
    definition:
      'The Government of India / Ministry of Education online MOOC platform promoted through KRMU’s Digital Library and MOOC learning ecosystem for open-access credit/skill courses.',
    krmuExample:
      'KRMU’s Center of Wisdom Digital Library encourages students to use SWAYAM and NPTEL courses alongside classroom teaching (confirm credit-transfer approval with your school first).',
    sourceLabel: 'Official KRMU definition',
    sourceCitation:
      'KRMU School Prospectuses (Center of Wisdom Library — Ministry of Education SWAYAM/NPTEL resources) & SOET Handbook 2025-26 p. 22',
  },
  {
    id: 'nad',
    term: 'NAD',
    shortTitle: 'National Academic Depository',
    aliases: ['nad', 'national academic depository', 'digilocker nad'],
    definition:
      'A 24x7 online national storehouse (integrated via DigiLocker under the Ministry of Education / UGC) where universities upload verified digital academic awards such as degrees and marksheets.',
    krmuExample:
      'Graduating students use their NAD / DigiLocker Academic Bank ID so their verified KRMU degree and marksheets remain accessible digitally to employers and universities.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation: 'Confirm KRMU’s NAD / DigiLocker onboarding steps with your school or Examination office.',
  },
  {
    id: 'academic-bank-of-credits',
    term: 'Academic Bank of Credits',
    shortTitle: 'ABC ID (NEP 2020)',
    aliases: ['academic bank of credits', 'abc', 'abc id'],
    definition:
      'A national NEP-2020 digital credit repository linked with DigiLocker/NAD that stores credits earned by a student from recognised higher education courses for academic mobility.',
    krmuExample:
      'Newly admitted students are often asked to create an ABC ID via DigiLocker and share it in university forms so semester credits can be recorded digitally.',
    sourceLabel: 'General explanation, confirm in the handbook',
    sourceCitation: 'Confirm KRMU’s ABC ID submission instructions with your school office or handbook.',
  },
];

const QUERY_DEFINITION_PATTERNS = [
  /^(?:what\s+is|what's|whats|what\s+are|what\s+does|define|explain|meaning\s+of|full\s+form\s+of|tell\s+me\s+about|what\s+do\s+you\s+mean\s+by)\s+(.+?)\??$/i,
  /^(.+?)\s+(?:meaning|definition|full\s+form|kya\s+hai|kya\s+hota\s+hai)\??$/i,
];

function cleanQueryCandidate(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(?:the|a|an)\s+/i, '')
    .replace(/\s+at\s+krmu$/i, '')
    .replace(/\s+in\s+krmu$/i, '')
    .replace(/[?!.,'"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchGlossaryTermForQuery(query: string): GlossaryEntry | null {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length > 100) return null;

  const lower = trimmed.toLowerCase();
  // Exclude troubleshooting or personal-record queries so those follow normal support/escalation routing
  if (
    /\b(cannot\s+log\s*in|can't\s+log\s*in|login\s+fail|forgot\s+password|reset\s+password|apply\s+for|fees?|deadline|date|when\s+is|status|result|marksheet)\b/i.test(
      lower,
    )
  ) {
    return null;
  }

  let candidate = '';
  for (const rx of QUERY_DEFINITION_PATTERNS) {
    const m = rx.exec(trimmed);
    if (m && m[1]) {
      candidate = cleanQueryCandidate(m[1]);
      break;
    }
  }

  // Also allow standalone single-term queries like "CGPA" or "Academic Bank of Credits?"
  if (!candidate) {
    const rawCandidate = cleanQueryCandidate(trimmed);
    if (rawCandidate.split(' ').length <= 4) {
      candidate = rawCandidate;
    }
  }

  if (!candidate) return null;

  for (const entry of UNIVERSITY_TERMINOLOGY_GLOSSARY) {
    const termNorm = cleanQueryCandidate(entry.term);
    if (candidate === termNorm) return entry;
    for (const alias of entry.aliases) {
      if (candidate === cleanQueryCandidate(alias)) return entry;
    }
  }

  return null;
}

export function formatGlossaryChatReply(entry: GlossaryEntry): string {
  const titleLine = entry.shortTitle ? `${entry.term} (${entry.shortTitle})` : entry.term;
  return [
    `**${titleLine}**`,
    '',
    entry.definition,
    '',
    `- **KRMU example:** ${entry.krmuExample}`,
    `- **Status:** **${entry.sourceLabel}** (${entry.sourceCitation})`,
    '',
    'Would you like to open the **Terminology Translator** in the sidebar to search all 15 KRMU terms?',
    '[[SOURCE: programmes]]',
    '[[FOLLOWUPS: Open Academic Life guide | Compare SGPA and CGPA | University systems setup]]',
    '[[JOURNEY: new_student]]',
  ].join('\n');
}
