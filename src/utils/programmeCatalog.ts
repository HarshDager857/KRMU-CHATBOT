import {
  DEGREE_LEVELS,
  KRMU_SCHOOLS,
  PROGRAMME_OPTIONS,
  type DegreeLevel,
  type KrmuSchool,
} from '../config/helpdeskConfig';
import {
  MATCHMAKER_META_BY_SPEC,
  type ProgrammeInterestTags,
} from '../data/matchmakerTags';

/**
 * Structured Programme & Fee Catalog grounded strictly in /knowledge.js and /knowledge_extra.js
 * and synchronized with PROGRAMME_OPTIONS in helpdeskConfig.ts as the single source of truth.
 * Zero invented figures: missing/unconfirmed fields always show "Confirm with admissions".
 */

export type StreamOption = 'pcm' | 'pcb' | 'commerce' | 'arts' | 'graduate';
export type InterestArea =
  | 'tech'
  | 'business'
  | 'law'
  | 'design'
  | 'health'
  | 'education';
export type BudgetTier = 'under_150' | '150_to_220' | '220_to_300' | 'above_300';

export interface ProgrammeCatalogItem {
  id: string;
  area?: string;
  school: KrmuSchool;
  degreeLevel: DegreeLevel;
  name: string;
  aliases: string[];
  streams: StreamOption[];
  interest: InterestArea;
  duration: string;
  durationYears: number;
  feePerYear: number;
  feePerYearDisplay: string;
  approxTotalDisplay: string;
  eligibility: string;
}

