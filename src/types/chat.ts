import type { SourceTopic } from '../config/helpdeskConfig';
import type { Class12Stream, EligibilitySubject } from '../data/eligibilityRules';
import type { PdfCitation } from '../utils/pdfCitations';

export type MessageRole = 'user' | 'model';

export type FeedbackVote = 'up' | 'down' | null;

export type VoiceLang = 'en-IN' | 'hi-IN';

export type JourneyMode = 'admission' | 'new_student';

export type DetectedJourney = JourneyMode | 'general';

export type EscalationStatus = 'Pending' | 'Contacted' | 'Resolved';

export interface EntranceExamSelection {
  exam: string;
  scoreAvailable: boolean;
}

export interface CareerAssessmentContextSummary {
  assessmentType: 'quick' | 'detailed';
  statusLabel: 'Indicative' | 'Detailed';
  level: 'UG' | 'PG';
  updatedAtIso: string;
  topProgrammes: Array<{
    programmeName: string;
    fitLevel: string;
    matchPercentage?: number;
    eligibilityStatus: string;
  }>;
  topInterests: string[];
}

export interface StudentProfile {
  class10Percent?: number | null;
  class10Board?: string;
  class12Percent?: number | null;
  class12Stream?: Class12Stream;
  subjects?: EligibilitySubject[];
  class12Status?: 'appeared' | 'appearing';
  graduationPercent?: number | null;
  graduationQualification?: 'none' | 'bachelor' | 'btech' | 'masters';
  graduationMaths?: boolean;
  entranceExams?: EntranceExamSelection[];
  interests?: string;
  preferredCourse?: string;
  budget?: 'under_150' | '150_to_220' | '220_to_300' | 'above_300';
  hostelNeeded?: 'yes' | 'no' | 'unsure';
  careerAssessmentSummary?: CareerAssessmentContextSummary;
  updatedAt?: string;
}

export interface EscalationRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  programme: string;
  query: string;
  situation?: string;
  category?: string;
  assessmentType?: 'quick' | 'detailed';
  assessmentStatus?: 'Indicative' | 'Detailed';
  createdAt: string;
  status: EscalationStatus;
  webhookSent?: boolean;
}

export interface UnansweredQuestionEntry {
  query: string;
  count: number;
  lastAskedAt: string;
}

export type CounsellorStepKey =
  | 'class12Percent'
  | 'stream'
  | 'subjects'
  | 'interests'
  | 'preferredCourse'
  | 'budget'
  | 'hostelNeeded';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  /** Raw text received from model or user */
  rawText: string;
  /** Clean text displayed to user (without control tags) */
  displayText: string;
  timestamp: string;
  isStreaming?: boolean;
  isError?: boolean;
  retryPrompt?: string;
  feedback?: FeedbackVote;
  needsEscalation?: boolean;
  escalationSubmitted?: boolean;
  escalationQuerySeed?: string;
  forceShowEscalationForm?: boolean;
  escalationProgrammeArea?: string;
  escalationSpecialisation?: string;
  escalationSituation?: string;
  escalationCategory?: string;
  sourceTopic?: SourceTopic;
  hasExpiredEntries?: boolean;
  lastVerified?: string;
  pdfCitations?: PdfCitation[];
  currentAcademicYear?: string;
  detectedJourney?: DetectedJourney;
  isFreeText?: boolean;
  followUps?: string[];
  isWelcome?: boolean;
  counsellorStep?: CounsellorStepKey | 'summary';
  counsellorPreselectIds?: string[];
  enrollmentFollowUpCard?: {
    maskedEmail: string;
    programmeName: string;
    issuedAtIso: string;
  };
}
