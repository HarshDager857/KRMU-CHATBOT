/**
 * Verified Deterministic Eligibility Rules for KRMU Programmes
 * ---------------------------------------------------------------------------
 * ONLY programmes with published rules are defined here.
 * Any programme not listed in ELIGIBILITY_RULES has NO published rule and must
 * deterministically return "More information required" and offer escalation.
 */

export type EligibilityConfidence = 'verified' | 'confirm';

export type EligibilitySubject =
  | 'physics'
  | 'chemistry'
  | 'mathematics'
  | 'biology'
  | 'commerce'
  | 'other';

export type Class12Stream = 'pcm' | 'pcb' | 'commerce' | 'arts' | 'other';

export type QualificationLevel =
  | 'class12'
  | 'bachelor'
  | 'btech'
  | 'graduation_maths'
  | 'masters';

export interface EligibilityRule {
  id: string;
  programmeName: string;
  aliases: string[];
  degreeLevel: 'UG' | 'PG' | 'Integrated' | 'PhD';
  qualificationLevel: QualificationLevel;
  requiredSubjects: EligibilitySubject[];
  anyStreamAccepted: boolean;
  minPercentage: number | null;
  minPercentageApprox?: boolean;
  acceptedExams: string[];
  additionalStageNote?: string;
  ruleSummary: string;
  note?: string;
  confidence: EligibilityConfidence;
  sourceUrl: 'https://admissions.krmangalam.edu.in';
  lastVerified: '2026-11-15';
  catalogIds: string[];
}

export const ELIGIBILITY_SOURCE_URL = 'https://admissions.krmangalam.edu.in' as const;
export const ELIGIBILITY_LAST_VERIFIED = '2026-11-15' as const;

