/**
 * Career-Fit Assessment — Public Question Bank Pools (Client-Safe)
 * ---------------------------------------------------------------------------
 * IMPORTANT: Correct answers, one-line explanations, and option mappings
 * (Work-style traits, Interest dimensions, and Work preference poles) are
 * NEVER included in this file. They live strictly on the server in
 * `src/assessment/aptitudeAnswerKey.server.ts`.
 *
 * All items are original and created specifically for university programme
 * guidance at K.R. Mangalam University.
 */

export const ASSESSMENT_TITLE = 'Career-Fit Assessment' as const;

export const ASSESSMENT_PARTS = [
  'Aptitude',
  'Work-style (situational judgement)',
  'Interests',
] as const;

export const ASSESSMENT_GUIDANCE_DISCLAIMER =
  'Guidance tool, not a clinical or official test.' as const;

export const QUICK_INDICATIVE_LABEL =
  'Indicative result based on a short assessment' as const;

export const QUICK_UPGRADE_BANNER =
  'Take the Detailed Assessment for a more reliable recommendation' as const;

export const RECOMMENDED_ASSESSMENT_NOTE =
  'Recommended if you want the best result: Detailed' as const;

export const QUESTION_BANK_DRAFT_STATUS = 'draft: pending counsellor review' as const;
export type QuestionBankStatus = typeof QUESTION_BANK_DRAFT_STATUS;

export const MIN_CATEGORY_QUESTION_THRESHOLD = 8 as const;

export type AptitudeArea = 'logical' | 'numerical' | 'verbal' | 'pattern';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type OptionLetter = 'A' | 'B' | 'C' | 'D';

export interface AptitudeOption {
  id: OptionLetter;
  text: string;
}

export interface AptitudeQuestion {
  id: string;
  area: AptitudeArea;
  category: string;
  difficulty: DifficultyLevel;
  status: QuestionBankStatus;
  timeLimitSeconds: 45;
  prompt: string;
  options: [AptitudeOption, AptitudeOption, AptitudeOption, AptitudeOption];
}

export type WorkStyleTrait = 'teamwork' | 'self_control' | 'empathy' | 'initiative';

export interface SjtOption {
  id: OptionLetter;
  text: string;
  /** Hydrated only on the server by `aptitudeAnswerKey.server.ts`. Undefined in client bundle. */
  style: WorkStyleTrait;
}

export interface SituationalJudgementItem {
  id: string;
  category: string;
  difficulty: DifficultyLevel;
  status: QuestionBankStatus;
  scenario: string;
  options: [SjtOption, SjtOption, SjtOption, SjtOption];
}

export type InterestDimension = 'People' | 'Data' | 'Things' | 'Ideas';

export interface ForcedChoiceOption {
  id: 'A' | 'B';
  text: string;
  /** Hydrated only on the server by `aptitudeAnswerKey.server.ts`. Undefined in client bundle. */
  dimension: InterestDimension;
}

export interface InterestForcedChoiceItem {
  id: string;
  category: string;
  difficulty: DifficultyLevel;
  status: QuestionBankStatus;
  prompt: string;
  options: [ForcedChoiceOption, ForcedChoiceOption];
}

export type PreferencePole = 'creative' | 'structured' | 'leader' | 'specialist';

export interface PreferenceOption {
  id: 'A' | 'B';
  text: string;
  /** Hydrated only on the server by `aptitudeAnswerKey.server.ts`. Undefined in client bundle. */
  pole: PreferencePole;
}

export interface PreferenceQuestionItem {
  id: string;
  category: string;
  difficulty: DifficultyLevel;
  status: QuestionBankStatus;
  dimensionLabel: string;
  prompt: string;
  options: [PreferenceOption, PreferenceOption];
}

type ClientSafeOption<ID extends string> = { id: ID; text: string };
type ClientSafeSjtItem = Omit<SituationalJudgementItem, 'options'> & {
  options: [
    ClientSafeOption<OptionLetter>,
    ClientSafeOption<OptionLetter>,
    ClientSafeOption<OptionLetter>,
    ClientSafeOption<OptionLetter>,
  ];
};
type ClientSafeInterestItem = Omit<InterestForcedChoiceItem, 'options'> & {
  options: [ClientSafeOption<'A' | 'B'>, ClientSafeOption<'A' | 'B'>];
};
type ClientSafePreferenceItem = Omit<PreferenceQuestionItem, 'options'> & {
  options: [ClientSafeOption<'A' | 'B'>, ClientSafeOption<'A' | 'B'>];
};

// ---------------------------------------------------------------------------
// PART 1: Aptitude Pool — 48 Original Timed Questions (45 seconds each)
// Categories: Logical (12), Numerical (12), Verbal (12), Pattern & Spatial (12)
// Difficulties: 19 Easy (~40%), 19 Medium (~40%), 10 Hard (~20%)
// ---------------------------------------------------------------------------

