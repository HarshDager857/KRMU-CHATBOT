import {
  ELIGIBILITY_LAST_VERIFIED,
  ELIGIBILITY_RULES,
  ELIGIBILITY_SOURCE_URL,
  UNRULED_PROGRAMMES,
  getRuleById,
  getUnruledById,
  type Class12Stream,
  type EligibilityConfidence,
  type EligibilityRule,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import type { EntranceExamSelection, StudentProfile } from '../types/chat';
import { PROGRAMME_CATALOG } from './programmeCatalog';

export type EligibilityOutcome =
  | 'Eligible'
  | 'Potentially eligible, additional verification required'
  | 'Not eligible under the published criteria'
  | 'More information required';

export interface EligibilityCheckerInput {
  class10Percent?: number | null;
  class10Board?: string;
  class12Percent?: number | null;
  class12Stream?: Class12Stream;
  subjects?: EligibilitySubject[];
  subjectsExplicitlySpecified?: boolean;
  class12Status?: 'appeared' | 'appearing';
  graduationPercent?: number | null;
  graduationQualification?: 'none' | 'bachelor' | 'btech' | 'masters';
  graduationMaths?: boolean;
  entranceExams?: EntranceExamSelection[];
}

export interface ProgrammeEligibilityResult {
  programmeId: string;
  programmeName: string;
  degreeLevel: string;
  outcome: EligibilityOutcome;
  hasPublishedRule: boolean;
  confidence?: EligibilityConfidence;
  reasons: string[];
  missingDetails: string[];
  entranceExamNote: string;
  class10Note?: string;
  sourceUrl: string;
  lastVerified: string;
  keyRequirement: string;
  acceptedExamsDisplay: string;
  duration: string;
  feePerYearDisplay: string;
  offerEscalation: boolean;
}

export const ADVISORY_ELIGIBILITY_DISCLAIMER =
  'This is an advisory check based on published criteria. Only the university can confirm eligibility.';

export const ENTRANCE_EXAM_NOTE =
  'Admission also depends on an accepted entrance score or KREE and the faculty interaction';

const SUBJECT_LABELS: Record<EligibilitySubject, string> = {
  physics: 'Physics',
  chemistry: 'Chemistry',
  mathematics: 'Mathematics',
  biology: 'Biology',
  commerce: 'Commerce',
  other: 'Other',
};

const STREAM_LABELS: Record<Class12Stream, string> = {
  pcm: 'Science (PCM)',
  pcb: 'Science (PCB)',
  commerce: 'Commerce',
  arts: 'Arts / Humanities',
  other: 'Other',
};

function getCatalogDisplayForRule(rule: EligibilityRule): {
  duration: string;
  feePerYearDisplay: string;
} {
  if (!rule.catalogIds || rule.catalogIds.length === 0) {
    return {
      duration: 'Confirm with admissions',
      feePerYearDisplay: 'Confirm with admissions',
    };
  }

  const items = rule.catalogIds
    .map((cid) => PROGRAMME_CATALOG.find((item) => item.id === cid))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length === 0) {
    return {
      duration: 'Confirm with admissions',
      feePerYearDisplay: 'Confirm with admissions',
    };
  }

  const durations = Array.from(new Set(items.map((i) => i.duration).filter(Boolean)));
  const fees = items.map((i) => i.feePerYear).filter((f) => Number.isFinite(f));

  const duration =
    durations.length === 1 ? durations[0] : durations.join(' / ') || 'Confirm with admissions';

  let feePerYearDisplay = items[0].feePerYearDisplay || 'Confirm with admissions';
  if (fees.length > 1) {
    const minFee = Math.min(...fees);
    const maxFee = Math.max(...fees);
    if (minFee !== maxFee) {
      feePerYearDisplay = `₹${minFee.toLocaleString('en-IN')} – ₹${maxFee.toLocaleString('en-IN')} / year`;
    }
  }

  return { duration, feePerYearDisplay };
}

function formatAcceptedExams(exams: string[]): string {
  if (!exams || exams.length === 0) {
    return 'No entrance exam listed in published rule (confirm with admissions)';
  }
  return exams.join(', ');
}