export const PROGRAMME_CATALOG: ProgrammeCatalogItem[] = [
  {
    id: 'btech-cse',
    area: 'B.Tech',
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    name: 'B.Tech Computer Science and Engineering',
    aliases: ['b.tech cse', 'btech cse', 'computer science and engineering', 'b.tech'],
    streams: ['pcm'],
    interest: 'tech',
    duration: '4 years',
    durationYears: 4,
    feePerYear: 250000,
    feePerYearDisplay: '₹2,50,000 / year',
    approxTotalDisplay: '~₹10,00,000',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  {
    id: 'btech-aiml',
    area: 'B.Tech',
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    name: 'B.Tech AI and Machine Learning',
    aliases: ['ai and ml', 'ai & ml', 'ai and machine learning', 'artificial intelligence'],
    streams: ['pcm'],
    interest: 'tech',
    duration: '4 years',
    durationYears: 4,
    feePerYear: 290000,
    feePerYearDisplay: '₹2,90,000 / year',
    approxTotalDisplay: '~₹11,60,000',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  {
    id: 'btech-spec',
    area: 'B.Tech',
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    name: 'B.Tech (Cyber Security / Data Science / Full Stack / UX/UI / Robotics & AI)',
    aliases: ['cyber security', 'data science', 'full stack', 'robotics and ai', 'ux/ui'],
    streams: ['pcm'],
    interest: 'tech',
    duration: '4 years',
    durationYears: 4,
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    approxTotalDisplay: '~₹10,80,000',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  {
    id: 'bca',
    area: 'BCA',
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    name: 'BCA (with AI & Data Science / Cyber Security options)',
    aliases: ['bca'],
    streams: ['pcm', 'commerce', 'arts'],
    interest: 'tech',
    duration: '3 years (4-year Honours option)',
    durationYears: 3,
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    approxTotalDisplay: '~₹5,40,000',
    eligibility: 'Class 12 with Mathematics (min 50%) + CUET UG or KREE score.',
  },
  {
    id: 'bsc-cs',
    area: 'Science',
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    name: 'B.Sc (Hons) Computer Science / Cyber Security / Data Science',
    aliases: ['b.sc (hons) computer science', 'bsc computer science'],
    streams: ['pcm'],
    interest: 'tech',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 3,
    feePerYear: 146000,
    feePerYearDisplay: '₹1,46,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'mca',
    area: 'MCA / M.Tech',
    school: 'Engineering and Technology',
    degreeLevel: 'PG',
    name: 'MCA',
    aliases: ['mca'],
    streams: ['graduate'],
    interest: 'tech',
    duration: '2 years',
    durationYears: 2,
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    approxTotalDisplay: '~₹2,60,000',
    eligibility: 'Graduation with Mathematics + CUET PG or KREE score (confirm with admissions).',
  },
  {
    id: 'mca-aiml',
    area: 'MCA / M.Tech',
    school: 'Engineering and Technology',
    degreeLevel: 'PG',
    name: 'MCA (AI and ML)',
    aliases: ['mca (ai and ml)', 'mca ai'],
    streams: ['graduate'],
    interest: 'tech',
    duration: '2 years',
    durationYears: 2,
    feePerYear: 165000,
    feePerYearDisplay: '₹1,65,000 / year',
    approxTotalDisplay: '~₹3,30,000',
    eligibility: 'Graduation with Mathematics + CUET PG or KREE score (confirm with admissions).',
  },
  {
    id: 'bba',
    area: 'BBA',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'BBA (HR / Marketing / Finance / International Business / Travel & Tourism)',
    aliases: ['bba in hr', 'bba hr', 'bba marketing', 'bba finance', 'bba'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'business',
    duration: '3 years (4-year Honours option)',
    durationYears: 3,
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 / year',
    approxTotalDisplay: '~₹6,00,000',
    eligibility: 'Class 12 pass in any stream (min 50%) + CUET UG or KREE score.',
  },
  {
    id: 'bba-bia',
    area: 'BBA',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'BBA (Business Intelligence and Analytics with EY)',
    aliases: ['business intelligence and analytics', 'business analytics', 'ey'],
    streams: ['pcm', 'commerce', 'arts'],
    interest: 'business',
    duration: '3 years (4-year Honours option)',
    durationYears: 3,
    feePerYear: 230000,
    feePerYearDisplay: '₹2,30,000 / year',
    approxTotalDisplay: '~₹6,90,000',
    eligibility: 'Class 12 pass (min 50%); some variants may need Maths (confirm with admissions).',
  },
  {
    id: 'bba-acca',
    area: 'BBA',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'BBA (ACCA / Digital Marketing / Logistics / Entrepreneurship)',
    aliases: ['bba acca', 'digital marketing', 'logistics and supply chain', 'entrepreneurship'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'business',
    duration: '3 years (4-year Honours option)',
    durationYears: 3,
    feePerYear: 225000,
    feePerYearDisplay: '₹2,25,000 / year',
    approxTotalDisplay: '~₹6,75,000',
    eligibility: 'Class 12 pass in any stream (min 50%) + CUET UG or KREE score.',
  },
  {
    id: 'bcom-hons',
    area: 'B.Com',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'B.Com (Hons)',
    aliases: ['b.com (hons)', 'b.com hons', 'bcom hons'],
    streams: ['commerce', 'pcm', 'arts'],
    interest: 'business',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 3,
    feePerYear: 154000,
    feePerYearDisplay: '₹1,54,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bcom-acca',
    area: 'B.Com',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'B.Com (Hons) International Accounting & Finance (ACCA)',
    aliases: ['b.com acca', 'international accounting and finance'],
    streams: ['commerce', 'pcm', 'arts'],
    interest: 'business',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 3,
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bcom-prog',
    area: 'B.Com',
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    name: 'B.Com Programme',
    aliases: ['b.com programme', 'bcom programme'],
    streams: ['commerce', 'arts', 'pcm'],
    interest: 'business',
    duration: 'Confirm with admissions',
    durationYears: 3,
    feePerYear: 135000,
    feePerYearDisplay: '₹1,35,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'mba',
    area: 'MBA',
    school: 'Management and Commerce',
    degreeLevel: 'PG',
    name: 'MBA (with IBM academic support)',
    aliases: ['mba'],
    streams: ['graduate'],
    interest: 'business',
    duration: '2 years',
    durationYears: 2,
    feePerYear: 330000,
    feePerYearDisplay: '₹3,30,000 / year',
    approxTotalDisplay: '~₹6,60,000',
    eligibility: "Bachelor's degree (min 50%) + CAT/MAT/XAT/CMAT/NMAT/KREE + GD & PI.",
  },
  {
    id: 'ba-bba-llb',
    area: 'Law',
    school: 'Law',
    degreeLevel: 'Integrated',
    name: 'BA LL.B / BBA LL.B (Integrated Law)',
    aliases: ['ba llb', 'ba ll.b', 'bba llb', 'bba ll.b', 'integrated law'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'law',
    duration: '5 years',
    durationYears: 5,
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 / year',
    approxTotalDisplay: '~₹10,00,000',
    eligibility: 'Class 12 pass in any stream (min 50%) + CLAT, CUET UG, or KREE score.',
  },
  {
    id: 'llb',
    area: 'Law',
    school: 'Law',
    degreeLevel: 'UG',
    name: 'LL.B (3-Year Law)',
    aliases: ['llb (3 years)', 'llb 3 year', '3-year llb'],
    streams: ['graduate'],
    interest: 'law',
    duration: '3 years',
    durationYears: 3,
    feePerYear: 175000,
    feePerYearDisplay: '₹1,75,000 / year',
    approxTotalDisplay: '~₹5,25,000',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'barch',
    area: 'Design & Architecture',
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    name: 'B.Arch (Architecture)',
    aliases: ['b.arch', 'barch', 'architecture'],
    streams: ['pcm'],
    interest: 'design',
    duration: '5 years',
    durationYears: 5,
    feePerYear: 210000,
    feePerYearDisplay: '₹2,10,000 / year',
    approxTotalDisplay: '~₹10,50,000',
    eligibility: 'Class 12 with PCM (min 50%) + valid NATA or JEE Main Paper 2 score.',
  },
  {
    id: 'bdes',
    area: 'Design & Architecture',
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    name: 'B.Des (Fashion / Interior / Game Design / UX-UI)',
    aliases: ['b.des', 'bdes'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'design',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 4,
    feePerYear: 230000,
    feePerYearDisplay: '₹2,30,000 – ₹2,60,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Class 12 pass (min 50%) + UCEED, portfolio or KREE (confirm with admissions).',
  },
  {
    id: 'bajmc',
    area: 'Arts, Media & Education',
    school: 'Journalism and Mass Communication',
    degreeLevel: 'UG',
    name: 'BA Journalism and Mass Communication',
    aliases: ['journalism and mass communication', 'bajmc', 'ba jmc'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'design',
    duration: 'Confirm with admissions',
    durationYears: 3,
    feePerYear: 176000,
    feePerYearDisplay: '₹1,76,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bfa',
    area: 'Design & Architecture',
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    name: 'BFA (Bachelor of Fine Arts)',
    aliases: ['bfa', 'fine arts'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'design',
    duration: 'Confirm with admissions',
    durationYears: 4,
    feePerYear: 132000,
    feePerYearDisplay: '₹1,32,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bpharm',
    area: 'Pharmacy & Health',
    school: 'Medical and Allied Sciences',
    degreeLevel: 'UG',
    name: 'B.Pharm',
    aliases: ['b.pharm', 'bpharm'],
    streams: ['pcm', 'pcb'],
    interest: 'health',
    duration: '4 years',
    durationYears: 4,
    feePerYear: 214000,
    feePerYearDisplay: '₹2,14,000 / year',
    approxTotalDisplay: '~₹8,56,000',
    eligibility: 'As per regulating council (PCI) norms (confirm exact criteria with admissions).',
  },
  {
    id: 'dpharm',
    area: 'Pharmacy & Health',
    school: 'Medical and Allied Sciences',
    degreeLevel: 'Diploma',
    name: 'D.Pharm',
    aliases: ['d.pharm', 'dpharm'],
    streams: ['pcm', 'pcb'],
    interest: 'health',
    duration: '2 years',
    durationYears: 2,
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    approxTotalDisplay: '~₹2,60,000',
    eligibility: 'As per regulating council (PCI) norms (confirm exact criteria with admissions).',
  },
  {
    id: 'bpt',
    area: 'Pharmacy & Health',
    school: 'Medical and Allied Sciences',
    degreeLevel: 'UG',
    name: 'BPT (Physiotherapy)',
    aliases: ['bpt', 'physiotherapy'],
    streams: ['pcb'],
    interest: 'health',
    duration: 'Confirm with admissions',
    durationYears: 4,
    feePerYear: 195000,
    feePerYearDisplay: '₹1,95,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Class 12 with Physics, Chemistry and Biology (min 50%).',
  },
  {
    id: 'bsc-forensic',
    area: 'Science',
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    name: 'B.Sc (Hons) Forensic Science',
    aliases: ['forensic science'],
    streams: ['pcm', 'pcb'],
    interest: 'health',
    duration: 'Confirm with admissions',
    durationYears: 3,
    feePerYear: 142000,
    feePerYearDisplay: '₹1,42,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bsc-pcm',
    area: 'Science',
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    name: 'B.Sc (Hons) Physics / Chemistry / Maths',
    aliases: ['b.sc (hons) physics', 'chemistry or maths'],
    streams: ['pcm', 'pcb'],
    interest: 'tech',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 3,
    feePerYear: 98000,
    feePerYearDisplay: '₹98,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bsc-finance',
    area: 'Science',
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    name: 'B.Sc (Hons) Finance',
    aliases: ['b.sc (hons) finance'],
    streams: ['commerce', 'pcm', 'arts'],
    interest: 'business',
    duration: 'Confirm with admissions',
    durationYears: 3,
    feePerYear: 240000,
    feePerYearDisplay: '₹2,40,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bsc-agri',
    area: 'Science',
    school: 'Agriculture',
    degreeLevel: 'UG',
    name: 'B.Sc (Hons) Agriculture',
    aliases: ['b.sc (hons) agriculture', 'agriculture'],
    streams: ['pcm', 'pcb'],
    interest: 'health',
    duration: 'Confirm with admissions',
    durationYears: 4,
    feePerYear: 154000,
    feePerYearDisplay: '₹1,54,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'ba-psych',
    area: 'Arts, Media & Education',
    school: 'Humanities',
    degreeLevel: 'UG',
    name: 'BA (Hons) Psychology',
    aliases: ['ba (hons) psychology', 'ba psychology'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'health',
    duration: 'Confirm with admissions',
    durationYears: 3,
    feePerYear: 142000,
    feePerYearDisplay: '₹1,42,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'ba-hons',
    area: 'Arts, Media & Education',
    school: 'Humanities',
    degreeLevel: 'UG',
    name: 'BA (Hons) English / Economics / Political Science',
    aliases: ['ba (hons) english', 'economics or political science'],
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    interest: 'education',
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    durationYears: 3,
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bsc-clin-psych',
    area: 'Science',
    school: 'Humanities',
    degreeLevel: 'UG',
    name: 'B.Sc Clinical Psychology (Hons)',
    aliases: ['clinical psychology'],
    streams: ['pcb', 'pcm', 'arts'],
    interest: 'health',
    duration: 'Confirm with admissions',
    durationYears: 4,
    feePerYear: 340000,
    feePerYearDisplay: '₹3,40,000 / year',
    approxTotalDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  {
    id: 'bed',
    area: 'Arts, Media & Education',
    school: 'Education',
    degreeLevel: 'UG',
    name: 'B.Ed / B.El.Ed (Teacher Education)',
    aliases: ['b.ed', 'b.el.ed', 'teacher education'],
    streams: ['graduate', 'arts', 'commerce', 'pcm', 'pcb'],
    interest: 'education',
    duration: 'B.Ed 2 years / B.El.Ed 4 years',
    durationYears: 2,
    feePerYear: 135000,
    feePerYearDisplay: '₹1,35,000 / year',
    approxTotalDisplay: 'B.Ed ~₹2,70,000 / B.El.Ed ~₹5,40,000',
    eligibility: 'B.Ed: As per NCTE norms (confirm with admissions). B.El.Ed: Confirm with admissions.',
  },
];

interface SpecialisationDetail {
  school?: KrmuSchool;
  degreeLevel: DegreeLevel;
  programmeName: string;
  streams: StreamOption[];
  duration: string;
  feePerYear: number | null;
  feePerYearDisplay: string;
  eligibility: string;
}

const SPECIALISATION_METADATA: Record<string, SpecialisationDetail> = {
  // B.Tech (Engineering and Technology)
  'CSE': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 250000,
    feePerYearDisplay: '₹2,50,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (AI & ML)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 290000,
    feePerYearDisplay: '₹2,90,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (Data Science)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (Cyber Security)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (Full Stack Development)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (UX/UI)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'CSE (Robotics & AI)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm'],
    duration: '4 years',
    feePerYear: 270000,
    feePerYearDisplay: '₹2,70,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid JEE Main, CUET UG, or KREE score.',
  },
  'Lateral Entry B.Tech': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'B.Tech',
    streams: ['pcm', 'graduate'],
    duration: '3 years',
    feePerYear: 250000,
    feePerYearDisplay:
      '₹2,50,000 – ₹2,90,000 / year (same annual fee by specialisation; confirm with admissions)',
    eligibility: 'Diploma holders in relevant branch (confirm current availability with admissions).',
  },
  // BBA (Management and Commerce)
  'BBA (General: HR, Marketing, Finance, International Business, Travel & Tourism)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%) + CUET UG or KREE score.',
  },
  'BBA Business Intelligence & Analytics (with EY)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 230000,
    feePerYearDisplay: '₹2,30,000 / year',
    eligibility: 'Class 12 pass (min 50%); some variants may need Maths (confirm with admissions).',
  },
  'BBA Entrepreneurship': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 225000,
    feePerYearDisplay: '₹2,25,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  'BBA Digital Marketing': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 225000,
    feePerYearDisplay: '₹2,25,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  'BBA Logistics & Supply Chain': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 225000,
    feePerYearDisplay: '₹2,25,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  'BBA International Accounting & Finance (ACCA)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 225000,
    feePerYearDisplay: '₹2,25,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  'BBA Honours (4-year)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '4 years',
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 – ₹2,30,000 / year by specialisation (confirm with admissions)',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  'BBA Honours with Research': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'BBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '4 years',
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 – ₹2,30,000 / year by specialisation (confirm with admissions)',
    eligibility: 'Class 12 pass in any stream (min 50%); confirm variant Maths norms with admissions.',
  },
  // B.Com (Management and Commerce)
  'B.Com (Hons)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'B.Com',
    streams: ['commerce', 'pcm', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 154000,
    feePerYearDisplay: '₹1,54,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Com (Hons) International Accounting & Finance (ACCA)': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'B.Com',
    streams: ['commerce', 'pcm', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Com Programme': {
    school: 'Management and Commerce',
    degreeLevel: 'UG',
    programmeName: 'B.Com',
    streams: ['commerce', 'arts', 'pcm'],
    duration: 'Confirm with admissions',
    feePerYear: 135000,
    feePerYearDisplay: '₹1,35,000 / year',
    eligibility: 'Confirm with admissions',
  },
  // BCA (Engineering and Technology)
  'BCA (AI & Data Science)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'BCA',
    streams: ['pcm', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    eligibility: 'Class 12 with Mathematics (min 50%) + CUET UG or KREE score.',
  },
  'BCA (Cyber Security)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'BCA',
    streams: ['pcm', 'commerce', 'arts'],
    duration: '3 years (4-year Honours option)',
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    eligibility: 'Class 12 with Mathematics (min 50%) + CUET UG or KREE score.',
  },
  'BCA Honours (4-year)': {
    school: 'Engineering and Technology',
    degreeLevel: 'UG',
    programmeName: 'BCA',
    streams: ['pcm', 'commerce', 'arts'],
    duration: '4 years',
    feePerYear: 180000,
    feePerYearDisplay: '₹1,80,000 / year',
    eligibility: 'Class 12 with Mathematics (min 50%) + CUET UG or KREE score.',
  },
  // MBA (Management and Commerce)
  'MBA (with IBM support)': {
    school: 'Management and Commerce',
    degreeLevel: 'PG',
    programmeName: 'MBA',
    streams: ['graduate'],
    duration: '2 years',
    feePerYear: 330000,
    feePerYearDisplay: '₹3,30,000 / year',
    eligibility: "Bachelor's degree (min 50%) + CAT/MAT/XAT/CMAT/NMAT/KREE + GD & PI.",
  },
  'Integrated BBA + MBA': {
    school: 'Management and Commerce',
    degreeLevel: 'Integrated',
    programmeName: 'Integrated BBA + MBA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions',
    feePerYear: 250000,
    feePerYearDisplay: '₹2,50,000 / year',
    eligibility: 'Confirm with admissions',
  },
  // MCA / M.Tech (Engineering and Technology)
  'MCA': {
    school: 'Engineering and Technology',
    degreeLevel: 'PG',
    programmeName: 'MCA',
    streams: ['graduate'],
    duration: '2 years',
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    eligibility: 'Graduation with Mathematics + CUET PG or KREE score (confirm with admissions).',
  },
  'MCA (AI & ML)': {
    school: 'Engineering and Technology',
    degreeLevel: 'PG',
    programmeName: 'MCA',
    streams: ['graduate'],
    duration: '2 years',
    feePerYear: 165000,
    feePerYearDisplay: '₹1,65,000 / year',
    eligibility: 'Graduation with Mathematics + CUET PG or KREE score (confirm with admissions).',
  },
  'M.Tech': {
    school: 'Engineering and Technology',
    degreeLevel: 'PG',
    programmeName: 'M.Tech',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility: 'B.Tech degree (about 55%, or as per norms) with a GATE or KREE score.',
  },
  // Law
  'BA LLB (Hons)': {
    school: 'Law',
    degreeLevel: 'Integrated',
    programmeName: 'BA LLB (Hons)',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '5 years',
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%) + CLAT, CUET UG, or KREE score.',
  },
  'BBA LLB (Hons)': {
    school: 'Law',
    degreeLevel: 'Integrated',
    programmeName: 'BBA LLB (Hons)',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: '5 years',
    feePerYear: 200000,
    feePerYearDisplay: '₹2,00,000 / year',
    eligibility: 'Class 12 pass in any stream (min 50%) + CLAT, CUET UG, or KREE score.',
  },
  'LLB (Hons, 3-year)': {
    school: 'Law',
    degreeLevel: 'UG',
    programmeName: 'LLB (Hons, 3-year)',
    streams: ['graduate'],
    duration: '3 years',
    feePerYear: 175000,
    feePerYearDisplay: '₹1,75,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'LLM': {
    school: 'Law',
    degreeLevel: 'PG',
    programmeName: 'LLM',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  // Medical and Allied Sciences
  'B.Pharm': {
    school: 'Medical and Allied Sciences',
    degreeLevel: 'UG',
    programmeName: 'B.Pharm',
    streams: ['pcm', 'pcb'],
    duration: '4 years',
    feePerYear: 214000,
    feePerYearDisplay: '₹2,14,000 / year',
    eligibility: 'As per regulating council (PCI) norms (confirm exact criteria with admissions).',
  },
  'D.Pharm': {
    school: 'Medical and Allied Sciences',
    degreeLevel: 'Diploma',
    programmeName: 'D.Pharm',
    streams: ['pcm', 'pcb'],
    duration: '2 years',
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    eligibility: 'As per regulating council (PCI) norms (confirm exact criteria with admissions).',
  },
  'M.Pharm': {
    school: 'Medical and Allied Sciences',
    degreeLevel: 'PG',
    programmeName: 'M.Pharm',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  'BPT': {
    school: 'Medical and Allied Sciences',
    degreeLevel: 'UG',
    programmeName: 'BPT',
    streams: ['pcb'],
    duration: 'Confirm with admissions',
    feePerYear: 195000,
    feePerYearDisplay: '₹1,95,000 / year',
    eligibility: 'Class 12 with Physics, Chemistry and Biology (min 50%).',
  },
  // Basic and Applied Sciences / Agriculture / Clinical Psychology
  'B.Sc (Hons) Computer Science / Cyber Security / Data Science': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    programmeName: 'B.Sc (Hons) Programmes',
    streams: ['pcm'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 146000,
    feePerYearDisplay: '₹1,46,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Sc (Hons) Physics / Chemistry / Maths': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    programmeName: 'B.Sc (Hons) Programmes',
    streams: ['pcm', 'pcb'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 98000,
    feePerYearDisplay: '₹98,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Sc (Hons) Forensic Science': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    programmeName: 'B.Sc (Hons) Programmes',
    streams: ['pcm', 'pcb'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 142000,
    feePerYearDisplay: '₹1,42,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'Integrated B.Sc-M.Sc Forensic Science': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'Integrated',
    programmeName: 'Integrated B.Sc-M.Sc Forensic Science',
    streams: ['pcm', 'pcb'],
    duration: 'Confirm with admissions',
    feePerYear: 142000,
    feePerYearDisplay: '₹1,42,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Sc (Hons) Finance': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'UG',
    programmeName: 'B.Sc (Hons) Programmes',
    streams: ['commerce', 'pcm', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 240000,
    feePerYearDisplay: '₹2,40,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Sc (Hons) Agriculture': {
    school: 'Agriculture',
    degreeLevel: 'UG',
    programmeName: 'B.Sc (Hons) Agriculture',
    streams: ['pcm', 'pcb'],
    duration: 'Confirm with admissions',
    feePerYear: 154000,
    feePerYearDisplay: '₹1,54,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Sc Clinical Psychology (Hons)': {
    school: 'Humanities',
    degreeLevel: 'UG',
    programmeName: 'Psychology Programmes',
    streams: ['pcb', 'pcm', 'arts'],
    duration: 'Confirm with admissions',
    feePerYear: 340000,
    feePerYearDisplay: '₹3,40,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'M.Sc': {
    school: 'Basic and Applied Sciences',
    degreeLevel: 'PG',
    programmeName: 'M.Sc',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions (CUET PG or KREE accepted for PG)',
  },
  // Humanities, Journalism & Education
  'BA (Hons) English / Economics / Political Science': {
    school: 'Humanities',
    degreeLevel: 'UG',
    programmeName: 'BA (Hons) Programmes',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 130000,
    feePerYearDisplay: '₹1,30,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'BA (Hons) Psychology': {
    school: 'Humanities',
    degreeLevel: 'UG',
    programmeName: 'Psychology Programmes',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 142000,
    feePerYearDisplay: '₹1,42,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'BA Journalism & Mass Communication': {
    school: 'Journalism and Mass Communication',
    degreeLevel: 'UG',
    programmeName: 'BA Journalism & Mass Communication',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions',
    feePerYear: 176000,
    feePerYearDisplay: '₹1,76,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Ed': {
    school: 'Education',
    degreeLevel: 'UG',
    programmeName: 'B.Ed',
    streams: ['graduate'],
    duration: '2 years',
    feePerYear: 135000,
    feePerYearDisplay: '₹1,35,000 / year',
    eligibility: 'As per regulating council (NCTE) norms (confirm exact criteria with admissions).',
  },
  'B.El.Ed': {
    school: 'Education',
    degreeLevel: 'UG',
    programmeName: 'B.El.Ed',
    streams: ['arts', 'commerce', 'pcm', 'pcb'],
    duration: '4 years',
    feePerYear: 135000,
    feePerYearDisplay: '₹1,35,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'MA': {
    school: 'Humanities',
    degreeLevel: 'PG',
    programmeName: 'MA',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility: 'Confirm with admissions',
  },
  // Architecture and Design
  'B.Des Fashion': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'B.Des',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 230000,
    feePerYearDisplay: '₹2,30,000 / year',
    eligibility: 'Class 12 pass (min 50%) + UCEED, portfolio or KREE (confirm with admissions).',
  },
  'B.Des Interior': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'B.Des',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 230000,
    feePerYearDisplay: '₹2,30,000 / year',
    eligibility: 'Class 12 pass (min 50%) + UCEED, portfolio or KREE (confirm with admissions).',
  },
  'B.Des Game Design & Animation': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'B.Des',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 260000,
    feePerYearDisplay: '₹2,60,000 / year',
    eligibility: 'Class 12 pass (min 50%) + UCEED, portfolio or KREE (confirm with admissions).',
  },
  'B.Des UX/UI & Interaction': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'B.Des',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions (4-year Honours option under NEP)',
    feePerYear: 260000,
    feePerYearDisplay: '₹2,60,000 / year',
    eligibility: 'Class 12 pass (min 50%) + UCEED, portfolio or KREE (confirm with admissions).',
  },
  'BFA': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'BFA',
    streams: ['pcm', 'pcb', 'commerce', 'arts'],
    duration: 'Confirm with admissions',
    feePerYear: 132000,
    feePerYearDisplay: '₹1,32,000 / year',
    eligibility: 'Confirm with admissions',
  },
  'B.Arch': {
    school: 'Architecture and Design',
    degreeLevel: 'UG',
    programmeName: 'B.Arch',
    streams: ['pcm'],
    duration: '5 years',
    feePerYear: 210000,
    feePerYearDisplay: '₹2,10,000 / year',
    eligibility: 'Class 12 with PCM (min 50%) + valid NATA or JEE Main Paper 2 score.',
  },
  // PhD
  'PhD': {
    school: 'Research & Doctoral Studies (PhD)',
    degreeLevel: 'PhD',
    programmeName: 'PhD',
    streams: ['graduate'],
    duration: 'Confirm with admissions',
    feePerYear: null,
    feePerYearDisplay: 'Confirm with admissions',
    eligibility:
      "Master's degree from a recognised university with at least 55%, then an entrance test and interview.",
  },
};

export interface FinderProgrammeMatch {
  id: string;
  area: string;
  specialisation: string;
  school: KrmuSchool;
  degreeLevel: DegreeLevel;
  name: string;
  streams: StreamOption[];
  duration: string;
  feePerYear: number | null;
  feePerYearDisplay: string;
  eligibility: string;
  eligibilityRuleId: string;
  interestTags: ProgrammeInterestTags;
  academicSupportNote?: string;
  careerDirections: string[];
  pdfQuery: string;
  officialPageUrl: string;
}

export function getFinderAreas(): string[] {
  return PROGRAMME_OPTIONS.filter((g) => g.specialisations.length > 0).map((g) => g.area);
}

const DEFAULT_INTEREST_TAGS: ProgrammeInterestTags = {
  subjects: ['accountancy_business'],
  strengths: ['communication'],
  industries: ['analytics_consulting'],
  aspirations: ['management_leader'],
  longTermGoals: ['industry_job'],
  routes: ['3yr', '4yr'],
};

export function getFinderCatalogFromOptions(): FinderProgrammeMatch[] {
  const list: FinderProgrammeMatch[] = [];
  for (const group of PROGRAMME_OPTIONS) {
    for (const spec of group.specialisations) {
      const meta = SPECIALISATION_METADATA[spec];
      const matchMeta = MATCHMAKER_META_BY_SPEC[spec];
      const displayName =
        spec === group.area || spec.startsWith(group.area)
          ? spec
          : `${group.area} — ${spec}`;
      const school: KrmuSchool =
        meta?.school ?? group.school ?? 'Management and Commerce';
      const degreeLevel: DegreeLevel = meta?.degreeLevel ?? 'UG';
      list.push({
        id: `${group.area}::${spec}`,
        area: group.area,
        specialisation: spec,
        school,
        degreeLevel,
        name: displayName,
        streams: meta?.streams ?? ['pcm', 'pcb', 'commerce', 'arts', 'graduate'],
        duration: meta?.duration ?? 'Confirm with admissions',
        feePerYear: meta?.feePerYear ?? null,
        feePerYearDisplay: meta?.feePerYearDisplay ?? 'Confirm with admissions',
        eligibility: meta?.eligibility ?? 'Confirm with admissions',
        eligibilityRuleId: matchMeta?.eligibilityRuleId ?? group.area.toLowerCase(),
        interestTags: matchMeta?.interestTags ?? DEFAULT_INTEREST_TAGS,
        academicSupportNote: matchMeta?.academicSupportNote,
        careerDirections: matchMeta?.careerDirections ?? ['Industry & Management Roles'],
        pdfQuery: matchMeta?.pdfQuery ?? `${displayName} curriculum subjects`,
        officialPageUrl: matchMeta?.officialPageUrl ?? 'https://krmangalam.edu.in',
      });
    }
  }
  return list;
}

function fitsBudget(fee: number | null, budget: BudgetTier): boolean {
  if (fee === null) return false;
  switch (budget) {
    case 'under_150':
      return fee <= 155000;
    case '150_to_220':
      return fee >= 145000 && fee <= 220000;
    case '220_to_300':
      return fee >= 215000 && fee <= 300000;
    case 'above_300':
      return fee >= 250000;
  }
}

export function findMatchingProgrammes(
  stream: StreamOption,
  selectedArea: string,
  budget: BudgetTier,
): FinderProgrammeMatch[] {
  const catalog = getFinderCatalogFromOptions();
  const scored = catalog.map((item) => {
    let score = 0;
    const areaMatch = item.area === selectedArea;
    const streamMatch = item.streams.includes(stream);
    const budgetMatch = fitsBudget(item.feePerYear, budget);

    if (areaMatch) score += 10;
    if (streamMatch) score += 4;
    if (budgetMatch) score += 3;

    // Penalize PG courses when user selected a Class 12 stream, and vice-versa
    if (stream === 'graduate' && !item.streams.includes('graduate')) score -= 4;
    if (stream !== 'graduate' && item.streams.length === 1 && item.streams[0] === 'graduate') {
      score -= 5;
    }

    return { item, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((s) => s.item);
}

/**
 * Single source of truth Explore Programmes hierarchy derived from PROGRAMME_OPTIONS
 * + SPECIALISATION_METADATA.
 */
export interface ExploreProgrammeDetail {
  id: string;
  escalationArea: string;
  escalationSpecialisation: string;
  programmeName: string;
  specialisationName: string;
  displayTitle: string;
  school: KrmuSchool;
  degreeLevel: DegreeLevel;
  duration: string;
  eligibility: string;
  feePerYearDisplay: string;
}

export function getExploreCatalog(): ExploreProgrammeDetail[] {
  const list: ExploreProgrammeDetail[] = [];
  for (const group of PROGRAMME_OPTIONS) {
    if (group.specialisations.length === 0) continue;
    for (const spec of group.specialisations) {
      const meta = SPECIALISATION_METADATA[spec];
      const school = meta?.school ?? group.school;
      if (!school) continue;
      const programmeName = meta?.programmeName ?? group.area;
      const degreeLevel = meta?.degreeLevel ?? 'UG';
      const displayTitle =
        spec === programmeName || spec.startsWith(programmeName)
          ? spec
          : `${programmeName} — ${spec}`;
      list.push({
        id: `${group.area}::${spec}`,
        escalationArea: group.area,
        escalationSpecialisation: spec,
        programmeName,
        specialisationName: spec,
        displayTitle,
        school,
        degreeLevel,
        duration: meta?.duration?.trim() ? meta.duration : 'Confirm with admissions',
        eligibility: meta?.eligibility?.trim() ? meta.eligibility : 'Confirm with admissions',
        feePerYearDisplay: meta?.feePerYearDisplay?.trim()
          ? meta.feePerYearDisplay
          : 'Confirm with admissions',
      });
    }
  }
  return list;
}

export interface ExploreSchoolSummary {
  school: KrmuSchool;
  programmeCount: number;
  specCount: number;
  degreeLevels: DegreeLevel[];
}

export function getExploreSchools(): ExploreSchoolSummary[] {
  const catalog = getExploreCatalog();
  return KRMU_SCHOOLS.filter(
    (school) => school !== 'Research & Doctoral Studies (PhD)',
  ).map((school) => {
    const items = catalog.filter((item) => item.school === school);
    const programmeSet = new Set(items.map((item) => `${item.degreeLevel}::${item.programmeName}`));
    const levelSet = new Set(items.map((item) => item.degreeLevel));
    return {
      school,
      programmeCount: programmeSet.size,
      specCount: items.length,
      degreeLevels: DEGREE_LEVELS.filter((lvl) => levelSet.has(lvl)),
    };
  });
}

export interface ExploreDegreeLevelSummary {
  level: DegreeLevel;
  programmeCount: number;
  specCount: number;
}

export function getDegreeLevelsForSchool(school: KrmuSchool): ExploreDegreeLevelSummary[] {
  const catalog = getExploreCatalog().filter((item) => item.school === school);
  return DEGREE_LEVELS.map((level) => {
    const items = catalog.filter((item) => item.degreeLevel === level);
    const programmeSet = new Set(items.map((item) => item.programmeName));
    return {
      level,
      programmeCount: programmeSet.size,
      specCount: items.length,
    };
  }).filter((lvl) => lvl.programmeCount > 0);
}

export interface ExploreProgrammeGroupSummary {
  programmeName: string;
  items: ExploreProgrammeDetail[];
}

export function getProgrammesForSchoolAndLevel(
  school: KrmuSchool,
  level: DegreeLevel,
): ExploreProgrammeGroupSummary[] {
  const items = getExploreCatalog().filter(
    (item) => item.school === school && item.degreeLevel === level,
  );
  const grouped = new Map<string, ExploreProgrammeDetail[]>();
  for (const item of items) {
    const bucket = grouped.get(item.programmeName);
    if (bucket) {
      bucket.push(item);
    } else {
      grouped.set(item.programmeName, [item]);
    }
  }
  return Array.from(grouped.entries()).map(([programmeName, groupItems]) => ({
    programmeName,
    items: groupItems,
  }));
}

export function getSpecialisationsForProgramme(
  school: KrmuSchool,
  level: DegreeLevel,
  programmeName: string,
): ExploreProgrammeDetail[] {
  return getExploreCatalog().filter(
    (item) =>
      item.school === school &&
      item.degreeLevel === level &&
      item.programmeName === programmeName,
  );
}

/**
 * Extracts up to 3 relevant Rich Fee Cards when a reply discusses programme fees.
 */
export function extractFeeCardsFromReply(
  replyText: string,
  userPrompt = '',
): ProgrammeCatalogItem[] {
  const combined = `${userPrompt}\n${replyText}`.toLowerCase();

  // Only render fee cards when the conversation turn is genuinely about fees
  const mentionsFeeContext =
    /\b(fee|fees|tuition|semester|per year|annual|lakh|rs\.?|₹)\b/i.test(replyText) ||
    /\b(fee|fees|cost|kitni|शुल्क|फीस)\b/i.test(userPrompt);

  if (!mentionsFeeContext) return [];

  // Must actually include at least one rupee figure or lakh mention in the reply
  const hasFeeFigureInReply = /(?:₹|rs\.?)\s*[\d,.]+|\b\d+(?:\.\d+)?\s*lakh\b/i.test(
    replyText,
  );
  if (!hasFeeFigureInReply) return [];

  const replyLower = replyText.toLowerCase();
  const matches: ProgrammeCatalogItem[] = [];

  for (const item of PROGRAMME_CATALOG) {
    const matchedInReply = item.aliases.some((alias) => replyLower.includes(alias));
    const matchedInBoth =
      matchedInReply || item.aliases.some((alias) => combined.includes(alias));

    if (matchedInReply) {
      matches.push(item);
    } else if (matchedInBoth && matches.length === 0) {
      matches.push(item);
    }
  }

  // Deduplicate and cap at 3 cards so multi-programme summaries stay scannable
  const seen = new Set<string>();
  return matches
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    })
    .slice(0, 3);
}
