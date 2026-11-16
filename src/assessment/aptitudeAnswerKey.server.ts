import {
  INTEREST_FORCED_CHOICE_QUESTIONS,
  PREFERENCE_QUESTIONS,
  SJT_QUESTIONS,
  type InterestDimension,
  type OptionLetter,
  type PreferencePole,
  type WorkStyleTrait,
} from './questions';

/**
 * SERVER-ONLY Assessment Answer Keys & Option Mappings
 * ---------------------------------------------------------------------------
 * NEVER import this file from React components or any module bundled for the
 * browser. Only `server.ts` and unit tests (`scoring.test.ts`) import it.
 */
export interface AptitudeAnswerEntry {
  correctOption: OptionLetter;
  explanation: string;
}

export const APTITUDE_ANSWER_KEY: Record<string, AptitudeAnswerEntry> = {
  // --- Logical Reasoning (3 A, 3 B, 3 C, 3 D) ---
  'apt-log-1': {
    correctOption: 'B',
    explanation:
      'Aarav -> robotics club -> Friday workshop -> lab pass, so Aarav must receive a lab pass.',
  },
  'apt-log-2': {
    correctOption: 'B',
    explanation:
      'The only valid schedule is Mon: P, Tue: Q, Wed: S, Thu: R, Fri: T, placing S on Wednesday.',
  },
  'apt-log-3': {
    correctOption: 'C',
    explanation:
      'Both conditions (zero overdue books AND active registration) must hold simultaneously.',
  },
  'apt-log-4': {
    correctOption: 'C',
    explanation:
      'The unique arrangement left to right is Seat 1: Rohan, Seat 2: Meera, Seat 3: Kabir, Seat 4: Divya.',
  },
  'apt-log-5': {
    correctOption: 'D',
    explanation:
      'Every second-floor encyclopedia is a reference book, and no reference book may be issued for home use.',
  },
  'apt-log-6': {
    correctOption: 'A',
    explanation:
      'Since every student completing first-aid training receives a badge, lacking a badge implies Neha has not completed it.',
  },
  'apt-log-7': {
    correctOption: 'A',
    explanation:
      'Priya chose Psychology (neither Robotics nor Economics), and since Dev did not choose Robotics, Dev chose Economics.',
  },
  'apt-log-8': {
    correctOption: 'D',
    explanation:
      'Team Z scored 62 (>= 60) and solved the bonus puzzle, satisfying the second qualification rule.',
  },
  'apt-log-9': {
    correctOption: 'A',
    explanation:
      'Fixed positions are 1: Physics, 2: Biology, 5: History, 6: Chemistry; since Maths cannot be at 3 next to Biology, it is in Locker 4.',
  },
  'apt-log-10': {
    correctOption: 'C',
    explanation:
      'Every Hostel B-to-Auditorium route passes the Courtyard, and every Courtyard-to-Auditorium walkway has shade trees.',
  },
  'apt-log-11': {
    correctOption: 'B',
    explanation:
      'Pooja is at 1:00 and Farah must sit at 12:00 (neither first nor last), leaving 10:00 for Kiran and 11:00 for Nikhil.',
  },
  'apt-log-12': {
    correctOption: 'D',
    explanation:
      'Only Project Gamma is confirmed to have passed both safety screening and budget verification.',
  },

  // --- Numerical Reasoning (3 A, 3 B, 3 C, 3 D) ---
  'apt-num-1': {
    correctOption: 'B',
    explanation: '35% of 240 = 84 distributed; 240 - 84 - 45 = 111 booklets remain.',
  },
  'apt-num-2': {
    correctOption: 'C',
    explanation: '18/36 = 0.5 h (30 min) + 24/48 = 0.5 h (30 min) = 60 minutes total.',
  },
  'apt-num-3': {
    correctOption: 'C',
    explanation: '0.40 * 75 + 0.60 * 85 = 30 + 51 = 81%.',
  },
  'apt-num-4': {
    correctOption: 'A',
    explanation:
      'Initial shares out of ₹18,000 (9 parts) are ₹8,000 : ₹6,000 : ₹4,000; moving ₹1,000 gives ₹8,000 : ₹7,000 : ₹3,000 = 8 : 7 : 3.',
  },
  'apt-num-5': {
    correctOption: 'D',
    explanation: '360 notebooks divided into bundles of 15 gives 360 / 15 = 24 bundles.',
  },
  'apt-num-6': {
    correctOption: 'A',
    explanation: '8 chairs at ₹1,250 cost ₹10,000 plus ₹4,500 for the table = ₹14,500 total.',
  },
  'apt-num-7': {
    correctOption: 'B',
    explanation: 'With 85% occupied, 15% of 180 seats remain empty: 0.15 * 180 = 27 seats.',
  },
  'apt-num-8': {
    correctOption: 'C',
    explanation: 'At 24 pages in 40 minutes (0.6 pages/min), 42 pages take 42 / 0.6 = 70 minutes.',
  },
  'apt-num-9': {
    correctOption: 'B',
    explanation: 'The increase is ₹12 on a base of ₹80: (12 / 80) * 100% = 15%.',
  },
  'apt-num-10': {
    correctOption: 'D',
    explanation: 'Total after 6 quizzes is 6 * 79 = 474 minus 5 * 76 = 380, leaving 94 on the 6th quiz.',
  },
  'apt-num-11': {
    correctOption: 'A',
    explanation: 'Net inflow is 18 - 6 = 12 litres/minute, so 300 litres take 300 / 12 = 25 minutes.',
  },
  'apt-num-12': {
    correctOption: 'D',
    explanation: 'After a 10% discount ₹50,000 becomes ₹45,000; adding 18% GST gives ₹45,000 * 1.18 = ₹53,100.',
  },

  // --- Verbal Reasoning (3 A, 3 B, 3 C, 3 D) ---
  'apt-ver-1': {
    correctOption: 'B',
    explanation:
      'When readings conflict, a research team replicates (repeats) the experiment to verify conclusions.',
  },
  'apt-ver-2': {
    correctOption: 'C',
    explanation:
      'The passage explicitly states that early cohorts reported stronger teamwork during capstone projects.',
  },
  'apt-ver-3': {
    correctOption: 'B',
    explanation:
      'Option B expresses a clear, non-contradictory cause-and-effect link; the others contradict themselves.',
  },
  'apt-ver-4': {
    correctOption: 'A',
    explanation: '"Concise" means expressing what needs to be said clearly in few words ("brief and clear").',
  },
  'apt-ver-5': {
    correctOption: 'D',
    explanation: 'Keeping fee tables "transparent" prevents confusion during admissions counselling.',
  },
  'apt-ver-6': {
    correctOption: 'C',
    explanation: '"Mandatory" means required by rule, so its opposite is "optional".',
  },
  'apt-ver-7': {
    correctOption: 'A',
    explanation:
      'Option A puts the active subject ("students") directly after the opening modifier so it reads clearly.',
  },
  'apt-ver-8': {
    correctOption: 'D',
    explanation:
      'Logging prior scratches at the desk ensures the borrower is not charged for pre-existing damage.',
  },
  'apt-ver-9': {
    correctOption: 'B',
    explanation:
      'An archivist organises and cares for records just as a curator looks after exhibits and a librarian looks after books.',
  },
  'apt-ver-10': {
    correctOption: 'C',
    explanation:
      'Despite the failure, "constructive" feedback helps "inspire" a stronger second design.',
  },
  'apt-ver-11': {
    correctOption: 'A',
    explanation:
      'The argument assumes higher library visits are caused specifically by teaching database search skills rather than general encouragement.',
  },
  'apt-ver-12': {
    correctOption: 'D',
    explanation:
      'The author contrasts midday tree-shade audits with evening heat stored in concrete after sunset.',
  },

  // --- Pattern & Spatial Reasoning (3 A, 3 B, 3 C, 3 D) ---
  'apt-pat-1': {
    correctOption: 'B',
    explanation: 'Letters advance by +3 (B->E->H->K->N) and numbers advance by +3 (2->5->8->11->14).',
  },
  'apt-pat-2': {
    correctOption: 'B',
    explanation:
      'Top-Right rotated 90° clockwise moves to Bottom-Right; flipped horizontally (left-to-right) moves to Bottom-Left.',
  },
  'apt-pat-3': {
    correctOption: 'B',
    explanation:
      'Rule: third = 2 * (first + second) - 1. Check: 2*(3+7)-1=19; 2*(5+11)-1=31; 2*(4+9)-1=25.',
  },
  'apt-pat-4': {
    correctOption: 'A',
    explanation: 'The terms are consecutive squares (2^2=4, 3^2=9, 4^2=16, 5^2=25, 6^2=36), so next is 7^2 = 49.',
  },
  'apt-pat-5': {
    correctOption: 'C',
    explanation: 'Facing North rotated 90° clockwise faces East; rotating another 180° reverses direction to West.',
  },
  'apt-pat-6': {
    correctOption: 'D',
    explanation: 'Both alphabet positions and numbers decrease by 2 each step (T->R and 20->18), giving R18.',
  },
  'apt-pat-7': {
    correctOption: 'A',
    explanation: 'Differences grow by +2 each step (+4, +6, +8, +10, +12), so 30 + 12 = 42.',
  },
  'apt-pat-8': {
    correctOption: 'C',
    explanation: 'Only the 1 centre cube on each of the 6 outer faces has paint on exactly one face (6 cubes).',
  },
  'apt-pat-9': {
    correctOption: 'D',
    explanation:
      'Flipping vertically moves Diamond to Top-Right; rotating 90° counter-clockwise moves Top-Right to Top-Left, placing Diamond at Top-Left.',
  },
  'apt-pat-10': {
    correctOption: 'A',
    explanation: 'Each output follows 4 * input - 1 (4*2-1=7, 4*4-1=15, 4*6-1=23), so 4*9 - 1 = 35.',
  },
  'apt-pat-11': {
    correctOption: 'C',
    explanation:
      'Steps inside each frame increase by +1 across frames (+3, then +4, then +5), so Frame 3 ends at 17 + 5 = 22.',
  },
  'apt-pat-12': {
    correctOption: 'D',
    explanation: 'The rule alternates x2 and +2 (3->6->8->16->18->36->38), so next is 38 * 2 = 76.',
  },
};

