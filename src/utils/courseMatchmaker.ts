import {
  CAREER_ASPIRATION_OPTIONS,
  FAVOURITE_SUBJECT_OPTIONS,
  LONG_TERM_GOAL_OPTIONS,
  PREFERRED_INDUSTRY_OPTIONS,
  ROUTE_PREFERENCE_OPTIONS,
  STRENGTH_OPTIONS,
  type CareerAspirationId,
  type FavouriteSubjectId,
  type LongTermGoalId,
  type PreferredIndustryId,
  type RoutePreferenceId,
  type StrengthId,
} from '../data/matchmakerTags';
import type { EligibilitySubject } from '../data/eligibilityRules';
import type { StudentProfile, VoiceLang } from '../types/chat';
import {
  evaluateProgrammeEligibility,
  profileToEligibilityInput,
  type EligibilityCheckerInput,
  type ProgrammeEligibilityResult,
} from './eligibilityEngine';
import {
  getFinderCatalogFromOptions,
  type BudgetTier,
  type FinderProgrammeMatch,
  type StreamOption,
} from './programmeCatalog';

export const MATCHMAKER_SUGGESTION_DISCLAIMER =
  'Recommendations are suggestions based on your answers.';

export const CAREER_DIRECTION_DISCLAIMER =
  'General guidance, not guaranteed outcomes and not an official KRMU statement';

export interface MatchmakerAnswers {
  stream: StreamOption;
  routePreference: RoutePreferenceId;
  favouriteSubjects: FavouriteSubjectId[];
  strengths: StrengthId[];
  preferredIndustries: PreferredIndustryId[];
  careerAspirations: CareerAspirationId[];
  longTermGoals: LongTermGoalId[];
  budget: BudgetTier | 'any';
  class12Percent?: number | null;
}

export interface MatchmakerScoreBreakdown {
  totalScore: number;
  streamPoints: number;
  routePoints: number;
  subjectPoints: number;
  strengthPoints: number;
  industryPoints: number;
  aspirationPoints: number;
  goalPoints: number;
  budgetPoints: number;
  matchedTagLabels: string[];
}

export interface MatchmakerRecommendation {
  programme: FinderProgrammeMatch;
  score: number;
  breakdown: MatchmakerScoreBreakdown;
  whyItMatches: string;
  eligibilityResult: ProgrammeEligibilityResult;
}

export interface GroundedCurriculumDetails {
  programmeId: string;
  curriculumFound: boolean;
  subjectsAndSkills: string[];
  sourceTitle?: string;
  sourcePage?: number;
  academicYear?: string;
  officialUrl: string;
  isOfficial: boolean;
  isOlderAcademicYear?: boolean;
  academicSupportNote?: string;
}

export interface MatchmakerApplicationStep {
  stepNumber: number;
  title: string;
  detail: string;
}

export interface GroundedMatchmakerResponse {
  byProgrammeId: Record<string, GroundedCurriculumDetails>;
  applicationSteps: MatchmakerApplicationStep[];
  applicationPortalUrl: string;
  currentAcademicYear: string;
}

function getOptionLabel<T extends string>(
  options: Array<{ id: T; en: string; hi: string }>,
  id: T,
  lang: VoiceLang,
): string {
  const found = options.find((o) => o.id === id);
  if (!found) return id;
  return lang === 'hi-IN' ? found.hi : found.en;
}

function streamDisplayLabel(stream: StreamOption, lang: VoiceLang): string {
  const isHi = lang === 'hi-IN';
  switch (stream) {
    case 'pcm':
      return isHi ? 'विज्ञान (PCM)' : 'Science (PCM)';
    case 'pcb':
      return isHi ? 'विज्ञान (PCB)' : 'Science (PCB)';
    case 'commerce':
      return isHi ? 'वाणिज्य (Commerce)' : 'Commerce';
    case 'arts':
      return isHi ? 'कला / मानविकी (Arts)' : 'Arts / Humanities';
    case 'graduate':
      return isHi ? 'स्नातक (Graduate)' : 'Graduate';
  }
}

