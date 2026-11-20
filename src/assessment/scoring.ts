import {
  evaluateProgrammeEligibility,
  type EligibilityCheckerInput,
  type EligibilityOutcome,
} from '../utils/eligibilityEngine';
import type {
  AssessmentStatusLabel,
  AssessmentType,
  FitLevel,
} from '../types/platform';
import {
  APTITUDE_QUESTIONS,
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  ASSESSMENT_PARTS,
  ASSESSMENT_TITLE,
  INTEREST_FORCED_CHOICE_QUESTIONS,
  PREFERENCE_QUESTIONS,
  QUICK_INDICATIVE_LABEL,
  SJT_QUESTIONS,
  type AptitudeArea,
  type InterestDimension,
  type OptionLetter,
  type PreferencePole,
  type WorkStyleTrait,
} from './questions';
import {
  APTITUDE_AREAS,
  INTEREST_DIMENSIONS,
  PROGRAMME_ASSESSMENT_PROFILES,
  type DraftFamilyId,
  type ProgrammeAssessmentProfile,
} from './programmeProfiles';

export type WorkStyleIndicatorLevel = 'high' | 'medium' | 'low';

export type CareerGoalFocus =
  | 'open'
  | DraftFamilyId;

export interface AssessmentAttemptScope {
  aptitudeQuestionIds?: readonly string[];
  sjtQuestionIds?: readonly string[];
  interestQuestionIds?: readonly string[];
  preferenceQuestionIds?: readonly string[];
}

export interface AssessmentSubmissionInput {
  attemptId?: string;
  assessmentType?: AssessmentType;
  level: 'UG' | 'PG';
  eligibilityInput?: EligibilityCheckerInput;
  careerGoal?: CareerGoalFocus;
  aptitudeAnswers: Record<string, OptionLetter | undefined>;
  sjtAnswers: Record<string, OptionLetter | undefined>;
  interestAnswers: Record<string, 'A' | 'B' | undefined>;
  preferenceAnswers: Record<string, 'A' | 'B' | undefined>;
}

export interface AptitudeAreaScore {
  area: AptitudeArea;
  label: string;
  correct: number;
  total: number;
  percent: number;
}

export interface WorkStyleIndicator {
  style: WorkStyleTrait;
  label: string;
  level: WorkStyleIndicatorLevel;
  count: number;
  totalItems: number;
  percent?: number;
  description: string;
}

export interface InterestDimensionScore {
  dimension: InterestDimension;
  rawCount: number;
  appearances: number;
  percent: number;
}

export interface PreferenceProfileSummary {
  creativeVsStructured: 'creative' | 'structured' | 'balanced';
  leaderVsSpecialist: 'leader' | 'specialist' | 'balanced';
  creativeCount: number;
  structuredCount: number;
  leaderCount: number;
  specialistCount: number;
}

export interface RecommendationBreakdown {
  aptitudeFitPercent?: number;
  aptitudeWeightedContribution?: number;
  interestFitPercent?: number;
  interestWeightedContribution?: number;
  goalPreferenceFitPercent?: number;
  goalPreferenceWeightedContribution?: number;
  aptitudeAreaAlignment: Array<{
    area: AptitudeArea;
    areaLabel: string;
    userPercent: number;
    programmeWeight: number;
  }>;
  interestAlignment: Array<{
    dimension: InterestDimension;
    userPercent: number;
    programmeWeight: number;
  }>;
  preferenceAlignment: {
    creativeNote: string;
    leadershipNote: string;
    goalNote: string;
  };
  eligibilityStatus: EligibilityOutcome;
  eligibilityReasons: string[];
  hasPublishedEligibilityRule: boolean;
  contributingFactors: string[];
}

export interface AssessedProgrammeMatch {
  programmeId: string;
  programmeName: string;
  school: ProgrammeAssessmentProfile['school'];
  degreeLevel: ProgrammeAssessmentProfile['degreeLevel'];
  duration: string;
  feePerYearDisplay: string;
  familyId: DraftFamilyId;
  familyLabel: string;
  draft: true;
  reviewedBy: 'pending counsellor review';
  fitLevel: FitLevel;
  oneLineReason: string;
  matchPercentage?: number;
  eligibilityStatus: EligibilityOutcome;
  eligibilityReasons: string[];
  breakdown: RecommendationBreakdown;
}