export const SJT_OPTION_MAPPINGS: Record<string, Record<OptionLetter, WorkStyleTrait>> = {
  'sjt-1': { A: 'empathy', B: 'teamwork', C: 'self_control', D: 'initiative' },
  'sjt-2': { A: 'self_control', B: 'empathy', C: 'teamwork', D: 'initiative' },
  'sjt-3': { A: 'self_control', B: 'initiative', C: 'teamwork', D: 'empathy' },
  'sjt-4': { A: 'empathy', B: 'teamwork', C: 'initiative', D: 'self_control' },
  'sjt-5': { A: 'initiative', B: 'teamwork', C: 'empathy', D: 'self_control' },
  'sjt-6': { A: 'self_control', B: 'empathy', C: 'teamwork', D: 'initiative' },
  'sjt-7': { A: 'initiative', B: 'self_control', C: 'teamwork', D: 'empathy' },
  'sjt-8': { A: 'initiative', B: 'teamwork', C: 'self_control', D: 'empathy' },
  'sjt-9': { A: 'empathy', B: 'teamwork', C: 'self_control', D: 'initiative' },
  'sjt-10': { A: 'initiative', B: 'teamwork', C: 'self_control', D: 'empathy' },
  'sjt-11': { A: 'empathy', B: 'self_control', C: 'teamwork', D: 'initiative' },
  'sjt-12': { A: 'self_control', B: 'empathy', C: 'initiative', D: 'teamwork' },
  'sjt-13': { A: 'self_control', B: 'teamwork', C: 'initiative', D: 'empathy' },
  'sjt-14': { A: 'self_control', B: 'teamwork', C: 'initiative', D: 'empathy' },
  'sjt-15': { A: 'self_control', B: 'teamwork', C: 'initiative', D: 'empathy' },
  'sjt-16': { A: 'self_control', B: 'initiative', C: 'teamwork', D: 'empathy' },
  'sjt-17': { A: 'self_control', B: 'empathy', C: 'initiative', D: 'teamwork' },
  'sjt-18': { A: 'empathy', B: 'teamwork', C: 'initiative', D: 'self_control' },
  'sjt-19': { A: 'self_control', B: 'initiative', C: 'teamwork', D: 'empathy' },
  'sjt-20': { A: 'initiative', B: 'empathy', C: 'teamwork', D: 'self_control' },
  'sjt-21': { A: 'empathy', B: 'initiative', C: 'teamwork', D: 'self_control' },
  'sjt-22': { A: 'self_control', B: 'empathy', C: 'teamwork', D: 'initiative' },
  'sjt-23': { A: 'empathy', B: 'initiative', C: 'teamwork', D: 'self_control' },
  'sjt-24': { A: 'initiative', B: 'teamwork', C: 'empathy', D: 'self_control' },
};