export const APTITUDE_QUESTIONS: AptitudeQuestion[] = [
  // --- Logical Reasoning (12: 5 easy, 5 medium, 2 hard) ---
  {
    id: 'apt-log-1',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'All robotics club members attend the Friday workshop. Every student who attends the Friday workshop receives a lab pass. Aarav is a member of the robotics club. Which statement must be true?',
    options: [
      { id: 'A', text: 'Only robotics club members receive a lab pass.' },
      { id: 'B', text: 'Aarav receives a lab pass.' },
      { id: 'C', text: 'Everyone with a lab pass is in the robotics club.' },
      { id: 'D', text: 'Aarav leads the Friday workshop.' },
    ],
  },
  {
    id: 'apt-log-2',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Five seminars (P, Q, R, S, T) are scheduled Monday to Friday, one per day. R is scheduled immediately before T. P is on Monday. Q is not on Friday, and S is between Q and R. On which day is S scheduled?',
    options: [
      { id: 'A', text: 'Tuesday' },
      { id: 'B', text: 'Wednesday' },
      { id: 'C', text: 'Thursday' },
      { id: 'D', text: 'Friday' },
    ],
  },
  {
    id: 'apt-log-3',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A hostel gate badge opens the library annex only when the student has zero overdue books AND their semester registration is active. Which situation allows the annex door to open?',
    options: [
      { id: 'A', text: 'Registration is active, and one library book is two days overdue.' },
      { id: 'B', text: 'Zero overdue books, and semester registration is still pending.' },
      { id: 'C', text: 'Zero overdue books, and semester registration is active.' },
      { id: 'D', text: 'Two overdue books, and the librarian unlocked the main hall.' },
    ],
  },
  {
    id: 'apt-log-4',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Four project teammates sit in Seats 1 to 4 from left to right. Meera is not at either end. Kabir sits immediately to the left of Divya. Neither Kabir nor Divya sits next to Rohan, and Rohan sits to the left of Meera. Who sits in Seat 4?',
    options: [
      { id: 'A', text: 'Meera' },
      { id: 'B', text: 'Kabir' },
      { id: 'C', text: 'Divya' },
      { id: 'D', text: 'Rohan' },
    ],
  },
  {
    id: 'apt-log-5',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'No reference book may be issued for home use. Every encyclopedia on the second floor is a reference book. Which statement must follow?',
    options: [
      { id: 'A', text: 'All reference books are encyclopedias on the second floor.' },
      { id: 'B', text: 'Some second-floor encyclopedias may be issued for one weekend.' },
      { id: 'C', text: 'Only second-floor shelves contain reference books.' },
      { id: 'D', text: 'No encyclopedia on the second floor may be issued for home use.' },
    ],
  },
  {
    id: 'apt-log-6',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Every student who completes first-aid training receives a campus volunteer badge. Neha does not have a campus volunteer badge. Assuming no exceptions, which statement is definitely true?',
    options: [
      { id: 'A', text: 'Neha has not completed first-aid training.' },
      { id: 'B', text: 'Neha is ineligible for campus clubs.' },
      { id: 'C', text: 'First-aid training is not offered this semester.' },
      { id: 'D', text: 'Only medical students complete first-aid training.' },
    ],
  },
  {
    id: 'apt-log-7',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Three classmates — Dev, Priya, and Tanvi — each chose one different elective: Economics, Robotics, or Psychology. Dev did not choose Robotics. Priya chose neither Robotics nor Economics. Who chose Economics?',
    options: [
      { id: 'A', text: 'Dev' },
      { id: 'B', text: 'Priya' },
      { id: 'C', text: 'Tanvi' },
      { id: 'D', text: 'Cannot be determined' },
    ],
  },
  {
    id: 'apt-log-8',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A coding team qualifies for finals if it scores at least 70 points in Round 1, OR scores at least 60 points in Round 1 and solves the bonus puzzle. Which team qualifies?',
    options: [
      { id: 'A', text: 'Team W: 65 points, bonus puzzle unsolved' },
      { id: 'B', text: 'Team X: 58 points, bonus puzzle solved' },
      { id: 'C', text: 'Team Y: 69 points, bonus puzzle unsolved' },
      { id: 'D', text: 'Team Z: 62 points, bonus puzzle solved' },
    ],
  },
  {
    id: 'apt-log-9',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Six study lockers are numbered 1 to 6 from left to right. Locker 1 stores Physics notes and Locker 6 stores Chemistry notes. Biology is immediately to the right of Physics. History is immediately to the left of Chemistry. Maths is not next to Biology. Where is Maths kept?',
    options: [
      { id: 'A', text: 'Locker 4' },
      { id: 'B', text: 'Locker 3' },
      { id: 'C', text: 'Locker 2' },
      { id: 'D', text: 'Locker 5' },
    ],
  },
  {
    id: 'apt-log-10',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'All students walking from Hostel B to the Auditorium pass the Courtyard. Every walkway connecting the Courtyard to the Auditorium has shade trees. Which conclusion must be true?',
    options: [
      { id: 'A', text: 'The Courtyard is larger than Hostel B.' },
      { id: 'B', text: 'Every walkway on campus has shade trees.' },
      { id: 'C', text: 'A student walking from Hostel B to the Auditorium uses a shaded walkway from the Courtyard to the Auditorium.' },
      { id: 'D', text: 'All students on campus live in Hostel B.' },
    ],
  },
  {
    id: 'apt-log-11',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Four applicants (Kiran, Farah, Nikhil, Pooja) have interview slots at 10:00, 11:00, 12:00, and 1:00. Nikhil goes immediately after Kiran. Farah is neither first (10:00) nor last (1:00). Pooja is scheduled at 1:00. At what time is Kiran’s interview?',
    options: [
      { id: 'A', text: '11:00' },
      { id: 'B', text: '10:00' },
      { id: 'C', text: '12:00' },
      { id: 'D', text: '1:00' },
    ],
  },
  {
    id: 'apt-log-12',
    area: 'logical',
    category: 'Logical Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A campus grant committee approves a proposal only if it passes BOTH safety screening AND budget verification. Project Alpha passed budget verification; Project Beta passed safety screening; Project Gamma passed safety screening and budget verification; Project Delta failed safety screening. Which statement must be true?',
    options: [
      { id: 'A', text: 'Project Alpha is guaranteed approval.' },
      { id: 'B', text: 'Project Beta failed budget verification.' },
      { id: 'C', text: 'Project Delta can be approved if its budget is revised.' },
      { id: 'D', text: 'Project Gamma is the only one guaranteed to have met both approval prerequisites.' },
    ],
  },

  // --- Numerical Reasoning (12: 5 easy, 5 medium, 2 hard) ---
  {
    id: 'apt-num-1',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A student study group prints 240 orientation booklets. Of these, 35% are distributed in the morning and 45 are kept for faculty. How many booklets remain for the afternoon session?',
    options: [
      { id: 'A', text: '108' },
      { id: 'B', text: '111' },
      { id: 'C', text: '121' },
      { id: 'D', text: '156' },
    ],
  },
  {
    id: 'apt-num-2',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A campus shuttle travels 18 km at 36 km/h and then travels the remaining 24 km at 48 km/h. What is the total time taken for the entire 42 km trip?',
    options: [
      { id: 'A', text: '45 minutes' },
      { id: 'B', text: '55 minutes' },
      { id: 'C', text: '60 minutes' },
      { id: 'D', text: '70 minutes' },
    ],
  },
  {
    id: 'apt-num-3',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'In a lab assessment, internal coursework counts for 40% of the grade and the final exam counts for 60%. A student scores 75% in coursework and 85% in the final exam. What is their overall percentage?',
    options: [
      { id: 'A', text: '79%' },
      { id: 'B', text: '80%' },
      { id: 'C', text: '81%' },
      { id: 'D', text: '82%' },
    ],
  },
  {
    id: 'apt-num-4',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A student club splits its ₹18,000 budget across Events, Equipment, and Publicity in the ratio 4 : 3 : 2. Later, ₹1,000 is moved from Publicity to Equipment. What is the new ratio of Events : Equipment : Publicity?',
    options: [
      { id: 'A', text: '8 : 7 : 3' },
      { id: 'B', text: '4 : 4 : 1' },
      { id: 'C', text: '8 : 6 : 4' },
      { id: 'D', text: '7 : 6 : 3' },
    ],
  },
  {
    id: 'apt-num-5',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A college stationery counter packs 360 notebooks equally into bundles of 15 notebooks each. How many bundles does it prepare?',
    options: [
      { id: 'A', text: '18' },
      { id: 'B', text: '20' },
      { id: 'C', text: '22' },
      { id: 'D', text: '24' },
    ],
  },
  {
    id: 'apt-num-6',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A reading room purchases 8 study chairs at ₹1,250 each and one conference table for ₹4,500. What is the total expenditure?',
    options: [
      { id: 'A', text: '₹14,500' },
      { id: 'B', text: '₹13,500' },
      { id: 'C', text: '₹15,000' },
      { id: 'D', text: '₹12,500' },
    ],
  },
  {
    id: 'apt-num-7',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A seminar hall has 180 seats. During an induction talk, 85% of the seats are occupied. How many seats remain empty?',
    options: [
      { id: 'A', text: '15' },
      { id: 'B', text: '27' },
      { id: 'C', text: '30' },
      { id: 'D', text: '153' },
    ],
  },
  {
    id: 'apt-num-8',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Meena reads 24 pages of a textbook in 40 minutes. Reading at the same steady pace, how many minutes will she need to finish 42 pages?',
    options: [
      { id: 'A', text: '60 minutes' },
      { id: 'B', text: '65 minutes' },
      { id: 'C', text: '70 minutes' },
      { id: 'D', text: '75 minutes' },
    ],
  },
  {
    id: 'apt-num-9',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A hostel dining hall updates the price of a lunch platter from ₹80 to ₹92. What is the percentage increase in price?',
    options: [
      { id: 'A', text: '12%' },
      { id: 'B', text: '15%' },
      { id: 'C', text: '18%' },
      { id: 'D', text: '20%' },
    ],
  },
  {
    id: 'apt-num-10',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A student’s average score across 5 lab quizzes is 76. After taking the 6th quiz, their average rises to 79. What did they score on the 6th quiz?',
    options: [
      { id: 'A', text: '82' },
      { id: 'B', text: '88' },
      { id: 'C', text: '91' },
      { id: 'D', text: '94' },
    ],
  },
  {
    id: 'apt-num-11',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'An overhead hostel tank fills at 18 litres per minute through an inlet pipe while a valve releases water at 6 litres per minute. Starting completely empty, how many minutes will it take to collect 300 litres?',
    options: [
      { id: 'A', text: '25 minutes' },
      { id: 'B', text: '20 minutes' },
      { id: 'C', text: '30 minutes' },
      { id: 'D', text: '50 minutes' },
    ],
  },
  {
    id: 'apt-num-12',
    area: 'numerical',
    category: 'Numerical Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A laptop listed at ₹50,000 is sold with a 10% student discount, and then 18% GST is applied to the discounted price. What is the final payable amount?',
    options: [
      { id: 'A', text: '₹50,000' },
      { id: 'B', text: '₹52,500' },
      { id: 'C', text: '₹54,000' },
      { id: 'D', text: '₹53,100' },
    ],
  },

  // --- Verbal Reasoning (12: 5 easy, 4 medium, 3 hard) ---
  {
    id: 'apt-ver-1',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the word that best completes the sentence so it remains clear and precise: "Because the laboratory sensors produced conflicting readings, the research team decided to _____ the experiment before publishing any conclusions."',
    options: [
      { id: 'A', text: 'celebrate' },
      { id: 'B', text: 'replicate' },
      { id: 'C', text: 'discard' },
      { id: 'D', text: 'accelerate' },
    ],
  },
  {
    id: 'apt-ver-2',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Read the passage: "Interdisciplinary minors allow engineering students to study behavioural economics or design thinking without delaying graduation. Early cohorts reported stronger teamwork during capstone projects." Which conclusion is directly supported by the passage?',
    options: [
      { id: 'A', text: 'Every engineering student is required to complete two minors.' },
      { id: 'B', text: 'Taking an interdisciplinary minor automatically increases graduation time.' },
      { id: 'C', text: 'Students in early cohorts found the minors helpful for capstone collaboration.' },
      { id: 'D', text: 'Design thinking is more useful than behavioural economics for all careers.' },
    ],
  },
  {
    id: 'apt-ver-3',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Which sentence expresses a clear cause-and-effect relationship without any internal contradiction?',
    options: [
      {
        id: 'A',
        text: 'Although the syllabus was shortened, students still had to learn fewer topics than before.',
      },
      {
        id: 'B',
        text: 'Since the clinic extended its evening hours, commuters could book check-ups after class.',
      },
      {
        id: 'C',
        text: 'Unless the weather improves tomorrow, the outdoor fair will definitely remain outside.',
      },
      {
        id: 'D',
        text: 'Despite arriving twenty minutes early, she missed the opening remarks because she was punctual.',
      },
    ],
  },
  {
    id: 'apt-ver-4',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the word closest in meaning to "CONCISE" in the phrase "a concise project abstract".',
    options: [
      { id: 'A', text: 'Brief and clear' },
      { id: 'B', text: 'Long and detailed' },
      { id: 'C', text: 'Uncertain and vague' },
      { id: 'D', text: 'Handwritten and casual' },
    ],
  },
  {
    id: 'apt-ver-5',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the word that best completes the sentence: "To avoid confusion during admissions counselling, all fee tables on the portal must be kept _____."',
    options: [
      { id: 'A', text: 'hidden' },
      { id: 'B', text: 'ambiguous' },
      { id: 'C', text: 'redundant' },
      { id: 'D', text: 'transparent' },
    ],
  },
  {
    id: 'apt-ver-6',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the word opposite in meaning to "MANDATORY" in the notice "Attendance at lab safety orientation is mandatory."',
    options: [
      { id: 'A', text: 'Essential' },
      { id: 'B', text: 'Scheduled' },
      { id: 'C', text: 'Optional' },
      { id: 'D', text: 'Official' },
    ],
  },
  {
    id: 'apt-ver-7',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the clearest rewrite of the sentence: "Before submitting the report, all graphs should be labelled by students."',
    options: [
      { id: 'A', text: 'Before submitting the report, students should label all graphs.' },
      { id: 'B', text: 'All graphs submitting the report should be labelled by students.' },
      { id: 'C', text: 'Before the report submits, students should be labelled with graphs.' },
      { id: 'D', text: 'Students should submit all graphs before labelling the report.' },
    ],
  },
  {
    id: 'apt-ver-8',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Read the notice: "Students borrowing laboratory microscopes must inspect the lenses at the issue desk and sign the condition log. Any damage discovered later without a prior note is charged to the borrower." What does the notice imply?',
    options: [
      { id: 'A', text: 'Microscopes may be kept overnight in hostels.' },
      { id: 'B', text: 'Only teaching assistants sign the condition log.' },
      { id: 'C', text: 'Borrowers must pay for new microscopes regardless of condition.' },
      { id: 'D', text: 'Reporting an existing scratch at pickup protects the borrower from being blamed later.' },
    ],
  },
  {
    id: 'apt-ver-9',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Read the pair: "ARCHIVIST : RECORDS :: CURATOR : EXHIBITS". Which pair shares the same relationship?',
    options: [
      { id: 'A', text: 'Driver : Highway' },
      { id: 'B', text: 'Librarian : Books' },
      { id: 'C', text: 'Chef : Hunger' },
      { id: 'D', text: 'Student : Tuition' },
    ],
  },
  {
    id: 'apt-ver-10',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Choose the pair of words that best completes the sentence: "Although the first prototype failed under heavy load, the feedback was _____ enough to _____ a sturdier second design."',
    options: [
      { id: 'A', text: 'vague ... prevent' },
      { id: 'B', text: 'harsh ... abandon' },
      { id: 'C', text: 'constructive ... inspire' },
      { id: 'D', text: 'delayed ... discourage' },
    ],
  },
  {
    id: 'apt-ver-11',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Read the argument: "Universities that introduce peer-mentoring circles often see higher first-year library usage. Therefore, peer mentoring directly teaches database search skills." Which statement points out the main gap in this reasoning?',
    options: [
      { id: 'A', text: 'Mentors might simply encourage campus visits without specifically teaching database searches.' },
      { id: 'B', text: 'Libraries stay open until late evening during exam weeks.' },
      { id: 'C', text: 'Some second-year mentors study different degree programmes.' },
      { id: 'D', text: 'Digital journals are accessible from off-campus internet connections.' },
    ],
  },
  {
    id: 'apt-ver-12',
    area: 'verbal',
    category: 'Verbal Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Read the excerpt: "Urban tree-cover audits measure shade at midday, yet heat stress in apartment blocks peaks after sunset when concrete releases stored warmth." Which takeaway best reflects the author’s point?',
    options: [
      { id: 'A', text: 'Midday tree shade makes apartment cooling unnecessary.' },
      { id: 'B', text: 'Concrete buildings absorb no heat during the afternoon.' },
      { id: 'C', text: 'Street audits should ignore canopy size completely.' },
      { id: 'D', text: 'Evaluating urban heat only at midday overlooks significant evening thermal load.' },
    ],
  },

  // --- Pattern & Spatial Reasoning (12: 4 easy, 5 medium, 3 hard) ---
  {
    id: 'apt-pat-1',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Look at the letter-number sequence: B2, E5, H8, K11, ___. Each step advances the letter and number by a steady rule. What comes next?',
    options: [
      { id: 'A', text: 'M13' },
      { id: 'B', text: 'N14' },
      { id: 'C', text: 'N15' },
      { id: 'D', text: 'O14' },
    ],
  },
  {
    id: 'apt-pat-2',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A square tile has a small dot in its Top-Right corner and a triangle pointing Up. First you rotate the tile 90 degrees clockwise, and then you flip it horizontally (left-to-right). Where is the dot now?',
    options: [
      { id: 'A', text: 'Top-Left' },
      { id: 'B', text: 'Bottom-Left' },
      { id: 'C', text: 'Bottom-Right' },
      { id: 'D', text: 'Top-Right' },
    ],
  },
  {
    id: 'apt-pat-3',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Examine the number pattern across rows: Row 1: [3, 7, 19]; Row 2: [5, 11, 31]; Row 3: [4, 9, ?]. Each row follows the same rule from the first two numbers to the third. What replaces "?"?',
    options: [
      { id: 'A', text: '23' },
      { id: 'B', text: '25' },
      { id: 'C', text: '27' },
      { id: 'D', text: '29' },
    ],
  },
  {
    id: 'apt-pat-4',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Complete the number sequence: 4, 9, 16, 25, 36, ___.',
    options: [
      { id: 'A', text: '49' },
      { id: 'B', text: '45' },
      { id: 'C', text: '48' },
      { id: 'D', text: '52' },
    ],
  },
  {
    id: 'apt-pat-5',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A compass pointer starts facing North. You rotate it 90 degrees clockwise, and then rotate it 180 degrees. Which direction does it face now?',
    options: [
      { id: 'A', text: 'North' },
      { id: 'B', text: 'East' },
      { id: 'C', text: 'West' },
      { id: 'D', text: 'South' },
    ],
  },
  {
    id: 'apt-pat-6',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Follow the reverse sequence: Z26, X24, V22, T20, ___. Which term continues the pattern?',
    options: [
      { id: 'A', text: 'S19' },
      { id: 'B', text: 'Q17' },
      { id: 'C', text: 'R19' },
      { id: 'D', text: 'R18' },
    ],
  },
  {
    id: 'apt-pat-7',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Observe the progression: 2, 6, 12, 20, 30, ___. What is the next number?',
    options: [
      { id: 'A', text: '42' },
      { id: 'B', text: '38' },
      { id: 'C', text: '40' },
      { id: 'D', text: '44' },
    ],
  },
  {
    id: 'apt-pat-8',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A wooden cube painted red on all six outer faces is sliced into 27 equal smaller cubes (3 x 3 x 3). How many of the smaller cubes have paint on EXACTLY one face?',
    options: [
      { id: 'A', text: '1' },
      { id: 'B', text: '4' },
      { id: 'C', text: '6' },
      { id: 'D', text: '12' },
    ],
  },
  {
    id: 'apt-pat-9',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'A square card has symbols in its corners: Star (Top-Left), Circle (Top-Right), Diamond (Bottom-Right), Triangle (Bottom-Left). You flip the card top-to-bottom (vertically), and then rotate it 90 degrees counter-clockwise. Which symbol ends up in the Top-Left corner?',
    options: [
      { id: 'A', text: 'Star' },
      { id: 'B', text: 'Circle' },
      { id: 'C', text: 'Triangle' },
      { id: 'D', text: 'Diamond' },
    ],
  },
  {
    id: 'apt-pat-10',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Examine the input-output pairs: [2 -> 7], [4 -> 15], [6 -> 23], [9 -> ?]. Each pair follows the same rule. What replaces "?"?',
    options: [
      { id: 'A', text: '35' },
      { id: 'B', text: '31' },
      { id: 'C', text: '36' },
      { id: 'D', text: '39' },
    ],
  },
  {
    id: 'apt-pat-11',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Each 4-number frame lists values clockwise from Top-Left: Frame 1 = (5, 8, 11, 14); Frame 2 = (6, 10, 14, 18); Frame 3 = (7, 12, 17, ?). Following the rule across the frames, what replaces "?"?',
    options: [
      { id: 'A', text: '20' },
      { id: 'B', text: '21' },
      { id: 'C', text: '22' },
      { id: 'D', text: '24' },
    ],
  },
  {
    id: 'apt-pat-12',
    area: 'pattern',
    category: 'Pattern & Spatial Reasoning',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    timeLimitSeconds: 45,
    prompt:
      'Identify the next number in the alternating sequence: 3, 6, 8, 16, 18, 36, 38, ___.',
    options: [
      { id: 'A', text: '40' },
      { id: 'B', text: '56' },
      { id: 'C', text: '72' },
      { id: 'D', text: '76' },
    ],
  },
];