export interface CareerFitAssessmentResult {
  title: typeof ASSESSMENT_TITLE;
  parts: typeof ASSESSMENT_PARTS;
  disclaimer: typeof ASSESSMENT_GUIDANCE_DISCLAIMER;
  assessmentType: AssessmentType;
  isIndicative: boolean;
  statusLabel: AssessmentStatusLabel;
  indicativeLabel?: string;
  level: 'UG' | 'PG';
  aptitudeByArea: AptitudeAreaScore[];
  workStyleIndicators: WorkStyleIndicator[];
  interestProfile: InterestDimensionScore[];
  topInterestDimensions: InterestDimension[];
  preferenceProfile: PreferenceProfileSummary;
  topRecommendations: AssessedProgrammeMatch[];
  flaggedIneligibleProgrammes: AssessedProgrammeMatch[];
  moreInformationRequiredProgrammes: AssessedProgrammeMatch[];
}

export function computeFitLevel(matchPercentage: number): FitLevel {
  if (matchPercentage >= 70) return 'Strong fit';
  if (matchPercentage >= 50) return 'Good fit';
  return 'Possible fit';
}

export function pickPrimaryAssessmentResult<
  T extends { assessmentType?: AssessmentType; createdAtIso?: string },
>(items: readonly T[]): T | null {
  if (!items || items.length === 0) return null;
  const sorted = [...items].sort((a, b) => {
    const ta = a.createdAtIso ? Date.parse(a.createdAtIso) : 0;
    const tb = b.createdAtIso ? Date.parse(b.createdAtIso) : 0;
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });
  const latestDetailed = sorted.find(
    (item) => (item.assessmentType ?? 'detailed') === 'detailed',
  );
  return latestDetailed ?? sorted[0] ?? null;
}

const APTITUDE_AREA_LABELS: Record<AptitudeArea, string> = {
  logical: 'Logical Reasoning',
  numerical: 'Numerical Reasoning',
  verbal: 'Verbal Reasoning',
  pattern: 'Pattern & Spatial Reasoning',
};

const WORK_STYLE_META: Record<
  WorkStyleTrait,
  { label: string; highDesc: string; medDesc: string; lowDesc: string }
> = {
  teamwork: {
    label: 'Teamwork',
    highDesc: 'Frequently chooses collaborative coordination and shared group problem-solving.',
    medDesc: 'Balances group coordination with independent execution.',
    lowDesc: 'Tends to reach for individual action before group coordination.',
  },
  self_control: {
    label: 'Self-control',
    highDesc: 'Consistently prioritises calm verification and steady pacing under pressure.',
    medDesc: 'Uses composed, methodical responses in select situations.',
    lowDesc: 'Tends toward immediate action or interpersonal outreach ahead of solo pacing.',
  },
  empathy: {
    label: 'Empathy',
    highDesc: 'Often checks in on peers’ perspectives and supports teammates constructively.',
    medDesc: 'Shows situational awareness of peer needs alongside task focus.',
    lowDesc: 'Focuses primarily on task logistics or structure before emotional check-ins.',
  },
  initiative: {
    label: 'Initiative',
    highDesc: 'Readily takes ownership to prototype solutions, escalate early, or organise action.',
    medDesc: 'Steps forward proactively when gaps appear.',
    lowDesc: 'Prefers consensus-building or calm preparation before taking the lead.',
  },
};

export interface AptitudeAnswerLookup {
  [questionId: string]: { correctOption: OptionLetter };
}

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

function scopeQuestionsByIds<T extends { id: string }>(
  items: readonly T[],
  allowedIds?: readonly string[],
): readonly T[] {
  if (!allowedIds) return items;
  const idSet = new Set(allowedIds);
  return items.filter((item) => idSet.has(item.id));
}