export const ELIGIBILITY_RULES: EligibilityRule[] = [
  {
    id: 'btech',
    programmeName: 'B.Tech',
    aliases: [
      'b.tech',
      'btech',
      'b. tech',
      'btech cse',
      'b.tech cse',
      'computer science and engineering',
      'b.tech ai',
      'btech ai',
    ],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: ['physics', 'chemistry', 'mathematics'],
    anyStreamAccepted: false,
    minPercentage: 50,
    acceptedExams: ['JEE Main', 'CUET UG', 'KREE'],
    ruleSummary: 'Class 12 with Physics, Chemistry and Mathematics; minimum 50%',
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['btech-cse', 'btech-aiml', 'btech-spec'],
  },
  {
    id: 'bba',
    programmeName: 'BBA',
    aliases: ['bba', 'bba hons', 'bba honours', 'bachelor of business administration'],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: [],
    anyStreamAccepted: true,
    minPercentage: 50,
    acceptedExams: ['CUET UG', 'KREE'],
    ruleSummary: 'Class 12 in any stream; minimum 50%',
    note: 'Some BBA variants may need Mathematics; please confirm with admissions.',
    confidence: 'confirm',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['bba', 'bba-bia', 'bba-acca'],
  },
  {
    id: 'bca',
    programmeName: 'BCA',
    aliases: ['bca', 'bca hons', 'bca honours', 'bachelor of computer applications'],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: ['mathematics'],
    anyStreamAccepted: false,
    minPercentage: 50,
    acceptedExams: ['CUET UG', 'KREE'],
    ruleSummary: 'Class 12 with Mathematics; minimum 50%',
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['bca'],
  },
  {
    id: 'ba-bba-llb',
    programmeName: 'BA LLB and BBA LLB',
    aliases: [
      'ba llb',
      'ba ll.b',
      'bba llb',
      'bba ll.b',
      'ba llb and bba llb',
      'ba ll.b / bba ll.b',
      'integrated law',
    ],
    degreeLevel: 'Integrated',
    qualificationLevel: 'class12',
    requiredSubjects: [],
    anyStreamAccepted: true,
    minPercentage: 50,
    acceptedExams: ['CLAT', 'CUET UG', 'KREE'],
    ruleSummary: 'Class 12 in any stream; minimum 50%',
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['ba-bba-llb'],
  },
  {
    id: 'barch',
    programmeName: 'B.Arch',
    aliases: ['b.arch', 'barch', 'b. arch', 'bachelor of architecture'],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: ['physics', 'chemistry', 'mathematics'],
    anyStreamAccepted: false,
    minPercentage: 50,
    acceptedExams: ['NATA', 'JEE Main Paper 2', 'KREE'],
    ruleSummary: 'Class 12 with Physics, Chemistry and Mathematics; minimum 50%',
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['barch'],
  },
  {
    id: 'bpt',
    programmeName: 'BPT',
    aliases: ['bpt', 'bachelor of physiotherapy', 'physiotherapy'],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: ['physics', 'chemistry', 'biology'],
    anyStreamAccepted: false,
    minPercentage: 50,
    acceptedExams: [],
    ruleSummary: 'Class 12 with Physics, Chemistry and Biology; minimum 50%',
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['bpt'],
  },
  {
    id: 'bdes',
    programmeName: 'B.Des',
    aliases: ['b.des', 'bdes', 'b. des', 'bachelor of design'],
    degreeLevel: 'UG',
    qualificationLevel: 'class12',
    requiredSubjects: [],
    anyStreamAccepted: true,
    minPercentage: 50,
    acceptedExams: ['UCEED', 'Portfolio', 'KREE'],
    ruleSummary: 'Class 12 pass in any stream; minimum 50%; UCEED, portfolio or KREE',
    confidence: 'confirm',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['bdes'],
  },
  {
    id: 'mba',
    programmeName: 'MBA',
    aliases: ['mba', 'master of business administration'],
    degreeLevel: 'PG',
    qualificationLevel: 'bachelor',
    requiredSubjects: [],
    anyStreamAccepted: true,
    minPercentage: 50,
    acceptedExams: ['CAT', 'MAT', 'XAT', 'CMAT', 'NMAT', 'KREE'],
    additionalStageNote: 'Group discussion and personal interview',
    ruleSummary:
      "Bachelor's degree with minimum 50%; CAT, MAT, XAT, CMAT, NMAT or KREE + group discussion and interview",
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['mba'],
  },
  {
    id: 'mtech',
    programmeName: 'M.Tech',
    aliases: ['m.tech', 'mtech', 'm. tech', 'master of technology'],
    degreeLevel: 'PG',
    qualificationLevel: 'btech',
    requiredSubjects: [],
    anyStreamAccepted: false,
    minPercentage: 55,
    minPercentageApprox: true,
    acceptedExams: ['GATE', 'KREE'],
    ruleSummary: 'B.Tech degree with about 55%; GATE or KREE',
    confidence: 'confirm',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: [],
  },
  {
    id: 'mca',
    programmeName: 'MCA',
    aliases: ['mca', 'mca ai', 'mca ai and ml', 'master of computer applications'],
    degreeLevel: 'PG',
    qualificationLevel: 'graduation_maths',
    requiredSubjects: ['mathematics'],
    anyStreamAccepted: true,
    minPercentage: null,
    acceptedExams: ['CUET PG', 'KREE'],
    ruleSummary: 'Graduation with Mathematics; CUET PG or KREE',
    confidence: 'confirm',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: ['mca', 'mca-aiml'],
  },
  {
    id: 'phd',
    programmeName: 'PhD',
    aliases: ['phd', 'ph.d', 'ph. d', 'doctorate', 'doctoral'],
    degreeLevel: 'PhD',
    qualificationLevel: 'masters',
    requiredSubjects: [],
    anyStreamAccepted: true,
    minPercentage: 55,
    acceptedExams: ['Entrance Test', 'Interview'],
    additionalStageNote: 'University entrance test and interview',
    ruleSummary: "Master's degree with minimum 55%; entrance test and interview",
    confidence: 'verified',
    sourceUrl: ELIGIBILITY_SOURCE_URL,
    lastVerified: ELIGIBILITY_LAST_VERIFIED,
    catalogIds: [],
  },
];

export interface UnruledProgrammeOption {
  id: string;
  programmeName: string;
  aliases: string[];
  degreeLevel: 'UG' | 'PG' | 'Integrated' | 'Diploma';
  duration: string;
  feePerYearDisplay: string;
}

/**
 * Other KRMU programmes that exist in the catalog but have NO published rule
 * in the deterministic ruleset — selecting or asking about these must return
 * "More information required" and offer escalation.
 */