// ---------------------------------------------------------------------------
// PART 2: Work-Style (Situational Judgement) Pool — 24 Original Scenarios
// Categories: Team Collaboration (8), Self-Regulation & Pressure (8), Campus Empathy & Initiative (8)
// Option -> work-style trait mappings live strictly on the server.
// ---------------------------------------------------------------------------

export const SJT_QUESTIONS: SituationalJudgementItem[] = [
  // --- Team Collaboration (8) ---
  {
    id: 'sjt-1',
    category: 'Team Collaboration',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Your four-member class team has a presentation in two days, and one teammate has not uploaded their slides yet.',
    options: [
      {
        id: 'A',
        text: 'Message them privately to ask if everything is alright and whether a smaller part would help right now.',
      },
      {
        id: 'B',
        text: 'Draft a quick shared outline and suggest a 15-minute group call so everyone can align the remaining slides.',
      },
      {
        id: 'C',
        text: 'Stay calm, review what is already completed, and adjust the slide flow so you do not panic.',
      },
      {
        id: 'D',
        text: 'Build a placeholder deck covering the key data points immediately so the team is ready regardless.',
      },
    ],
  },
  {
    id: 'sjt-2',
    category: 'Team Collaboration',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'During a workshop discussion, two peers strongly disagree on the approach and their tone starts getting heated.',
    options: [
      {
        id: 'A',
        text: 'Keep your own tone steady and pause for a moment before speaking so the tension does not escalate.',
      },
      {
        id: 'B',
        text: 'Acknowledge why both classmates care about their ideas so neither feels dismissed.',
      },
      {
        id: 'C',
        text: 'Propose listing the pros and risks of each approach on the whiteboard so the group decides together.',
      },
      {
        id: 'D',
        text: 'Suggest running a small 10-minute pilot test of both ideas and picking whichever works better.',
      },
    ],
  },
  {
    id: 'sjt-5',
    category: 'Team Collaboration',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Your student club wants to organise a weekend community event, but nobody has volunteered to coordinate logistics yet.',
    options: [
      {
        id: 'A',
        text: 'Step forward to draft the task timeline, budget sheet, and venue request form to get things moving.',
      },
      {
        id: 'B',
        text: 'Invite members to pick roles that fit their schedules so the workload is shared fairly.',
      },
      {
        id: 'C',
        text: 'Check in with quieter members individually to see what kind of contribution they feel comfortable taking on.',
      },
      {
        id: 'D',
        text: 'List potential risks and backup plans calmly before committing to a tight venue deadline.',
      },
    ],
  },
  {
    id: 'sjt-7',
    category: 'Team Collaboration',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'While preparing for a debate or case competition, your team realises your main assumption relies on outdated numbers.',
    options: [
      {
        id: 'A',
        text: 'Search official sources right away to build a fresh comparison table for the whole team.',
      },
      {
        id: 'B',
        text: 'Stay composed under time pressure and prioritise fixing the core argument before minor formatting.',
      },
      {
        id: 'C',
        text: 'Gather the team for a 10-minute huddle so everyone updates their speaking points together.',
      },
      {
        id: 'D',
        text: 'Thank the teammate who spotted the error openly so they feel valued for speaking up.',
      },
    ],
  },
  {
    id: 'sjt-9',
    category: 'Team Collaboration',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'In a semester group report, one member feels their research findings were trimmed out of the final draft without discussion.',
    options: [
      {
        id: 'A',
        text: 'Listen to their concern first and acknowledge the hours they invested in that research.',
      },
      {
        id: 'B',
        text: 'Set up a quick group review of the edit history so everyone agrees on what stays.',
      },
      {
        id: 'C',
        text: 'Avoid defensive remarks and focus calmly on the grading rubric limits.',
      },
      {
        id: 'D',
        text: 'Create an appendix section immediately so their useful data is preserved cleanly.',
      },
    ],
  },
  {
    id: 'sjt-10',
    category: 'Team Collaboration',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Two teams sharing the same design studio keep misplacing shared drafting tools before afternoon lab sessions.',
    options: [
      {
        id: 'A',
        text: 'Introduce a simple sign-out tray and checklist by the studio door right before the next session.',
      },
      {
        id: 'B',
        text: 'Talk with both student reps to agree on a clean 5-minute handoff routine between batches.',
      },
      {
        id: 'C',
        text: 'Stay patient while looking around the benches rather than blaming the earlier batch.',
      },
      {
        id: 'D',
        text: 'Ask newcomers politely whether they have seen the tools so nobody feels accused.',
      },
    ],
  },
  {
    id: 'sjt-11',
    category: 'Team Collaboration',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Half of your project team lives in the hostel while the other half commutes daily by shuttle, making evening meetings hard.',
    options: [
      {
        id: 'A',
        text: 'Check what travel constraints commuters face so meeting slots do not leave anyone stranded.',
      },
      {
        id: 'B',
        text: 'Keep discussions focused during scheduled midday break slots rather than forcing late calls.',
      },
      {
        id: 'C',
        text: 'Co-create a shared asynchronous checklist so hostel and commuter members update progress seamlessly.',
      },
      {
        id: 'D',
        text: 'Set up a hybrid video link and rotating note-taker template ahead of the first catch-up.',
      },
    ],
  },
  {
    id: 'sjt-12',
    category: 'Team Collaboration',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Just before a campus hackathon demo, a teammate wants to add an untested feature that could break the working build.',
    options: [
      {
        id: 'A',
        text: 'Keep the conversation calm and walk through the remaining demo minutes objectively.',
      },
      {
        id: 'B',
        text: 'Appreciate their enthusiasm for polishing the project before explaining the timing risk.',
      },
      {
        id: 'C',
        text: 'Keep a tagged stable backup branch ready first, and test the extra idea in a separate copy.',
      },
      {
        id: 'D',
        text: 'Ask the whole team to vote on a 10-minute cut-off rule so everyone owns the final build.',
      },
    ],
  },

  // --- Self-Regulation & Pressure (8) ---
  {
    id: 'sjt-3',
    category: 'Self-Regulation & Pressure',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'You receive tough written feedback on an assignment draft that you worked hard on over the weekend.',
    options: [
      {
        id: 'A',
        text: 'Set the paper aside for an hour until frustration passes, then read each comment objectively.',
      },
      {
        id: 'B',
        text: 'Book a quick office-hours slot with the instructor and start revising the weakest section the same day.',
      },
      {
        id: 'C',
        text: 'Ask a classmate in a study circle to swap drafts and review each other’s improvements together.',
      },
      {
        id: 'D',
        text: 'Check whether a friend who got similar feedback feels discouraged and share helpful study notes with them.',
      },
    ],
  },
  {
    id: 'sjt-6',
    category: 'Self-Regulation & Pressure',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Software crashes erase half of a lab worksheet twenty minutes before submission, and your lab partner is visibly stressed.',
    options: [
      {
        id: 'A',
        text: 'Take a deep breath, avoid blaming anyone, and check auto-save or temporary backup folders methodically.',
      },
      {
        id: 'B',
        text: 'Reassure your partner first so they feel supported rather than panicked.',
      },
      {
        id: 'C',
        text: 'Divide the remaining sections between the two of you immediately so you finish twice as fast.',
      },
      {
        id: 'D',
        text: 'Notify the lab instructor proactively with your saved screenshots and ask for a brief grace window while rebuilding.',
      },
    ],
  },
  {
    id: 'sjt-8',
    category: 'Self-Regulation & Pressure',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'An unexpected schedule change shifts two major deadlines into the same week while you are also volunteering at a campus fest.',
    options: [
      {
        id: 'A',
        text: 'Tell the fest coordinator early and help train a backup volunteer to cover your shift smoothly.',
      },
      {
        id: 'B',
        text: 'Coordinate study blocks with classmates so you keep each other accountable without burning out.',
      },
      {
        id: 'C',
        text: 'Map out daily time blocks calmly and avoid checking distracting chats during focused hours.',
      },
      {
        id: 'D',
        text: 'Notice when teammates look overwhelmed and check in so nobody falls behind silently.',
      },
    ],
  },
  {
    id: 'sjt-13',
    category: 'Self-Regulation & Pressure',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Traffic delays your morning commute so you arrive ten minutes after a guest lecture has started.',
    options: [
      {
        id: 'A',
        text: 'Enter quietly through the back row without disturbing nearby listeners and settle in calmly.',
      },
      {
        id: 'B',
        text: 'Whisper thank you and borrow key opening bullet points from a neighbour during the Q&A break.',
      },
      {
        id: 'C',
        text: 'Check after the session if the speaker shares slides and post a summary for other late commuters.',
      },
      {
        id: 'D',
        text: 'Notice another student hesitating at the doorway and wave them to an empty bench next to you.',
      },
    ],
  },
  {
    id: 'sjt-14',
    category: 'Self-Regulation & Pressure',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Two days before end-semester exams, a noisy celebration outside the study block makes concentration difficult.',
    options: [
      {
        id: 'A',
        text: 'Keep calm, pack your notes, and move to an upper-floor quiet reading zone.',
      },
      {
        id: 'B',
        text: 'Ask a study partner to quiz each other aloud in a booked seminar room nearby.',
      },
      {
        id: 'C',
        text: 'Check politely with the floor coordinator whether quiet study rooms can stay open an extra hour.',
      },
      {
        id: 'D',
        text: 'Offer earplugs or share the quiet-room tip with anxious classmates sitting at the same table.',
      },
    ],
  },
  {
    id: 'sjt-15',
    category: 'Self-Regulation & Pressure',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'During a live Q&A after your team’s seminar talk, an audience member asks a pointed question you do not immediately know the answer to.',
    options: [
      {
        id: 'A',
        text: 'Stay poised, avoid guessing numbers, and acknowledge honestly what part needs verification.',
      },
      {
        id: 'B',
        text: 'Glance to your co-presenter to see if their sub-topic covers that detail together.',
      },
      {
        id: 'C',
        text: 'Note down their contact or question clearly and promise to email the verified reference later that day.',
      },
      {
        id: 'D',
        text: 'Thank the questioner warmly for highlighting an angle that makes the study stronger.',
      },
    ],
  },
  {
    id: 'sjt-16',
    category: 'Self-Regulation & Pressure',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'You realise you accidentally submitted the wrong attachment for a graded portal upload an hour before the portal closes.',
    options: [
      {
        id: 'A',
        text: 'Re-check the file name carefully without panicking and review whether re-upload is still open.',
      },
      {
        id: 'B',
        text: 'Upload the corrected PDF immediately and attach a short polite note to the course instructor.',
      },
      {
        id: 'C',
        text: 'Ask a classmate who uploaded cleanly to double-check the exact file-naming format together.',
      },
      {
        id: 'D',
        text: 'Warn your group chat kindly to double-check attachments before clicking submit so nobody repeats the slip.',
      },
    ],
  },
  {
    id: 'sjt-17',
    category: 'Self-Regulation & Pressure',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'You are rejected from the first internship shortlist you hoped for, while several close friends are invited to interviews.',
    options: [
      {
        id: 'A',
        text: 'Give yourself time to process the disappointment calmly instead of rushing into self-doubt.',
      },
      {
        id: 'B',
        text: 'Congratulate your friends sincerely and ask what kind of questions they are preparing for.',
      },
      {
        id: 'C',
        text: 'Update your portfolio with two fresh class projects and apply to the next three openings that week.',
      },
      {
        id: 'D',
        text: 'Form a small mock-interview practice circle with classmates so everyone sharpens their answers together.',
      },
    ],
  },

  // --- Campus Empathy & Initiative (8) ---
  {
    id: 'sjt-4',
    category: 'Campus Empathy & Initiative',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'On your first week on campus, a new student looks lost outside the administrative block holding several printed forms.',
    options: [
      {
        id: 'A',
        text: 'Walk over, ask what office they are looking for, and reassure them that first-week queues are normal.',
      },
      {
        id: 'B',
        text: 'Point them toward the helpdesk and introduce them to two other first-year students heading the same way.',
      },
      {
        id: 'C',
        text: 'Organise a quick campus map checklist note in your student group chat so newcomers avoid getting lost.',
      },
      {
        id: 'D',
        text: 'Verify the room number patiently on the notice board before giving directions so you do not misguide them.',
      },
    ],
  },
  {
    id: 'sjt-18',
    category: 'Campus Empathy & Initiative',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'A classmate who recently moved from another state seems hesitant to speak in seminar discussions because of language confidence.',
    options: [
      {
        id: 'A',
        text: 'Chat warmly after class and let them know their points during small-group work were really insightful.',
      },
      {
        id: 'B',
        text: 'Invite them into your pre-seminar reading pair so you practise explaining one topic together.',
      },
      {
        id: 'C',
        text: 'Start a bilingual glossary sheet for tough technical terms and share it openly with the class.',
      },
      {
        id: 'D',
        text: 'Give them unhurried space to finish sentences during group turns without interrupting.',
      },
    ],
  },
  {
    id: 'sjt-19',
    category: 'Campus Empathy & Initiative',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'You notice an outdated notice outside the science lab listing last semester’s safety contact details.',
    options: [
      {
        id: 'A',
        text: 'Verify with the lab technician before touching any board rather than assuming the replacement number.',
      },
      {
        id: 'B',
        text: 'Report the outdated sheet to the department office and offer to print the updated flyer.',
      },
      {
        id: 'C',
        text: 'Alert your lab group together so everyone saves the verified technician contact.',
      },
      {
        id: 'D',
        text: 'Remember how confusing outdated signs feel to newcomers and flag it politely for first-year lab batches.',
      },
    ],
  },
  {
    id: 'sjt-20',
    category: 'Campus Empathy & Initiative',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Attendance at your department’s career-skills seminar drops steadily after the first two sessions.',
    options: [
      {
        id: 'A',
        text: 'Run a quick 3-question poll asking students what timing or practical skills they actually want next.',
      },
      {
        id: 'B',
        text: 'Ask classmates privately whether clashes with lab hours or transport are keeping them away.',
      },
      {
        id: 'C',
        text: 'Sit with two club coordinators to redesign the next session around shared team exercises.',
      },
      {
        id: 'D',
        text: 'Review the past feedback notes calmly without taking low turnout as a personal failure.',
      },
    ],
  },
  {
    id: 'sjt-21',
    category: 'Campus Empathy & Initiative',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'During a community outreach visit, an elderly resident struggles to read small printed instructions on a health camp form.',
    options: [
      {
        id: 'A',
        text: 'Sit beside them at eye level, listen patiently, and read each section slowly at their pace.',
      },
      {
        id: 'B',
        text: 'Flag the tiny font size to the volunteer lead and sketch a larger-print handout for the afternoon batch.',
      },
      {
        id: 'C',
        text: 'Pair up with a fluent local volunteer so forms and follow-up instructions are checked accurately.',
      },
      {
        id: 'D',
        text: 'Stay unhurried despite the queue behind you so you do not make the resident feel rushed.',
      },
    ],
  },
  {
    id: 'sjt-22',
    category: 'Campus Empathy & Initiative',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'A teammate repeatedly misses early-morning study meetups, and others want to drop them from the project list.',
    options: [
      {
        id: 'A',
        text: 'Pause the group chat before any harsh message is sent so the decision stays fair.',
      },
      {
        id: 'B',
        text: 'Call them kindly one-on-one to find out if a family or transport hurdle is behind the absences.',
      },
      {
        id: 'C',
        text: 'Arrange a quick team check-in to reassign evening tasks they can reliably complete.',
      },
      {
        id: 'D',
        text: 'Propose an updated task tracker with clear due times so accountability stays visible from today onward.',
      },
    ],
  },
  {
    id: 'sjt-23',
    category: 'Campus Empathy & Initiative',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Two first-year students tell you they feel intimidated about using the university’s maker-space equipment for the first time.',
    options: [
      {
        id: 'A',
        text: 'Validate that walking into a machine lab feels daunting at first and share your own first-week mistake.',
      },
      {
        id: 'B',
        text: 'Schedule a 20-minute beginner walkthrough with the lab supervisor and invite other first-years along.',
      },
      {
        id: 'C',
        text: 'Team up on a tiny starter badge project together so nobody has to test machines alone.',
      },
      {
        id: 'D',
        text: 'Walk them patiently through every safety switch step by step without rushing their hands.',
      },
    ],
  },
  {
    id: 'sjt-24',
    category: 'Campus Empathy & Initiative',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    scenario:
      'Your college society has leftover funds in its annual sustainability budget three weeks before the semester closes.',
    options: [
      {
        id: 'A',
        text: 'Draft a clear proposal for reusable water-refill signs and e-waste bins before the budget window shuts.',
      },
      {
        id: 'B',
        text: 'Host an open 20-minute brainstorming circle so hostel residents and commuters propose ideas together.',
      },
      {
        id: 'C',
        text: 'Check which housekeeping or campus support staff need ergonomic equipment most.',
      },
      {
        id: 'D',
        text: 'Double-check finance rules and receipt deadlines methodically so nothing goes unapproved.',
      },
    ],
  },
] satisfies ClientSafeSjtItem[] as unknown as SituationalJudgementItem[];