export function computeAptitudeByArea(
  aptitudeAnswers: Record<string, OptionLetter | undefined>,
  answerKey: AptitudeAnswerLookup,
  attemptAptitudeIds?: readonly string[],
): AptitudeAreaScore[] {
  const scopedPool = scopeQuestionsByIds(APTITUDE_QUESTIONS, attemptAptitudeIds);
  return APTITUDE_AREAS.map((area) => {
    const areaQuestions = scopedPool.filter((q) => q.area === area);
    const total = areaQuestions.length;
    let correct = 0;
    for (const q of areaQuestions) {
      const keyEntry = answerKey[q.id];
      const chosen = aptitudeAnswers[q.id];
      if (keyEntry && chosen && chosen === keyEntry.correctOption) {
        correct += 1;
      }
    }
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    return {
      area,
      label: APTITUDE_AREA_LABELS[area],
      correct,
      total,
      percent,
    };
  });
}

export function computeWorkStyleIndicators(
  sjtAnswers: Record<string, OptionLetter | undefined>,
  attemptSjtIds?: readonly string[],
  includePercent = true,
): WorkStyleIndicator[] {
  const counts: Record<WorkStyleTrait, number> = {
    teamwork: 0,
    self_control: 0,
    empathy: 0,
    initiative: 0,
  };

  const scopedItems = scopeQuestionsByIds(SJT_QUESTIONS, attemptSjtIds);
  for (const item of scopedItems) {
    const chosenId = sjtAnswers[item.id];
    const opt = item.options.find((o) => o.id === chosenId);
    if (opt) {
      counts[opt.style] += 1;
    }
  }

  const totalItems = scopedItems.length;
  const traits: WorkStyleTrait[] = ['teamwork', 'self_control', 'empathy', 'initiative'];

  // No total score is calculated or returned — only per-style qualitative indicators based on percentages.
  return traits.map((trait) => {
    const count = counts[trait];
    const percent = totalItems > 0 ? Math.round((count / totalItems) * 100) : 0;
    const level: WorkStyleIndicatorLevel =
      percent >= 33 ? 'high' : percent >= 17 ? 'medium' : 'low';
    const meta = WORK_STYLE_META[trait];
    const description =
      level === 'high' ? meta.highDesc : level === 'medium' ? meta.medDesc : meta.lowDesc;
    return {
      style: trait,
      label: meta.label,
      level,
      count,
      totalItems,
      ...(includePercent ? { percent } : {}),
      description,
    };
  });
}

