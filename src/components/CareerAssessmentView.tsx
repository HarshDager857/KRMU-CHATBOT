import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  FlaskConical,
  Info,
  PauseCircle,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { AssessmentNarrativePayload } from '../assessment/narrativeValidation';
import {
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  ASSESSMENT_PARTS,
  ASSESSMENT_TITLE,
  RECOMMENDED_ASSESSMENT_NOTE,
  type AptitudeArea,
  type OptionLetter,
} from '../assessment/questions';
import {
  DRAFT_PROGRAMME_FAMILIES,
  PROGRAMME_ASSESSMENT_PROFILES,
  type DraftFamilyId,
} from '../assessment/programmeProfiles';
import {
  pickPrimaryAssessmentResult,
  type AssessmentSubmissionInput,
  type CareerFitAssessmentResult,
  type CareerGoalFocus,
} from '../assessment/scoring';
import {
  CLASS_12_STREAM_OPTIONS,
  ELIGIBILITY_SUBJECT_OPTIONS,
  ENTRANCE_EXAM_OPTIONS,
  type Class12Stream,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import { auth } from '../firebase';
import type {
  CareerAssessmentContextSummary,
  EntranceExamSelection,
  StudentProfile,
} from '../types/chat';
import type {
  AgeAttestation,
  AptitudeReviewExplanation,
  AssessmentBudgetTier,
  AssessmentDraftDoc,
  AssessmentFlowStage,
  AssessmentFuturePlan,
  AssessmentHistoryEntry,
  AssessmentType,
  ClientAssessmentAttempt,
} from '../types/platform';
import type { EligibilityCheckerInput } from '../utils/eligibilityEngine';
import {
  clearAssessmentDraftInFirestore,
  clearGuestAssessmentDraft,
  fetchUserAssessmentsFromFirestore,
  loadAssessmentDraftFromFirestore,
  loadGuestAssessmentDraft,
  loadLocalAssessmentHistory,
  logAnalyticsEvent,
  saveAssessmentDraftToFirestore,
  saveAssessmentResultToFirestore,
  saveGuestAssessmentDraft,
  saveLocalAssessmentHistoryEntry,
} from '../utils/platformFirebase';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';
import { trackDailyStat } from '../utils/dailyStatsClient';
import { AssessmentReportView } from './AssessmentReportView';

interface CareerAssessmentViewProps {
  onBackToHub: () => void;
  onAskKavyaAboutProgramme: (question: string) => void;
  onOpenEligibilityWithIds: (programmeIds: string[]) => void;
  onAssessmentCompleted?: (summary: CareerAssessmentContextSummary) => void;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  ageAttestation: AgeAttestation | null;
  studentProfile?: StudentProfile;
  onRequestSignIn: () => void;
  uiCopy?: UiCopy;
}

const AREA_DISPLAY_LABELS: Record<AptitudeArea, string> = {
  logical: 'Logical Reasoning',
  numerical: 'Numerical Reasoning',
  verbal: 'Verbal Reasoning',
  pattern: 'Pattern & Spatial Reasoning',
};

const DEFAULT_SUBJECTS_BY_STREAM: Record<Class12Stream, EligibilitySubject[]> = {
  pcm: ['physics', 'chemistry', 'mathematics'],
  pcb: ['physics', 'chemistry', 'biology'],
  commerce: ['commerce'],
  arts: ['other'],
  other: ['other'],
};

const DISPLAY_OPTION_LETTERS: readonly OptionLetter[] = ['A', 'B', 'C', 'D'];
const DISPLAY_BINARY_LETTERS: readonly ('A' | 'B')[] = ['A', 'B'];

const GUEST_ATTEMPT_ID_KEY = 'krmu_assessment_attempt_id_v1';
const LAST_ATTEMPT_ID_KEY = 'krmu_assessment_last_attempt_id_v1';
const LAST_QUICK_SESSION_KEY = 'krmu_assessment_last_quick_v1';
const ASSESSMENT_CLIENT_KEY_STORAGE = 'krmu_assessment_client_key_v1';

interface StoredQuickSession {
  attemptId: string;
  aptitudeQuestionIds: string[];
  sjtQuestionIds: string[];
  interestQuestionIds: string[];
  preferenceQuestionIds: string[];
  firstName: string;
  ageGroup: AgeAttestation;
  storageConsent: boolean;
  shareConsent: boolean;
  level: 'UG' | 'PG';
  academicInput: {
    class12PercentStr: string;
    class12Status: 'appeared' | 'appearing';
    class12Stream: Class12Stream;
    subjects: EligibilitySubject[];
    class10PercentStr: string;
    class10Board: string;
    gradQualification: 'none' | 'bachelor' | 'btech' | 'masters';
    gradPercentStr: string;
    gradMaths: boolean;
    entranceExams: EntranceExamSelection[];
  };
  aptitudeAnswers: Record<string, OptionLetter>;
  sjtAnswers: Record<string, OptionLetter>;
  interestAnswers: Record<string, 'A' | 'B'>;
  preferenceAnswers: Record<string, 'A' | 'B'>;
  futurePlan: AssessmentFuturePlan;
}

function getAttemptStorageKey(uid?: string | null): string {
  return uid ? `krmu_assessment_attempt_id_${uid}` : GUEST_ATTEMPT_ID_KEY;
}

function getOrCreateAssessmentClientKey(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    const existing = window.localStorage.getItem(ASSESSMENT_CLIENT_KEY_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof window.crypto?.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(ASSESSMENT_CLIENT_KEY_STORAGE, generated);
    return generated;
  } catch {
    return 'guest-local';
  }
}

function loadStoredQuickSession(): StoredQuickSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_QUICK_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredQuickSession;
    return parsed && typeof parsed === 'object' && parsed.attemptId ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredQuickSession(session: StoredQuickSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_QUICK_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function buildContextSummaryFromResult(res: CareerFitAssessmentResult): CareerAssessmentContextSummary {
  const isQuick = res.assessmentType === 'quick';
  return {
    assessmentType: res.assessmentType,
    statusLabel: res.statusLabel,
    level: res.level,
    updatedAtIso: new Date().toISOString(),
    topInterests: res.topInterestDimensions,
    topProgrammes: res.topRecommendations.slice(0, 3).map((rec) => ({
      programmeName: rec.programmeName,
      fitLevel: rec.fitLevel,
      eligibilityStatus: rec.eligibilityStatus,
      ...(isQuick || typeof rec.matchPercentage !== 'number'
        ? {}
        : { matchPercentage: rec.matchPercentage }),
    })),
  };
}

function buildContextSummaryFromHistoryEntry(
  entry: AssessmentHistoryEntry,
): CareerAssessmentContextSummary {
  const isQuick = entry.assessmentType === 'quick';
  return {
    assessmentType: entry.assessmentType,
    statusLabel: entry.statusLabel,
    level: entry.level,
    updatedAtIso: entry.createdAtIso,
    topInterests: entry.topClusters.slice(0, 2),
    topProgrammes: entry.topProgrammeNames.slice(0, 3).map((name, idx) => ({
      programmeName: name,
      fitLevel: entry.fitLevels?.[idx] || 'Possible fit',
      eligibilityStatus: entry.eligibilityStatuses?.[idx] || 'Eligibility check required',
      ...(!isQuick && typeof entry.matchPercentages?.[idx] === 'number'
        ? { matchPercentage: entry.matchPercentages[idx] }
        : {}),
    })),
  };
}

const STAGE_LABELS: Record<Exclude<AssessmentFlowStage, 'start'>, string> = {
  consent_basics: 'Stage 1 of 7 · Consent & Basics',
  academic: 'Stage 2 of 7 · Academic Background',
  aptitude: 'Stage 3 of 7 · Aptitude (Timed)',
  work_style: 'Stage 4 of 7 · Work-style (situational judgement)',
  interests: 'Stage 5 of 7 · Interests & Preferences',
  future_plan: 'Stage 6 of 7 · Future Plan',
  report: 'Stage 7 of 7 · Personalised Report',
};

const BUDGET_OPTIONS: Array<{ id: AssessmentBudgetTier; label: string }> = [
  { id: 'under_1_5_lakh', label: 'Under ₹1.5 lakh / year' },
  { id: '1_5_to_2_5_lakh', label: '₹1.5 lakh – ₹2.5 lakh / year' },
  { id: 'above_2_5_lakh', label: 'Above ₹2.5 lakh / year' },
  { id: 'flexible', label: 'Flexible / open across fee ranges' },
];

export function CareerAssessmentView({
  onBackToHub,
  onAskKavyaAboutProgramme,
  onOpenEligibilityWithIds,
  onAssessmentCompleted,
  signedInUser,
  ageAttestation,
  studentProfile,
  onRequestSignIn,
  uiCopy = UI_TRANSLATIONS['en-IN'],
}: CareerAssessmentViewProps) {
  const aCopy = uiCopy.platform.assessment;
  const [stage, setStage] = useState<AssessmentFlowStage>('start');
  const [selectedType, setSelectedType] = useState<AssessmentType>('quick');
  const [activeAssessmentType, setActiveAssessmentType] = useState<AssessmentType>('quick');
  const [upgradedFromAttemptId, setUpgradedFromAttemptId] = useState<string | null>(null);
  const [carriedSkippedIds, setCarriedSkippedIds] = useState<string[]>([]);
  const [carriedAnsweredCount, setCarriedAnsweredCount] = useState<number>(0);
  const [historyEntries, setHistoryEntries] = useState<AssessmentHistoryEntry[]>(() =>
    loadLocalAssessmentHistory(signedInUser?.uid),
  );
  const [savedDraft, setSavedDraft] = useState<AssessmentDraftDoc | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<ClientAssessmentAttempt | null>(null);
  const [attemptLoading, setAttemptLoading] = useState<boolean>(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const reachedSectionsRef = useRef<Set<string>>(new Set());
  const latestStageRef = useRef<AssessmentFlowStage>('start');
  const activeTypeRef = useRef<AssessmentType>('quick');
  const startedAtMsRef = useRef<number>(Date.now());
  const pausedOrCompletedRef = useRef<boolean>(false);
  const abandonReportedRef = useRef<boolean>(false);

  useEffect(() => {
    activeTypeRef.current = activeAssessmentType;
  }, [activeAssessmentType]);

  const reportAbandonIfActive = useCallback((useBeacon = false) => {
    const current = latestStageRef.current;
    if (
      abandonReportedRef.current ||
      pausedOrCompletedRef.current ||
      current === 'start' ||
      current === 'report'
    ) {
      return;
    }
    abandonReportedRef.current = true;
    trackDailyStat(
      'assessment_abandoned',
      { stage: current, assessmentType: activeTypeRef.current },
      { beacon: useBeacon },
    );
  }, []);

  useEffect(() => {
    reachedSectionsRef.current = new Set();
    pausedOrCompletedRef.current = false;
    abandonReportedRef.current = false;
  }, [activeAttempt?.attemptId]);

  useEffect(() => {
    latestStageRef.current = stage;
    if (stage === 'report') {
      pausedOrCompletedRef.current = true;
      return;
    }
    if (stage !== 'start') {
      pausedOrCompletedRef.current = false;
      abandonReportedRef.current = false;
      if (!reachedSectionsRef.current.has(stage)) {
        reachedSectionsRef.current.add(stage);
        trackDailyStat('assessment_section_reached', { section: stage });
      }
    }
  }, [stage]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      reportAbandonIfActive(true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      reportAbandonIfActive(true);
    };
  }, [reportAbandonIfActive]);

  // Stage 1: Consent & Basics
  const [firstName, setFirstName] = useState<string>(() => {
    const raw = signedInUser?.displayName?.trim() || '';
    return raw ? raw.split(/\s+/)[0] : '';
  });
  const [ageGroup, setAgeGroup] = useState<AgeAttestation>(
    ageAttestation ?? '18_or_older',
  );
  const [storageConsent, setStorageConsent] = useState<boolean>(true);
  const [shareConsent, setShareConsent] = useState<boolean>(false);

  // Stage 2: Academic Background (reusing full Eligibility Checker inputs)
  const [level, setLevel] = useState<'UG' | 'PG'>('UG');
  const [class12PercentStr, setClass12PercentStr] = useState<string>(() =>
    typeof studentProfile?.class12Percent === 'number'
      ? String(studentProfile.class12Percent)
      : '75',
  );
  const [class12Status, setClass12Status] = useState<'appeared' | 'appearing'>(
    studentProfile?.class12Status ?? 'appeared',
  );
  const [class12Stream, setClass12Stream] = useState<Class12Stream>(
    studentProfile?.class12Stream ?? 'pcm',
  );
  const [subjects, setSubjects] = useState<EligibilitySubject[]>(
    studentProfile?.subjects && studentProfile.subjects.length > 0
      ? studentProfile.subjects
      : ['physics', 'chemistry', 'mathematics'],
  );
  const [class10PercentStr, setClass10PercentStr] = useState<string>(() =>
    typeof studentProfile?.class10Percent === 'number'
      ? String(studentProfile.class10Percent)
      : '',
  );
  const [class10Board, setClass10Board] = useState<string>(
    studentProfile?.class10Board ?? '',
  );
  const [gradQualification, setGradQualification] = useState<
    'none' | 'bachelor' | 'btech' | 'masters'
  >(studentProfile?.graduationQualification ?? 'bachelor');
  const [gradPercentStr, setGradPercentStr] = useState<string>(() =>
    typeof studentProfile?.graduationPercent === 'number'
      ? String(studentProfile.graduationPercent)
      : '70',
  );
  const [gradMaths, setGradMaths] = useState<boolean>(
    Boolean(studentProfile?.graduationMaths ?? true),
  );
  const [entranceExams, setEntranceExams] = useState<EntranceExamSelection[]>(
    studentProfile?.entranceExams ?? [],
  );

  // Stage 3: Aptitude (timed)
  const [aptIndex, setAptIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(45);
  const [aptitudeAnswers, setAptitudeAnswers] = useState<Record<string, OptionLetter>>({});

  // Stage 4: Work-style
  const [sjtIndex, setSjtIndex] = useState(0);
  const [sjtAnswers, setSjtAnswers] = useState<Record<string, OptionLetter>>({});

  // Stage 5: Interests & Preferences
  const [interestIndex, setInterestIndex] = useState(0);
  const [interestAnswers, setInterestAnswers] = useState<Record<string, 'A' | 'B'>>({});
  const [preferenceAnswers, setPreferenceAnswers] = useState<Record<string, 'A' | 'B'>>({});

  // Stage 6: Future Plan
  const [careerGoal, setCareerGoal] = useState<CareerGoalFocus>('open');
  const [preferredCity, setPreferredCity] = useState<string>('Gurugram / Delhi NCR');
  const [budget, setBudget] = useState<AssessmentBudgetTier>('1_5_to_2_5_lakh');
  const [scholarshipNeed, setScholarshipNeed] = useState<boolean>(true);
  const [hostelNeed, setHostelNeed] = useState<boolean>(false);

  // Stage 7: Report & Narrative state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<CareerFitAssessmentResult | null>(null);
  const [aptitudeExplanations, setAptitudeExplanations] = useState<
    AptitudeReviewExplanation[]
  >([]);
  const [narrative, setNarrative] = useState<AssessmentNarrativePayload | null>(null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [savingFirestore, setSavingFirestore] = useState(false);
  const [savedDocId, setSavedDocId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const carriedSet = useMemo(() => new Set(carriedSkippedIds), [carriedSkippedIds]);

  const aptQuestions = useMemo(() => {
    const all = activeAttempt?.sections.aptitude ?? [];
    if (carriedSet.size === 0) return all;
    const remaining = all.filter((q) => !carriedSet.has(q.id));
    return remaining;
  }, [activeAttempt, carriedSet]);

  const sjtQuestions = useMemo(() => {
    const all = activeAttempt?.sections.sjt ?? [];
    if (carriedSet.size === 0) return all;
    return all.filter((q) => !carriedSet.has(q.id));
  }, [activeAttempt, carriedSet]);

  const interestItems = useMemo(() => {
    const all = activeAttempt?.sections.interest ?? [];
    if (carriedSet.size === 0) return all;
    return all.filter((q) => !carriedSet.has(q.id));
  }, [activeAttempt, carriedSet]);

  const preferenceItems = useMemo(() => {
    const all = activeAttempt?.sections.preference ?? [];
    if (carriedSet.size === 0) return all;
    return all.filter((q) => !carriedSet.has(q.id));
  }, [activeAttempt, carriedSet]);

  const combinedInterestItems = useMemo(
    () => [
      ...interestItems.map((q) => ({ kind: 'interest' as const, item: q })),
      ...preferenceItems.map((q) => ({ kind: 'preference' as const, item: q })),
    ],
    [interestItems, preferenceItems],
  );

  const totalRemainingQuestionCount =
    aptQuestions.length + sjtQuestions.length + combinedInterestItems.length;

  useEffect(() => {
    if (ageAttestation) {
      setAgeGroup(ageAttestation);
    }
  }, [ageAttestation]);

  // Load any saved pause/resume draft (Firestore for signed-in users, localStorage for guests)
  useEffect(() => {
    let active = true;
    const loadDraft = async () => {
      if (signedInUser) {
        try {
          const remote = await loadAssessmentDraftFromFirestore(signedInUser.uid);
          if (active && remote) {
            setSavedDraft(remote);
            return;
          }
        } catch {
          // Fall back to checking guest draft
        }
      }
      const localDraft = loadGuestAssessmentDraft();
      if (active && localDraft) {
        setSavedDraft(localDraft);
      }
    };
    void loadDraft();
    return () => {
      active = false;
    };
  }, [signedInUser]);

  // Load Assessment History (merged local + signed-in Firestore)
  useEffect(() => {
    let active = true;
    const localHistory = loadLocalAssessmentHistory(signedInUser?.uid);
    setHistoryEntries(localHistory);

    if (!signedInUser) {
      const primary = pickPrimaryAssessmentResult(localHistory);
      if (primary) {
        onAssessmentCompleted?.(buildContextSummaryFromHistoryEntry(primary));
      }
      return;
    }

    fetchUserAssessmentsFromFirestore(signedInUser.uid)
      .then((remoteDocs) => {
        if (!active) return;
        const localBySavedId = new Map(
          localHistory
            .filter((e) => e.savedDocId)
            .map((e) => [String(e.savedDocId), e]),
        );
        const mappedRemote: AssessmentHistoryEntry[] = remoteDocs.map((d) => {
          const existingLocal = localBySavedId.get(d.id);
          if (existingLocal) return existingLocal;
          const aType: AssessmentType = d.assessmentType === 'quick' ? 'quick' : 'detailed';
          return {
            id: d.id,
            savedDocId: d.id,
            assessmentType: aType,
            statusLabel: aType === 'quick' ? 'Indicative' : 'Detailed',
            isIndicative: aType === 'quick',
            firstName: d.firstName || 'Student',
            ageGroup: d.ageGroup,
            shareConsent: Boolean(d.shareConsent),
            storageConsent: true,
            level: d.level,
            createdAtIso: d.createdAtIso || '',
            topProgrammeIds: d.recommendedProgrammeIds || [],
            topProgrammeNames: d.topProgrammeNames || d.recommendedProgrammeIds || [],
            topClusters: d.topClusters || [],
            fitLevels: d.fitLevels || ['Good fit', 'Good fit', 'Possible fit'],
            oneLineReasons: d.oneLineReasons,
            eligibilityStatuses: d.eligibilityStatuses,
            feeDisplays: d.feeDisplays,
            ...(aType === 'detailed' && d.topMatchPercentages
              ? { matchPercentages: d.topMatchPercentages }
              : {}),
            futurePlan: d.futurePlan || {
              careerGoal: 'open',
              preferredCity: 'Gurugram / Delhi NCR',
              budget: '1_5_to_2_5_lakh',
              scholarshipNeed: true,
              hostelNeed: false,
            },
          };
        });

        const mergedMap = new Map<string, AssessmentHistoryEntry>();
        for (const item of [...localHistory, ...mappedRemote]) {
          const dedupeKey = item.savedDocId || item.id;
          const prev = mergedMap.get(dedupeKey);
          if (!prev || (!prev.resultSnapshot && item.resultSnapshot)) {
            mergedMap.set(dedupeKey, item);
          }
        }
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => Date.parse(b.createdAtIso || '') - Date.parse(a.createdAtIso || ''),
        );
        setHistoryEntries(merged);
        const primary = pickPrimaryAssessmentResult(merged);
        if (primary) {
          onAssessmentCompleted?.(buildContextSummaryFromHistoryEntry(primary));
        }
      })
      .catch(() => {
        // Keep local history
      });

    return () => {
      active = false;
    };
  }, [onAssessmentCompleted, signedInUser]);

  // 45-second timer for Aptitude questions
  useEffect(() => {
    if (stage !== 'aptitude') return;
    const currentQ = aptQuestions[aptIndex];
    if (!currentQ) return;

    setSecondsLeft(currentQ.timeLimitSeconds);
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          if (aptIndex < aptQuestions.length - 1) {
            setAptIndex((idx) => idx + 1);
          } else {
            setSjtIndex(0);
            setStage('work_style');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [stage, aptIndex, aptQuestions]);

  const eligibilityInput: EligibilityCheckerInput = useMemo(() => {
    const parsedClass10 = Number.parseFloat(class10PercentStr);
    const parsedClass12 = Number.parseFloat(class12PercentStr);
    const parsedGrad = Number.parseFloat(gradPercentStr);

    if (level === 'UG') {
      return {
        class10Percent: Number.isFinite(parsedClass10) ? parsedClass10 : null,
        class10Board: class10Board.trim() || undefined,
        class12Percent: Number.isFinite(parsedClass12) ? parsedClass12 : null,
        class12Status,
        class12Stream,
        subjects,
        subjectsExplicitlySpecified: true,
        entranceExams,
      };
    }

    return {
      class10Percent: Number.isFinite(parsedClass10) ? parsedClass10 : null,
      class10Board: class10Board.trim() || undefined,
      graduationQualification: gradQualification,
      graduationPercent: Number.isFinite(parsedGrad) ? parsedGrad : null,
      graduationMaths: gradMaths,
      subjects: gradMaths ? ['mathematics'] : [],
      subjectsExplicitlySpecified: true,
      entranceExams,
    };
  }, [
    level,
    class10PercentStr,
    class10Board,
    class12PercentStr,
    class12Status,
    class12Stream,
    subjects,
    gradQualification,
    gradPercentStr,
    gradMaths,
    entranceExams,
  ]);

  const buildCurrentDraft = useCallback(
    (activeStage: Exclude<AssessmentFlowStage, 'start' | 'report'>): AssessmentDraftDoc => ({
      ...(signedInUser ? { userId: signedInUser.uid } : {}),
      assessmentType: activeAssessmentType,
      stage: activeStage,
      firstName: firstName.trim() || 'Student',
      ageGroup,
      storageConsent,
      shareConsent,
      level,
      academicInput: {
        class12PercentStr,
        class12Status,
        class12Stream,
        subjects,
        class10PercentStr,
        class10Board,
        gradQualification,
        gradPercentStr,
        gradMaths,
        entranceExams,
      },
      aptIndex,
      sjtIndex,
      interestIndex,
      aptitudeAnswers,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers,
      futurePlan: {
        careerGoal,
        preferredCity,
        budget,
        scholarshipNeed,
        hostelNeed,
      },
      startedAtMs: startedAtMsRef.current,
      upgradedFromAttemptId,
      carriedQuestionIds: carriedSkippedIds,
      carriedAnsweredCount,
      updatedAtIso: new Date().toISOString(),
    }),
    [
      signedInUser,
      activeAssessmentType,
      firstName,
      ageGroup,
      storageConsent,
      shareConsent,
      level,
      class12PercentStr,
      class12Status,
      class12Stream,
      subjects,
      class10PercentStr,
      class10Board,
      gradQualification,
      gradPercentStr,
      gradMaths,
      entranceExams,
      aptIndex,
      sjtIndex,
      interestIndex,
      aptitudeAnswers,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers,
      careerGoal,
      preferredCity,
      budget,
      scholarshipNeed,
      hostelNeed,
      upgradedFromAttemptId,
      carriedSkippedIds,
      carriedAnsweredCount,
    ],
  );

  const fetchNewServerAttempt = async (opts: {
    assessmentType: AssessmentType;
    upgradeFromAttemptId?: string | null;
    carriedQuickAttempt?: {
      attemptId?: string;
      aptitudeQuestionIds: string[];
      sjtQuestionIds: string[];
      interestQuestionIds: string[];
      preferenceQuestionIds: string[];
    } | null;
  }): Promise<ClientAssessmentAttempt> => {
    const idToken = auth.currentUser
      ? await auth.currentUser.getIdToken().catch(() => '')
      : '';
    const storageKey = getAttemptStorageKey(signedInUser?.uid);
    let previousAttemptId: string | null = activeAttempt?.attemptId ?? null;
    try {
      if (!previousAttemptId) {
        previousAttemptId =
          window.localStorage.getItem(LAST_ATTEMPT_ID_KEY) ||
          window.localStorage.getItem(storageKey);
      }
    } catch {
      // Ignore storage access errors
    }

    const resp = await fetch('/api/assessment/attempt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        forceNew: true,
        assessmentType: opts.assessmentType,
        level,
        clientKey: getOrCreateAssessmentClientKey(),
        previousAttemptId,
        ...(opts.upgradeFromAttemptId
          ? { upgradeFromAttemptId: opts.upgradeFromAttemptId }
          : {}),
        ...(opts.carriedQuickAttempt
          ? { carriedQuickAttempt: opts.carriedQuickAttempt }
          : {}),
      }),
    });
    if (!resp.ok) {
      throw new Error('Could not assemble assessment attempt. Please try again.');
    }
    const assembled = (await resp.json()) as ClientAssessmentAttempt;
    try {
      window.localStorage.setItem(storageKey, assembled.attemptId);
      window.localStorage.setItem(GUEST_ATTEMPT_ID_KEY, assembled.attemptId);
      window.localStorage.setItem(LAST_ATTEMPT_ID_KEY, assembled.attemptId);
    } catch {
      // Ignore storage write errors
    }
    return assembled;
  };

  const fetchResumedServerAttempt = async (
    targetType: AssessmentType,
  ): Promise<ClientAssessmentAttempt | null> => {
    const storageKey = getAttemptStorageKey(signedInUser?.uid);
    let storedId: string | null = null;
    try {
      storedId =
        window.localStorage.getItem(storageKey) ||
        window.localStorage.getItem(GUEST_ATTEMPT_ID_KEY);
    } catch {
      storedId = null;
    }

    if (storedId) {
      const resp = await fetch(`/api/assessment/attempt/${encodeURIComponent(storedId)}`);
      if (resp.ok) {
        const fetched = (await resp.json()) as ClientAssessmentAttempt;
        if (fetched.assessmentType === targetType) {
          return fetched;
        }
      }
    }

    const idToken = auth.currentUser
      ? await auth.currentUser.getIdToken().catch(() => '')
      : '';
    const resumeResp = await fetch('/api/assessment/attempt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      },
      body: JSON.stringify({
        resumeOnly: true,
        assessmentType: targetType,
        clientKey: getOrCreateAssessmentClientKey(),
      }),
    });
    if (resumeResp.ok) {
      const resumed = (await resumeResp.json()) as ClientAssessmentAttempt;
      try {
        window.localStorage.setItem(storageKey, resumed.attemptId);
        window.localStorage.setItem(GUEST_ATTEMPT_ID_KEY, resumed.attemptId);
      } catch {
        // Ignore
      }
      return resumed;
    }

    return null;
  };

  const handleSaveAndPause = async () => {
    if (stage === 'start' || stage === 'report') return;
    pausedOrCompletedRef.current = true;
    if (activeAttempt?.attemptId) {
      try {
        window.localStorage.setItem(
          getAttemptStorageKey(signedInUser?.uid),
          activeAttempt.attemptId,
        );
        window.localStorage.setItem(GUEST_ATTEMPT_ID_KEY, activeAttempt.attemptId);
      } catch {
        // Ignore
      }
    }
    const draft = buildCurrentDraft(stage);
    saveGuestAssessmentDraft(draft);
    if (signedInUser && storageConsent && ageGroup !== 'under_18_with_guardian') {
      try {
        await saveAssessmentDraftToFirestore(signedInUser.uid, draft);
        setDraftNotice('Progress saved to your KRMU account. You can resume anytime.');
      } catch {
        setDraftNotice('Progress saved locally in this browser. You can resume anytime.');
      }
    } else {
      setDraftNotice('Progress saved in this browser. You can resume anytime.');
    }
    setSavedDraft(draft);
    setStage('start');
  };

  const handleResumeDraft = async () => {
    if (!savedDraft) return;
    setAttemptLoading(true);
    setAttemptError(null);
    setDraftNotice(null);

    const draftType: AssessmentType =
      savedDraft.assessmentType === 'quick' ? 'quick' : 'detailed';

    try {
      let attemptToUse = await fetchResumedServerAttempt(draftType);
      let resumedSameAttempt = Boolean(attemptToUse);

      if (!attemptToUse) {
        attemptToUse = await fetchNewServerAttempt({ assessmentType: draftType });
        resumedSameAttempt = false;
      }

      setActiveAssessmentType(draftType);
      setSelectedType(draftType);
      setActiveAttempt(attemptToUse);
      setFirstName(savedDraft.firstName || '');
      setAgeGroup(savedDraft.ageGroup || '18_or_older');
      setStorageConsent(Boolean(savedDraft.storageConsent));
      setShareConsent(Boolean(savedDraft.shareConsent));
      setLevel(savedDraft.level === 'PG' ? 'PG' : 'UG');
      startedAtMsRef.current =
        typeof savedDraft.startedAtMs === 'number' && savedDraft.startedAtMs > 0
          ? savedDraft.startedAtMs
          : Date.now();
      setUpgradedFromAttemptId(savedDraft.upgradedFromAttemptId ?? null);
      setCarriedSkippedIds(
        resumedSameAttempt && Array.isArray(savedDraft.carriedQuestionIds)
          ? savedDraft.carriedQuestionIds
          : [],
      );
      setCarriedAnsweredCount(
        resumedSameAttempt && typeof savedDraft.carriedAnsweredCount === 'number'
          ? savedDraft.carriedAnsweredCount
          : 0,
      );

      const ac = (savedDraft.academicInput ?? {}) as Record<string, unknown>;
      if (typeof ac.class12PercentStr === 'string') setClass12PercentStr(ac.class12PercentStr);
      if (ac.class12Status === 'appearing' || ac.class12Status === 'appeared') {
        setClass12Status(ac.class12Status);
      }
      if (typeof ac.class12Stream === 'string') {
        setClass12Stream(ac.class12Stream as Class12Stream);
      }
      if (Array.isArray(ac.subjects)) {
        setSubjects(ac.subjects as EligibilitySubject[]);
      }
      if (typeof ac.class10PercentStr === 'string') setClass10PercentStr(ac.class10PercentStr);
      if (typeof ac.class10Board === 'string') setClass10Board(ac.class10Board);
      if (typeof ac.gradQualification === 'string') {
        setGradQualification(
          ac.gradQualification as 'none' | 'bachelor' | 'btech' | 'masters',
        );
      }
      if (typeof ac.gradPercentStr === 'string') setGradPercentStr(ac.gradPercentStr);
      if (typeof ac.gradMaths === 'boolean') setGradMaths(ac.gradMaths);
      if (Array.isArray(ac.entranceExams)) {
        setEntranceExams(ac.entranceExams as EntranceExamSelection[]);
      }

      if (resumedSameAttempt) {
        const carriedSetDraft = new Set(savedDraft.carriedQuestionIds ?? []);
        const remAptLen = attemptToUse.sections.aptitude.filter((q) => !carriedSetDraft.has(q.id)).length;
        const remSjtLen = attemptToUse.sections.sjt.filter((q) => !carriedSetDraft.has(q.id)).length;
        const remIntLen =
          attemptToUse.sections.interest.filter((q) => !carriedSetDraft.has(q.id)).length +
          attemptToUse.sections.preference.filter((q) => !carriedSetDraft.has(q.id)).length;
        setAptIndex(Math.min(savedDraft.aptIndex || 0, Math.max(0, remAptLen - 1)));
        setSjtIndex(Math.min(savedDraft.sjtIndex || 0, Math.max(0, remSjtLen - 1)));
        setInterestIndex(Math.min(savedDraft.interestIndex || 0, Math.max(0, remIntLen - 1)));
        setAptitudeAnswers((savedDraft.aptitudeAnswers as Record<string, OptionLetter>) || {});
        setSjtAnswers((savedDraft.sjtAnswers as Record<string, OptionLetter>) || {});
        setInterestAnswers((savedDraft.interestAnswers as Record<string, 'A' | 'B'>) || {});
        setPreferenceAnswers((savedDraft.preferenceAnswers as Record<string, 'A' | 'B'>) || {});
      } else {
        setAptIndex(0);
        setSjtIndex(0);
        setInterestIndex(0);
        setAptitudeAnswers({});
        setSjtAnswers({});
        setInterestAnswers({});
        setPreferenceAnswers({});
      }

      const fp = savedDraft.futurePlan;
      if (fp) {
        setCareerGoal((fp.careerGoal as CareerGoalFocus) || 'open');
        setPreferredCity(fp.preferredCity || 'Gurugram / Delhi NCR');
        setBudget(fp.budget || '1_5_to_2_5_lakh');
        setScholarshipNeed(Boolean(fp.scholarshipNeed));
        setHostelNeed(Boolean(fp.hostelNeed));
      }

      const targetStage =
        !resumedSameAttempt &&
        (savedDraft.stage === 'aptitude' ||
          savedDraft.stage === 'work_style' ||
          savedDraft.stage === 'interests' ||
          savedDraft.stage === 'future_plan')
          ? 'aptitude'
          : savedDraft.stage || 'consent_basics';

      setStage(targetStage);
    } catch (err) {
      setAttemptError(
        err instanceof Error
          ? err.message
          : 'Unable to resume your saved assessment right now.',
      );
    } finally {
      setAttemptLoading(false);
    }
  };

  const handleStartFresh = async (requestedType: AssessmentType = selectedType) => {
    setAttemptLoading(true);
    setAttemptError(null);
    setDraftNotice(null);

    try {
      const assembled = await fetchNewServerAttempt({ assessmentType: requestedType });
      setActiveAssessmentType(requestedType);
      setSelectedType(requestedType);
      setUpgradedFromAttemptId(null);
      setCarriedSkippedIds([]);
      setCarriedAnsweredCount(0);
      startedAtMsRef.current = Date.now();
      setActiveAttempt(assembled);
      setResult(null);
      setAptitudeExplanations([]);
      setNarrative(null);
      setSavedDocId(null);
      setSaveError(null);
      setAptIndex(0);
      setSjtIndex(0);
      setInterestIndex(0);
      setAptitudeAnswers({});
      setSjtAnswers({});
      setInterestAnswers({});
      setPreferenceAnswers({});
      setStage('consent_basics');
      void logAnalyticsEvent('assessment_started', {
        module: 'career_assessment',
        assessmentType: requestedType,
        label: requestedType,
      });
    } catch (err) {
      setAttemptError(
        err instanceof Error
          ? err.message
          : 'Could not start a new assessment right now. Please try again.',
      );
    } finally {
      setAttemptLoading(false);
    }
  };

  const handleContinueToDetailed = async () => {
    setAttemptLoading(true);
    setAttemptError(null);
    setDraftNotice(null);

    const storedQuick = loadStoredQuickSession();
    const quickAttemptId =
      (activeAttempt?.assessmentType === 'quick' ? activeAttempt.attemptId : null) ||
      storedQuick?.attemptId ||
      null;

    const baseAptAnswers =
      Object.keys(aptitudeAnswers).length > 0
        ? aptitudeAnswers
        : storedQuick?.aptitudeAnswers ?? {};
    const baseSjtAnswers =
      Object.keys(sjtAnswers).length > 0 ? sjtAnswers : storedQuick?.sjtAnswers ?? {};
    const baseIntAnswers =
      Object.keys(interestAnswers).length > 0
        ? interestAnswers
        : storedQuick?.interestAnswers ?? {};
    const basePrefAnswers =
      Object.keys(preferenceAnswers).length > 0
        ? preferenceAnswers
        : storedQuick?.preferenceAnswers ?? {};

    const carriedQuickSeed =
      activeAttempt?.assessmentType === 'quick'
        ? {
            attemptId: activeAttempt.attemptId,
            aptitudeQuestionIds: activeAttempt.sections.aptitude.map((q) => q.id),
            sjtQuestionIds: activeAttempt.sections.sjt.map((q) => q.id),
            interestQuestionIds: activeAttempt.sections.interest.map((q) => q.id),
            preferenceQuestionIds: activeAttempt.sections.preference.map((q) => q.id),
          }
        : storedQuick
          ? {
              attemptId: storedQuick.attemptId,
              aptitudeQuestionIds: storedQuick.aptitudeQuestionIds,
              sjtQuestionIds: storedQuick.sjtQuestionIds,
              interestQuestionIds: storedQuick.interestQuestionIds,
              preferenceQuestionIds: storedQuick.preferenceQuestionIds,
            }
          : null;

    try {
      const assembled = await fetchNewServerAttempt({
        assessmentType: 'detailed',
        upgradeFromAttemptId: quickAttemptId,
        carriedQuickAttempt: carriedQuickSeed,
      });

      if (storedQuick && activeAttempt?.assessmentType !== 'quick') {
        setFirstName(storedQuick.firstName || firstName);
        setAgeGroup(storedQuick.ageGroup || ageGroup);
        setStorageConsent(storedQuick.storageConsent);
        setShareConsent(storedQuick.shareConsent);
        setLevel(storedQuick.level || level);
        const ac = storedQuick.academicInput;
        if (ac) {
          setClass12PercentStr(ac.class12PercentStr);
          setClass12Status(ac.class12Status);
          setClass12Stream(ac.class12Stream);
          setSubjects(ac.subjects);
          setClass10PercentStr(ac.class10PercentStr);
          setClass10Board(ac.class10Board);
          setGradQualification(ac.gradQualification);
          setGradPercentStr(ac.gradPercentStr);
          setGradMaths(ac.gradMaths);
          setEntranceExams(ac.entranceExams);
        }
        if (storedQuick.futurePlan) {
          setCareerGoal((storedQuick.futurePlan.careerGoal as CareerGoalFocus) || 'open');
          setPreferredCity(storedQuick.futurePlan.preferredCity || 'Gurugram / Delhi NCR');
          setBudget(storedQuick.futurePlan.budget || '1_5_to_2_5_lakh');
          setScholarshipNeed(Boolean(storedQuick.futurePlan.scholarshipNeed));
          setHostelNeed(Boolean(storedQuick.futurePlan.hostelNeed));
        }
      }

      const carriedPoolIds = new Set(assembled.carriedQuestionIds ?? []);
      const answeredCarriedIds: string[] = [];
      for (const q of assembled.sections.aptitude) {
        if (carriedPoolIds.has(q.id) && baseAptAnswers[q.id]) answeredCarriedIds.push(q.id);
      }
      for (const q of assembled.sections.sjt) {
        if (carriedPoolIds.has(q.id) && baseSjtAnswers[q.id]) answeredCarriedIds.push(q.id);
      }
      for (const q of assembled.sections.interest) {
        if (carriedPoolIds.has(q.id) && baseIntAnswers[q.id]) answeredCarriedIds.push(q.id);
      }
      for (const q of assembled.sections.preference) {
        if (carriedPoolIds.has(q.id) && basePrefAnswers[q.id]) answeredCarriedIds.push(q.id);
      }

      const skippedSet = new Set(answeredCarriedIds);
      const remApt = assembled.sections.aptitude.filter((q) => !skippedSet.has(q.id));
      const remSjt = assembled.sections.sjt.filter((q) => !skippedSet.has(q.id));
      const remInt = assembled.sections.interest.filter((q) => !skippedSet.has(q.id));
      const remPref = assembled.sections.preference.filter((q) => !skippedSet.has(q.id));

      setActiveAssessmentType('detailed');
      setSelectedType('detailed');
      setUpgradedFromAttemptId(assembled.upgradedFromAttemptId ?? quickAttemptId ?? 'quick');
      setCarriedSkippedIds(answeredCarriedIds);
      setCarriedAnsweredCount(answeredCarriedIds.length);
      startedAtMsRef.current = Date.now();
      setActiveAttempt(assembled);
      setAptitudeAnswers(baseAptAnswers);
      setSjtAnswers(baseSjtAnswers);
      setInterestAnswers(baseIntAnswers);
      setPreferenceAnswers(basePrefAnswers);
      setResult(null);
      setAptitudeExplanations([]);
      setNarrative(null);
      setSavedDocId(null);
      setSaveError(null);
      setAptIndex(0);
      setSjtIndex(0);
      setInterestIndex(0);

      if (remApt.length > 0) {
        setStage('aptitude');
      } else if (remSjt.length > 0) {
        setStage('work_style');
      } else if (remInt.length + remPref.length > 0) {
        setStage('interests');
      } else {
        setStage('future_plan');
      }

      void logAnalyticsEvent('assessment_started', {
        module: 'career_assessment',
        assessmentType: 'detailed',
        label: 'upgraded_from_quick',
      });
    } catch (err) {
      setAttemptError(
        err instanceof Error
          ? err.message
          : 'Could not upgrade to Detailed Assessment right now. Please try again.',
      );
    } finally {
      setAttemptLoading(false);
    }
  };

  const handleViewHistoryEntry = (entry: AssessmentHistoryEntry) => {
    setFirstName(entry.firstName || 'Student');
    setAgeGroup(entry.ageGroup || '18_or_older');
    setShareConsent(Boolean(entry.shareConsent));
    setStorageConsent(Boolean(entry.storageConsent));
    setLevel(entry.level || 'UG');
    if (entry.futurePlan) {
      setCareerGoal((entry.futurePlan.careerGoal as CareerGoalFocus) || 'open');
      setPreferredCity(entry.futurePlan.preferredCity || 'Gurugram / Delhi NCR');
      setBudget(entry.futurePlan.budget || '1_5_to_2_5_lakh');
      setScholarshipNeed(Boolean(entry.futurePlan.scholarshipNeed));
      setHostelNeed(Boolean(entry.futurePlan.hostelNeed));
    }
    setActiveAssessmentType(entry.assessmentType);
    setSelectedType(entry.assessmentType);
    setSavedDocId(entry.savedDocId ?? null);
    setSaveError(null);
    setNarrative(null);
    setAptitudeExplanations(entry.aptitudeExplanations ?? []);

    if (entry.resultSnapshot && typeof entry.resultSnapshot === 'object') {
      setResult(entry.resultSnapshot as CareerFitAssessmentResult);
    } else {
      const isQuick = entry.assessmentType === 'quick';
      const fallbackResult: CareerFitAssessmentResult = {
        title: 'Career-Fit Assessment',
        parts: ['Aptitude', 'Work-style (situational judgement)', 'Interests'],
        disclaimer: ASSESSMENT_GUIDANCE_DISCLAIMER,
        assessmentType: entry.assessmentType,
        isIndicative: isQuick,
        statusLabel: entry.statusLabel,
        ...(isQuick ? { indicativeLabel: 'Indicative result based on a short assessment' } : {}),
        level: entry.level,
        aptitudeByArea: [],
        workStyleIndicators: [],
        interestProfile: [],
        topInterestDimensions: ['People', 'Ideas'],
        preferenceProfile: {
          creativeVsStructured: 'balanced',
          leaderVsSpecialist: 'balanced',
          creativeCount: 0,
          structuredCount: 0,
          leaderCount: 0,
          specialistCount: 0,
        },
        topRecommendations: entry.topProgrammeNames.slice(0, 3).map((name, idx) => {
          const matchedProfile =
            PROGRAMME_ASSESSMENT_PROFILES.find(
              (p) => p.programmeId === entry.topProgrammeIds[idx],
            ) ?? PROGRAMME_ASSESSMENT_PROFILES[0];
          return {
            programmeId: entry.topProgrammeIds[idx] || matchedProfile.programmeId,
            programmeName: name,
            school: matchedProfile.school,
            degreeLevel: entry.level,
            duration: matchedProfile.duration || 'Refer to KRMU Prospectus',
            feePerYearDisplay: entry.feeDisplays?.[idx] || matchedProfile.feePerYearDisplay,
            familyId: matchedProfile.familyId,
            familyLabel: entry.topClusters?.[idx] || matchedProfile.familyLabel,
            draft: true as const,
            reviewedBy: 'pending counsellor review' as const,
            fitLevel: entry.fitLevels?.[idx] || 'Good fit',
            oneLineReason:
              entry.oneLineReasons?.[idx] || 'Recommended from saved assessment profile.',
            ...(!isQuick && typeof entry.matchPercentages?.[idx] === 'number'
              ? { matchPercentage: entry.matchPercentages[idx] }
              : {}),
          eligibilityStatus: (entry.eligibilityStatuses?.[idx] as
            | 'Eligible'
            | 'Potentially eligible, additional verification required'
            | 'More information required'
            | 'Not eligible under the published criteria') || 'Eligible',
          eligibilityReasons: [],
            breakdown: {
              aptitudeAreaAlignment: [],
              interestAlignment: [],
              preferenceAlignment: {
                creativeNote: '',
                leadershipNote: '',
                goalNote: '',
              },
              eligibilityStatus: 'Eligible' as const,
              eligibilityReasons: [],
              hasPublishedEligibilityRule: true,
              contributingFactors: [
                entry.oneLineReasons?.[idx] || 'Saved recommendation from your history.',
              ],
            },
          };
        }),
        flaggedIneligibleProgrammes: [],
        moreInformationRequiredProgrammes: [],
      };
      setResult(fallbackResult);
    }
    setStage('report');
  };

  const handleStreamChange = (nextStream: Class12Stream) => {
    setClass12Stream(nextStream);
    setSubjects(DEFAULT_SUBJECTS_BY_STREAM[nextStream]);
  };

  const handleToggleSubject = (subj: EligibilitySubject) => {
    setSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj],
    );
  };

  const toggleExam = (examName: string) => {
    setEntranceExams((prev) => {
      const exists = prev.some((e) => e.exam === examName);
      return exists
        ? prev.filter((e) => e.exam !== examName)
        : [...prev, { exam: examName, scoreAvailable: true }];
    });
  };

  const setExamScoreAvailable = (examName: string, scoreAvailable: boolean) => {
    setEntranceExams((prev) =>
      prev.map((e) => (e.exam === examName ? { ...e, scoreAvailable } : e)),
    );
  };

  const examMap = new Map<string, boolean>(
    entranceExams.map((e) => [e.exam, e.scoreAvailable]),
  );

  const handleAdvanceAptitude = () => {
    if (aptIndex < aptQuestions.length - 1) {
      setAptIndex((idx) => idx + 1);
    } else if (sjtQuestions.length > 0) {
      setSjtIndex(0);
      setStage('work_style');
    } else if (combinedInterestItems.length > 0) {
      setInterestIndex(0);
      setStage('interests');
    } else {
      setStage('future_plan');
    }
  };

  const handleAdvanceSjt = () => {
    if (sjtIndex < sjtQuestions.length - 1) {
      setSjtIndex((idx) => idx + 1);
    } else if (combinedInterestItems.length > 0) {
      setInterestIndex(0);
      setStage('interests');
    } else {
      setStage('future_plan');
    }
  };

  const handleGenerateReport = async () => {
    setSubmitting(true);
    setSubmitError(null);
    setNarrative(null);
    const futurePlan: AssessmentFuturePlan = {
      careerGoal,
      preferredCity: preferredCity.trim() || 'Flexible',
      budget,
      scholarshipNeed,
      hostelNeed,
    };

    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAtMsRef.current) / 1000),
    );
    const targetAssessmentType: AssessmentType =
      activeAttempt?.assessmentType ?? activeAssessmentType;

    try {
      const payload: AssessmentSubmissionInput & { durationSeconds?: number } = {
        ...(activeAttempt ? { attemptId: activeAttempt.attemptId } : {}),
        assessmentType: targetAssessmentType,
        level,
        eligibilityInput,
        careerGoal,
        aptitudeAnswers,
        sjtAnswers,
        interestAnswers,
        preferenceAnswers,
        durationSeconds: elapsedSeconds,
      };
      const resp = await fetch('/api/assessment/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        throw new Error('Unable to score assessment right now.');
      }
      const scored = (await resp.json()) as CareerFitAssessmentResult & {
        aptitudeExplanations?: AptitudeReviewExplanation[];
      };
      const isQuickResult = scored.assessmentType === 'quick';
      const explanationsList =
        !isQuickResult && Array.isArray(scored.aptitudeExplanations)
          ? scored.aptitudeExplanations
          : [];
      setResult(scored);
      setAptitudeExplanations(explanationsList);
      pausedOrCompletedRef.current = true;
      setStage('report');

      if (isQuickResult && activeAttempt) {
        saveStoredQuickSession({
          attemptId: activeAttempt.attemptId,
          aptitudeQuestionIds: activeAttempt.sections.aptitude.map((q) => q.id),
          sjtQuestionIds: activeAttempt.sections.sjt.map((q) => q.id),
          interestQuestionIds: activeAttempt.sections.interest.map((q) => q.id),
          preferenceQuestionIds: activeAttempt.sections.preference.map((q) => q.id),
          firstName: firstName.trim() || 'Student',
          ageGroup,
          storageConsent,
          shareConsent,
          level,
          academicInput: {
            class12PercentStr,
            class12Status,
            class12Stream,
            subjects,
            class10PercentStr,
            class10Board,
            gradQualification,
            gradPercentStr,
            gradMaths,
            entranceExams,
          },
          aptitudeAnswers,
          sjtAnswers,
          interestAnswers,
          preferenceAnswers,
          futurePlan,
        });
      }

      void logAnalyticsEvent('assessment_completed', {
        module: 'career_assessment',
        assessmentType: scored.assessmentType,
        label: scored.level,
      });

      // Clear in-progress draft once completed (keep LAST_ATTEMPT_ID_KEY for repeat avoidance)
      clearGuestAssessmentDraft();
      setSavedDraft(null);
      try {
        window.localStorage.removeItem(getAttemptStorageKey(signedInUser?.uid));
        window.localStorage.removeItem(GUEST_ATTEMPT_ID_KEY);
      } catch {
        // Ignore
      }
      if (signedInUser) {
        void clearAssessmentDraftInFirestore(signedInUser.uid).catch(() => {});
      }

      // Fetch Gemini narrative JSON ONLY for Detailed assessment
      if (!isQuickResult) {
        setNarrativeLoading(true);
        fetch('/api/assessment/narrative', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assessmentType: scored.assessmentType,
            firstName: firstName.trim() || 'Student',
            level: scored.level,
            aptitudeByArea: scored.aptitudeByArea,
            workStyleIndicators: scored.workStyleIndicators,
            interestProfile: scored.interestProfile,
            preferenceProfile: scored.preferenceProfile,
            futurePlan,
            academicSummary: {
              level: scored.level,
              class12Stream: level === 'UG' ? class12Stream : undefined,
              class12Percent: level === 'UG' ? eligibilityInput.class12Percent : undefined,
              graduationPercent: level === 'PG' ? eligibilityInput.graduationPercent : undefined,
              entranceExams: entranceExams.map((e) => e.exam),
            },
            topRecommendations: scored.topRecommendations,
          }),
        })
          .then((nResp) => (nResp.ok ? nResp.json() : null))
          .then((nData: { fallback?: boolean; narrative?: AssessmentNarrativePayload | null } | null) => {
            if (nData && !nData.fallback && nData.narrative) {
              setNarrative(nData.narrative);
            }
          })
          .catch(() => {
            // Graceful rule-based fallback without narrative
          })
          .finally(() => {
            setNarrativeLoading(false);
          });
      }

      let remoteSavedId: string | null = null;
      // Persist summary to Firestore ONLY for signed-in 18+ users who gave storageConsent
      if (signedInUser && storageConsent && ageGroup !== 'under_18_with_guardian') {
        setSavingFirestore(true);
        setSaveError(null);
        try {
          const wsMap = Object.fromEntries(
            scored.workStyleIndicators.map((w) => [w.style, w.level]),
          );
          const compactAnswersSummary: Record<string, string> = {
            assessmentType: scored.assessmentType,
            level: scored.level,
            careerGoal,
            topInterests: scored.topInterestDimensions.join(' & '),
            creativeVsStructured: scored.preferenceProfile.creativeVsStructured,
            leaderVsSpecialist: scored.preferenceProfile.leaderVsSpecialist,
            teamworkLevel: wsMap.teamwork ?? 'low',
            selfControlLevel: wsMap.self_control ?? 'low',
            empathyLevel: wsMap.empathy ?? 'low',
            initiativeLevel: wsMap.initiative ?? 'low',
          };
          if (!isQuickResult) {
            const aptMap = Object.fromEntries(
              scored.aptitudeByArea.map((a) => [a.area, `${a.percent}%`]),
            );
            compactAnswersSummary.logicalPct = aptMap.logical ?? '0%';
            compactAnswersSummary.numericalPct = aptMap.numerical ?? '0%';
            compactAnswersSummary.verbalPct = aptMap.verbal ?? '0%';
            compactAnswersSummary.patternPct = aptMap.pattern ?? '0%';
          }

          const topRec = scored.topRecommendations[0];
          const id = await saveAssessmentResultToFirestore({
            userId: signedInUser.uid,
            firstName: firstName.trim() || 'Student',
            ageGroup,
            shareConsent,
            level: scored.level,
            assessmentType: scored.assessmentType,
            isIndicative: isQuickResult,
            statusLabel: scored.statusLabel,
            interestTrack: topRec
              ? `${topRec.familyLabel} (${scored.topInterestDimensions.join(' / ')})`
              : scored.topInterestDimensions.join(' / ') || 'Career-Fit Guidance',
            topClusters: scored.topRecommendations.map((r) => r.familyLabel).slice(0, 3),
            recommendedProgrammeIds: scored.topRecommendations.map((r) => r.programmeId),
            topProgrammeNames: scored.topRecommendations.map((r) => r.programmeName),
            ...(!isQuickResult
              ? {
                  topMatchPercentages: scored.topRecommendations.map(
                    (r) => r.matchPercentage ?? 0,
                  ),
                }
              : {}),
            fitLevels: scored.topRecommendations.map((r) => r.fitLevel),
            oneLineReasons: scored.topRecommendations.map((r) => r.oneLineReason),
            eligibilityStatuses: scored.topRecommendations.map((r) => r.eligibilityStatus),
            feeDisplays: scored.topRecommendations.map((r) => r.feePerYearDisplay),
            durationSeconds: elapsedSeconds,
            upgradedFromQuick: Boolean(upgradedFromAttemptId),
            ...(!isQuickResult
              ? {
                  aptitudeSummary: scored.aptitudeByArea.map((a) => ({
                    area: a.area,
                    label: a.label,
                    percent: a.percent,
                  })),
                  interestSummary: scored.interestProfile.map((i) => ({
                    dimension: i.dimension,
                    percent: i.percent,
                  })),
                }
              : {}),
            workStyleSummary: scored.workStyleIndicators.map((w) => ({
              style: w.style,
              label: w.label,
              level: w.level,
            })),
            futurePlan,
            answers: compactAnswersSummary,
          });
          remoteSavedId = id;
          setSavedDocId(id);
        } catch {
          setSaveError('Could not save summary to your account right now.');
        } finally {
          setSavingFirestore(false);
        }
      }

      // Save to session history & update primary context summary (Detailed wins over Quick)
      const createdAtIso = new Date().toISOString();
      const historyEntry: AssessmentHistoryEntry = {
        id: remoteSavedId || `hist_${Date.now().toString(36)}`,
        ...(activeAttempt ? { attemptId: activeAttempt.attemptId } : {}),
        savedDocId: remoteSavedId,
        assessmentType: scored.assessmentType,
        statusLabel: scored.statusLabel,
        isIndicative: isQuickResult,
        firstName: firstName.trim() || 'Student',
        ageGroup,
        shareConsent,
        storageConsent,
        level: scored.level,
        createdAtIso,
        topProgrammeIds: scored.topRecommendations.map((r) => r.programmeId),
        topProgrammeNames: scored.topRecommendations.map((r) => r.programmeName),
        topClusters: scored.topInterestDimensions,
        fitLevels: scored.topRecommendations.map((r) => r.fitLevel),
        oneLineReasons: scored.topRecommendations.map((r) => r.oneLineReason),
        eligibilityStatuses: scored.topRecommendations.map((r) => r.eligibilityStatus),
        feeDisplays: scored.topRecommendations.map((r) => r.feePerYearDisplay),
        ...(!isQuickResult
          ? {
              matchPercentages: scored.topRecommendations.map(
                (r) => r.matchPercentage ?? 0,
              ),
            }
          : {}),
        futurePlan,
        ...(explanationsList.length > 0 ? { aptitudeExplanations: explanationsList } : {}),
        resultSnapshot: scored,
      };
      const updatedHistory = saveLocalAssessmentHistoryEntry(
        historyEntry,
        signedInUser?.uid,
      );
      setHistoryEntries(updatedHistory);
      const primaryEntry = pickPrimaryAssessmentResult(updatedHistory);
      if (primaryEntry) {
        if (primaryEntry.resultSnapshot && typeof primaryEntry.resultSnapshot === 'object') {
          onAssessmentCompleted?.(
            buildContextSummaryFromResult(
              primaryEntry.resultSnapshot as CareerFitAssessmentResult,
            ),
          );
        } else {
          onAssessmentCompleted?.(buildContextSummaryFromHistoryEntry(primaryEntry));
        }
      } else {
        onAssessmentCompleted?.(buildContextSummaryFromResult(scored));
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not complete scoring. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const aptCount = aptQuestions.length || (activeAssessmentType === 'quick' ? 8 : 20);
  const sjtCount = sjtQuestions.length || (activeAssessmentType === 'quick' ? 3 : 12);
  const intOnlyCount = interestItems.length || (activeAssessmentType === 'quick' ? 4 : 15);
  const prefOnlyCount = preferenceItems.length || (activeAssessmentType === 'quick' ? 0 : 4);
  const combinedInterestCount =
    combinedInterestItems.length || (carriedAnsweredCount > 0 ? 0 : intOnlyCount + prefOnlyCount);

  const totalProgressSteps = Math.max(
    4,
    2 + aptCount + sjtCount + combinedInterestCount + 1,
  );
  const completedSteps = (() => {
    switch (stage) {
      case 'start':
        return 0;
      case 'consent_basics':
        return 1;
      case 'academic':
        return 2;
      case 'aptitude':
        return 2 + (aptIndex + 1);
      case 'work_style':
        return 2 + aptCount + (sjtIndex + 1);
      case 'interests':
        return 2 + aptCount + sjtCount + (interestIndex + 1);
      case 'future_plan':
        return 2 + aptCount + sjtCount + combinedInterestCount + 1;
      case 'report':
        return totalProgressSteps;
    }
  })();

  const stageProgressPercent =
    stage === 'start'
      ? 0
      : stage === 'report'
        ? 100
        : Math.max(1, Math.min(99, Math.round((completedSteps / totalProgressSteps) * 100)));

  const currentAptQ = aptQuestions[aptIndex];
  const currentSjtQ = sjtQuestions[sjtIndex];
  const currentInterestEntry = combinedInterestItems[interestIndex];
  const primaryHistoryEntry = useMemo(
    () => pickPrimaryAssessmentResult(historyEntries),
    [historyEntries],
  );

  return (
    <div className="min-h-full bg-slate-50 px-3 py-5 sm:px-6 sm:py-8 dark:bg-slate-950 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl space-y-5 print:max-w-none">
        {/* Top Navigation (hidden when printing) */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              reportAbandonIfActive(false);
              onBackToHub();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{aCopy.backToHub}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {stage !== 'start' && stage !== 'report' && (
              <button
                type="button"
                onClick={() => void handleSaveAndPause()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{aCopy.pauseAndSave}</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-sky-900 dark:border-sky-700/70 dark:bg-sky-950/60 dark:text-sky-200">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              {aCopy.betaBadge}
            </span>
          </div>
        </div>

        {/* Mandatory Persistent Guidance Disclaimer on EVERY Screen */}
        <div
          role="note"
          className="print:hidden flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/85 px-4 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
          <span>{aCopy.disclaimer || ASSESSMENT_GUIDANCE_DISCLAIMER}</span>
        </div>

        {/* Main Assessment Card */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900 print:border-0 print:p-0 print:shadow-none">
          <div className="print:hidden flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-krmu-navy sm:text-xl dark:text-white">
                  {aCopy.title || ASSESSMENT_TITLE}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {aCopy.partsPrefix} {aCopy.partsList || ASSESSMENT_PARTS.join(' · ')}
                </p>
              </div>
            </div>

            {stage !== 'start' && stage !== 'report' && (
              <button
                type="button"
                disabled={attemptLoading}
                onClick={() => {
                  reportAbandonIfActive(false);
                  void handleStartFresh(activeAssessmentType);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{aCopy.restart}</span>
              </button>
            )}
          </div>

          {stage !== 'start' && (
            <div className="print:hidden space-y-1.5">
              {carriedAnsweredCount > 0 && stage !== 'report' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                  <span className="font-semibold">
                    You&apos;ve already answered {carriedAnsweredCount} questions
                  </span>
                  <span className="text-[11px] text-sky-800 dark:text-sky-200">
                    Showing only the {totalRemainingQuestionCount} remaining questions for Detailed Assessment
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>
                  {activeAssessmentType === 'quick' ? 'Quick Assessment · ' : 'Detailed Assessment · '}
                  {STAGE_LABELS[stage]}
                  {stage === 'aptitude' &&
                    ` · Part 1 · Q${aptIndex + 1}/${aptQuestions.length}`}
                  {stage === 'work_style' &&
                    ` · Part 2 · Item ${sjtIndex + 1}/${sjtQuestions.length}`}
                  {stage === 'interests' &&
                    (interestIndex < interestItems.length
                      ? ` · Part 3 · Interests ${interestIndex + 1}/${interestItems.length}`
                      : ` · Part 4 · Preferences ${interestIndex - interestItems.length + 1}/${preferenceItems.length}`)}
                </span>
                <span className="font-mono tabular-nums">{stageProgressPercent}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={stageProgressPercent}
                aria-label="Assessment progress"
                className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-krmu-navy transition-all dark:bg-krmu-gold"
                  style={{ width: `${stageProgressPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* START SCREEN */}
          {stage === 'start' && (
            <div className="space-y-5">
              {draftNotice && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <BookmarkCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{draftNotice}</span>
                </div>
              )}

              {attemptError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{attemptError}</span>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-800/40 space-y-2">
                <h3 className="font-display text-base font-bold text-krmu-navy dark:text-white">
                  Choose your Career-Fit Assessment format
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Both assessments use the same verified KRMU question pools, scoring engine, and eligibility filter to recommend your top 3 programmes.{' '}
                  <strong>Consent is required first</strong> before your responses are scored, and both are{' '}
                  <strong>{ASSESSMENT_GUIDANCE_DISCLAIMER}</strong>
                </p>
              </div>

              {/* Two Assessment Selection Cards (Quick highlighted by default) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSelectedType('quick')}
                  aria-pressed={selectedType === 'quick'}
                  className={`flex flex-col justify-between rounded-2xl border-2 p-4 sm:p-5 text-left transition-all ${
                    selectedType === 'quick'
                      ? 'border-krmu-navy bg-amber-50/40 shadow-sm ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800/70 dark:ring-krmu-gold'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-krmu-navy dark:text-white">
                        Quick Assessment
                      </span>
                      <span className="rounded-md border border-krmu-gold/60 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                        Default · ~5 mins
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                      Fast, indicative results.
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <strong>15 questions</strong> (8 aptitude with 2 per area, 3 work-style, 4 interest items), plus your academic eligibility inputs.
                    </p>
                  </div>
                  <p className="mt-3 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    Output: 1-page indicative summary with fit levels (Strong / Good / Possible fit). Can be upgraded later without repeating answered questions.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedType('detailed')}
                  aria-pressed={selectedType === 'detailed'}
                  className={`flex flex-col justify-between rounded-2xl border-2 p-4 sm:p-5 text-left transition-all ${
                    selectedType === 'detailed'
                      ? 'border-krmu-navy bg-amber-50/40 shadow-sm ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800/70 dark:ring-krmu-gold'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-krmu-navy dark:text-white">
                        Detailed Assessment
                      </span>
                      <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200">
                        Best Result · ~20–25 mins
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Deeper, more reliable results.
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      <strong>51 shuffled questions</strong> (20 aptitude with 5 per area, 12 work-style, 15 interest items, 4 preference items), plus eligibility inputs.
                    </p>
                  </div>
                  <p className="mt-3 border-t border-slate-200/80 pt-2.5 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    Output: Full 2–3 page report with match percentages, aptitude &amp; interest charts, qualitative work-style indicators, and next steps.
                  </p>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-xs dark:border-emerald-800/60 dark:bg-emerald-950/30">
                <span className="font-semibold text-emerald-950 dark:text-emerald-200">
                  {RECOMMENDED_ASSESSMENT_NOTE}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  Requires consent in Stage 1 · Pause &amp; resume anytime
                </span>
              </div>

              {savedDraft && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-krmu-gold/50 bg-krmu-gold-soft/60 p-4 dark:border-amber-700/60 dark:bg-amber-950/30">
                  <div className="text-xs">
                    <p className="font-bold text-krmu-navy dark:text-amber-200">
                      Saved {savedDraft.assessmentType === 'quick' ? 'Quick' : 'Detailed'} progress found ({STAGE_LABELS[savedDraft.stage]})
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Last saved on{' '}
                      {new Date(savedDraft.updatedAtIso).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={attemptLoading}
                    onClick={() => void handleResumeDraft()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{attemptLoading ? 'Loading...' : 'Resume Progress'}</span>
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={attemptLoading}
                  onClick={() => void handleStartFresh(selectedType)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  <span>
                    {attemptLoading
                      ? 'Preparing Questions...'
                      : selectedType === 'quick'
                        ? 'Begin Quick Assessment'
                        : 'Begin Detailed Assessment'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Assessment History List */}
              {historyEntries.length > 0 && (
                <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Your Assessment History
                    </h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {historyEntries.some((h) => h.assessmentType === 'detailed')
                        ? 'Your latest Detailed Assessment is set as your primary Career-Fit profile.'
                        : 'Showing Quick Assessment history (Indicative).'}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {historyEntries.map((entry) => {
                      const isPrimary = primaryHistoryEntry?.id === entry.id;
                      const isEntryQuick = entry.assessmentType === 'quick';
                      const formattedDate = entry.createdAtIso
                        ? new Date(entry.createdAtIso).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Recent';
                      return (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/40"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isEntryQuick
                                    ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                                    : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                                }`}
                              >
                                {isEntryQuick ? 'Quick · Indicative' : 'Detailed'}
                              </span>
                              {isPrimary && (
                                <span className="rounded bg-krmu-navy px-2 py-0.5 text-[10px] font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                                  Primary Profile
                                </span>
                              )}
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                {formattedDate} · {entry.level}
                              </span>
                            </div>
                            <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                              Top 3: {entry.topProgrammeNames.slice(0, 3).join(' · ') || 'Saved assessment'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleViewHistoryEntry(entry)}
                              className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              View
                            </button>
                            {isEntryQuick && (
                              <button
                                type="button"
                                disabled={attemptLoading}
                                onClick={() => void handleContinueToDetailed()}
                                className="inline-flex min-h-[34px] items-center rounded-lg border border-krmu-navy/30 bg-white px-3 py-1 text-[11px] font-semibold text-krmu-navy hover:bg-slate-50 dark:border-krmu-gold/40 dark:bg-slate-900 dark:text-krmu-gold"
                              >
                                Continue to Detailed
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={attemptLoading}
                              onClick={() => void handleStartFresh(entry.assessmentType)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-slate-700 dark:bg-slate-700"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>Retake</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 1: CONSENT & BASICS */}
          {stage === 'consent_basics' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Stage 1 · Consent and Basics
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="asmt-first-name"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    First Name *
                  </label>
                  <input
                    id="asmt-first-name"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="e.g. Aarav"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="asmt-age-group"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Age Group *
                  </label>
                  <select
                    id="asmt-age-group"
                    value={ageGroup}
                    onChange={(e) => setAgeGroup(e.target.value as AgeAttestation)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="18_or_older">18 or older</option>
                    <option value="under_18_with_guardian">
                      Under 18 (with parent or guardian)
                    </option>
                  </select>
                </div>
              </div>

              {ageGroup === 'under_18_with_guardian' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">
                  {aCopy.under18ProtectionNotice}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={storageConsent}
                    onChange={(e) => setStorageConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-krmu-navy dark:accent-krmu-gold"
                  />
                  <span>
                    {aCopy.consentStorageLabel}
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={shareConsent}
                    onChange={(e) => setShareConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-krmu-navy dark:accent-krmu-gold"
                  />
                  <span>
                    {aCopy.consentShareLabel}
                  </span>
                </label>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStage('start')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!firstName.trim() || !storageConsent}
                  onClick={() => setStage('academic')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white disabled:opacity-45 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>Next: Academic Background</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 2: ACADEMIC BACKGROUND (REUSES ELIGIBILITY CHECKER INPUTS) */}
          {stage === 'academic' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Stage 2 · Academic Background
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reuses the Eligibility Checker criteria to automatically filter out ineligible programmes.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(['UG', 'PG'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                      level === lvl
                        ? 'border-krmu-navy bg-slate-50 text-krmu-navy ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800 dark:text-white dark:ring-krmu-gold'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {lvl === 'UG'
                      ? 'Undergraduate (After Class 12)'
                      : 'Postgraduate (After Graduation)'}
                  </button>
                ))}
              </div>

              {level === 'UG' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Class 12 Percentage (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={class12PercentStr}
                      onChange={(e) => setClass12PercentStr(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Class 12 Status
                    </label>
                    <select
                      value={class12Status}
                      onChange={(e) =>
                        setClass12Status(e.target.value as 'appeared' | 'appearing')
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="appeared">Appeared (Completed)</option>
                      <option value="appearing">Appearing (Result awaited)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Class 12 Stream
                    </label>
                    <select
                      value={class12Stream}
                      onChange={(e) => handleStreamChange(e.target.value as Class12Stream)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      {CLASS_12_STREAM_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Class 10 % &amp; Board (reference only)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="Class 10 %"
                        value={class10PercentStr}
                        onChange={(e) => setClass10PercentStr(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                      <input
                        type="text"
                        placeholder="CBSE / ICSE"
                        value={class10Board}
                        onChange={(e) => setClass10Board(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Class 12 Subjects Taken
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {ELIGIBILITY_SUBJECT_OPTIONS.map((subj) => {
                        const active = subjects.includes(subj.id);
                        return (
                          <button
                            key={subj.id}
                            type="button"
                            onClick={() => handleToggleSubject(subj.id)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {subj.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Qualifying Degree
                    </label>
                    <select
                      value={gradQualification}
                      onChange={(e) =>
                        setGradQualification(
                          e.target.value as 'none' | 'bachelor' | 'btech' | 'masters',
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="bachelor">Bachelor&apos;s Degree</option>
                      <option value="btech">B.Tech Degree</option>
                      <option value="masters">Master&apos;s Degree</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Graduation Percentage
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={gradPercentStr}
                      onChange={(e) => setGradPercentStr(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Mathematics in Graduation?
                    </label>
                    <select
                      value={gradMaths ? 'yes' : 'no'}
                      onChange={(e) => setGradMaths(e.target.value === 'yes')}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Entrance Exams (matches Eligibility Checker) */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Entrance Exams Taken / Planned
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ENTRANCE_EXAM_OPTIONS.map((exam) => {
                    const selected = examMap.has(exam);
                    return (
                      <button
                        key={exam}
                        type="button"
                        onClick={() => toggleExam(exam)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          selected
                            ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                            : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {exam}
                      </button>
                    );
                  })}
                </div>
                {entranceExams.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {entranceExams.map((ex) => (
                      <div
                        key={ex.exam}
                        className="flex items-center justify-between text-[11px] text-slate-700 dark:text-slate-300"
                      >
                        <span>{ex.exam} — Score available?</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => setExamScoreAvailable(ex.exam, true)}
                            className={`rounded px-2 py-0.5 font-semibold ${
                              ex.scoreAvailable
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800'
                            }`}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setExamScoreAvailable(ex.exam, false)}
                            className={`rounded px-2 py-0.5 font-semibold ${
                              !ex.scoreAvailable
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800'
                            }`}
                          >
                            No
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStage('consent_basics')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (aptQuestions.length > 0) {
                      setAptIndex(0);
                      setStage('aptitude');
                    } else if (sjtQuestions.length > 0) {
                      setSjtIndex(0);
                      setStage('work_style');
                    } else if (combinedInterestItems.length > 0) {
                      setInterestIndex(0);
                      setStage('interests');
                    } else {
                      setStage('future_plan');
                    }
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>Start Part 1: Aptitude (Timed)</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: TIMED APTITUDE */}
          {stage === 'aptitude' && currentAptQ && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {AREA_DISPLAY_LABELS[currentAptQ.area]}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {currentAptQ.difficulty}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                    secondsLeft <= 10
                      ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{secondsLeft}s remaining</span>
                </span>
              </div>

              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {currentAptQ.prompt}
              </h3>

              <div className="space-y-2.5">
                {currentAptQ.options.map((opt, optIdx) => {
                  const selected = aptitudeAnswers[currentAptQ.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAptitudeAnswers((prev) => ({
                          ...prev,
                          [currentAptQ.id]: opt.id,
                        }))
                      }
                      className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-krmu-navy bg-slate-50 ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800/80 dark:ring-krmu-gold'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                          selected
                            ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                            : 'border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {DISPLAY_OPTION_LETTERS[optIdx] ?? opt.id}
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-100">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto-advances when 45s timer ends.
                </span>
                <button
                  type="button"
                  onClick={handleAdvanceAptitude}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>
                    {aptIndex === aptQuestions.length - 1
                      ? 'Continue to Work-style'
                      : aptitudeAnswers[currentAptQ.id]
                        ? 'Next Question'
                        : 'Skip Question'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 4: WORK-STYLE (SJT) */}
          {stage === 'work_style' && currentSjtQ && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  Work-style (situational judgement)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  No right or wrong answer
                </span>
              </div>

              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {currentSjtQ.scenario}
              </h3>

              <div className="space-y-2.5">
                {currentSjtQ.options.map((opt) => {
                  const selected = sjtAnswers[currentSjtQ.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSjtAnswers((prev) => ({
                          ...prev,
                          [currentSjtQ.id]: opt.id,
                        }))
                      }
                      className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                        selected
                          ? 'border-krmu-navy bg-slate-50 ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800/80 dark:ring-krmu-gold'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          selected
                            ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {selected && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-100">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={sjtIndex === 0}
                  onClick={() => setSjtIndex((idx) => Math.max(0, idx - 1))}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={!sjtAnswers[currentSjtQ.id]}
                  onClick={handleAdvanceSjt}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-45 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>
                    {sjtIndex === sjtQuestions.length - 1
                      ? 'Continue to Interests'
                      : 'Next'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 5: INTERESTS & PREFERENCES */}
          {stage === 'interests' && currentInterestEntry && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {currentInterestEntry.kind === 'interest'
                    ? 'Interests · Forced-Choice Pair'
                    : `Work Preference · ${currentInterestEntry.item.dimensionLabel}`}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pick whichever appeals more
                </span>
              </div>

              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {currentInterestEntry.item.prompt}
              </h3>

              <div className="space-y-2.5">
                {currentInterestEntry.item.options.map((opt, optIdx) => {
                  const isInterest = currentInterestEntry.kind === 'interest';
                  const qId = currentInterestEntry.item.id;
                  const selected = isInterest
                    ? interestAnswers[qId] === opt.id
                    : preferenceAnswers[qId] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (isInterest) {
                          setInterestAnswers((prev) => ({ ...prev, [qId]: opt.id }));
                        } else {
                          setPreferenceAnswers((prev) => ({ ...prev, [qId]: opt.id }));
                        }
                      }}
                      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                        selected
                          ? 'border-krmu-navy bg-slate-50 ring-1 ring-krmu-navy dark:border-krmu-gold dark:bg-slate-800/80 dark:ring-krmu-gold'
                          : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-bold ${
                          selected
                            ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                            : 'border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {DISPLAY_BINARY_LETTERS[optIdx] ?? opt.id}
                      </span>
                      <span className="text-sm text-slate-800 dark:text-slate-100">
                        {opt.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const qId = currentInterestEntry.item.id;
                const hasSelection =
                  currentInterestEntry.kind === 'interest'
                    ? Boolean(interestAnswers[qId])
                    : Boolean(preferenceAnswers[qId]);
                const isLast = interestIndex === combinedInterestItems.length - 1;
                return (
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={interestIndex === 0}
                      onClick={() => setInterestIndex((idx) => Math.max(0, idx - 1))}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Previous</span>
                    </button>

                    <button
                      type="button"
                      disabled={!hasSelection}
                      onClick={() => {
                        if (!isLast) {
                          setInterestIndex((idx) => idx + 1);
                        } else {
                          setStage('future_plan');
                        }
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-45 dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <span>{isLast ? 'Continue to Future Plan' : 'Next'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {/* STAGE 6: FUTURE PLAN */}
          {stage === 'future_plan' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Stage 6 · Future Plan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Help tailor your final guidance report with your goals, city preference, budget, scholarship, and hostel needs.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Career Goal Focus
                  </label>
                  <select
                    value={careerGoal}
                    onChange={(e) => setCareerGoal(e.target.value as CareerGoalFocus)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="open">Open — Explore all matching families</option>
                    {(Object.keys(DRAFT_PROGRAMME_FAMILIES) as DraftFamilyId[]).map((famId) => (
                      <option key={famId} value={famId}>
                        {DRAFT_PROGRAMME_FAMILIES[famId].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Preferred Study / Career City
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="e.g. Gurugram / Delhi NCR"
                    value={preferredCity}
                    onChange={(e) => setPreferredCity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Annual Tuition Budget Comfort
                  </label>
                  <select
                    value={budget}
                    onChange={(e) => setBudget(e.target.value as AssessmentBudgetTier)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {BUDGET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={scholarshipNeed}
                    onChange={(e) => setScholarshipNeed(e.target.checked)}
                    className="h-4 w-4 accent-krmu-navy dark:accent-krmu-gold"
                  />
                  <span>I want scholarship / financial aid information</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={hostelNeed}
                    onChange={(e) => setHostelNeed(e.target.checked)}
                    className="h-4 w-4 accent-krmu-navy dark:accent-krmu-gold"
                  />
                  <span>I am interested in campus hostel accommodation</span>
                </label>
              </div>

              {submitError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setInterestIndex(Math.max(0, combinedInterestItems.length - 1));
                    setStage('interests');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleGenerateReport()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{submitting ? 'Generating Report...' : 'Generate My Report'}</span>
                </button>
              </div>
            </div>
          )}

          {/* STAGE 7: REPORT */}
          {stage === 'report' && result && (
            <AssessmentReportView
              firstName={firstName}
              ageGroup={ageGroup}
              shareConsent={shareConsent}
              storageConsent={storageConsent}
              futurePlan={{
                careerGoal,
                preferredCity,
                budget,
                scholarshipNeed,
                hostelNeed,
              }}
              result={result}
              aptitudeExplanations={aptitudeExplanations}
              narrative={narrative}
              narrativeLoading={narrativeLoading}
              signedInUser={signedInUser}
              savingFirestore={savingFirestore}
              savedDocId={savedDocId}
              saveError={saveError}
              primaryNotice={
                result.assessmentType === 'quick' &&
                primaryHistoryEntry?.assessmentType === 'detailed'
                  ? 'Your completed Detailed Assessment is currently active as your primary Career-Fit profile across Kavya, counsellor requests, and insights.'
                  : null
              }
              upgradedFromQuick={Boolean(upgradedFromAttemptId)}
              onContinueToDetailed={
                result.assessmentType === 'quick'
                  ? () => void handleContinueToDetailed()
                  : undefined
              }
              onRequestSignIn={onRequestSignIn}
              onRetake={() => void handleStartFresh(result.assessmentType)}
              onAskKavyaAboutProgramme={onAskKavyaAboutProgramme}
              onOpenEligibilityWithIds={onOpenEligibilityWithIds}
            />
          )}
        </section>
      </div>
    </div>
  );
}