// ---------------------------------------------------------------------------
// PART 3A: Interest Pool — 30 Forced-Choice Items (People, Data, Things, Ideas)
// Balanced: all 6 unordered dimension pairs appear exactly 5 times (15 each).
// Option -> dimension mappings live strictly on the server.
// ---------------------------------------------------------------------------

export const INTEREST_FORCED_CHOICE_QUESTIONS: InterestForcedChoiceItem[] = [
  {
    id: 'int-fc-1',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which activity sounds more engaging for a weekend campus workshop?',
    options: [
      {
        id: 'A',
        text: 'Mentoring first-year visitors and helping them choose club activities.',
      },
      {
        id: 'B',
        text: 'Analysing campus survey spreadsheets to spot attendance patterns.',
      },
    ],
  },
  {
    id: 'int-fc-2',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which hands-on task would you pick first in a community project?',
    options: [
      {
        id: 'A',
        text: 'Interviewing local residents and coordinating volunteer teams.',
      },
      {
        id: 'B',
        text: 'Assembling solar sensors, lab apparatus, or physical prototypes.',
      },
    ],
  },
  {
    id: 'int-fc-3',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'In an elective seminar, which assignment appeals to you more?',
    options: [
      {
        id: 'A',
        text: 'Facilitating a live focus group and presenting team insights.',
      },
      {
        id: 'B',
        text: 'Developing an original theory, campaign concept, or policy proposal.',
      },
    ],
  },
  {
    id: 'int-fc-4',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'If you join a university research lab, which role fits you better?',
    options: [
      {
        id: 'A',
        text: 'Cleaning datasets, testing statistical models, and tracking accuracy metrics.',
      },
      {
        id: 'B',
        text: 'Calibrating hardware instruments and running physical bench experiments.',
      },
    ],
  },
  {
    id: 'int-fc-5',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'When solving an unfamiliar problem, which approach do you naturally enjoy more?',
    options: [
      {
        id: 'A',
        text: 'Checking financial tables, logs, or numerical benchmarks for hard evidence.',
      },
      {
        id: 'B',
        text: 'Sketching fresh hypotheses and imagining unconventional solutions.',
      },
    ],
  },
  {
    id: 'int-fc-6',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which exhibition booth would you rather spend an afternoon building?',
    options: [
      {
        id: 'A',
        text: 'A working mechanical, pharmacy, or computing hardware demonstration.',
      },
      {
        id: 'B',
        text: 'An interactive storytelling, architecture, or creative strategy showcase.',
      },
    ],
  },
  {
    id: 'int-fc-7',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which club responsibility feels closer to your strengths?',
    options: [
      {
        id: 'A',
        text: 'Counselling peers, resolving member concerns, and welcoming guests.',
      },
      {
        id: 'B',
        text: 'Brainstorming fresh event themes, articles, and creative formats.',
      },
    ],
  },
  {
    id: 'int-fc-8',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'During a summer internship, which daily task would you prefer?',
    options: [
      {
        id: 'A',
        text: 'Building dashboards, forecasting budgets, and auditing performance numbers.',
      },
      {
        id: 'B',
        text: 'Operating studio equipment, CAD models, diagnostic tools, or lab kits.',
      },
    ],
  },
  {
    id: 'int-fc-9',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'If your team needs help on two tasks, which one do you volunteer for?',
    options: [
      {
        id: 'A',
        text: 'Presenting the pitch to judges and handling audience Q&A.',
      },
      {
        id: 'B',
        text: 'Organising the pricing model, timelines, and quantitative evidence.',
      },
    ],
  },
  {
    id: 'int-fc-10',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which kind of achievement feels more satisfying at the end of a semester?',
    options: [
      {
        id: 'A',
        text: 'Shipping a working app, prototype, model, or tested lab formulation.',
      },
      {
        id: 'B',
        text: 'Publishing an original design portfolio, legal brief, or research argument.',
      },
    ],
  },
  {
    id: 'int-fc-11',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'In a college media fest, which role excites you more?',
    options: [
      {
        id: 'A',
        text: 'Charting ticket trends and tracking registration conversion rates.',
      },
      {
        id: 'B',
        text: 'Hosting stage interviews and guiding visiting school teams.',
      },
    ],
  },
  {
    id: 'int-fc-12',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which practical elective activity would you choose first?',
    options: [
      {
        id: 'A',
        text: 'Setting up stage acoustics, cameras, or robotic arms for a live show.',
      },
      {
        id: 'B',
        text: 'Coaching younger participants and leading a school outreach visit.',
      },
    ],
  },
  {
    id: 'int-fc-13',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'When exploring an urban sustainability problem, what draws you in first?',
    options: [
      {
        id: 'A',
        text: 'Writing a fresh urban-policy essay or redesigning public spaces conceptually.',
      },
      {
        id: 'B',
        text: 'Speaking with residents and coordinating neighbourhood feedback sessions.',
      },
    ],
  },
  {
    id: 'int-fc-14',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'At an innovation lab, which station do you spend longer visiting?',
    options: [
      {
        id: 'A',
        text: 'The 3D-printing, electronics soldering, and materials testing benches.',
      },
      {
        id: 'B',
        text: 'The real-time telemetry screen comparing energy and cost efficiency logs.',
      },
    ],
  },
  {
    id: 'int-fc-15',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which library afternoon sounds more enjoyable?',
    options: [
      {
        id: 'A',
        text: 'Comparing historical case verdicts or philosophical debates to form a thesis.',
      },
      {
        id: 'B',
        text: 'Cross-checking census datasets and financial statements for accuracy.',
      },
    ],
  },
  {
    id: 'int-fc-16',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'When creating a campus mobile service, which part grabs your interest?',
    options: [
      {
        id: 'A',
        text: 'Designing the overall product story, user flow, and visual identity.',
      },
      {
        id: 'B',
        text: 'Wiring IoT beacons or building the server hardware and codebase.',
      },
    ],
  },
  {
    id: 'int-fc-17',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which part-time campus role would you apply for first?',
    options: [
      {
        id: 'A',
        text: 'Peer tutor helping classmates understand tricky course topics.',
      },
      {
        id: 'B',
        text: 'Spreadsheet analyst compiling semester feedback reports for faculty.',
      },
    ],
  },
  {
    id: 'int-fc-18',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'If you volunteer at a science exhibition, which duty fits better?',
    options: [
      {
        id: 'A',
        text: 'Managing visitor groups and answering parents’ questions warmly.',
      },
      {
        id: 'B',
        text: 'Maintaining working microscopes, chemistry setups, or 3D models.',
      },
    ],
  },
  {
    id: 'int-fc-19',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which club role sounds closer to what you enjoy?',
    options: [
      {
        id: 'A',
        text: 'Welcoming exchange guests and resolving member team conflicts.',
      },
      {
        id: 'B',
        text: 'Drafting editorial columns, scripts, or novel competition themes.',
      },
    ],
  },
  {
    id: 'int-fc-20',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'In an agricultural or healthcare project, which station interests you?',
    options: [
      {
        id: 'A',
        text: 'Recording soil or patient vitals tables and computing statistical trends.',
      },
      {
        id: 'B',
        text: 'Operating diagnostic kits, soil testers, or compounding apparatus.',
      },
    ],
  },
  {
    id: 'int-fc-21',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Suppose a startup team needs a strategist. Which angle appeals to you more?',
    options: [
      {
        id: 'A',
        text: 'Building unit-economics spreadsheets and verifying break-even targets.',
      },
      {
        id: 'B',
        text: 'Inventing a brand positioning concept and questioning old industry habits.',
      },
    ],
  },
  {
    id: 'int-fc-22',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which capstone project output would make you prouder?',
    options: [
      {
        id: 'A',
        text: 'A physical prosthetic hand, solar dryer, or working diagnostic prototype.',
      },
      {
        id: 'B',
        text: 'An original architectural masterplan, legal reform whitepaper, or documentary script.',
      },
    ],
  },
  {
    id: 'int-fc-23',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which task feels less like work when deadlines are tight?',
    options: [
      {
        id: 'A',
        text: 'Auditing reference numbers and tidying tabular charts.',
      },
      {
        id: 'B',
        text: 'Calling teammates to boost morale and align speaking parts.',
      },
    ],
  },
  {
    id: 'int-fc-24',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'In a community clinic or legal-aid camp, which duty would you volunteer for?',
    options: [
      {
        id: 'A',
        text: 'Organising medical kits, printing equipment, and portable testing gear.',
      },
      {
        id: 'B',
        text: 'Greeting families, taking intake histories, and explaining next steps clearly.',
      },
    ],
  },
  {
    id: 'int-fc-25',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which seminar discussion keeps you thinking after class ends?',
    options: [
      {
        id: 'A',
        text: 'Debating how emerging AI laws or ethics might reshape society.',
      },
      {
        id: 'B',
        text: 'Understanding how teachers, counsellors, or managers motivate diverse groups.',
      },
    ],
  },
  {
    id: 'int-fc-26',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which task in a college placement cell would you pick?',
    options: [
      {
        id: 'A',
        text: 'Maintaining the student skill-inventory portal hardware and digital tools.',
      },
      {
        id: 'B',
        text: 'Tracking recruiter trend spreadsheets across branches and batches.',
      },
    ],
  },
  {
    id: 'int-fc-27',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'When evaluating a new policy or business plan, what convinces you faster?',
    options: [
      {
        id: 'A',
        text: 'A compelling conceptual argument with fresh long-term insights.',
      },
      {
        id: 'B',
        text: 'Verified audit logs, sample sizes, and exact percentage benchmarks.',
      },
    ],
  },
  {
    id: 'int-fc-28',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'If you have a free afternoon in the university workshops, what do you build?',
    options: [
      {
        id: 'A',
        text: 'An illustrated zine, mock courtroom argument, or futuristic design concept.',
      },
      {
        id: 'B',
        text: 'A calibrated weather station, wooden scale model, or automated circuit.',
      },
    ],
  },
  {
    id: 'int-fc-29',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'During an annual fest, which backstage responsibility suits you better?',
    options: [
      {
        id: 'A',
        text: 'Greeting guest speakers and keeping student volunteers coordinated.',
      },
      {
        id: 'B',
        text: 'Managing sound consoles, stage rigging, and lighting instruments.',
      },
    ],
  },
  {
    id: 'int-fc-30',
    category: 'Interest Inventory (People, Data, Things, Ideas)',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    prompt: 'Which research task would you choose for an undergraduate thesis?',
    options: [
      {
        id: 'A',
        text: 'Running statistical regressions on public economic indicators.',
      },
      {
        id: 'B',
        text: 'Developing an original literary, legal, or architectural theory.',
      },
    ],
  },
] satisfies ClientSafeInterestItem[] as unknown as InterestForcedChoiceItem[];