export function computeInterestProfile(
  interestAnswers: Record<string, 'A' | 'B' | undefined>,
  preferenceAnswers: Record<string, 'A' | 'B' | undefined>,
  attemptInterestIds?: readonly string[],
  attemptPreferenceIds?: readonly string[],
): {
  interestProfile: InterestDimensionScore[];
  topInterestDimensions: InterestDimension[];
  preferenceProfile: PreferenceProfileSummary;
} {
  const rawCounts: Record<InterestDimension, number> = {
    People: 0,
    Data: 0,
    Things: 0,
    Ideas: 0,
  };
  const appearances: Record<InterestDimension, number> = {
    People: 0,
    Data: 0,
    Things: 0,
    Ideas: 0,
  };

  const scopedInterests = scopeQuestionsByIds(
    INTEREST_FORCED_CHOICE_QUESTIONS,
    attemptInterestIds,
  );
  for (const q of scopedInterests) {
    for (const opt of q.options) {
      appearances[opt.dimension] += 1;
    }
    const chosen = interestAnswers[q.id];
    const opt = q.options.find((o) => o.id === chosen);
    if (opt) {
      rawCounts[opt.dimension] += 1;
    }
  }

  const interestProfile: InterestDimensionScore[] = INTEREST_DIMENSIONS.map((dim) => {
    const app = appearances[dim];
    const raw = rawCounts[dim];
    const percent = app > 0 ? Math.round((raw / app) * 100) : 0;
    return {
      dimension: dim,
      rawCount: raw,
      appearances: app,
      percent,
    };
  });

  const sortedDims = [...interestProfile]
    .sort((a, b) => b.percent - a.percent || b.rawCount - a.rawCount)
    .map((item) => item.dimension);

  const poleCounts: Record<PreferencePole, number> = {
    creative: 0,
    structured: 0,
    leader: 0,
    specialist: 0,
  };

  const scopedPrefs = scopeQuestionsByIds(PREFERENCE_QUESTIONS, attemptPreferenceIds);
  for (const pq of scopedPrefs) {
    const chosen = preferenceAnswers[pq.id];
    const opt = pq.options.find((o) => o.id === chosen);
    if (opt) {
      poleCounts[opt.pole] += 1;
    }
  }

  const creativeTotal = poleCounts.creative + poleCounts.structured;
  const creativePct =
    creativeTotal > 0 ? Math.round((poleCounts.creative / creativeTotal) * 100) : 50;
  const structuredPct =
    creativeTotal > 0 ? Math.round((poleCounts.structured / creativeTotal) * 100) : 50;

  const creativeVsStructured: PreferenceProfileSummary['creativeVsStructured'] =
    creativePct > structuredPct
      ? 'creative'
      : structuredPct > creativePct
        ? 'structured'
        : 'balanced';

  const leaderTotal = poleCounts.leader + poleCounts.specialist;
  const leaderPct =
    leaderTotal > 0 ? Math.round((poleCounts.leader / leaderTotal) * 100) : 50;
  const specialistPct =
    leaderTotal > 0 ? Math.round((poleCounts.specialist / leaderTotal) * 100) : 50;

  const leaderVsSpecialist: PreferenceProfileSummary['leaderVsSpecialist'] =
    leaderPct > specialistPct
      ? 'leader'
      : specialistPct > leaderPct
        ? 'specialist'
        : 'balanced';

  return {
    interestProfile,
    topInterestDimensions: sortedDims.slice(0, 2),
    preferenceProfile: {
      creativeVsStructured,
      leaderVsSpecialist,
      creativeCount: poleCounts.creative,
      structuredCount: poleCounts.structured,
      leaderCount: poleCounts.leader,
      specialistCount: poleCounts.specialist,
    },
  };
}

function matchesSelectedLevel(
  programmeLevel: ProgrammeAssessmentProfile['degreeLevel'],
  targetLevel: 'UG' | 'PG',
): boolean {
  if (targetLevel === 'PG') {
    return programmeLevel === 'PG';
  }
  return programmeLevel === 'UG' || programmeLevel === 'Integrated' || programmeLevel === 'Diploma';
}

function computeGoalPreferenceFit(
  profile: ProgrammeAssessmentProfile,
  prefs: PreferenceProfileSummary,
  careerGoal: CareerGoalFocus,
): {
  percent: number;
  creativeNote: string;
  leadershipNote: string;
  goalNote: string;
} {
  // 1. Creative vs Structured (40% of this 20% slice)
  let creativeFit = 65;
  let creativeNote = '';
  if (profile.creative) {
    if (prefs.creativeVsStructured === 'creative') {
      creativeFit = 100;
      creativeNote = 'Strong match: programme emphasises creative studios/open exploration and you prefer creative work.';
    } else if (prefs.creativeVsStructured === 'balanced') {
      creativeFit = 75;
      creativeNote = 'Balanced match: programme has creative exploration aligned with your flexible style.';
    } else {
      creativeFit = 45;
      creativeNote = 'Partial match: programme leans creative whereas you lean toward structured rubrics.';
    }
  } else {
    if (prefs.creativeVsStructured === 'structured') {
      creativeFit = 100;
      creativeNote = 'Strong match: programme builds on structured analytical frameworks that fit your preference.';
    } else if (prefs.creativeVsStructured === 'balanced') {
      creativeFit = 78;
      creativeNote = 'Balanced match: structured curriculum suits your adaptable work preference.';
    } else {
      creativeFit = 60;
      creativeNote = 'Moderate match: structured core curriculum alongside open-ended project work.';
    }
  }

  // 2. Leader vs Specialist (35% of this 20% slice)
  let leadershipFit = 65;
  let leadershipNote = '';
  if (profile.leadership) {
    if (prefs.leaderVsSpecialist === 'leader') {
      leadershipFit = 100;
      leadershipNote = 'Strong match: programme supports leadership and stakeholder roles matching your preference.';
    } else if (prefs.leaderVsSpecialist === 'balanced') {
      leadershipFit = 78;
      leadershipNote = 'Balanced match: offers leadership and domain tracks.';
    } else {
      leadershipFit = 55;
      leadershipNote = 'Moderate match: leadership-oriented family, while you lean toward deep specialist craft.';
    }
  } else {
    if (prefs.leaderVsSpecialist === 'specialist') {
      leadershipFit = 100;
      leadershipNote = 'Strong match: focuses on deep domain and technical specialist mastery.';
    } else if (prefs.leaderVsSpecialist === 'balanced') {
      leadershipFit = 78;
      leadershipNote = 'Balanced match: solid technical depth with team project opportunities.';
    } else {
      leadershipFit = 60;
      leadershipNote = 'Moderate match: specialist domain curriculum where leadership can grow in team projects.';
    }
  }

  // 3. Explicit Career Goal / Family Alignment (25% of this 20% slice)
  let goalFit = 75;
  let goalNote = 'Open career exploration across university tracks.';
  if (careerGoal !== 'open') {
    if (careerGoal === profile.familyId) {
      goalFit = 100;
      goalNote = `Direct match with your selected goal focus (${profile.familyLabel}).`;
    } else {
      goalFit = 40;
      goalNote = `Outside your primary selected focus, ranked for comparison based on aptitude & interests.`;
    }
  }

  const combined = Math.round(creativeFit * 0.4 + leadershipFit * 0.35 + goalFit * 0.25);
  return {
    percent: Math.max(0, Math.min(100, combined)),
    creativeNote,
    leadershipNote,
    goalNote,
  };
}

