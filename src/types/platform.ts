export type PlatformRole = 'applicant' | 'student' | 'moderator' | 'staff' | 'admin';

export const PLATFORM_ROLES: PlatformRole[] = [
  'applicant',
  'student',
  'moderator',
  'staff',
  'admin',
];

export type AgeAttestation = '18_or_older' | 'under_18_with_guardian';

export type ConsentPurpose =
  | 'platform_account'
  | 'career_assessment'
  | 'escalation_callback'
  | 'document_check';

export const CONSENT_VERSION = '2026-11-v1';

export type PlatformView =
  | 'hub'
  | 'helpdesk'
  | 'assessment'
  | 'student_dashboard'
  | 'campus_community'
  | 'not_found';

export type TrustPageId = 'about' | 'privacy' | 'terms' | 'community_guidelines';

export interface UserAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  role: PlatformRole;
  ageVerified18Plus: boolean;
  consentAccepted: boolean;
  portalUnlocked?: boolean;
  enrolledRollNumber?: string | null;
  portalUnlockedAtIso?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EnrollmentStatusSummary {
  portalUnlocked: boolean;
  codeIssued: boolean;
  maskedEmail: string;
  selectedCourseId: string | null;
  selectedProgrammeName: string | null;
  annualFeeInr: number;
  isExpired: boolean;
  expiresAtIso: string | null;
  cooldownRemainingSeconds: number;
  resendsRemainingThisHour: number;
  attemptsRemaining: number;
  isLockedOut: boolean;
  lockedUntilIso: string | null;
  lockoutRemainingSeconds: number;
  enrolledRollNumber: string | null;
}

export interface ConsentRecord {
  id: string;
  userId: string | null;
  purpose: ConsentPurpose;
  ageAttestation: AgeAttestation;
  accepted: true;
  version: string;
  createdAt?: unknown;
}

export type AnalyticsEventType =
  | 'module_opened'
  | 'assessment_started'
  | 'assessment_completed'
  | 'escalation_created'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'answer_not_available';

export interface AnalyticsCounts {
  totalEvents: number;
  moduleOpened: number;
  assessmentStarted: number;
  assessmentCompleted: number;
  escalationCreated: number;
  thumbsUp: number;
  thumbsDown: number;
  answerNotAvailable: number;
  byModule: Record<string, number>;
}

export type AssessmentBudgetTier =
  | 'under_1_5_lakh'
  | '1_5_to_2_5_lakh'
  | 'above_2_5_lakh'
  | 'flexible';

export interface AssessmentFuturePlan {
  careerGoal: string;
  preferredCity: string;
  budget: AssessmentBudgetTier;
  scholarshipNeed: boolean;
  hostelNeed: boolean;
}

export type AssessmentType = 'quick' | 'detailed';

export type FitLevel = 'Strong fit' | 'Good fit' | 'Possible fit';

export type AssessmentStatusLabel = 'Indicative' | 'Detailed';

export type AssessmentFlowStage =
  | 'start'
  | 'consent_basics'
  | 'academic'
  | 'aptitude'
  | 'work_style'
  | 'interests'
  | 'future_plan'
  | 'report';

export interface CareerAssessmentSavedDoc {
  id: string;
  userId: string;
  firstName: string;
  ageGroup: AgeAttestation;
  shareConsent: boolean;
  level: 'UG' | 'PG';
  assessmentType?: AssessmentType;
  isIndicative?: boolean;
  statusLabel?: AssessmentStatusLabel;
  interestTrack: string;
  topClusters: string[];
  recommendedProgrammeIds: string[];
  topProgrammeNames?: string[];
  topMatchPercentages?: number[];
  fitLevels?: FitLevel[];
  oneLineReasons?: string[];
  eligibilityStatuses?: string[];
  feeDisplays?: string[];
  durationSeconds?: number;
  upgradedFromQuick?: boolean;
  aptitudeSummary?: Array<{ area: string; label: string; percent: number }>;
  workStyleSummary?: Array<{ style: string; label: string; level: string }>;
  interestSummary?: Array<{ dimension: string; percent: number }>;
  futurePlan?: AssessmentFuturePlan;
  answers: Record<string, string>;
  createdAtIso?: string;
  createdAt?: unknown;
}

export interface AssessmentDraftDoc {
  userId?: string;
  assessmentType?: AssessmentType;
  stage: Exclude<AssessmentFlowStage, 'start' | 'report'>;
  firstName: string;
  ageGroup: AgeAttestation;
  storageConsent: boolean;
  shareConsent: boolean;
  level: 'UG' | 'PG';
  academicInput: Record<string, unknown>;
  aptIndex: number;
  sjtIndex: number;
  interestIndex: number;
  aptitudeAnswers: Record<string, string>;
  sjtAnswers: Record<string, string>;
  interestAnswers: Record<string, string>;
  preferenceAnswers: Record<string, string>;
  futurePlan: AssessmentFuturePlan;
  startedAtMs?: number;
  upgradedFromAttemptId?: string | null;
  carriedQuestionIds?: string[];
  carriedAnsweredCount?: number;
  updatedAtIso: string;
  updatedAt?: unknown;
}

