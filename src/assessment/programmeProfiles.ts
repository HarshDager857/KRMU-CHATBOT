import {
  getRuleById,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import {
  PROGRAMME_CATALOG,
  type ProgrammeCatalogItem,
} from '../utils/programmeCatalog';
import type { AptitudeArea, InterestDimension } from './questions';

export type DraftFamilyId =
  | 'engineering_computing'
  | 'data_business_analytics'
  | 'management_commerce'
  | 'law'
  | 'design_architecture'
  | 'media_liberal_arts'
  | 'health_pharmacy'
  | 'education'
  | 'agriculture_basic_sciences';

export interface ProgrammeAptitudeWeights {
  logical: number;
  numerical: number;
  verbal: number;
  pattern: number;
}

export interface ProgrammeInterestWeights {
  People: number;
  Data: number;
  Things: number;
  Ideas: number;
}

export interface DraftFamilyTemplate {
  id: DraftFamilyId;
  label: string;
  draft: true;
  reviewedBy: 'pending counsellor review';
  aptitudeWeights: ProgrammeAptitudeWeights;
  interestWeights: ProgrammeInterestWeights;
  creative?: boolean;
  leadership?: boolean;
}

export const DRAFT_PROGRAMME_FAMILIES: Record<DraftFamilyId, DraftFamilyTemplate> = {
  engineering_computing: {
    id: 'engineering_computing',
    label: 'Engineering and Computing',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { logical: 30, numerical: 25, pattern: 25, verbal: 20 },
    interestWeights: { Things: 3, Ideas: 2, Data: 2, People: 0 },
  },
  data_business_analytics: {
    id: 'data_business_analytics',
    label: 'Data and Business Analytics',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { numerical: 35, logical: 25, pattern: 20, verbal: 20 },
    interestWeights: { Data: 3, Ideas: 2, People: 0, Things: 0 },
  },
  management_commerce: {
    id: 'management_commerce',
    label: 'Management and Commerce',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { verbal: 30, numerical: 25, logical: 25, pattern: 20 },
    interestWeights: { People: 3, Data: 1, Things: 0, Ideas: 0 },
    leadership: true,
  },
  law: {
    id: 'law',
    label: 'Law',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { verbal: 40, logical: 30, pattern: 15, numerical: 15 },
    interestWeights: { People: 2, Ideas: 3, Data: 0, Things: 0 },
    leadership: true,
  },
  design_architecture: {
    id: 'design_architecture',
    label: 'Design and Architecture',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { pattern: 35, logical: 20, verbal: 20, numerical: 25 },
    interestWeights: { Ideas: 3, Things: 2, People: 0, Data: 0 },
    creative: true,
  },
  media_liberal_arts: {
    id: 'media_liberal_arts',
    label: 'Media and Liberal Arts',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { verbal: 40, logical: 25, pattern: 20, numerical: 15 },
    interestWeights: { People: 2, Ideas: 3, Data: 0, Things: 0 },
    creative: true,
  },
  health_pharmacy: {
    id: 'health_pharmacy',
    label: 'Health and Pharmacy',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { numerical: 25, logical: 25, verbal: 25, pattern: 25 },
    interestWeights: { People: 2, Things: 2, Data: 0, Ideas: 0 },
  },
  education: {
    id: 'education',
    label: 'Education',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { verbal: 35, logical: 20, numerical: 20, pattern: 25 },
    interestWeights: { People: 3, Data: 0, Things: 0, Ideas: 0 },
    leadership: true,
  },
  agriculture_basic_sciences: {
    id: 'agriculture_basic_sciences',
    label: 'Agriculture and Basic Sciences',
    draft: true,
    reviewedBy: 'pending counsellor review',
    aptitudeWeights: { numerical: 30, logical: 30, pattern: 20, verbal: 20 },
    interestWeights: { Things: 2, Data: 2, People: 0, Ideas: 0 },
  },
};

export interface ProgrammeAssessmentProfile {
  programmeId: string;
  programmeName: string;
  school: ProgrammeCatalogItem['school'];
  degreeLevel: ProgrammeCatalogItem['degreeLevel'];
  duration: string;
  feePerYearDisplay: string;
  eligibilityDisplay: string;
  familyId: DraftFamilyId;
  familyLabel: string;
  draft: true;
  reviewedBy: 'pending counsellor review';
  aptitudeWeights: ProgrammeAptitudeWeights;
  interestWeights: ProgrammeInterestWeights;
  creative?: boolean;
  leadership?: boolean;
  eligibilityRuleId: string;
  requiredSubjects: EligibilitySubject[];
  hasPublishedEligibilityRule: boolean;
}

interface CatalogProfileMapping {
  familyId: DraftFamilyId;
  eligibilityRuleId: string;
  creative?: boolean;
  leadership?: boolean;
}

const CATALOG_PROFILE_MAPPINGS: Record<string, CatalogProfileMapping> = {
  'btech-cse': { familyId: 'engineering_computing', eligibilityRuleId: 'btech' },
  'btech-aiml': { familyId: 'engineering_computing', eligibilityRuleId: 'btech' },
  'btech-spec': { familyId: 'engineering_computing', eligibilityRuleId: 'btech' },
  bca: { familyId: 'engineering_computing', eligibilityRuleId: 'bca' },
  'bsc-cs': { familyId: 'data_business_analytics', eligibilityRuleId: 'bsc-cs' },
  mca: { familyId: 'engineering_computing', eligibilityRuleId: 'mca' },
  'mca-aiml': { familyId: 'data_business_analytics', eligibilityRuleId: 'mca' },
  bba: { familyId: 'management_commerce', eligibilityRuleId: 'bba', leadership: true },
  'bba-bia': { familyId: 'data_business_analytics', eligibilityRuleId: 'bba', leadership: true },
  'bba-acca': { familyId: 'management_commerce', eligibilityRuleId: 'bba', leadership: true },
  'bcom-hons': { familyId: 'management_commerce', eligibilityRuleId: 'bcom-hons' },
  'bcom-acca': { familyId: 'management_commerce', eligibilityRuleId: 'bcom-acca' },
  'bcom-prog': { familyId: 'management_commerce', eligibilityRuleId: 'bcom-prog' },
  mba: { familyId: 'management_commerce', eligibilityRuleId: 'mba', leadership: true },
  'ba-bba-llb': { familyId: 'law', eligibilityRuleId: 'ba-bba-llb', leadership: true },
  llb: { familyId: 'law', eligibilityRuleId: 'llb-3yr', leadership: true },
  barch: { familyId: 'design_architecture', eligibilityRuleId: 'barch', creative: true },
  bdes: { familyId: 'design_architecture', eligibilityRuleId: 'bdes', creative: true },
  bajmc: { familyId: 'media_liberal_arts', eligibilityRuleId: 'bajmc', creative: true },
  bfa: { familyId: 'design_architecture', eligibilityRuleId: 'bfa', creative: true },
  bpharm: { familyId: 'health_pharmacy', eligibilityRuleId: 'bpharm' },
  dpharm: { familyId: 'health_pharmacy', eligibilityRuleId: 'dpharm' },
  bpt: { familyId: 'health_pharmacy', eligibilityRuleId: 'bpt' },
  'bsc-forensic': { familyId: 'agriculture_basic_sciences', eligibilityRuleId: 'bsc-forensic' },
  'bsc-pcm': { familyId: 'agriculture_basic_sciences', eligibilityRuleId: 'bsc-pcm' },
  'bsc-finance': { familyId: 'data_business_analytics', eligibilityRuleId: 'bsc-finance' },
  'bsc-agri': { familyId: 'agriculture_basic_sciences', eligibilityRuleId: 'bsc-agri' },
  'ba-psych': { familyId: 'media_liberal_arts', eligibilityRuleId: 'ba-psych', creative: true },
  'ba-hons': { familyId: 'media_liberal_arts', eligibilityRuleId: 'ba-hons', creative: true },
  'bsc-clin-psych': { familyId: 'health_pharmacy', eligibilityRuleId: 'bsc-clin-psych' },
  bed: { familyId: 'education', eligibilityRuleId: 'bed', leadership: true },
};

export const PROGRAMME_ASSESSMENT_PROFILES: ProgrammeAssessmentProfile[] = PROGRAMME_CATALOG.map(
  (catalogItem) => {
    const mapping = CATALOG_PROFILE_MAPPINGS[catalogItem.id] ?? {
      familyId: 'management_commerce' as DraftFamilyId,
      eligibilityRuleId: catalogItem.id,
    };
    const family = DRAFT_PROGRAMME_FAMILIES[mapping.familyId];
    const rule = getRuleById(mapping.eligibilityRuleId);

    return {
      programmeId: catalogItem.id,
      programmeName: catalogItem.name,
      school: catalogItem.school,
      degreeLevel: catalogItem.degreeLevel,
      duration: catalogItem.duration,
      feePerYearDisplay: catalogItem.feePerYearDisplay,
      eligibilityDisplay: catalogItem.eligibility,
      familyId: family.id,
      familyLabel: family.label,
      draft: true,
      reviewedBy: 'pending counsellor review',
      aptitudeWeights: { ...family.aptitudeWeights },
      interestWeights: { ...family.interestWeights },
      ...(mapping.creative ?? family.creative ? { creative: true } : {}),
      ...(mapping.leadership ?? family.leadership ? { leadership: true } : {}),
      eligibilityRuleId: mapping.eligibilityRuleId,
      requiredSubjects: rule ? [...rule.requiredSubjects] : [],
      hasPublishedEligibilityRule: Boolean(rule),
    };
  },
);

export function getProgrammeProfileById(
  programmeId: string,
): ProgrammeAssessmentProfile | undefined {
  return PROGRAMME_ASSESSMENT_PROFILES.find((p) => p.programmeId === programmeId);
}

export const APTITUDE_AREAS: AptitudeArea[] = ['logical', 'numerical', 'verbal', 'pattern'];
export const INTEREST_DIMENSIONS: InterestDimension[] = ['People', 'Data', 'Things', 'Ideas'];
