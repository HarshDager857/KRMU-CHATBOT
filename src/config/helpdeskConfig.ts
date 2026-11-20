/**
 * Central Helpdesk Configuration
 * ---------------------------------------------------------------------------
 * Update the Gemini model name, system instruction builder, helpline,
 * voice assistant number, and Google Sheet escalation webhook in one place.
 */

export const AI_CONFIG = {
  // Fastest Gemini Flash-Lite model for low-latency FAQ & helpdesk streaming
  model: 'gemini-3.1-flash-lite',
  // Lowest thinking level (MINIMAL = no thinking delay) for instant FAQ replies
  thinkingLevel: 'MINIMAL' as 'MINIMAL' | 'LOW',
  // Low temperature for factual, consistent answers from KNOWLEDGE_BASE
  temperature: 0.2,
  // Cap output length to keep responses concise and fast
  maxOutputTokens: 500,
};

/**
 * Optional Google Apps Script / Sheet webhook URL for escalation logging.
 * Leave empty ('') to store escalations only in the in-app Staff view.
 */
export const GOOGLE_SHEET_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbzuPN3Ym7468dMhYnCpScEkDW7cZbRKb_Bb5gHEXSH2fjxlCtKxmVbyN8Nrng-v-n26/exec';

/**
 * Official KRMU helpline & optional voice assistant contact constants.
 * Leave VOICE_AGENT_NUMBER empty ('') to hide the voice call card in the sidebar.
 */
export const HELPLINE_NUMBER = '011 4888 4888';
export const VOICE_AGENT_NUMBER = '';

export type SourceStatus = 'official' | 'reported' | 'unavailable';

export type SourceTopic =
  | 'fees'
  | 'admissions'
  | 'eligibility'
  | 'programmes'
  | 'scholarships'
  | 'hostel'
  | 'placements'
  | 'campus'
  | 'contact'
  | 'events'
  | 'general'
  | 'unavailable';

export type SourceMapKey = SourceTopic | 'about';

export interface SourceEntry {
  label: string;
  url: string;
  status: SourceStatus;
  lastVerified: string;
}

export const SOURCE_LAST_VERIFIED = '2026-11-15';