// ---------------------------------------------------------------------------
// PART 3B: Work Preference Pool — 8 Items (4 Creative vs Structured, 4 Leader vs Specialist)
// Grouped under 'Work Preferences' category (>= 8 threshold).
// Pole mappings live strictly on the server.
// ---------------------------------------------------------------------------

export const PREFERENCE_QUESTIONS: PreferenceQuestionItem[] = [
  {
    id: 'pref-1',
    category: 'Work Preferences',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Creative vs Structured',
    prompt: 'When starting a major semester project, which environment brings out your best work?',
    options: [
      {
        id: 'A',
        text: 'An open-ended brief where I can invent the format, style, and concept from scratch.',
      },
      {
        id: 'B',
        text: 'A clearly defined rubric with step-by-step milestones, formulas, or standards.',
      },
    ],
  },
  {
    id: 'pref-2',
    category: 'Work Preferences',
    difficulty: 'easy',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Leader vs Specialist',
    prompt: 'Five years after graduation, which role appeals to you more?',
    options: [
      {
        id: 'A',
        text: 'Leading teams, coordinating clients or stakeholders, and steering big decisions.',
      },
      {
        id: 'B',
        text: 'Serving as a deep subject-matter specialist known for technical or domain craft.',
      },
    ],
  },
  {
    id: 'pref-3',
    category: 'Work Preferences',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Creative vs Structured',
    prompt: 'When learning a new software tool or subject, how do you prefer to start?',
    options: [
      {
        id: 'A',
        text: 'Experimenting freely with unconventional layouts or fresh combinations.',
      },
      {
        id: 'B',
        text: 'Following a documented syllabus, checklist, and verified practice exercises.',
      },
    ],
  },
  {
    id: 'pref-4',
    category: 'Work Preferences',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Leader vs Specialist',
    prompt: 'Inside a student club or project group, which contribution feels most natural to you?',
    options: [
      {
        id: 'A',
        text: 'Organising timelines, assigning roles, and keeping the group aligned.',
      },
      {
        id: 'B',
        text: 'Diving deeply into the hardest technical or analytical task until it is spotless.',
      },
    ],
  },
  {
    id: 'pref-5',
    category: 'Work Preferences',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Creative vs Structured',
    prompt: 'Which type of assignment gives you more confidence before submission?',
    options: [
      {
        id: 'A',
        text: 'Creating an original campaign, design, or narrative with few fixed rules.',
      },
      {
        id: 'B',
        text: 'Solving structured problems where accuracy and method can be verified step by step.',
      },
    ],
  },
  {
    id: 'pref-6',
    category: 'Work Preferences',
    difficulty: 'medium',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Leader vs Specialist',
    prompt: 'If a university project hits an unexpected obstacle, how would you rather help?',
    options: [
      {
        id: 'A',
        text: 'Gather the stakeholders, settle priorities, and steer the team’s plan.',
      },
      {
        id: 'B',
        text: 'Focus quietly on diagnosing and fixing the core technical or domain bottleneck.',
      },
    ],
  },
  {
    id: 'pref-7',
    category: 'Work Preferences',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Creative vs Structured',
    prompt: 'Which career environment sounds more motivating over a full week?',
    options: [
      {
        id: 'A',
        text: 'Constant variety, brainstorming studios, and changing creative briefs.',
      },
      {
        id: 'B',
        text: 'Clear operating standards, predictable workflows, and systematic quality checks.',
      },
    ],
  },
  {
    id: 'pref-8',
    category: 'Work Preferences',
    difficulty: 'hard',
    status: QUESTION_BANK_DRAFT_STATUS,
    dimensionLabel: 'Leader vs Specialist',
    prompt: 'Which recognition at a convocation or workplace would mean more to you?',
    options: [
      {
        id: 'A',
        text: 'Being trusted to lead a cross-functional initiative or direct an organisation.',
      },
      {
        id: 'B',
        text: 'Being consulted as the go-to expert for complex domain accuracy or craftsmanship.',
      },
    ],
  },
] satisfies ClientSafePreferenceItem[] as unknown as PreferenceQuestionItem[];