export interface ParentShareProgrammeSummary {
  programmeId: string;
  programmeName: string;
  school: string;
  degreeLevel: string;
  duration: string;
  feePerYearDisplay: string;
  fitLevel?: FitLevel;
  matchPercentage?: number;
  eligibilityStatus: string;
  reasons: string[];
}

export interface ParentShareRecord {
  shareId: string;
  ownerUserId: string | null;
  firstName: string;
  level: 'UG' | 'PG';
  assessmentType?: AssessmentType;
  statusLabel?: AssessmentStatusLabel;
  indicativeNote?: string;
  aptitudeByArea: Array<{ area: string; label: string; percent: number }>;
  interestProfile: Array<{ dimension: string; percent: number }>;
  workStyleIndicators: Array<{ style: string; label: string; level: string }>;
  topRecommendations: ParentShareProgrammeSummary[];
  revoked: boolean;
  createdAtIso: string;
  expiresAtIso: string;
  createdAt?: unknown;
  expiresAt?: unknown;
}

export interface AptitudeReviewExplanation {
  questionId: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  correctOption: 'A' | 'B' | 'C' | 'D';
  isCorrect: boolean;
  explanation: string;
}

export interface ClientSafeOptionItem<ID extends string = 'A' | 'B' | 'C' | 'D'> {
  id: ID;
  text: string;
}

export interface ClientAptitudeQuestion {
  id: string;
  area: 'logical' | 'numerical' | 'verbal' | 'pattern';
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  status: string;
  timeLimitSeconds: 45;
  prompt: string;
  options: Array<ClientSafeOptionItem<'A' | 'B' | 'C' | 'D'>>;
}

export interface ClientSjtQuestion {
  id: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  status: string;
  scenario: string;
  options: Array<ClientSafeOptionItem<'A' | 'B' | 'C' | 'D'>>;
}

export interface ClientInterestQuestion {
  id: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  status: string;
  prompt: string;
  options: Array<ClientSafeOptionItem<'A' | 'B'>>;
}

export interface ClientPreferenceQuestion {
  id: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  status: string;
  dimensionLabel: string;
  prompt: string;
  options: Array<ClientSafeOptionItem<'A' | 'B'>>;
}

export interface ClientAssessmentAttempt {
  attemptId: string;
  assessmentType: AssessmentType;
  upgradedFromAttemptId?: string | null;
  carriedQuestionIds?: string[];
  createdAtIso: string;
  sections: {
    aptitude: ClientAptitudeQuestion[];
    sjt: ClientSjtQuestion[];
    interest: ClientInterestQuestion[];
    preference: ClientPreferenceQuestion[];
  };
}

export interface StaffAssessmentTypeMetrics {
  startedCount: number;
  completedCount: number;
  completionRatePercent: number | null;
  avgDurationSeconds: number | null;
  dropOffByStage: Array<{ stage: string; count: number }>;
  mostRecommendedProgrammes: Array<{
    programmeId: string;
    programmeName: string;
    count: number;
  }>;
}

export interface StaffAssessmentInsights {
  consentedCount: number;
  startedCount: number;
  completedCount: number;
  completionRatePercent: number | null;
  quickToDetailedUpgradeCount: number;
  quickToDetailedSharePercent: number | null;
  byType: {
    quick: StaffAssessmentTypeMetrics;
    detailed: StaffAssessmentTypeMetrics;
  };
  mostRecommendedProgrammes: Array<{
    programmeId: string;
    programmeName: string;
    count: number;
  }>;
  recentConsentedSummaries: Array<{
    id: string;
    firstName: string;
    level: 'UG' | 'PG';
    assessmentType: AssessmentType;
    statusLabel: AssessmentStatusLabel;
    interestTrack: string;
    topProgrammeNames: string[];
    scholarshipNeed: boolean;
    hostelNeed: boolean;
    createdAtIso: string;
    hasQuickAlso?: boolean;
  }>;
}

export interface AssessmentHistoryEntry {
  id: string;
  attemptId?: string;
  savedDocId?: string | null;
  assessmentType: AssessmentType;
  statusLabel: AssessmentStatusLabel;
  isIndicative: boolean;
  firstName: string;
  ageGroup: AgeAttestation;
  shareConsent: boolean;
  storageConsent: boolean;
  level: 'UG' | 'PG';
  createdAtIso: string;
  topProgrammeIds: string[];
  topProgrammeNames: string[];
  topClusters: string[];
  fitLevels: FitLevel[];
  oneLineReasons?: string[];
  eligibilityStatuses?: string[];
  feeDisplays?: string[];
  matchPercentages?: number[];
  futurePlan: AssessmentFuturePlan;
  aptitudeExplanations?: AptitudeReviewExplanation[];
  /** Stored only for browser-session inspection; Quick never populates exact match percentages */
  resultSnapshot?: unknown;
}





