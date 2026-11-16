export interface ProgrammeNarrativeItem {
  programmeId: string;
  whyItFits: string;
  whatToWorkOn: string;
}

export interface AssessmentNarrativePayload {
  strengths: string[];
  programmeNarratives: ProgrammeNarrativeItem[];
  nextSteps: string[];
}

export interface NarrativeValidationResult {
  valid: boolean;
  narrative: AssessmentNarrativePayload | null;
  reason?: string;
}

const BANNED_PSYCH_AND_CLINICAL_RE =
  /\b(iq|eq\s*score|personality\s*type|diagnos(?:is|tic|ed|ing)|clinical|mbti|myers[\s-]*briggs|enneagram|big[\s-]*five|neuroticism|disorder|syndrome|psychometric\s+diagnosis)\b/i;

const UNGROUNDED_CLAIMS_RE =
  /\b(ranked\s*#?\d+|nirf\s*#?\d+|top\s*\d+\s*university|highest\s+package|average\s+package|\d+(?:\.\d+)?\s*lpa\b|guaranteed\s+(?:job|placement|admission|scholarship|salary|seat)|100%\s*placement)\b/i;

export const GROUNDED_SCHOLARSHIP_NOTE = {
  title: 'Scholarships & Financial Assistance Note (Confirm with admissions)',
  summary:
    'KRMU offers merit-based scholarships (considering Class 12 or graduation marks and entrance exam performance; reported Class 12 tuition-only slabs: 90%+ = 100%, 85–<90% = 35%, 80–<85% = 25%, 75–<80% = 10%), alongside reported Shero (female applicants), sports, defence, sibling scholarships, and bank-facilitated education loans. Maintenance typically requires academic standing and attendance (reported 75%+ for some scholarships).',
  disclaimer:
    'Scholarships are not guaranteed; confirm current 2026-27 slabs, applicability, and conditions with the admissions office.',
} as const;

export const ASSESSMENT_REPORT_SOURCES = [
  {
    label: 'KRMU Official Admissions Portal (Eligibility, Applications & Fees 2026-27)',
    url: 'https://admissions.krmangalam.edu.in',
  },
  {
    label: 'K.R. Mangalam University Official Website (Programmes & Scholarships)',
    url: 'https://krmangalam.edu.in',
  },
] as const;

export const REPORT_RESULT_DISCLAIMER =
  'Guidance tool, not a clinical or official test. A human counsellor can review your results.';

export function validateNarrativeJson(
  raw: unknown,
  expectedProgrammeIds: string[],
): NarrativeValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, narrative: null, reason: 'Narrative payload is not an object.' };
  }

  const obj = raw as Record<string, unknown>;
  const rawStrengths = obj.strengths;
  const rawProgrammes = obj.programmeNarratives;
  const rawNextSteps = obj.nextSteps;

  if (!Array.isArray(rawStrengths) || rawStrengths.length < 2 || rawStrengths.length > 6) {
    return { valid: false, narrative: null, reason: 'Invalid strengths array.' };
  }
  const strengths = rawStrengths
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 4)
    .map((s) => s.trim().slice(0, 320));
  if (strengths.length < 2) {
    return { valid: false, narrative: null, reason: 'Insufficient valid strength items.' };
  }

  if (!Array.isArray(rawNextSteps) || rawNextSteps.length < 2 || rawNextSteps.length > 6) {
    return { valid: false, narrative: null, reason: 'Invalid nextSteps array.' };
  }
  const nextSteps = rawNextSteps
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 4)
    .map((s) => s.trim().slice(0, 320));
  if (nextSteps.length < 2) {
    return { valid: false, narrative: null, reason: 'Insufficient valid nextSteps items.' };
  }

  if (!Array.isArray(rawProgrammes)) {
    return { valid: false, narrative: null, reason: 'programmeNarratives must be an array.' };
  }

  const expectedSet = new Set(expectedProgrammeIds);
  const seenIds = new Set<string>();
  const programmeNarratives: ProgrammeNarrativeItem[] = [];

  for (const item of rawProgrammes) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const programmeId = typeof rec.programmeId === 'string' ? rec.programmeId.trim() : '';
    const whyItFits = typeof rec.whyItFits === 'string' ? rec.whyItFits.trim() : '';
    const whatToWorkOn = typeof rec.whatToWorkOn === 'string' ? rec.whatToWorkOn.trim() : '';

    if (
      !programmeId ||
      !expectedSet.has(programmeId) ||
      seenIds.has(programmeId) ||
      whyItFits.length < 10 ||
      whatToWorkOn.length < 8
    ) {
      return {
        valid: false,
        narrative: null,
        reason: `Invalid narrative item for programme "${programmeId || 'unknown'}".`,
      };
    }

    seenIds.add(programmeId);
    programmeNarratives.push({
      programmeId,
      whyItFits: whyItFits.slice(0, 650),
      whatToWorkOn: whatToWorkOn.slice(0, 450),
    });
  }

  if (expectedSet.size > 0 && seenIds.size !== expectedSet.size) {
    return {
      valid: false,
      narrative: null,
      reason: 'Missing narrative for one or more recommended programmes.',
    };
  }

  const combinedText = [
    ...strengths,
    ...nextSteps,
    ...programmeNarratives.flatMap((p) => [p.whyItFits, p.whatToWorkOn]),
  ].join('\n');

  if (BANNED_PSYCH_AND_CLINICAL_RE.test(combinedText)) {
    return {
      valid: false,
      narrative: null,
      reason: 'Narrative contained banned IQ, diagnosis, or psychology labels.',
    };
  }

  if (UNGROUNDED_CLAIMS_RE.test(combinedText)) {
    return {
      valid: false,
      narrative: null,
      reason: 'Narrative contained ungrounded ranking, placement, or guarantee claims.',
    };
  }

  return {
    valid: true,
    narrative: {
      strengths,
      programmeNarratives,
      nextSteps,
    },
  };
}