function buildEntranceExamReason(
  acceptedExams: string[],
  userExams: EntranceExamSelection[] | undefined,
): string | null {
  if (!acceptedExams || acceptedExams.length === 0 || !userExams || userExams.length === 0) {
    return null;
  }

  const normalizedAccepted = new Map(
    acceptedExams.map((e) => [e.toLowerCase(), e] as const),
  );
  const withScore: string[] = [];
  const withoutScore: string[] = [];

  for (const item of userExams) {
    const match = normalizedAccepted.get(item.exam.toLowerCase());
    if (!match) continue;
    if (item.scoreAvailable) {
      withScore.push(match);
    } else {
      withoutScore.push(match);
    }
  }

  if (withScore.length > 0) {
    return `Accepted entrance exam (${withScore.join(', ')}) marked with score available (score cut-offs are not published or judged).`;
  }
  if (withoutScore.length > 0) {
    return `Accepted entrance exam (${withoutScore.join(', ')}) indicated without a score yet.`;
  }
  return null;
}

export function evaluateProgrammeEligibility(
  programmeId: string,
  input: EligibilityCheckerInput,
): ProgrammeEligibilityResult {
  const hasClass10Info =
    (typeof input.class10Percent === 'number' && Number.isFinite(input.class10Percent)) ||
    Boolean(input.class10Board && input.class10Board.trim().length > 0);

  const class10Note = hasClass10Info
    ? 'Class 10 percentage and board are saved for reference only and are not used in eligibility decisions because no published Class 10 rule exists.'
    : undefined;

  const rule = getRuleById(programmeId);
  if (!rule) {
    const unruled = getUnruledById(programmeId);
    const displayName = unruled?.programmeName ?? programmeId;
    return {
      programmeId,
      programmeName: displayName,
      degreeLevel: unruled?.degreeLevel ?? 'Programme',
      outcome: 'More information required',
      hasPublishedRule: false,
      reasons: [
        `No published eligibility rule is available for ${displayName} in the verified KRMU ruleset.`,
      ],
      missingDetails: [`Published eligibility criteria for ${displayName}`],
      entranceExamNote: ENTRANCE_EXAM_NOTE,
      class10Note,
      sourceUrl: ELIGIBILITY_SOURCE_URL,
      lastVerified: ELIGIBILITY_LAST_VERIFIED,
      keyRequirement: 'No published rule available — confirm with admissions',
      acceptedExamsDisplay: 'Confirm with admissions',
      duration: unruled?.duration ?? 'Confirm with admissions',
      feePerYearDisplay: unruled?.feePerYearDisplay ?? 'Confirm with admissions',
      offerEscalation: true,
    };
  }

  const catalogInfo = getCatalogDisplayForRule(rule);
  const reasons: string[] = [];
  const missingDetails: string[] = [];
  let disqualified = false;
  let needsVerification = rule.confidence === 'confirm';

  const hasValidClass12Pct =
    typeof input.class12Percent === 'number' &&
    Number.isFinite(input.class12Percent) &&
    input.class12Percent >= 0 &&
    input.class12Percent <= 100;

  const hasValidGradPct =
    typeof input.graduationPercent === 'number' &&
    Number.isFinite(input.graduationPercent) &&
    input.graduationPercent >= 0 &&
    input.graduationPercent <= 100;

  const subjects = Array.isArray(input.subjects) ? input.subjects : [];
  const subjectsKnown =
    subjects.length > 0 || Boolean(input.subjectsExplicitlySpecified);

  if (rule.qualificationLevel === 'class12') {
    // 1. Class 12 percentage check
    if (hasValidClass12Pct && rule.minPercentage !== null) {
      const pct = input.class12Percent as number;
      if (pct >= rule.minPercentage) {
        reasons.push(
          `Class 12 percentage ${pct}% meets the ${rule.minPercentage}% minimum.`,
        );
      } else {
        reasons.push(
          `Class 12 percentage ${pct}% is below the ${rule.minPercentage}% minimum.`,
        );
        disqualified = true;
      }
    } else if (rule.minPercentage !== null) {
      missingDetails.push('Class 12 percentage');
      reasons.push(
        `Class 12 percentage is missing (minimum ${rule.minPercentage}% required).`,
      );
    }

    // 2. Subjects / stream check
    if (rule.requiredSubjects.length > 0) {
      if (!subjectsKnown) {
        const reqNames = rule.requiredSubjects.map((s) => SUBJECT_LABELS[s]).join(', ');
        missingDetails.push(`Class 12 subjects (${reqNames} required)`);
        reasons.push(`Class 12 subjects were not specified (${reqNames} required).`);
      } else {
        for (const req of rule.requiredSubjects) {
          if (subjects.includes(req)) {
            reasons.push(`${SUBJECT_LABELS[req]} is selected and meets the subject requirement.`);
          } else {
            reasons.push(`${SUBJECT_LABELS[req]} is required and was not selected.`);
            disqualified = true;
          }
        }
      }
    } else if (rule.anyStreamAccepted) {
      if (input.class12Stream) {
        reasons.push(
          `Class 12 stream (${STREAM_LABELS[input.class12Stream]}) is eligible because any stream is accepted.`,
        );
      } else {
        reasons.push('Any Class 12 stream is accepted.');
      }
    }

    // 3. Class 12 completion status
    if (input.class12Status === 'appearing') {
      reasons.push(
        'Class 12 status is Appearing (final result is not yet complete, so additional verification applies).',
      );
      needsVerification = true;
    } else if (input.class12Status === 'appeared') {
      reasons.push('Class 12 status is Appeared (completed).');
    }
  } else if (rule.qualificationLevel === 'bachelor') {
    // MBA
    if (input.graduationQualification === 'none') {
      reasons.push("A Bachelor's degree is required for MBA.");
      disqualified = true;
    } else if (hasValidGradPct) {
      const pct = input.graduationPercent as number;
      if (rule.minPercentage !== null && pct >= rule.minPercentage) {
        reasons.push(
          `Graduation percentage ${pct}% meets the ${rule.minPercentage}% minimum for MBA.`,
        );
      } else if (rule.minPercentage !== null) {
        reasons.push(
          `Graduation percentage ${pct}% is below the ${rule.minPercentage}% minimum for MBA.`,
        );
        disqualified = true;
      }
    } else {
      missingDetails.push("Bachelor's degree graduation percentage");
      reasons.push("Bachelor's degree graduation percentage was not provided.");
    }
  } else if (rule.qualificationLevel === 'btech') {
    // M.Tech
    if (
      input.graduationQualification === 'none' ||
      input.graduationQualification === 'bachelor'
    ) {
      reasons.push(
        'A B.Tech degree is specified in the published rule for M.Tech (confirm equivalent degrees with admissions).',
      );
      disqualified = true;
    } else if (input.graduationQualification === 'btech') {
      reasons.push('B.Tech degree is selected.');
    } else {
      missingDetails.push('Confirmation of B.Tech degree');
      reasons.push('B.Tech degree status was not confirmed.');
    }

    if (hasValidGradPct && rule.minPercentage !== null) {
      const pct = input.graduationPercent as number;
      if (pct >= rule.minPercentage) {
        reasons.push(
          `Graduation percentage ${pct}% meets the ~${rule.minPercentage}% minimum.`,
        );
      } else {
        reasons.push(
          `Graduation percentage ${pct}% is below the ~${rule.minPercentage}% requirement.`,
        );
        disqualified = true;
      }
    } else if (rule.minPercentage !== null) {
      missingDetails.push('Graduation (B.Tech) percentage');
      reasons.push('Graduation percentage was not provided (about 55% required).');
    }
  } else if (rule.qualificationLevel === 'graduation_maths') {
    // MCA
    if (input.graduationQualification === 'none') {
      reasons.push('Graduation with Mathematics is required for MCA.');
      disqualified = true;
    } else if (!input.graduationQualification && !hasValidGradPct) {
      missingDetails.push('Graduation qualification status');
      reasons.push('Graduation status was not confirmed.');
    } else {
      reasons.push('Graduation qualification recorded.');
    }

    const hasMaths =
      input.graduationMaths === true || subjects.includes('mathematics');
    if (input.graduationMaths === false && !subjects.includes('mathematics')) {
      reasons.push('Mathematics in graduation is required and was not confirmed.');
      disqualified = true;
    } else if (
      input.graduationMaths === undefined &&
      !subjectsKnown
    ) {
      missingDetails.push('Mathematics in graduation / qualifying level');
      reasons.push('Mathematics background was not specified for MCA.');
    } else if (hasMaths) {
      reasons.push('Mathematics requirement is met.');
    } else if (subjectsKnown) {
      reasons.push('Mathematics is required and was not selected.');
      disqualified = true;
    }

    if (hasValidGradPct) {
      reasons.push(
        `Graduation percentage ${input.graduationPercent}% noted (no fixed percentage cut-off is listed in the published rule; confirm with admissions).`,
      );
    }
  } else if (rule.qualificationLevel === 'masters') {
    // PhD
    if (
      input.graduationQualification &&
      input.graduationQualification !== 'masters'
    ) {
      reasons.push("A Master's degree with minimum 55% is required for PhD.");
      disqualified = true;
    } else if (input.graduationQualification === 'masters') {
      reasons.push("Master's degree qualification selected.");
    } else {
      missingDetails.push("Confirmation of Master's degree");
      reasons.push("Master's degree qualification was not confirmed.");
    }

    if (hasValidGradPct && rule.minPercentage !== null) {
      const pct = input.graduationPercent as number;
      if (pct >= rule.minPercentage) {
        reasons.push(
          `Master's / qualifying percentage ${pct}% meets the ${rule.minPercentage}% minimum.`,
        );
      } else {
        reasons.push(
          `Master's / qualifying percentage ${pct}% is below the ${rule.minPercentage}% minimum.`,
        );
        disqualified = true;
      }
    } else if (rule.minPercentage !== null) {
      missingDetails.push("Master's degree percentage");
      reasons.push("Master's degree percentage was not provided (55% minimum required).");
    }
  }

  // Rule confidence & notes
  if (rule.note) {
    reasons.push(rule.note);
  } else if (rule.confidence === 'confirm') {
    reasons.push(
      'This published rule is marked for additional confirmation with admissions.',
    );
  }
  if (rule.additionalStageNote) {
    reasons.push(`Additional selection stage: ${rule.additionalStageNote}.`);
  }

  const examReason = buildEntranceExamReason(rule.acceptedExams, input.entranceExams);
  if (examReason) {
    reasons.push(examReason);
  }

  // Determine exact deterministic outcome
  let outcome: EligibilityOutcome;
  if (disqualified) {
    outcome = 'Not eligible under the published criteria';
  } else if (missingDetails.length > 0) {
    outcome = 'More information required';
  } else if (needsVerification) {
    outcome = 'Potentially eligible, additional verification required';
  } else {
    outcome = 'Eligible';
  }

  return {
    programmeId: rule.id,
    programmeName: rule.programmeName,
    degreeLevel: rule.degreeLevel,
    outcome,
    hasPublishedRule: true,
    confidence: rule.confidence,
    reasons,
    missingDetails,
    entranceExamNote: ENTRANCE_EXAM_NOTE,
    class10Note,
    sourceUrl: rule.sourceUrl,
    lastVerified: rule.lastVerified,
    keyRequirement: rule.ruleSummary,
    acceptedExamsDisplay: formatAcceptedExams(rule.acceptedExams),
    duration: catalogInfo.duration,
    feePerYearDisplay: catalogInfo.feePerYearDisplay,
    offerEscalation: outcome === 'More information required',
  };
}