// ---------------------------------------------------------------------------
// Client-Safe Question Bank Summary (For Staff-Only Question Bank Screen)
// Exposes counts, pools, categories, difficulties, statuses — NEVER answers/mappings.
// ---------------------------------------------------------------------------

export interface QuestionBankCategorySummary {
  pool: string;
  category: string;
  count: number;
  belowMinimum: boolean;
  difficulties: Record<DifficultyLevel, number>;
  statuses: Record<string, number>;
}

export interface QuestionBankPoolSummary {
  pool: string;
  totalCount: number;
  categories: QuestionBankCategorySummary[];
}

export interface QuestionBankItemMetadata {
  id: string;
  pool: string;
  category: string;
  difficulty: DifficultyLevel;
  status: QuestionBankStatus;
  previewText: string;
}

export interface QuestionBankSummary {
  totalQuestions: number;
  minCategoryThreshold: number;
  lowCategories: QuestionBankCategorySummary[];
  pools: QuestionBankPoolSummary[];
  items: QuestionBankItemMetadata[];
}

function buildCategoryEntries(
  pool: string,
  items: ReadonlyArray<{
    id: string;
    category: string;
    difficulty: DifficultyLevel;
    status: QuestionBankStatus;
  }>,
): QuestionBankCategorySummary[] {
  const byCategory = new Map<string, QuestionBankCategorySummary>();
  for (const item of items) {
    let entry = byCategory.get(item.category);
    if (!entry) {
      entry = {
        pool,
        category: item.category,
        count: 0,
        belowMinimum: false,
        difficulties: { easy: 0, medium: 0, hard: 0 },
        statuses: {},
      };
      byCategory.set(item.category, entry);
    }
    entry.count += 1;
    entry.difficulties[item.difficulty] += 1;
    entry.statuses[item.status] = (entry.statuses[item.status] || 0) + 1;
  }

  return Array.from(byCategory.values()).map((entry) => ({
    ...entry,
    belowMinimum: entry.count < MIN_CATEGORY_QUESTION_THRESHOLD,
  }));
}

