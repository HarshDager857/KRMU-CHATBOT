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
  | 'campus_community';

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
  interestTrack: string;
  topClusters: string[];
  recommendedProgrammeIds: string[];
  topProgrammeNames?: string[];
  topMatchPercentages?: number[];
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
  matchPercentage: number;
  eligibilityStatus: string;
  reasons: string[];
}

export interface ParentShareRecord {
  shareId: string;
  ownerUserId: string | null;
  firstName: string;
  level: 'UG' | 'PG';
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
  createdAtIso: string;
  sections: {
    aptitude: ClientAptitudeQuestion[];
    sjt: ClientSjtQuestion[];
    interest: ClientInterestQuestion[];
    preference: ClientPreferenceQuestion[];
  };
}

export interface StaffAssessmentInsights {
  consentedCount: number;
  startedCount: number;
  completedCount: number;
  completionRatePercent: number | null;
  mostRecommendedProgrammes: Array<{
    programmeId: string;
    programmeName: string;
    count: number;
  }>;
  recentConsentedSummaries: Array<{
    id: string;
    firstName: string;
    level: 'UG' | 'PG';
    interestTrack: string;
    topProgrammeNames: string[];
    scholarshipNeed: boolean;
    hostelNeed: boolean;
    createdAtIso: string;
  }>;
}



