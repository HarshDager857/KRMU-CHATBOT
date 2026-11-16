import { KNOWLEDGE_BASE } from '../../knowledge.js';
import { KNOWLEDGE_BASE_EXTRA } from '../../knowledge_extra.js';
import {
  SOURCE_LAST_VERIFIED,
  SOURCE_MAP,
  type SourceStatus,
} from '../config/helpdeskConfig';

export type KnowledgeLevel =
  | 'UG'
  | 'PG'
  | 'Integrated'
  | 'PhD'
  | 'Diploma'
  | 'General';

export type KnowledgeTopic =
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
  | 'general';

export interface KnowledgeEntry {
  id: string;
  section: string;
  level: KnowledgeLevel;
  school: string;
  topic: KnowledgeTopic;
  question: string;
  answer: string;
  status: SourceStatus;
  academicYear: '2026-27' | 'General';
  sourceLabel: string;
  sourceUrl: string;
  lastVerified: string;
  reviewBy: string;
}

function inferTopicAndStatus(
  section: string,
  question: string,
  answer: string,
): { topic: KnowledgeTopic; status: SourceStatus } {
  const sLower = section.toLowerCase();
  const qLower = question.toLowerCase();
  const aLower = answer.toLowerCase();

  let topic: KnowledgeTopic = 'general';

  if (sLower.includes('contact')) {
    topic = 'contact';
  } else if (sLower.includes('eligibility')) {
    topic = 'eligibility';
  } else if (sLower.includes('fees and scholarships') || sLower.includes('section 6: fees')) {
    if (
      qLower.includes('scholarship') ||
      qLower.includes('shero') ||
      aLower.includes('scholarship')
    ) {
      topic = 'scholarships';
    } else if (qLower.includes('hostel')) {
      topic = 'hostel';
    } else {
      topic = 'fees';
    }
  } else if (sLower.includes('hostel')) {
    topic = 'hostel';
  } else if (sLower.includes('placement')) {
    topic = 'placements';
  } else if (sLower.includes('student life') || sLower.includes('clubs and events')) {
    topic = 'events';
  } else if (sLower.includes('campus facilities')) {
    topic = qLower.includes('hostel') ? 'hostel' : 'campus';
  } else if (sLower.includes('admission')) {
    if (
      qLower.includes('eligibility') ||
      qLower.includes('boards') ||
      qLower.includes('appearing')
    ) {
      topic = 'eligibility';
    } else {
      topic = 'admissions';
    }
  } else if (
    sLower.includes('programmes') ||
    sLower.includes('schools and departments') ||
    sLower.includes('academics')
  ) {
    if (qLower.includes('scholarship') || qLower.includes('attendance')) {
      topic = 'scholarships';
    } else if (qLower.includes('library') || qLower.includes('lab')) {
      topic = 'campus';
    } else {
      topic = 'programmes';
    }
  } else if (sLower.includes('campus and services')) {
    if (qLower.includes('hostel')) topic = 'hostel';
    else if (qLower.includes('placement') || qLower.includes('internship')) topic = 'placements';
    else if (qLower.includes('tour')) topic = 'contact';
    else topic = 'campus';
  } else if (sLower.includes('hindi and hinglish')) {
    if (qLower.includes('fee')) topic = qLower.includes('hostel') ? 'hostel' : 'fees';
    else if (qLower.includes('hostel')) topic = 'hostel';
    else if (qLower.includes('scholarship')) topic = 'scholarships';
    else if (qLower.includes('placement')) topic = 'placements';
    else if (qLower.includes('eligibility')) topic = 'eligibility';
    else if (qLower.includes('helpline') || qLower.includes('kahan')) topic = 'contact';
    else if (qLower.includes('admission')) topic = 'admissions';
    else topic = 'general';
  } else if (sLower.includes('about')) {
    if (qLower.includes('campus') || qLower.includes('airport') || qLower.includes('residential')) {
      topic = 'campus';
    } else if (
      qLower.includes('reach') ||
      qLower.includes('metro') ||
      qLower.includes('learn more')
    ) {
      topic = 'contact';
    } else if (qLower.includes('convocation')) {
      topic = 'events';
    } else {
      topic = 'general';
    }
  } else if (sLower.includes('things the assistant should escalate')) {
    if (qLower.includes('fee') || qLower.includes('refund') || qLower.includes('receipt')) {
      topic = 'fees';
    } else if (qLower.includes('scholarship')) {
      topic = 'scholarships';
    } else if (qLower.includes('placement')) {
      topic = 'placements';
    } else if (qLower.includes('hostel')) {
      topic = 'hostel';
    } else if (
      qLower.includes('library') ||
      qLower.includes('transport') ||
      qLower.includes('anti-ragging')
    ) {
      topic = 'campus';
    } else if (
      qLower.includes('convocation') ||
      qLower.includes('orientation') ||
      qLower.includes('fest')
    ) {
      topic = 'events';
    } else if (
      qLower.includes('cut-off') ||
      qLower.includes('seat') ||
      qLower.includes('office hours') ||
      qLower.includes('prospectus')
    ) {
      topic = 'admissions';
    } else {
      topic = 'general';
    }
  } else if (sLower.includes('current students')) {
    if (qLower.includes('attendance')) topic = 'programmes';
    else topic = 'general';
  } else if (sLower.includes('international')) {
    if (qLower.includes('admission') || qLower.includes('international students')) {
      topic = 'admissions';
    } else {
      topic = 'programmes';
    }
  }

  const isUnavailable =
    /^i do not have (?:a )?confirmed|^i do not have access|^please contact (?:your school|the it|admissions)|^withdrawal and refund|^mere paas confirmed/i.test(
      aLower.trim(),
    ) || /\(escalate\.\)\s*$/i.test(aLower.trim());

  if (isUnavailable) {
    return { topic, status: 'unavailable' };
  }

  const mappedStatus = SOURCE_MAP[topic]?.status ?? 'official';
  const status: SourceStatus =
    mappedStatus === 'official' &&
    (/\breported\b|\bconfirm with admissions\b/i.test(aLower) ||
      /\bsources report\b/i.test(aLower)) &&
    topic !== 'fees' &&
    topic !== 'admissions'
      ? 'reported'
      : mappedStatus;

  return { topic, status };
}

