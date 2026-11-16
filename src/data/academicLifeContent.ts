export interface AcademicLifeSection {
  id: string;
  title: string;
  summary: string;
  simpleExplanation: string;
  example: string;
  citations: string[];
  checkHandbookReminder: string;
  officialUrl?: string;
  officialLinkLabel?: string;
}

export const ACADEMIC_LIFE_SECTIONS: AcademicLifeSection[] = [
  {
    id: 'semester-structure',
    title: '1. Semester Structure',
    summary: 'Two semesters per academic year with course registration on the student portal.',
    simpleExplanation:
      'Academic programmes at KRMU run in semesters (usually Odd semester from mid-year to December, and Even semester from January to May/June). Each semester has its own set of courses, timetable, internal assessments, and End-Term Examinations.',
    example:
      'A 4-year B.Tech or BBA (Hons) programme runs across 8 semesters (2 semesters each year), while a 2-year MBA or B.Ed runs across 4 semesters.',
    citations: [
      'KRMU Knowledge Base (Section 12: Academics and Learning — two semesters per academic year)',
      'School of Education (SOED) Handbook 2025-26, p. 23–24, p. 35',
    ],
    checkHandbookReminder:
      'Check the Academic Calendar and your school handbook for exact semester start/end dates and add/drop windows.',
    officialUrl: 'https://www.krmangalam.edu.in/academic-calendar',
    officialLinkLabel: 'View Academic Calendar',
  },
  {
    id: 'credits',
    title: '2. Credits',
    summary: 'Weightage assigned to each course based on weekly teaching/lab hours.',
    simpleExplanation:
      'Every subject carries a fixed number of credits reflecting lecture, tutorial, and practical hours per week. To earn a degree, you must complete the total credits prescribed for your programme across all semesters.',
    example:
      'For example, the School of Architecture & Design (SOAD) Handbook 2024-25 (p. 29) notes a requirement to earn 196 credits over 8 semesters in its architecture programme. Core theory subjects typically carry more credits than short skill workshops.',
    citations: [
      'School of Architecture & Design (SOAD) Handbook 2024-25, p. 29',
      'Student Handbook / Examination Rules and Regulations 2022',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for minimum/maximum semester credit limits and total credits required for your programme.',
  },
  {
    id: 'internal-vs-ete',
    title: '3. Internal Assessment vs. End-Term Examination (ETE)',
    summary: 'Continuous evaluation throughout the semester combined with a final university exam.',
    simpleExplanation:
      'Your final grade in a course combines two parts: Internal Assessment (continuous evaluation during the semester such as quizzes, assignments, presentations, attendance, and a Mid-Term Exam) and the End-Term Examination (ETE) held at the end of the semester.',
    example:
      'Retrieved KRMU school handbooks show variation by school: in SOET Handbook 2025-26 (p. 23), theory courses split into 40 marks Continuous Assessment + 20 marks Mid-Term + 40 marks External ETE (requiring 40% separately in Internal and ETE to pass). Meanwhile, SOED Handbook 2025-26 (p. 34) and SOAD Handbook 2024-25 (p. 12) show 20% Continuous Assessment + 20% Mid-Term + 10% Attendance + 50% ETE.',
    citations: [
      'School of Engineering & Technology (SOET) Handbook 2025-26, p. 23',
      'School of Education (SOED) Handbook 2025-26, p. 34',
      'School of Architecture & Design (SOAD) Handbook 2024-25, p. 12',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for your exact programme weightage and separate passing percentages.',
    officialUrl: 'https://www.krmangalam.edu.in/examination',
    officialLinkLabel: 'Examination Page',
  },
  {
    id: 'attendance',
    title: '4. Attendance Rules (Minimum 75%)',
    summary: 'The official university page states a minimum of 75% attendance to appear for examinations.',
    simpleExplanation:
      'Attendance is tracked per course/semester through faculty records and the student portal. Under the official university examination rule, you must maintain at least 75% attendance to be eligible to sit for examinations. Merit scholarships may also require 75% or higher attendance for renewal.',
    example:
      'If a subject has 40 scheduled classes in a semester, you should attend at least 30 classes (75%) to remain eligible without shortage.',
    citations: [
      'Official KRMU Examination Page (https://www.krmangalam.edu.in/examination — 75% minimum attendance)',
      'KRMU Knowledge Base (Section 12 & Merit Scholarship renewal criteria)',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for medical leave, duty leave, or condonation policies.',
    officialUrl: 'https://www.krmangalam.edu.in/examination',
    officialLinkLabel: 'Official Examination Rules Page',
  },
  {
    id: 'sgpa-cgpa',
    title: '5. SGPA and CGPA',
    summary: 'Semester Grade Point Average (one semester) and Cumulative Grade Point Average (overall).',
    simpleExplanation:
      'Each course grade corresponds to a grade point. Multiplying a course’s credits by its grade point gives credit points. SGPA is your credit-weighted average for a single semester, while CGPA is the same credit-weighted average across all semesters completed so far.',
    example:
      'Suppose in Semester 1 you take a 4-credit course (grade point 8) and a 2-credit course (grade point 9). Credit points = (4×8) + (2×9) = 50; total credits = 6; SGPA = 50 / 6 = 8.33.',
    citations: [
      'Examination Rules and Regulations 2022 / Examination Manual 2024 (referenced policy documents; exact letter-grade table not in local handbook extracts)',
      'SOED Handbook 2025-26, p. 42 (references 10-point CGPA scale)',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for KRMU’s official letter-grade to grade-point conversion table.',
  },
  {
    id: 'backlogs-reappear',
    title: '6. Backlogs and Re-appear Examinations',
    summary: 'Uncleared courses from an earlier semester and subsequent exam attempts.',
    simpleExplanation:
      'If a student does not pass a course (for example, failing either Internal or ETE where separate pass marks apply, or missing the exam), that course becomes a backlog. You clear a backlog by registering for and passing a re-appear examination when the university notifies the exam form window.',
    example:
      'If you fall short in a Semester 1 theory ETE, you continue into Semester 2 while registering to re-appear in that Semester 1 paper in the notified examination cycle.',
    citations: [
      'KRMU Knowledge Base (Section 22 — re-evaluation & backlog exam escalation note)',
      'Examination Rules and Regulations 2022 / Examination Manual 2024',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for exact re-appear fees, registration deadlines, and maximum attempt/promotion limits.',
    officialUrl: 'https://www.krmangalam.edu.in/examination',
    officialLinkLabel: 'Examination Notices',
  },
  {
    id: 'practical-exams',
    title: '7. Practical Exams & Labs',
    summary: 'Hands-on laboratory conduct, records, viva voce, and external practicals.',
    simpleExplanation:
      'Lab and studio courses assess practical competence alongside theory. Evaluation combines continuous lab work (performing experiments, maintaining lab records, lab participation/projects) with an End-Term Practical Examination and Viva Voce.',
    example:
      'In SOET Handbook 2025-26 (pp. 23–24), Laboratory Evaluation is 50 marks Internal (Conduct 10, Lab Records 10, Lab Participation 10, Lab Project 20) + 50 marks External Practical Exam & Viva Voce, with a mandatory 40% pass requirement in each separately.',
    citations: [
      'School of Engineering & Technology (SOET) Handbook 2025-26, pp. 23–24',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for studio jury, clinical, pharmacy, or programme-specific lab rubrics.',
  },
  {
    id: 'assignments',
    title: '8. Assignments & Academic Integrity',
    summary: 'Continuous assessment submissions, projects, quizzes, and originality rules.',
    simpleExplanation:
      'Assignments are part of Continuous Assessment alongside quizzes, presentations, case studies, and reflective journals. Always submit original work on time through the LMS or as instructed by faculty.',
    example:
      'The SOET Handbook 2025-26 (p. 23) specifies evaluating at least five continuous assessment components and checking submissions with Turnitin / DrillBit software, requiring a similarity index below 10%.',
    citations: [
      'School of Engineering & Technology (SOET) Handbook 2025-26, p. 23',
      'School of Education (SOED) Handbook 2025-26, p. 22–23 (LMS submissions)',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for late-submission penalties and school-specific plagiarism thresholds.',
  },
  {
    id: 'nep-2020',
    title: '9. NEP-2020 Courses (Skill Enhancement & Value Added)',
    summary: 'Skill Enhancement Courses (SEC), Value Added Courses (VAC), electives & 4-year Honours.',
    simpleExplanation:
      'KRMU aligns its curriculum with the National Education Policy (NEP 2020). Alongside core major papers, students take multidisciplinary electives, Skill Enhancement workshops/courses (focused on job-ready technical and communication skills), and Value Added sessions (ethics, life skills, industry readiness). Many UG degrees also offer a 4-year Honours / Honours with Research path.',
    example:
      'In SOET Handbook 2025-26 (pp. 6, 22), skill development workshops, value-added sessions, hackathons, and MOOCs complement core engineering courses; BBA/BCA/B.Com/B.Sc/BA/B.Des programmes offer 4-year Honours or Honours with Research options.',
    citations: [
      'School of Engineering & Technology (SOET) Handbook 2025-26, pp. 6, 22',
      'KRMU Knowledge Base (Section 12: NEP 2020 & Honours with Research)',
      'Student Handbook / Prospectus',
    ],
    checkHandbookReminder:
      'Check the Examination Rules or your school handbook for exact NEP basket rules, minor stream eligibility, and SEC/VAC credit counts.',
  },
];