export const UNRULED_PROGRAMMES: UnruledProgrammeOption[] = [
  {
    id: 'bcom-hons',
    programmeName: 'B.Com (Hons)',
    aliases: ['b.com', 'bcom', 'b.com hons', 'bcom hons', 'b.com programme'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYearDisplay: '₹1,54,000 / year',
  },
  {
    id: 'bsc-cs',
    programmeName: 'B.Sc (Hons) Computer Science / Data Science',
    aliases: ['b.sc computer science', 'bsc cs', 'b.sc hons', 'bsc'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYearDisplay: '₹1,46,000 / year',
  },
  {
    id: 'bpharm',
    programmeName: 'B.Pharm',
    aliases: ['b.pharm', 'bpharm', 'b. pharm', 'bachelor of pharmacy'],
    degreeLevel: 'UG',
    duration: '4 years',
    feePerYearDisplay: '₹2,14,000 / year',
  },
  {
    id: 'dpharm',
    programmeName: 'D.Pharm',
    aliases: ['d.pharm', 'dpharm', 'diploma in pharmacy'],
    degreeLevel: 'Diploma',
    duration: '2 years',
    feePerYearDisplay: '₹1,30,000 / year',
  },
  {
    id: 'llb-3yr',
    programmeName: 'LL.B (3-Year Law)',
    aliases: ['3-year llb', 'llb 3 year', 'llb hons 3', 'll.b'],
    degreeLevel: 'UG',
    duration: '3 years',
    feePerYearDisplay: '₹1,75,000 / year',
  },
  {
    id: 'bajmc',
    programmeName: 'BA Journalism & Mass Communication',
    aliases: ['bajmc', 'ba jmc', 'journalism and mass communication', 'mass communication'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: '₹1,76,000 / year',
  },
  {
    id: 'ba-psych',
    programmeName: 'BA (Hons) Psychology',
    aliases: ['ba psychology', 'ba (hons) psychology'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: '₹1,42,000 / year',
  },
  {
    id: 'ba-hons',
    programmeName: 'BA (Hons) English / Economics / Political Science',
    aliases: ['ba hons', 'ba english', 'ba economics', 'ba political science'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYearDisplay: '₹1,30,000 / year',
  },
  {
    id: 'bfa',
    programmeName: 'BFA (Bachelor of Fine Arts)',
    aliases: ['bfa', 'fine arts'],
    degreeLevel: 'UG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: '₹1,32,000 / year',
  },
  {
    id: 'bed',
    programmeName: 'B.Ed / B.El.Ed',
    aliases: ['b.ed', 'bed', 'b.el.ed', 'beled'],
    degreeLevel: 'UG',
    duration: 'B.Ed 2 years / B.El.Ed 4 years',
    feePerYearDisplay: '₹1,35,000 / year',
  },
  {
    id: 'llm',
    programmeName: 'LLM',
    aliases: ['llm', 'll.m', 'master of laws'],
    degreeLevel: 'PG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: 'Confirm with admissions',
  },
  {
    id: 'mpharm',
    programmeName: 'M.Pharm',
    aliases: ['m.pharm', 'mpharm', 'master of pharmacy'],
    degreeLevel: 'PG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: 'Confirm with admissions',
  },
  {
    id: 'msc',
    programmeName: 'M.Sc',
    aliases: ['m.sc', 'msc', 'master of science'],
    degreeLevel: 'PG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: 'Confirm with admissions',
  },
  {
    id: 'ma',
    programmeName: 'MA',
    aliases: ['m.a', 'master of arts'],
    degreeLevel: 'PG',
    duration: 'Confirm with admissions',
    feePerYearDisplay: 'Confirm with admissions',
  },
];

export const ELIGIBILITY_SUBJECT_OPTIONS: Array<{
  id: EligibilitySubject;
  label: string;
}> = [
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'mathematics', label: 'Mathematics' },
  { id: 'biology', label: 'Biology' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'other', label: 'Other' },
];

export const CLASS_12_STREAM_OPTIONS: Array<{
  id: Class12Stream;
  label: string;
}> = [
  { id: 'pcm', label: 'Science (PCM)' },
  { id: 'pcb', label: 'Science (PCB)' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'arts', label: 'Arts / Humanities' },
  { id: 'other', label: 'Other' },
];

export const ENTRANCE_EXAM_OPTIONS: string[] = [
  'JEE Main',
  'JEE Main Paper 2',
  'CUET UG',
  'KREE',
  'CLAT',
  'NATA',
  'UCEED',
  'CAT',
  'MAT',
  'XAT',
  'CMAT',
  'NMAT',
  'GATE',
  'CUET PG',
];

export function getRuleById(id: string): EligibilityRule | undefined {
  return ELIGIBILITY_RULES.find((r) => r.id === id);
}

export function getUnruledById(id: string): UnruledProgrammeOption | undefined {
  return UNRULED_PROGRAMMES.find((p) => p.id === id);
}