function fitsMatchmakerBudget(fee: number | null, budget: BudgetTier | 'any'): boolean {
  if (budget === 'any') return false;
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

export function buildEligibilityInputFromMatchmaker(
  answers: MatchmakerAnswers,
  savedProfile?: StudentProfile | null,
): EligibilityCheckerInput {
  const base = profileToEligibilityInput(savedProfile);

  if (typeof answers.class12Percent === 'number' && Number.isFinite(answers.class12Percent)) {
    base.class12Percent = answers.class12Percent;
  }

  if (answers.stream === 'graduate') {
    if (!base.graduationQualification || base.graduationQualification === 'none') {
      base.graduationQualification = 'bachelor';
    }
    if (answers.favouriteSubjects.includes('maths_stats')) {
      base.graduationMaths = true;
    }
  } else {
    base.class12Stream = answers.stream;
    const savedMatchesStream =
      savedProfile?.class12Stream && savedProfile.class12Stream === answers.stream;

    if (
      !savedMatchesStream ||
      !Array.isArray(savedProfile?.subjects) ||
      savedProfile.subjects.length === 0
    ) {
      const inferredSubjects = new Set<EligibilitySubject>();
      if (answers.stream === 'pcm') {
        inferredSubjects.add('physics');
        inferredSubjects.add('chemistry');
        inferredSubjects.add('mathematics');
      } else if (answers.stream === 'pcb') {
        inferredSubjects.add('physics');
        inferredSubjects.add('chemistry');
        inferredSubjects.add('biology');
      } else if (answers.stream === 'commerce') {
        inferredSubjects.add('commerce');
        if (answers.favouriteSubjects.includes('maths_stats')) {
          inferredSubjects.add('mathematics');
        }
      } else {
        inferredSubjects.add('other');
      }
      base.subjects = Array.from(inferredSubjects);
      base.subjectsExplicitlySpecified = true;
    }
  }

  return base;
}

export function scoreMatchmakerProgrammes(
  answers: MatchmakerAnswers,
  savedProfile?: StudentProfile | null,
  lang: VoiceLang = 'en-IN',
): MatchmakerRecommendation[] {
  const catalog = getFinderCatalogFromOptions();
  const eligibilityInput = buildEligibilityInputFromMatchmaker(answers, savedProfile);

  const scored: MatchmakerRecommendation[] = catalog.map((programme) => {
    const tags = programme.interestTags;
    const matchedTagLabels: string[] = [];

    // 1. Stream fit
    const isGraduateOnly =
      programme.streams.length === 1 && programme.streams[0] === 'graduate';
    const streamFits = programme.streams.includes(answers.stream);
    let streamPoints = 0;
    if (answers.stream === 'graduate') {
      streamPoints = isGraduateOnly ? 14 : streamFits ? 6 : -22;
    } else {
      streamPoints = isGraduateOnly ? -30 : streamFits ? 12 : -26;
    }

    // 2. 3-year vs 4-year route preference
    let routePoints = 0;
    if (answers.routePreference !== 'any') {
      if (tags.routes.includes(answers.routePreference)) {
        routePoints = 5;
        matchedTagLabels.push(
          getOptionLabel(ROUTE_PREFERENCE_OPTIONS, answers.routePreference, lang),
        );
      } else {
        routePoints = -2;
      }
    }

    // 3. Favourite subjects (+4 each)
    const matchedSubjects = answers.favouriteSubjects.filter((s) =>
      tags.subjects.includes(s),
    );
    const subjectPoints = matchedSubjects.length * 4;
    for (const s of matchedSubjects) {
      matchedTagLabels.push(getOptionLabel(FAVOURITE_SUBJECT_OPTIONS, s, lang));
    }

    // 4. Strengths (+3 each)
    const matchedStrengths = answers.strengths.filter((st) =>
      tags.strengths.includes(st),
    );
    const strengthPoints = matchedStrengths.length * 3;
    for (const st of matchedStrengths) {
      matchedTagLabels.push(getOptionLabel(STRENGTH_OPTIONS, st, lang));
    }

    // 5. Preferred industries (+5 each, +2 primary focus bonus)
    const matchedIndustries = answers.preferredIndustries.filter((ind) =>
      tags.industries.includes(ind),
    );
    const primaryIndustryBonus =
      tags.industries[0] && matchedIndustries.includes(tags.industries[0]) ? 2 : 0;
    const industryPoints = matchedIndustries.length * 5 + primaryIndustryBonus;
    for (const ind of matchedIndustries) {
      matchedTagLabels.push(getOptionLabel(PREFERRED_INDUSTRY_OPTIONS, ind, lang));
    }

    // 6. Career aspirations (+5 each, +2 primary focus bonus)
    const matchedAspirations = answers.careerAspirations.filter((asp) =>
      tags.aspirations.includes(asp),
    );
    const primaryAspirationBonus =
      tags.aspirations[0] && matchedAspirations.includes(tags.aspirations[0]) ? 2 : 0;
    const aspirationPoints = matchedAspirations.length * 5 + primaryAspirationBonus;
    for (const asp of matchedAspirations) {
      matchedTagLabels.push(getOptionLabel(CAREER_ASPIRATION_OPTIONS, asp, lang));
    }

    // 7. Long-term goals (+3 each)
    const matchedGoals = answers.longTermGoals.filter((g) =>
      tags.longTermGoals.includes(g),
    );
    const goalPoints = matchedGoals.length * 3;
    for (const g of matchedGoals) {
      matchedTagLabels.push(getOptionLabel(LONG_TERM_GOAL_OPTIONS, g, lang));
    }

    // 8. Budget fit (+2)
    const budgetPoints = fitsMatchmakerBudget(programme.feePerYear, answers.budget) ? 2 : 0;

    // 9. Deterministic eligibility alignment
    const eligibilityResult = evaluateProgrammeEligibility(
      programme.eligibilityRuleId,
      eligibilityInput,
    );
    const eligibilityBonus =
      eligibilityResult.outcome === 'Not eligible under the published criteria'
        ? -12
        : eligibilityResult.outcome === 'Eligible' ||
            eligibilityResult.outcome === 'Potentially eligible, additional verification required'
          ? 3
          : 0;

    const totalScore =
      streamPoints +
      routePoints +
      subjectPoints +
      strengthPoints +
      industryPoints +
      aspirationPoints +
      goalPoints +
      budgetPoints +
      eligibilityBonus;

    // Build transparent "Why this may match" explanation citing the student's actual answers
    const citations: string[] = [];
    if (streamFits) {
      citations.push(
        lang === 'hi-IN'
          ? `आपकी ${streamDisplayLabel(answers.stream, lang)} पृष्ठभूमि के अनुकूल`
          : `aligned with your ${streamDisplayLabel(answers.stream, lang)} background`,
      );
    }
    if (matchedSubjects.length > 0) {
      const names = matchedSubjects
        .map((id) => getOptionLabel(FAVOURITE_SUBJECT_OPTIONS, id, lang))
        .join(', ');
      citations.push(
        lang === 'hi-IN' ? `पसंदीदा विषय (${names})` : `favourite subjects (${names})`,
      );
    }
    if (matchedStrengths.length > 0) {
      const names = matchedStrengths
        .map((id) => getOptionLabel(STRENGTH_OPTIONS, id, lang))
        .join(', ');
      citations.push(lang === 'hi-IN' ? `आपकी क्षमताएं (${names})` : `strengths (${names})`);
    }
    if (matchedIndustries.length > 0) {
      const names = matchedIndustries
        .map((id) => getOptionLabel(PREFERRED_INDUSTRY_OPTIONS, id, lang))
        .join(', ');
      citations.push(
        lang === 'hi-IN' ? `पसंदीदा उद्योग (${names})` : `preferred industries (${names})`,
      );
    }
    if (matchedAspirations.length > 0) {
      const names = matchedAspirations
        .map((id) => getOptionLabel(CAREER_ASPIRATION_OPTIONS, id, lang))
        .join(', ');
      citations.push(
        lang === 'hi-IN' ? `करियर लक्ष्य (${names})` : `career aspirations (${names})`,
      );
    }
    if (matchedGoals.length > 0) {
      const names = matchedGoals
        .map((id) => getOptionLabel(LONG_TERM_GOAL_OPTIONS, id, lang))
        .join(', ');
      citations.push(
        lang === 'hi-IN' ? `दीर्घकालिक लक्ष्य (${names})` : `long-term goals (${names})`,
      );
    }
    if (routePoints > 0) {
      const routeText = getOptionLabel(
        ROUTE_PREFERENCE_OPTIONS,
        answers.routePreference,
        lang,
      );
      citations.push(
        lang === 'hi-IN'
          ? `आपका ${routeText} विकल्प`
          : `supports your ${routeText} preference`,
      );
    }

    const whyItMatches =
      citations.length > 0
        ? lang === 'hi-IN'
          ? `आपके उत्तरों के आधार पर मेल: ${citations.join(' • ')}।`
          : `Based on your answers: ${citations.join(' • ')}.`
        : lang === 'hi-IN'
          ? 'आपके समग्र शैक्षणिक और करियर प्रोफ़ाइल से आंशिक मिलान।'
          : 'Partial match with your overall academic background and profile.';

    return {
      programme,
      score: totalScore,
      breakdown: {
        totalScore,
        streamPoints,
        routePoints,
        subjectPoints,
        strengthPoints,
        industryPoints,
        aspirationPoints,
        goalPoints,
        budgetPoints,
        matchedTagLabels,
      },
      whyItMatches,
      eligibilityResult,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3);
}