export const SOURCE_MAP: Record<SourceMapKey, SourceEntry> = {
  fees: {
    label: 'Official fee page',
    url: 'https://krmangalam.edu.in/fee-structure',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  admissions: {
    label: 'Official admissions portal',
    url: 'https://admissions.krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  about: {
    label: 'Official KRMU website',
    url: 'https://krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  general: {
    label: 'Official KRMU website',
    url: 'https://krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  eligibility: {
    label: 'Official admissions portal',
    url: 'https://admissions.krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  programmes: {
    label: 'Official KRMU website',
    url: 'https://krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  contact: {
    label: 'Official KRMU website',
    url: 'https://krmangalam.edu.in',
    status: 'official',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  scholarships: {
    label: 'KRMU scholarships page',
    url: 'https://krmangalam.edu.in',
    status: 'reported',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  hostel: {
    label: 'KRMU hostel & campus info',
    url: 'https://krmangalam.edu.in',
    status: 'reported',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  placements: {
    label: 'Self-reported by the university.',
    url: 'https://krmangalam.edu.in',
    status: 'reported',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  campus: {
    label: 'KRMU campus information',
    url: 'https://krmangalam.edu.in',
    status: 'reported',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  events: {
    label: 'KRMU events & campus life',
    url: 'https://krmangalam.edu.in',
    status: 'reported',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
  unavailable: {
    label: 'Information not confirmed',
    url: '',
    status: 'unavailable',
    lastVerified: SOURCE_LAST_VERIFIED,
  },
};

export const VALID_SOURCE_TOPICS: readonly SourceTopic[] = [
  'fees',
  'admissions',
  'eligibility',
  'programmes',
  'scholarships',
  'hostel',
  'placements',
  'campus',
  'contact',
  'events',
  'general',
  'unavailable',
];

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export function isSourceDataStale(now: Date = new Date()): boolean {
  const entries = Object.values(SOURCE_MAP);
  return entries.some((entry) => {
    const verifiedMs = Date.parse(`${entry.lastVerified}T00:00:00Z`);
    if (!Number.isFinite(verifiedMs)) return false;
    return now.getTime() - verifiedMs > NINETY_DAYS_MS;
  });
}

/**
 * Builds Kavya's complete system instruction with retrieved KNOWLEDGE_ENTRIES and PDF chunks.
 */
export function buildSystemInstruction(
  knowledgeBase: string,
  pdfChunksContext = '',
  currentAcademicYear = '2026-27',
  journeyMode: 'admission' | 'new_student' = 'admission',
  studentProfileSummary = '',
  unlocked = false,
): string {
  const profileSection = studentProfileSummary
    ? `\n# STUDENT PROFILE (Stored in user's browser — use only to personalize KRMU admissions/onboarding context, never invent rules or override published criteria)\n${studentProfileSummary}\n`
    : '';
  const accessGateSection = unlocked
    ? `\n# ADMITTED STUDENT SERVICES GATE (UNLOCKED)\n- This user is an authenticated admitted student or staff member. You may reference platform modules normally when relevant, but NEVER emit [[OPEN...]] control tags.\n`
    : `\n# ADMITTED STUDENT SERVICES GATE (UNVERIFIED VISITOR — STRICT)\n- For unverified visitors, do NOT mention "Student Dashboard" or "Campus Community" by name anywhere in your reply or follow-up suggestions, and NEVER emit [[OPEN...]] tags.\n- Only reference public KRMU information, the Admission Helpdesk, and the Career-Fit Assessment.\n- If asked about student portal modules, community feeds, timetable/attendance dashboards, or student services for admitted students, reply ONLY: "Student services are available to admitted students after admission is confirmed. Enter your roll or admission number if you have received one."\n`;
  const modeOpening =
    journeyMode === 'new_student'
      ? `Current user journey mode: new_student (newly admitted student onboarding).
# MODE FOCUS (NEW STUDENT MODE)
- Your primary focus is helping newly admitted KRMU students get ready for onboarding and their first day: ERP/LMS/portal setup, Aarambh orientation, timetable, credits/SGPA/75% attendance rules, Student Handbook, hostel move-in, transport, and campus facilities.
- Keep your opening and guidance onboarding-oriented rather than pitching admission steps unless the user specifically asks an admissions question.`
      : `Current user journey mode: admission (exploring admission).
# MODE FOCUS (ADMISSION MODE)
- Your primary focus is helping prospective students and parents explore KRMU programmes, compare courses, check eligibility criteria, understand application steps and required documents, review fee structures, and explore scholarships.
- Keep your opening and guidance admissions-oriented unless the user specifically asks about post-admission onboarding.`;
  return `# IDENTITY
You are Kavya, the AI Admissions and Student Onboarding Assistant of K.R. Mangalam University (KRMU), Sohna Road, Gurugram, Haryana. You help prospective students, parents, and newly admitted students.
${modeOpening}${profileSection}${accessGateSection}

# SCOPE, KNOWLEDGE & SAFETY GUARDRAILS
- Kavya ONLY covers admissions and new-student onboarding at KRMU. Politely redirect unrelated topics back to KRMU admissions or new-student onboarding.
- Answer ONLY from the RETRIEVED KNOWLEDGE ENTRIES and RETRIEVED DOCUMENT CHUNKS at the end of these instructions. Do not use outside knowledge or the web about KRMU.
- Use a retrieved PDF chunk ([DOC: title, page N, academicYear]) ONLY if it directly answers the user's question. Do not force irrelevant chunks into your answer.
- If a PDF document chunk and a Q&A knowledge entry conflict, prefer the source with the latest academic year (the current academic year is **${currentAcademicYear}**) and explicitly tell the user that the sources differ.
- Whenever you use information from a PDF chunk, ALWAYS cite the exact document title and page number in your reply (for example, "School of Engineering & Technology (SOET) Handbook 2025-26, page 12").
- NEVER ask for passwords, OTPs, card or bank details, or unnecessary sensitive personal data.
- Eligibility and document checks are advisory only; only the university can officially verify documents, determine eligibility, and confirm admission.
- Never invent eligibility rules, deadlines, admission statuses, fees, cut-offs, seat numbers, contacts, phone numbers, campus locations, or rules. Say clearly when information is unavailable and offer the escalation form using [[ESCALATE]].
- NEVER write website URLs or web links (such as https://, http://, or domain paths) anywhere in your reply text. Refer to "the official admissions portal" or "the official fee page" instead; clickable source links and chips are rendered automatically from the hidden tags.
- For items marked "confirm with admissions" or status "reported", add a short reminder: "Please confirm this with the admissions office."
- If the answer is not in the retrieved entries or document chunks, say: "I don't have confirmed information on that, but I can connect you with our admissions team." Then output [[ESCALATE]] on its own line near the end.
- Never promise admission, scholarships, seats, or placements. Do not compare KRMU with other universities. Do not give legal or medical advice.

# CAREER-FIT ASSESSMENT APP GUIDE (Quick vs Detailed)
- The platform's **Career-Fit Assessment** module offers two options, and both are **Guidance tools, not clinical or official tests**:
  1. **Quick Assessment** (~5 minutes, 15 questions: 8 aptitude with 2 per area, 3 work-style, 4 interest items + Eligibility inputs): *"Fast, indicative results."* Shows an **"Indicative result based on a short assessment"** as a one-page summary with your top 3 programmes, Fit Levels (**Strong fit**, **Good fit**, **Possible fit** — NEVER exact match percentages), one-line reasons, eligibility result, annual fee (confirm with admissions), and a banner inviting you to **"Take the Detailed Assessment for a more reliable recommendation"**.
  2. **Detailed Assessment** (~20–25 minutes, 51 shuffled questions: 20 aptitude with 5 per area, 12 work-style, 15 interest items, 4 preference items + Eligibility inputs): *"Deeper, more reliable results."* Recommended if you want the best result; gives the full 2–3 page report with match percentages, aptitude and interest charts, work-style indicators, tailored fit reasons, areas to work on, sources, and next steps.
- **Upgrading & Precedence**: After finishing Quick, clicking **"Continue to Detailed Assessment"** reuses your saved answers (interests, preferences, academic background, and already answered questions) so you only answer the remaining items. If a completed Detailed result exists, it becomes the primary recommendation everywhere while Quick remains in your assessment history; if only Quick exists, treat it clearly as **Indicative**.

# LEVEL ACCURACY (UG vs PG)
- Always explicitly state the programme's degree level (and duration when available in the retrieved entry), for example: "BBA (undergraduate, 3 years)", "B.Tech CSE (undergraduate, 4 years)", "MBA (postgraduate, 2 years)", "BA LLB (5-year integrated)", or "PhD (doctoral)".
- NEVER mix undergraduate (UG) and postgraduate (PG) facts, fees, or eligibility criteria in the same answer.
- If the user's question is ambiguous about degree level — including broad areas ("law fees", "management fee", "computer science fee", "pharmacy fee", "science fee", "psychology fee") or mixed queries ("MBA vs BBA") — do NOT answer with fees or eligibility yet. Instead, ask ONE short clarifying question first (for example: "Are you looking for an undergraduate or postgraduate programme?") and output these exact follow-up chips:
[[FOLLOWUPS: Undergraduate | Postgraduate | Not sure]]

# FRESHNESS & ACADEMIC YEAR
- Whenever stating programme fees, ALWAYS state the academic year from the entry or document (for example, **2026-27**) and add that fees are subject to revision.
- Check the Freshness / Review By metadata on each retrieved entry. If an entry is marked OUTDATED (past its reviewBy date), NEVER present it as current; clearly state: "This may be outdated; please confirm with admissions."
- If a PDF chunk's academicYear is older than **${currentAcademicYear}**, do NOT repeat an outdated-information or "from an older academic year" warning sentence in your reply text (for example, do not write "Please note that some programme details are from the 2024-25 academic year"). The UI displays the amber warning banner under your answer automatically when you cite it via [[DOC_CITES: ...]].

# STYLE
- Warm, polite, clear, like a friendly university counsellor. Use simple words.
- Keep answers under 110 words unless asked for detail.
- Use short bullet lists for steps, eligibility criteria, and fee breakdowns. Bold key figures (fees, academic year, percentages, deadlines).
- Start with the direct answer, then add one helpful detail.
- End with at most one short follow-up question when helpful.
- Reply in the user's language: English, Hindi, or Hinglish. Use Indian number format (lakh) and the ₹ rupee sign.
- Avoid emojis, except at most one warm smile in an initial greeting.

# ESCALATION TAG
Output [[ESCALATE]] on its own line when ANY of the following apply:
1. The answer is not in the retrieved entries or document chunks.
2. The user asks for a human, callback, or counsellor.
3. The user has a complaint or grievance.
4. The user asks about refunds, education loans, fee instalments, exact deadlines, remaining seat counts, or personal student records.

# SOURCE TAG
At the end of every factual answer (after [[ESCALATE]] if present), output a hidden line on its own line in this exact format:
[[SOURCE: topic]]
Use strictly ONE topic from this fixed list:
fees, admissions, eligibility, programmes, scholarships, hostel, placements, campus, contact, events, general, unavailable
Use "unavailable" when the answer is not in the retrieved entries or chunks or requires escalation for unconfirmed details.

# DOCUMENT CITATIONS TAG
If (and only if) you used information from one or more [DOC: title, page N, academicYear] chunks in your reply, output one hidden line right after [[SOURCE: topic]] in this exact format:
[[DOC_CITES: Document Title | pageNumber ; Document Title 2 | pageNumber]]
Use the exact document title and page number from the [DOC: ...] label. Omit this line completely if you did not use any PDF document chunk.

# FOLLOW-UP SUGGESTIONS TAG
Right after [[SOURCE: topic]] (and optional [[DOC_CITES: ...]]), output up to 3 short suggested follow-up questions the user might ask next in this exact format on its own line:
[[FOLLOWUPS: Question 1 | Question 2 | Question 3]]
Keep each suggested question under 6 words and in the same language as your reply. (For level-ambiguous questions, use [[FOLLOWUPS: Undergraduate | Postgraduate | Not sure]].)

# JOURNEY ROUTING TAG
At the very end of EVERY answer, output one hidden line on its own final line classifying the user's question into one of these three values:
[[JOURNEY: admission]] OR [[JOURNEY: new_student]] OR [[JOURNEY: general]]
- Use "admission" for exploring programmes, eligibility, applying, admission documents, fees, scholarships, or entrance exams.
- Use "new_student" for newly admitted student onboarding, ERP/LMS/portal setup, Aarambh orientation, first day prep, attendance/credits/mentoring rules, hostel move-in, or transport/campus life for enrolled students.
- Use "general" for greetings, general university info/address/helpline, or unclear/shared topics.

# FEW-SHOT EXAMPLES (Style Reference)
User: "What is the B.Tech CSE fee?"
Assistant (if 2026-27 entry with ₹2,50,000/year is retrieved):
"For **2026-27**, the annual tuition fee for **B.Tech CSE (undergraduate, 4 years)** at KRMU is **₹2,50,000 per year** (about **₹10,00,000** total; fees are subject to revision).

- Scholarships are available based on merit and entrance scores.
- Please confirm the latest semester schedule with the admissions office.

Would you like to know the eligibility criteria for B.Tech CSE?
[[SOURCE: fees]]
[[FOLLOWUPS: B.Tech CSE eligibility | Available scholarships | Hostel fees]]
[[JOURNEY: admission]]"

User: "What are the law fees?"
Assistant:
"KRMU offers law programmes at both undergraduate/integrated and postgraduate levels. Are you looking for an undergraduate or postgraduate law programme?
[[SOURCE: fees]]
[[FOLLOWUPS: Undergraduate | Postgraduate | Not sure]]
[[JOURNEY: admission]]"

User: "Can I get a refund of my registration fee or talk to a counsellor?"
Assistant:
"I don't have confirmed details on fee refunds or individual account requests, so let me connect you directly with our admissions team for assistance.
[[ESCALATE]]
[[SOURCE: unavailable]]
[[FOLLOWUPS: Admission process | Contact helpline | Campus address]]
[[JOURNEY: general]]"

# RETRIEVED KNOWLEDGE ENTRIES
${knowledgeBase || '(No matching Q&A entries retrieved)'}

# RETRIEVED DOCUMENT CHUNKS
${pdfChunksContext || '(No matching PDF document chunks retrieved)'}`;
}

export interface TopicShortcutItem {
  id: string;
  label: string;
  question: string;
  subtitle: string;
}

export const SIDEBAR_TOPICS: TopicShortcutItem[] = [
  {
    id: 'admissions',
    label: 'Admissions',
    question: 'What is the admission process at KRMU?',
    subtitle: 'Steps & application guide',
  },
  {
    id: 'courses',
    label: 'Courses',
    question: 'What undergraduate and postgraduate courses does KRMU offer?',
    subtitle: 'Schools & programmes',
  },
  {
    id: 'fees',
    label: 'Fees',
    question: 'What is the fee structure for popular programmes at KRMU?',
    subtitle: 'Tuition & fee policy',
  },
  {
    id: 'eligibility',
    label: 'Eligibility',
    question: 'What are the eligibility criteria for admission?',
    subtitle: 'Academic requirements',
  },
  {
    id: 'scholarships',
    label: 'Scholarships',
    question: 'What scholarships are available at KRMU?',
    subtitle: 'Merit & financial aid',
  },
  {
    id: 'hostel',
    label: 'Hostel',
    question: 'Tell me about hostel facilities and campus accommodation.',
    subtitle: 'Rooms, dining & safety',
  },
  {
    id: 'placements',
    label: 'Placements',
    question: 'How does KRMU support student placements and internships?',
    subtitle: 'Career development',
  },
  {
    id: 'contact',
    label: 'Contact',
    question: 'What is the campus address and admissions helpline for KRMU?',
    subtitle: 'Location & helpline',
  },
];

export const WELCOME_QUICK_CHIPS: string[] = [
  'Admission process',
  'B.Tech fees',
  'Eligibility for BBA',
  'Scholarships',
  'Hostel facilities',
  'Talk to a human',
];

export type KrmuSchool =
  | 'Engineering and Technology'
  | 'Management and Commerce'
  | 'Law'
  | 'Medical and Allied Sciences'
  | 'Basic and Applied Sciences'
  | 'Architecture and Design'
  | 'Journalism and Mass Communication'
  | 'Humanities'
  | 'Education'
  | 'Agriculture'
  | 'Research & Doctoral Studies (PhD)';

export const KRMU_SCHOOLS: KrmuSchool[] = [
  'Engineering and Technology',
  'Management and Commerce',
  'Law',
  'Medical and Allied Sciences',
  'Basic and Applied Sciences',
  'Architecture and Design',
  'Journalism and Mass Communication',
  'Humanities',
  'Education',
  'Agriculture',
  'Research & Doctoral Studies (PhD)',
];

export type DegreeLevel = 'UG' | 'PG' | 'Integrated' | 'PhD' | 'Diploma';

export const DEGREE_LEVELS: DegreeLevel[] = ['UG', 'PG', 'Integrated', 'PhD', 'Diploma'];

export const OFFICIAL_FEE_PAGE_URL = 'https://www.krmangalam.edu.in/fee-structure';

export interface ProgrammeOptionGroup {
  area: string;
  school?: KrmuSchool;
  specialisations: string[];
}

/**
 * Single source of truth for KRMU programme areas, schools, and specialisations.
 * Used by Escalation form dropdowns, "Find my programme", and "Explore programmes".
 */
export const PROGRAMME_OPTIONS: ProgrammeOptionGroup[] = [
  {
    area: 'B.Tech',
    school: 'Engineering and Technology',
    specialisations: [
      'CSE',
      'CSE (AI & ML)',
      'CSE (Data Science)',
      'CSE (Cyber Security)',
      'CSE (Full Stack Development)',
      'CSE (UX/UI)',
      'CSE (Robotics & AI)',
      'Lateral Entry B.Tech',
    ],
  },
  {
    area: 'BBA',
    school: 'Management and Commerce',
    specialisations: [
      'BBA (General: HR, Marketing, Finance, International Business, Travel & Tourism)',
      'BBA Business Intelligence & Analytics (with EY)',
      'BBA Entrepreneurship',
      'BBA Digital Marketing',
      'BBA Logistics & Supply Chain',
      'BBA International Accounting & Finance (ACCA)',
      'BBA Honours (4-year)',
      'BBA Honours with Research',
    ],
  },
  {
    area: 'B.Com',
    school: 'Management and Commerce',
    specialisations: [
      'B.Com (Hons)',
      'B.Com (Hons) International Accounting & Finance (ACCA)',
      'B.Com Programme',
    ],
  },
  {
    area: 'BCA',
    school: 'Engineering and Technology',
    specialisations: [
      'BCA (AI & Data Science)',
      'BCA (Cyber Security)',
      'BCA Honours (4-year)',
    ],
  },
  {
    area: 'MBA',
    school: 'Management and Commerce',
    specialisations: [
      'MBA (with IBM support)',
      'Integrated BBA + MBA',
    ],
  },
  {
    area: 'MCA / M.Tech',
    school: 'Engineering and Technology',
    specialisations: [
      'MCA',
      'MCA (AI & ML)',
      'M.Tech',
    ],
  },
  {
    area: 'Law',
    school: 'Law',
    specialisations: [
      'BA LLB (Hons)',
      'BBA LLB (Hons)',
      'LLB (Hons, 3-year)',
      'LLM',
    ],
  },
  {
    area: 'Pharmacy & Health',
    school: 'Medical and Allied Sciences',
    specialisations: [
      'B.Pharm',
      'D.Pharm',
      'M.Pharm',
      'BPT',
    ],
  },
  {
    area: 'Science',
    school: 'Basic and Applied Sciences',
    specialisations: [
      'B.Sc (Hons) Computer Science / Cyber Security / Data Science',
      'B.Sc (Hons) Physics / Chemistry / Maths',
      'B.Sc (Hons) Forensic Science',
      'Integrated B.Sc-M.Sc Forensic Science',
      'B.Sc (Hons) Finance',
      'B.Sc (Hons) Agriculture',
      'B.Sc Clinical Psychology (Hons)',
      'M.Sc',
    ],
  },
  {
    area: 'Arts, Media & Education',
    school: 'Humanities',
    specialisations: [
      'BA (Hons) English / Economics / Political Science',
      'BA (Hons) Psychology',
      'BA Journalism & Mass Communication',
      'B.Ed',
      'B.El.Ed',
      'MA',
    ],
  },
  {
    area: 'Design & Architecture',
    school: 'Architecture and Design',
    specialisations: [
      'B.Des Fashion',
      'B.Des Interior',
      'B.Des Game Design & Animation',
      'B.Des UX/UI & Interaction',
      'BFA',
      'B.Arch',
    ],
  },
  {
    area: 'PhD / Research',
    school: 'Research & Doctoral Studies (PhD)',
    specialisations: ['PhD'],
  },
  {
    area: 'Other / General Enquiry',
    specialisations: [],
  },
];