export function getQuestionBankSummary(): QuestionBankSummary {
  const aptitudeCategories = buildCategoryEntries('Aptitude Pool', APTITUDE_QUESTIONS);
  const sjtCategories = buildCategoryEntries(
    'Work-style (Situational Judgement) Pool',
    SJT_QUESTIONS,
  );
  const interestCategories = buildCategoryEntries('Interest Pool', [
    ...INTEREST_FORCED_CHOICE_QUESTIONS,
    ...PREFERENCE_QUESTIONS,
  ]);

  const pools: QuestionBankPoolSummary[] = [
    {
      pool: 'Aptitude Pool',
      totalCount: APTITUDE_QUESTIONS.length,
      categories: aptitudeCategories,
    },
    {
      pool: 'Work-style (Situational Judgement) Pool',
      totalCount: SJT_QUESTIONS.length,
      categories: sjtCategories,
    },
    {
      pool: 'Interest Pool',
      totalCount: INTEREST_FORCED_CHOICE_QUESTIONS.length + PREFERENCE_QUESTIONS.length,
      categories: interestCategories,
    },
  ];

  const allCategories = pools.flatMap((p) => p.categories);
  const lowCategories = allCategories.filter((c) => c.belowMinimum);

  const items: QuestionBankItemMetadata[] = [
    ...APTITUDE_QUESTIONS.map((q) => ({
      id: q.id,
      pool: 'Aptitude Pool',
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      previewText: q.prompt,
    })),
    ...SJT_QUESTIONS.map((q) => ({
      id: q.id,
      pool: 'Work-style (Situational Judgement) Pool',
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      previewText: q.scenario,
    })),
    ...INTEREST_FORCED_CHOICE_QUESTIONS.map((q) => ({
      id: q.id,
      pool: 'Interest Pool',
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      previewText: q.prompt,
    })),
    ...PREFERENCE_QUESTIONS.map((q) => ({
      id: q.id,
      pool: 'Interest Pool',
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      previewText: q.prompt,
    })),
  ];

  return {
    totalQuestions: items.length,
    minCategoryThreshold: MIN_CATEGORY_QUESTION_THRESHOLD,
    lowCategories,
    pools,
    items,
  };
}