export const INTEREST_OPTION_MAPPINGS: Record<string, Record<'A' | 'B', InterestDimension>> = {
  'int-fc-1': { A: 'People', B: 'Data' },
  'int-fc-2': { A: 'People', B: 'Things' },
  'int-fc-3': { A: 'People', B: 'Ideas' },
  'int-fc-4': { A: 'Data', B: 'Things' },
  'int-fc-5': { A: 'Data', B: 'Ideas' },
  'int-fc-6': { A: 'Things', B: 'Ideas' },
  'int-fc-7': { A: 'People', B: 'Ideas' },
  'int-fc-8': { A: 'Data', B: 'Things' },
  'int-fc-9': { A: 'People', B: 'Data' },
  'int-fc-10': { A: 'Things', B: 'Ideas' },
  'int-fc-11': { A: 'Data', B: 'People' },
  'int-fc-12': { A: 'Things', B: 'People' },
  'int-fc-13': { A: 'Ideas', B: 'People' },
  'int-fc-14': { A: 'Things', B: 'Data' },
  'int-fc-15': { A: 'Ideas', B: 'Data' },
  'int-fc-16': { A: 'Ideas', B: 'Things' },
  'int-fc-17': { A: 'People', B: 'Data' },
  'int-fc-18': { A: 'People', B: 'Things' },
  'int-fc-19': { A: 'People', B: 'Ideas' },
  'int-fc-20': { A: 'Data', B: 'Things' },
  'int-fc-21': { A: 'Data', B: 'Ideas' },
  'int-fc-22': { A: 'Things', B: 'Ideas' },
  'int-fc-23': { A: 'Data', B: 'People' },
  'int-fc-24': { A: 'Things', B: 'People' },
  'int-fc-25': { A: 'Ideas', B: 'People' },
  'int-fc-26': { A: 'Things', B: 'Data' },
  'int-fc-27': { A: 'Ideas', B: 'Data' },
  'int-fc-28': { A: 'Ideas', B: 'Things' },
  'int-fc-29': { A: 'People', B: 'Things' },
  'int-fc-30': { A: 'Data', B: 'Ideas' },
};