export function scoreCareerFitAssessment(
  submission: AssessmentSubmissionInput,
  answerKey: AptitudeAnswerLookup,
  attemptScope?: AssessmentAttemptScope,
): CareerFitAssessmentResult {
  const assessmentType: AssessmentType =
    submission.assessmentType === 'quick' ? 'quick' : 'detailed';
  const isQuick = assessmentType === 'quick';

  const aptitudeByArea = computeAptitudeByArea(
    submission.aptitudeAnswers,
    answerKey,
    attemptScope?.aptitudeQuestionIds,
  );
  const workStyleIndicators = computeWorkStyleIndicators(
    submission.sjtAnswers,
    attemptScope?.sjtQuestionIds,
    !isQuick,
  );
  const { interestProfile, topInterestDimensions, preferenceProfile } =
    computeInterestProfile(
      submission.interestAnswers,
      submission.preferenceAnswers,
      attemptScope?.interestQuestionIds,
      attemptScope?.preferenceQuestionIds,
    );

  const aptitudeMap = new Map<AptitudeArea, number>(
    aptitudeByArea.map((a) => [a.area, a.percent]),
  );
  const interestMap = new Map<InterestDimension, number>(
    interestProfile.map((i) => [i.dimension, i.percent]),
  );

  const level: 'UG' | 'PG' = submission.level === 'PG' ? 'PG' : 'UG';
  const careerGoal: CareerGoalFocus = submission.careerGoal ?? 'open';
  const eligInput: EligibilityCheckerInput = submission.eligibilityInput ?? {};

  const candidateProfiles = PROGRAMME_ASSESSMENT_PROFILES.filter((p) =>
    matchesSelectedLevel(p.degreeLevel, level),
  );

  interface InternalScoredCandidate {
    scoreForSort: number;
    match: AssessedProgrammeMatch;
  }

  const evaluatedCandidates: InternalScoredCandidate[] = candidateProfiles.map((profile) => {
    // 1. Aptitude Fit (50% weight)
    let aptitudeWeightedSum = 0;
    for (const area of APTITUDE_AREAS) {
      const userPct = aptitudeMap.get(area) ?? 0;
      const weight = profile.aptitudeWeights[area];
      aptitudeWeightedSum += userPct * weight;
    }
    const aptitudeFitPercent = Math.round(aptitudeWeightedSum / 100);
    const aptitudeWeightedContribution = roundOneDecimal(aptitudeFitPercent * 0.5);

    // 2. Interest Fit (30% weight)
    let interestWeightedSum = 0;
    let totalInterestWeight = 0;
    for (const dim of INTEREST_DIMENSIONS) {
      const weight = profile.interestWeights[dim];
      if (weight > 0) {
        const userPct = interestMap.get(dim) ?? 0;
        interestWeightedSum += userPct * weight;
        totalInterestWeight += weight;
      }
    }
    const interestFitPercent =
      totalInterestWeight > 0 ? Math.round(interestWeightedSum / totalInterestWeight) : 50;
    const interestWeightedContribution = roundOneDecimal(interestFitPercent * 0.3);

    // 3. Goal & Preference Fit (20% weight)
    const goalPref = computeGoalPreferenceFit(profile, preferenceProfile, careerGoal);
    const goalPreferenceFitPercent = goalPref.percent;
    const goalPreferenceWeightedContribution = roundOneDecimal(goalPreferenceFitPercent * 0.2);

    const internalMatchPercentage = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          aptitudeFitPercent * 0.5 +
            interestFitPercent * 0.3 +
            goalPreferenceFitPercent * 0.2,
        ),
      ),
    );
    const fitLevel = computeFitLevel(internalMatchPercentage);

    // 4. Existing Eligibility Checker Integration
    const eligibilityRes = evaluateProgrammeEligibility(profile.eligibilityRuleId, eligInput);

    // Build explainable contributing factors
    const strongestUserAptitudes = [...aptitudeByArea]
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 2);

    const topWeightedProgAreas = [...APTITUDE_AREAS]
      .sort((a, b) => profile.aptitudeWeights[b] - profile.aptitudeWeights[a])
      .slice(0, 2);

    const matchedInterestDims = INTEREST_DIMENSIONS.filter(
      (d) => profile.interestWeights[d] >= 2 && (interestMap.get(d) ?? 0) >= 40,
    );

    const interestClause =
      matchedInterestDims.length > 0
        ? `${matchedInterestDims.join(' & ')} interests`
        : `${INTEREST_DIMENSIONS.filter((d) => profile.interestWeights[d] > 0).slice(0, 2).join(' & ')} priorities`;

    const oneLineReason =
      eligibilityRes.outcome === 'Not eligible under the published criteria'
        ? `Not eligible under published criteria: ${eligibilityRes.reasons[0] || 'prerequisite criteria not met'}`
        : `${fitLevel}: aligns with your ${strongestUserAptitudes.map((a) => a.label).join(' & ')} responses and ${interestClause}.`;

    const contributingFactors: string[] = isQuick
      ? [
          `Aptitude focus: emphasises ${topWeightedProgAreas.map((a) => APTITUDE_AREA_LABELS[a]).join(' & ')}; aligns with your ${strongestUserAptitudes.map((a) => a.label).join(' & ')} answers.`,
          `Interest alignment: corresponds with ${interestClause}.`,
          `Indicative fit level: ${fitLevel} (${eligibilityRes.outcome}).`,
        ]
      : [
          `Aptitude Fit ${aptitudeFitPercent}% (50% weight = ${aptitudeWeightedContribution}/50 pts): top programme weights in ${topWeightedProgAreas
            .map((a) => `${APTITUDE_AREA_LABELS[a]} (${profile.aptitudeWeights[a]}%)`)
            .join(' & ')}; your strongest areas: ${strongestUserAptitudes
            .map((a) => `${a.label} ${a.percent}%`)
            .join(', ')}.`,
          `Interest Fit ${interestFitPercent}% (30% weight = ${interestWeightedContribution}/30 pts): ${
            matchedInterestDims.length > 0
              ? `aligned on ${matchedInterestDims.map((d) => `${d} (${interestMap.get(d)}%)`).join(' & ')}`
              : `measured against ${INTEREST_DIMENSIONS.filter((d) => profile.interestWeights[d] > 0).join(', ')} programme priorities`
          }.`,
          `Goal & Preference Fit ${goalPreferenceFitPercent}% (20% weight = ${goalPreferenceWeightedContribution}/20 pts): ${goalPref.creativeNote} ${goalPref.leadershipNote}`.trim(),
          `Eligibility Check: ${eligibilityRes.outcome}.`,
        ];

    const breakdown: RecommendationBreakdown = {
      ...(isQuick
        ? {}
        : {
            aptitudeFitPercent,
            aptitudeWeightedContribution,
            interestFitPercent,
            interestWeightedContribution,
            goalPreferenceFitPercent,
            goalPreferenceWeightedContribution,
          }),
      aptitudeAreaAlignment: isQuick
        ? []
        : APTITUDE_AREAS.map((area) => ({
            area,
            areaLabel: APTITUDE_AREA_LABELS[area],
            userPercent: aptitudeMap.get(area) ?? 0,
            programmeWeight: profile.aptitudeWeights[area],
          })),
      interestAlignment: isQuick
        ? []
        : INTEREST_DIMENSIONS.map((dim) => ({
            dimension: dim,
            userPercent: interestMap.get(dim) ?? 0,
            programmeWeight: profile.interestWeights[dim],
          })),
      preferenceAlignment: {
        creativeNote: goalPref.creativeNote,
        leadershipNote: goalPref.leadershipNote,
        goalNote: goalPref.goalNote,
      },
      eligibilityStatus: eligibilityRes.outcome,
      eligibilityReasons: eligibilityRes.reasons,
      hasPublishedEligibilityRule: eligibilityRes.hasPublishedRule,
      contributingFactors,
    };

    const match: AssessedProgrammeMatch = {
      programmeId: profile.programmeId,
      programmeName: profile.programmeName,
      school: profile.school,
      degreeLevel: profile.degreeLevel,
      duration: profile.duration,
      feePerYearDisplay: profile.feePerYearDisplay,
      familyId: profile.familyId,
      familyLabel: profile.familyLabel,
      draft: true,
      reviewedBy: 'pending counsellor review',
      fitLevel,
      oneLineReason,
      ...(isQuick ? {} : { matchPercentage: internalMatchPercentage }),
      eligibilityStatus: eligibilityRes.outcome,
      eligibilityReasons: eligibilityRes.reasons,
      breakdown,
    };

    return {
      scoreForSort: internalMatchPercentage,
      match,
    };
  });

  // Sort deterministically: internal match score desc, then published-rule eligibility priority, then name
  const eligibilitySortRank = (outcome: EligibilityOutcome): number => {
    switch (outcome) {
      case 'Eligible':
        return 3;
      case 'Potentially eligible, additional verification required':
        return 2;
      case 'More information required':
        return 1;
      case 'Not eligible under the published criteria':
        return 0;
    }
  };

  const sortedAll = [...evaluatedCandidates].sort(
    (a, b) =>
      b.scoreForSort - a.scoreForSort ||
      eligibilitySortRank(b.match.eligibilityStatus) -
        eligibilitySortRank(a.match.eligibilityStatus) ||
      a.match.programmeName.localeCompare(b.match.programmeName),
  );

  const flaggedIneligibleProgrammes = sortedAll
    .filter(
      (entry) =>
        entry.match.eligibilityStatus === 'Not eligible under the published criteria',
    )
    .map((entry) => entry.match);

  const eligibleCandidates = sortedAll
    .filter(
      (entry) =>
        entry.match.eligibilityStatus !== 'Not eligible under the published criteria',
    )
    .map((entry) => entry.match);

  const topRecommendations = eligibleCandidates.slice(0, 3);
  const moreInformationRequiredProgrammes = eligibleCandidates.filter(
    (m) => m.eligibilityStatus === 'More information required',
  );

  return {
    title: ASSESSMENT_TITLE,
    parts: ASSESSMENT_PARTS,
    disclaimer: ASSESSMENT_GUIDANCE_DISCLAIMER,
    assessmentType,
    isIndicative: isQuick,
    statusLabel: isQuick ? 'Indicative' : 'Detailed',
    ...(isQuick ? { indicativeLabel: QUICK_INDICATIVE_LABEL } : {}),
    level,
    aptitudeByArea: isQuick ? [] : aptitudeByArea,
    workStyleIndicators,
    interestProfile: isQuick ? [] : interestProfile,
    topInterestDimensions,
    preferenceProfile,
    topRecommendations,
    flaggedIneligibleProgrammes,
    moreInformationRequiredProgrammes,
  };
}