export function evaluateMultipleProgrammes(
  programmeIds: string[],
  input: EligibilityCheckerInput,
): ProgrammeEligibilityResult[] {
  const uniqueIds = Array.from(new Set(programmeIds.filter(Boolean)));
  return uniqueIds.map((id) => evaluateProgrammeEligibility(id, input));
}

export function profileToEligibilityInput(
  profile: StudentProfile | null | undefined,
): EligibilityCheckerInput {
  if (!profile) return {};
  return {
    class10Percent: profile.class10Percent ?? null,
    class10Board: profile.class10Board,
    class12Percent: profile.class12Percent ?? null,
    class12Stream: profile.class12Stream,
    subjects: profile.subjects,
    subjectsExplicitlySpecified: Array.isArray(profile.subjects) && profile.subjects.length > 0,
    class12Status: profile.class12Status,
    graduationPercent: profile.graduationPercent ?? null,
    graduationQualification: profile.graduationQualification,
    graduationMaths: profile.graduationMaths,
    entranceExams: profile.entranceExams,
  };
}

export interface ParsedFreeTextEligibilityQuery {
  isEligibilityCheck: boolean;
  programmeIds: string[];
  input: EligibilityCheckerInput;
  unmatchedProgrammeMention?: string;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function aliasMatchesText(lowerText: string, alias: string): boolean {
  const pattern = escapeRegex(alias.toLowerCase()).replace(/\s+/g, '\\s+');
  const rx = new RegExp(`(?:^|[^a-z0-9])${pattern}(?:$|[^a-z0-9])`, 'i');
  return rx.test(lowerText);
}

/**
 * Deterministically parses a free-text user question (e.g.
 * "Am I eligible for BCA with 55 percent in Commerce without maths?")
 * and extracts target programmes + academic inputs.
 */
export function parseFreeTextEligibilityQuery(
  rawText: string,
  savedProfile?: StudentProfile | null,
): ParsedFreeTextEligibilityQuery {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Personal or conditional eligibility check cues (must NOT capture general "what is the eligibility criteria?" questions unless personal stats/saved profile or conditional facts are present)
  const hasPersonalCue =
    /\b(am\s+i|i\s+am|i'm|can\s+i|could\s+i|will\s+i|do\s+i\s+qualify|check\s+(?:my\s+)?eligibility|i\s+have\s+\d+|i\s+scored|i\s+got|with\s+\d+(?:\.\d+)?\s*(?:%|percent)|without\s+(?:math|maths|mathematics|physics|chemistry|biology|pcm|pcb)|in\s+(?:commerce|arts|humanities|pcm|pcb)\b|kya\s+main|mere\s+\d+)\b/i.test(
      lower,
    );

  const hasEligibilityWord = /\b(eligib\w*|qualify|पात्र|योग्य)\b/i.test(lower);

  const matchedRuleIds: string[] = [];
  // Check longer/more specific aliases first (e.g. ba llb before bba)
  const orderedRules = [...ELIGIBILITY_RULES].sort((a, b) => {
    const maxA = Math.max(...a.aliases.map((x) => x.length));
    const maxB = Math.max(...b.aliases.map((x) => x.length));
    return maxB - maxA;
  });

  // Track masked spans so "ba llb" or "bba llb" does not also trigger standalone "bba"
  let maskedLower = lower;
  for (const rule of orderedRules) {
    const sortedAliases = [...rule.aliases].sort((a, b) => b.length - a.length);
    for (const alias of sortedAliases) {
      if (aliasMatchesText(maskedLower, alias)) {
        matchedRuleIds.push(rule.id);
        const pattern = escapeRegex(alias.toLowerCase()).replace(/\s+/g, '\\s+');
        maskedLower = maskedLower.replace(new RegExp(pattern, 'gi'), ' ');
        break;
      }
    }
  }

  // Also check unruled programmes (e.g. B.Com, B.Pharm, D.Pharm, B.Sc, BA, B.Ed, LLM, M.Sc, MA, M.Pharm)
  const matchedUnruledIds: string[] = [];
  for (const unruled of UNRULED_PROGRAMMES) {
    const sortedAliases = [...unruled.aliases].sort((a, b) => b.length - a.length);
    for (const alias of sortedAliases) {
      if (aliasMatchesText(maskedLower, alias)) {
        matchedUnruledIds.push(unruled.id);
        const pattern = escapeRegex(alias.toLowerCase()).replace(/\s+/g, '\\s+');
        maskedLower = maskedLower.replace(new RegExp(pattern, 'gi'), ' ');
        break;
      }
    }
  }

  const allProgrammeIds = Array.from(new Set([...matchedRuleIds, ...matchedUnruledIds]));

  const hasProfileStats = Boolean(
    savedProfile &&
      (typeof savedProfile.class12Percent === 'number' ||
        typeof savedProfile.graduationPercent === 'number' ||
        (savedProfile.subjects && savedProfile.subjects.length > 0)),
  );

  const hasAcademicStatsInQuery =
    /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/i.test(lower) ||
    /\b(?:without|no|non)\s+(?:\w+\s+)?(?:math|maths|mathematics|physics|chemistry|biology|pcm|pcb)\b/i.test(
      lower,
    ) ||
    /\b(?:in|with|having)\s+(?:pcm|pcb|commerce|arts|humanities)\b/i.test(lower);

  const asksPersonalQualification =
    /\b(am\s+i|do\s+i\s+qualify|check\s+(?:my\s+)?eligibility|kya\s+main\s+.*eligible)\b/i.test(
      lower,
    ) ||
    (/\b(can\s+i|could\s+i|will\s+i)\b/i.test(lower) &&
      (hasEligibilityWord || hasAcademicStatsInQuery || /\b(apply|get\s+admission|join|pursue|take)\b/i.test(lower)));

  // Trigger ONLY when the user is actually asking a personal or conditional eligibility check
  const isEligibilityTrigger =
    asksPersonalQualification || (hasEligibilityWord && (hasPersonalCue || hasProfileStats));

  if (!isEligibilityTrigger || (allProgrammeIds.length === 0 && !hasEligibilityWord)) {
    return {
      isEligibilityCheck: false,
      programmeIds: [],
      input: {},
    };
  }

  // Start from saved profile if available, then override with explicit facts in the message
  const baseInput: EligibilityCheckerInput = profileToEligibilityInput(savedProfile);

  // If the user explicitly states a hypothetical stream or subject condition in this query,
  // don't carry over contradictory subjects from a previously saved profile.
  const hasExplicitStreamOrSubjectCondition =
    /\b(pcm|pcb|commerce|arts|humanities|without\s+(?:math|maths|mathematics|physics|chemistry|biology|pcm|pcb))\b/i.test(
      lower,
    );
  const extractedSubjects = new Set<EligibilitySubject>(
    hasExplicitStreamOrSubjectCondition ? [] : (baseInput.subjects ?? []),
  );
  let parsedSubjectsExplicitly = hasExplicitStreamOrSubjectCondition
    ? false
    : Boolean(baseInput.subjectsExplicitlySpecified);

  // Parse percentages (handle both "65%" and "65 percent" without requiring \b after %)
  const gradPctMatch =
    /\b(?:graduat\w*|bachelor'?s?|master'?s?|pg|(?:completed|after|from|in)\s+b\.?\s*tech)\b[^.\n]{0,25}?(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/i.exec(
      lower,
    ) ||
    /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)[^.\n]{0,25}?\b(?:graduat\w*|bachelor'?s?|master'?s?|in\s+b\.?\s*tech)\b/i.exec(
      lower,
    );

  const class12PctMatch =
    /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/i.exec(lower);

  if (gradPctMatch) {
    const val = Number.parseFloat(gradPctMatch[1]);
    if (Number.isFinite(val) && val >= 0 && val <= 100) {
      baseInput.graduationPercent = val;
    }
  } else if (class12PctMatch) {
    const val = Number.parseFloat(class12PctMatch[1]);
    if (Number.isFinite(val) && val <= 100 && val >= 0) {
      // If user only asks about PG (MBA/M.Tech/MCA/PhD), populate graduationPercent
      const pgOnly =
        allProgrammeIds.length > 0 &&
        allProgrammeIds.every((id) => ['mba', 'mtech', 'mca', 'phd'].includes(id));
      if (pgOnly) {
        baseInput.graduationPercent = val;
      } else {
        baseInput.class12Percent = val;
      }
    }
  }

  // Parse graduation qualification cues
  if (/\b(?:master'?s?\s+degree|m\.?\s*sc|m\.?\s*a|m\.?\s*tech|postgraduate)\b/i.test(lower)) {
    if (/\b(?:completed|have|with|got|scored|in\s+master)\b/i.test(lower) || gradPctMatch) {
      baseInput.graduationQualification = 'masters';
    }
  } else if (/\b(?:completed|have|with|from|in)\s+b\.?\s*tech\b/i.test(lower)) {
    baseInput.graduationQualification = 'btech';
  } else if (
    /\b(?:graduat\w*|bachelor'?s?|b\.?\s*sc|b\.?\s*com|bba|bca)\b/i.test(lower) &&
    allProgrammeIds.some((id) => ['mba', 'mca', 'mtech', 'phd'].includes(id))
  ) {
    baseInput.graduationQualification = 'bachelor';
  }

  // Parse stream
  if (/\bpcm\b/i.test(lower) && !/\bwithout\s+pcm\b/i.test(lower)) {
    baseInput.class12Stream = 'pcm';
    extractedSubjects.add('physics');
    extractedSubjects.add('chemistry');
    extractedSubjects.add('mathematics');
    parsedSubjectsExplicitly = true;
  } else if (/\bpcb\b/i.test(lower) && !/\bwithout\s+pcb\b/i.test(lower)) {
    baseInput.class12Stream = 'pcb';
    extractedSubjects.add('physics');
    extractedSubjects.add('chemistry');
    extractedSubjects.add('biology');
    parsedSubjectsExplicitly = true;
  } else if (/\bcommerce\b/i.test(lower)) {
    baseInput.class12Stream = 'commerce';
    extractedSubjects.add('commerce');
    parsedSubjectsExplicitly = true;
  } else if (/\b(arts|humanities)\b/i.test(lower)) {
    baseInput.class12Stream = 'arts';
    extractedSubjects.add('other');
    parsedSubjectsExplicitly = true;
  }

  // Explicit subject inclusions
  if (/\b(?:with|having|have|took|studied|and)\s+(?:physics)\b|\bphysics\b/i.test(lower)) {
    if (!/\bwithout\s+physics\b/i.test(lower)) {
      extractedSubjects.add('physics');
      parsedSubjectsExplicitly = true;
    }
  }
  if (/\bchemistry\b/i.test(lower) && !/\bwithout\s+chemistry\b/i.test(lower)) {
    extractedSubjects.add('chemistry');
    parsedSubjectsExplicitly = true;
  }
  if (
    /\b(math|maths|mathematics)\b/i.test(lower) &&
    !/\b(without|no|non|didn'?t\s+have|not\s+having)\s+(?:\w+\s+)?(math|maths|mathematics)\b/i.test(
      lower,
    )
  ) {
    extractedSubjects.add('mathematics');
    baseInput.graduationMaths = true;
    parsedSubjectsExplicitly = true;
  }
  if (/\bbiology\b/i.test(lower) && !/\bwithout\s+biology\b/i.test(lower)) {
    extractedSubjects.add('biology');
    parsedSubjectsExplicitly = true;
  }

  // Explicit subject exclusions ("without maths", "no maths", "without physics", etc.)
  if (
    /\b(without|no|non|didn'?t\s+have|did\s+not\s+have|not\s+having)\s+(?:\w+\s+)?(math|maths|mathematics)\b/i.test(
      lower,
    )
  ) {
    extractedSubjects.delete('mathematics');
    baseInput.graduationMaths = false;
    parsedSubjectsExplicitly = true;
  }
  if (/\bwithout\s+physics\b/i.test(lower)) {
    extractedSubjects.delete('physics');
    parsedSubjectsExplicitly = true;
  }
  if (/\bwithout\s+chemistry\b/i.test(lower)) {
    extractedSubjects.delete('chemistry');
    parsedSubjectsExplicitly = true;
  }
  if (/\bwithout\s+biology\b/i.test(lower)) {
    extractedSubjects.delete('biology');
    parsedSubjectsExplicitly = true;
  }
  if (/\bwithout\s+pcm\b/i.test(lower)) {
    extractedSubjects.delete('physics');
    extractedSubjects.delete('chemistry');
    extractedSubjects.delete('mathematics');
    parsedSubjectsExplicitly = true;
  }

  baseInput.subjects = Array.from(extractedSubjects);
  baseInput.subjectsExplicitlySpecified = parsedSubjectsExplicitly;

  // Class 12 status
  if (/\b(appearing|awaiting|result\s+awaited|not\s+(?:yet\s+)?completed|pursuing\s+12)\b/i.test(lower)) {
    baseInput.class12Status = 'appearing';
  } else if (/\b(passed|appeared|completed\s+(?:class\s*)?12)\b/i.test(lower)) {
    baseInput.class12Status = 'appeared';
  }

  // If no programme specified but user asked "What courses am I eligible for?"
  const targetIds =
    allProgrammeIds.length > 0
      ? allProgrammeIds
      : ELIGIBILITY_RULES.filter((r) => r.qualificationLevel === 'class12').map((r) => r.id);

  return {
    isEligibilityCheck: true,
    programmeIds: targetIds,
    input: baseInput,
  };
}

/**
 * Formats a deterministic chat markdown response from the evaluated eligibility results.
 * Emits [[ESCALATE]], [[SOURCE: ...]], [[FOLLOWUPS: ...]], [[JOURNEY: admission]].
 */
export function formatDeterministicEligibilityReply(
  evaluations: ProgrammeEligibilityResult[],
): string {
  const lines: string[] = [];
  const anyMissingRuleOrInfo = evaluations.some((e) => !e.hasPublishedRule || e.offerEscalation);
  const allMissingRule = evaluations.every((e) => !e.hasPublishedRule);

  if (evaluations.length === 1) {
    const res = evaluations[0];
    lines.push(
      `**${res.programmeName} (${res.degreeLevel}) — ${res.outcome}**`,
    );
    lines.push('');
    lines.push('**Reasons:**');
    for (const reason of res.reasons) {
      lines.push(`- ${reason}`);
    }
    if (res.missingDetails.length > 0) {
      lines.push('');
      lines.push('**Missing details:**');
      for (const item of res.missingDetails) {
        lines.push(`- ${item}`);
      }
    }
    if (res.class10Note) {
      lines.push('');
      lines.push(`*${res.class10Note}*`);
    }
    lines.push('');
    lines.push(`- **Entrance exam note:** ${res.entranceExamNote}.`);
    lines.push(
      `- **Source:** Official Admissions Portal (Last verified: **${res.lastVerified}**)`,
    );
  } else {
    lines.push('**Eligibility Check Summary**');
    lines.push('');
    for (const res of evaluations) {
      lines.push(`- **${res.programmeName} (${res.degreeLevel}):** **${res.outcome}**`);
      for (const reason of res.reasons.slice(0, 3)) {
        lines.push(`  - ${reason}`);
      }
      if (res.missingDetails.length > 0) {
        lines.push(`  - Missing details: ${res.missingDetails.join(', ')}`);
      }
    }
    lines.push('');
    lines.push(`- **Entrance exam note:** ${ENTRANCE_EXAM_NOTE}.`);
    lines.push(
      `- **Source:** Official Admissions Portal (Last verified: **${ELIGIBILITY_LAST_VERIFIED}**)`,
    );
  }

  lines.push('');
  lines.push(`*${ADVISORY_ELIGIBILITY_DISCLAIMER}*`);

  if (anyMissingRuleOrInfo) {
    lines.push('[[ESCALATE]]');
  }
  lines.push(allMissingRule ? '[[SOURCE: unavailable]]' : '[[SOURCE: eligibility]]');
  lines.push(
    '[[FOLLOWUPS: Open Eligibility Checker | Compare programmes | Admission process]]',
  );
  lines.push('[[JOURNEY: admission]]');

  return lines.join('\n');
}