export const PREFERENCE_OPTION_MAPPINGS: Record<string, Record<'A' | 'B', PreferencePole>> = {
  'pref-1': { A: 'creative', B: 'structured' },
  'pref-2': { A: 'leader', B: 'specialist' },
  'pref-3': { A: 'creative', B: 'structured' },
  'pref-4': { A: 'leader', B: 'specialist' },
  'pref-5': { A: 'creative', B: 'structured' },
  'pref-6': { A: 'leader', B: 'specialist' },
  'pref-7': { A: 'creative', B: 'structured' },
  'pref-8': { A: 'leader', B: 'specialist' },
};

/**
 * Attaches server-only trait/dimension/pole option mappings onto the imported
 * question bank arrays in Node.js server memory so `scoring.ts` runs unchanged
 * while zero mappings ever enter the client bundle.
 */
export function hydrateServerAssessmentOptionMappings(): void {
  for (const item of SJT_QUESTIONS) {
    const map = SJT_OPTION_MAPPINGS[item.id];
    if (!map) continue;
    for (const opt of item.options) {
      opt.style = map[opt.id];
    }
  }

  for (const item of INTEREST_FORCED_CHOICE_QUESTIONS) {
    const map = INTEREST_OPTION_MAPPINGS[item.id];
    if (!map) continue;
    for (const opt of item.options) {
      opt.dimension = map[opt.id];
    }
  }

  for (const item of PREFERENCE_QUESTIONS) {
    const map = PREFERENCE_OPTION_MAPPINGS[item.id];
    if (!map) continue;
    for (const opt of item.options) {
      opt.pole = map[opt.id];
    }
  }
}

hydrateServerAssessmentOptionMappings();