function inferLevel(section: string, question: string, answer: string): KnowledgeLevel {
  const combined = `${question} ${answer}`;
  const lower = combined.toLowerCase();
  const sLower = section.toLowerCase();
  const qLower = question.toLowerCase();

  // Check section-level general topics first (excluding Section 6 FEES header which mentions hostel/transport only as disclaimer)
  if (
    sLower.includes('section 15: hostel') ||
    sLower.includes('placement') ||
    sLower.includes('contact') ||
    sLower.includes('campus') ||
    sLower.includes('student life') ||
    sLower.includes('about')
  ) {
    return 'General';
  }

  // Explicit PhD-only entries
  if (
    /\bph\.?\s*d\b/i.test(qLower) ||
    (/\bph\.?\s*d\b/i.test(lower) && !/\bb\.?tech\b|\bmba\b|\bbba\b/i.test(lower))
  ) {
    return 'PhD';
  }

  // Explicit Integrated-only entries
  if (
    /\bintegrated\b/i.test(qLower) ||
    (/\bba\s*ll\.?\s*b\b|\bbba\s*ll\.?\s*b\b/i.test(qLower) &&
      !/\bll\.?\s*b\b\s*\(3|\bllm\b/i.test(qLower))
  ) {
    return 'Integrated';
  }

  const hasUG =
    /\b(undergraduate|b\.?\s*tech|bba|bca|b\.?\s*com|b\.?\s*sc|b\.?\s*arch|b\.?\s*des|bfa|bpt|b\.?\s*pharm|b\.?\s*ed|b\.?\s*el\.?\s*ed|honours with research|class 12)\b/i.test(
      combined,
    ) ||
    /\bba\s+(?:hons|\(hons\)|journalism|programme)\b/i.test(combined) ||
    /\bll\.?\s*b\s*\(\s*3/i.test(combined);

  const hasPG =
    /\b(postgraduate|mba|mca|m\.?\s*tech|m\.?\s*pharm|m\.?\s*sc|m\.?\s*com|ll\.?\s*m|pg courses|cuet pg|gate|cat,\s*mat|bachelor's degree)\b/i.test(
      combined,
    ) || /\b,\s*ma\b|\bma\s+and\s+m\.?sc\b/i.test(combined);

  const hasIntegrated =
    /\b(integrated\s+bba\s*\+\s*mba|integrated\s+b\.?\s*sc-?m\.?\s*sc|ba\s+llb\s+and\s+bba\s+llb)\b/i.test(
      combined,
    );

  const hasDiploma = /\bd\.?\s*pharm\b|\bdiploma holders\b/i.test(combined);

  // Specific multi-level overview entries should stay General
  if (
    qLower.includes('what are the durations') ||
    qLower.includes('which entrance exams are accepted') ||
    qLower.includes('what are other programme fees') ||
    qLower.includes('can i apply with cuet scores') ||
    qLower.includes('which programme has the lowest fee') ||
    qLower.includes('which programme has the highest fee') ||
    qLower.includes('which is easier to get into') ||
    qLower.includes('yearly cost including hostel')
  ) {
    return 'General';
  }

  // If both UG and PG are explicitly covered in one entry
  if (hasUG && hasPG) {
    return 'General';
  }
  if (hasPG && !hasUG && !hasIntegrated) {
    return 'PG';
  }
  if (hasUG && !hasPG) {
    if (hasIntegrated && !/\bll\.?\s*b\s*\(\s*3|\bb\.?\s*tech|\bbba\b|\bbca\b|\bb\.?\s*com/i.test(combined)) {
      return 'Integrated';
    }
    return 'UG';
  }
  if (hasIntegrated && !hasUG && !hasPG) {
    return 'Integrated';
  }
  if (hasDiploma && !hasUG && !hasPG) {
    return 'Diploma';
  }

  return 'General';
}

function inferSchool(question: string, answer: string): string {
  const qLower = question.toLowerCase();
  const combined = `${question} ${answer}`.toLowerCase();

  // Cross-school / university-wide entries
  if (
    qLower.includes('what schools does krmu have') ||
    qLower.includes('undergraduate programmes') ||
    qLower.includes('postgraduate programmes') ||
    qLower.includes('other programme fees') ||
    qLower.includes('durations') ||
    qLower.includes('entrance exams') ||
    qLower.includes('industry-supported') ||
    qLower.includes('honours') ||
    qLower.includes('hostel') ||
    qLower.includes('placement') ||
    qLower.includes('scholarship')
  ) {
    return 'All';
  }

  const matchedSchools = new Set<string>();

  if (/\bb\.?\s*tech\b|\bbca\b|\bmca\b|\bm\.?\s*tech\b|school of engineering and technology/.test(combined)) {
    matchedSchools.add('Engineering and Technology');
  }
  if (/\bbba\b|\bb\.?\s*com\b|\bmba\b|\bm\.?\s*com\b|school of management and commerce/.test(combined)) {
    matchedSchools.add('Management and Commerce');
  }
  if (/\bll\.?\s*b\b|\bll\.?\s*m\b|school of law|\blaw programmes\b|\blaw fees\b|\blaw courses\b/.test(combined)) {
    matchedSchools.add('Law');
  }
  if (/\bb\.?\s*pharm\b|\bd\.?\s*pharm\b|\bm\.?\s*pharm\b|\bbpt\b|medical and allied sciences/.test(combined)) {
    matchedSchools.add('Medical and Allied Sciences');
  }
  if (
    /\bb\.?\s*sc\b|\bm\.?\s*sc\b|forensic science|basic and applied sciences/.test(combined) &&
    !/clinical psychology|agriculture/.test(combined)
  ) {
    matchedSchools.add('Basic and Applied Sciences');
  }
  if (/\bb\.?\s*arch\b|\bb\.?\s*des\b|\bbfa\b|architecture and design|fashion show/.test(combined)) {
    matchedSchools.add('Architecture and Design');
  }
  if (/journalism and mass communication|\bjournalism\b/.test(combined)) {
    matchedSchools.add('Journalism and Mass Communication');
  }
  if (/psychology|english, economics|political science|school of humanities|\bma\b/.test(combined)) {
    matchedSchools.add('Humanities');
  }
  if (/\bb\.?\s*ed\b|\bb\.?\s*el\.?\s*ed\b|teacher education|school of education/.test(combined)) {
    matchedSchools.add('Education');
  }
  if (/agriculture/.test(combined)) {
    matchedSchools.add('Agriculture');
  }
  if (/\bph\.?\s*d\b/.test(qLower)) {
    matchedSchools.add('Research & Doctoral Studies (PhD)');
  }

  if (matchedSchools.size === 1) {
    return Array.from(matchedSchools)[0];
  }
  return 'All';
}

function inferAcademicYear(
  section: string,
  topic: KnowledgeTopic,
  question: string,
  answer: string,
): '2026-27' | 'General' {
  const sLower = section.toLowerCase();
  const combined = `${question} ${answer}`;
  if (
    sLower.includes('section 6: fees') ||
    sLower.includes('fees and scholarships') ||
    topic === 'fees' ||
    /\b2026-27\b/.test(combined)
  ) {
    return '2026-27';
  }
  return 'General';
}

function inferReviewBy(
  topic: KnowledgeTopic,
  question: string,
  answer: string,
): string {
  if (topic === 'placements') {
    return '2027-03-31';
  }
  if (topic === 'fees' || topic === 'scholarships') {
    return '2027-06-30';
  }
  if (
    topic === 'admissions' &&
    /\b(date|dates|deadline|cycle|last date|kab|when|2026-27|2027-28|kree conducted)\b/i.test(
      `${question} ${answer}`,
    )
  ) {
    return '2027-06-30';
  }
  return '2027-11-15';
}

function parseRawKnowledgeBlock(raw: string, prefix: string): KnowledgeEntry[] {
  const entries: KnowledgeEntry[] = [];
  const lines = raw.split(/\r?\n/);

  let currentSection = 'GENERAL';
  let sectionNum = '0';
  let qCountInSection = 0;
  let currentQ: string | null = null;
  let currentA: string[] = [];

  const flushEntry = () => {
    if (currentQ !== null && currentA.length > 0) {
      qCountInSection += 1;
      const question = currentQ.trim();
      const answer = currentA.join('\n').trim();
      const { topic, status } = inferTopicAndStatus(currentSection, question, answer);
      const level = inferLevel(currentSection, question, answer);
      const school = inferSchool(question, answer);
      const academicYear = inferAcademicYear(currentSection, topic, question, answer);
      const reviewBy = inferReviewBy(topic, question, answer);
      const sourceEntry =
        status === 'unavailable' ? SOURCE_MAP.unavailable : SOURCE_MAP[topic];
      const id = `${prefix}-s${sectionNum.padStart(2, '0')}-q${String(qCountInSection).padStart(2, '0')}`;

      entries.push({
        id,
        section: currentSection,
        level,
        school,
        topic,
        question,
        answer,
        status,
        academicYear,
        sourceLabel: sourceEntry.label,
        sourceUrl: sourceEntry.url,
        lastVerified: SOURCE_LAST_VERIFIED,
        reviewBy,
      });
    }
    currentQ = null;
    currentA = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const sectionMatch = /^SECTION\s+(\d+)\s*:\s*(.+)$/i.exec(trimmed);
    if (sectionMatch) {
      flushEntry();
      sectionNum = sectionMatch[1];
      currentSection = trimmed;
      qCountInSection = 0;
      continue;
    }

    if (trimmed.startsWith('Q:')) {
      flushEntry();
      currentQ = trimmed.slice(2).trim();
      continue;
    }

    if (trimmed.startsWith('A:')) {
      if (currentQ !== null) {
        currentA.push(trimmed.slice(2).trim());
      }
      continue;
    }

    if (currentQ !== null && currentA.length > 0) {
      currentA.push(trimmed);
    }
  }

  flushEntry();
  return entries;
}

export const KNOWLEDGE_ENTRIES: KnowledgeEntry[] = [
  ...parseRawKnowledgeBlock(KNOWLEDGE_BASE, 'kb'),
  ...parseRawKnowledgeBlock(KNOWLEDGE_BASE_EXTRA, 'ext'),
];

export interface KnowledgeHealthSummary {
  totalEntries: number;
  byStatus: {
    official: number;
    reported: number;
    unavailable: number;
  };
  pastReviewByCount: number;
  withoutSourceCount: number;
}

export function getKnowledgeHealthSummary(
  entries: KnowledgeEntry[] = KNOWLEDGE_ENTRIES,
  todayIso: string = new Date().toISOString().slice(0, 10),
): KnowledgeHealthSummary {
  const byStatus = {
    official: 0,
    reported: 0,
    unavailable: 0,
  };
  let pastReviewByCount = 0;
  let withoutSourceCount = 0;

  for (const entry of entries) {
    byStatus[entry.status] += 1;
    if (entry.reviewBy && todayIso > entry.reviewBy) {
      pastReviewByCount += 1;
    }
    if (!entry.sourceUrl || !entry.sourceLabel) {
      withoutSourceCount += 1;
    }
  }

  return {
    totalEntries: entries.length,
    byStatus,
    pastReviewByCount,
    withoutSourceCount,
  };
}
