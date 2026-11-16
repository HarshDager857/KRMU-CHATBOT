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
  type AptitudeArea,
  type OptionLetter,
} from '../assessment/questions';
import {
  DRAFT_PROGRAMME_FAMILIES,
  type DraftFamilyId,
} from '../assessment/programmeProfiles';
import type {
  AssessmentSubmissionInput,
  CareerFitAssessmentResult,
  CareerGoalFocus,
} from '../assessment/scoring';
import {
  CLASS_12_STREAM_OPTIONS,
  ELIGIBILITY_SUBJECT_OPTIONS,
  ENTRANCE_EXAM_OPTIONS,
  type Class12Stream,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import { auth } from '../firebase';
import type { EntranceExamSelection, StudentProfile } from '../types/chat';
import type {
  AgeAttestation,
  AptitudeReviewExplanation,
  AssessmentBudgetTier,
  AssessmentDraftDoc,
  AssessmentFlowStage,
  AssessmentFuturePlan,
  ClientAssessmentAttempt,
} from '../types/platform';
import type { EligibilityCheckerInput } from '../utils/eligibilityEngine';
import {
  clearAssessmentDraftInFirestore,
  clearGuestAssessmentDraft,
  loadAssessmentDraftFromFirestore,
  loadGuestAssessmentDraft,
  logAnalyticsEvent,
  saveAssessmentDraftToFirestore,
  saveAssessmentResultToFirestore,
  saveGuestAssessmentDraft,
} from '../utils/platformFirebase';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';
import { trackDailyStat } from '../utils/dailyStatsClient';
import { AssessmentReportView } from './AssessmentReportView';

interface CareerAssessmentViewProps {
  onBackToHub: () => void;
  onAskKavyaAboutProgramme: (question: string) => void;
  onOpenEligibilityWithIds: (programmeIds: string[]) => void;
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
const ASSESSMENT_CLIENT_KEY_STORAGE = 'krmu_assessment_client_key_v1';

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
  signedInUser,
  ageAttestation,
  studentProfile,
  onRequestSignIn,
  uiCopy = UI_TRANSLATIONS['en-IN'],
}: CareerAssessmentViewProps) {
  const aCopy = uiCopy.platform.assessment;
  const [stage, setStage] = useState<AssessmentFlowStage>('start');
  const [savedDraft, setSavedDraft] = useState<AssessmentDraftDoc | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<ClientAssessmentAttempt | null>(null);
  const [attemptLoading, setAttemptLoading] = useState<boolean>(false);
  const [attemptError, setAttemptError] = useState<string | null>(null);

  const reachedSectionsRef = useRef<Set<string>>(new Set());
  const latestStageRef = useRef<AssessmentFlowStage>('start');
  const pausedOrCompletedRef = useRef<boolean>(false);
  const abandonReportedRef = useRef<boolean>(false);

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
    trackDailyStat('assessment_abandoned', { stage: current }, { beacon: useBeacon });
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

  const aptQuestions = useMemo(
    () => activeAttempt?.sections.aptitude ?? [],
    [activeAttempt],
  );
  const sjtQuestions = useMemo(
    () => activeAttempt?.sections.sjt ?? [],
    [activeAttempt],
  );
  const interestItems = useMemo(
    () => activeAttempt?.sections.interest ?? [],
    [activeAttempt],
  );
  const preferenceItems = useMemo(
    () => activeAttempt?.sections.preference ?? [],
    [activeAttempt],
  );
  const combinedInterestItems = useMemo(
    () => [
      ...interestItems.map((q) => ({ kind: 'interest' as const, item: q })),
      ...preferenceItems.map((q) => ({ kind: 'preference' as const, item: q })),
    ],
    [interestItems, preferenceItems],
  );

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
      updatedAtIso: new Date().toISOString(),
    }),
    [
      signedInUser,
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
    ],
  );

  const fetchNewServerAttempt = async (): Promise<ClientAssessmentAttempt> => {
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
        clientKey: getOrCreateAssessmentClientKey(),
        previousAttemptId,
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

  const fetchResumedServerAttempt = async (): Promise<ClientAssessmentAttempt | null> => {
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
        return (await resp.json()) as ClientAssessmentAttempt;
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

    try {
      let attemptToUse = await fetchResumedServerAttempt();
      let resumedSameAttempt = Boolean(attemptToUse);

      if (!attemptToUse) {
        attemptToUse = await fetchNewServerAttempt();
        resumedSameAttempt = false;
      }

      setActiveAttempt(attemptToUse);
      setFirstName(savedDraft.firstName || '');
      setAgeGroup(savedDraft.ageGroup || '18_or_older');
      setStorageConsent(Boolean(savedDraft.storageConsent));
      setShareConsent(Boolean(savedDraft.shareConsent));
      setLevel(savedDraft.level === 'PG' ? 'PG' : 'UG');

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
        const maxApt = Math.max(0, attemptToUse.sections.aptitude.length - 1);
        const maxSjt = Math.max(0, attemptToUse.sections.sjt.length - 1);
        const maxInt = Math.max(
          0,
          attemptToUse.sections.interest.length +
            attemptToUse.sections.preference.length -
            1,
        );
        setAptIndex(Math.min(savedDraft.aptIndex || 0, maxApt));
        setSjtIndex(Math.min(savedDraft.sjtIndex || 0, maxSjt));
        setInterestIndex(Math.min(savedDraft.interestIndex || 0, maxInt));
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

  const handleStartFresh = async () => {
    setAttemptLoading(true);
    setAttemptError(null);
    setDraftNotice(null);

    try {
      const assembled = await fetchNewServerAttempt();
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
      void logAnalyticsEvent('assessment_started', { module: 'career_assessment' });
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
    } else {
      setSjtIndex(0);
      setStage('work_style');
    }
  };

  const handleAdvanceSjt = () => {
    if (sjtIndex < sjtQuestions.length - 1) {
      setSjtIndex((idx) => idx + 1);
    } else {
      setInterestIndex(0);
      setStage('interests');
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

    try {
      const payload: AssessmentSubmissionInput = {
        ...(activeAttempt ? { attemptId: activeAttempt.attemptId } : {}),
        level,
        eligibilityInput,
        careerGoal,
        aptitudeAnswers,
        sjtAnswers,
        interestAnswers,
        preferenceAnswers,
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
      setResult(scored);
      setAptitudeExplanations(
        Array.isArray(scored.aptitudeExplanations) ? scored.aptitudeExplanations : [],
      );
      pausedOrCompletedRef.current = true;
      setStage('report');

      void logAnalyticsEvent('assessment_completed', {
        module: 'career_assessment',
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

      // Fetch Gemini narrative JSON (falls back silently to rule-based report if unavailable/invalid)
      setNarrativeLoading(true);
      fetch('/api/assessment/narrative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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

      // Persist summary to Firestore ONLY for signed-in 18+ users who gave storageConsent
      if (signedInUser && storageConsent && ageGroup !== 'under_18_with_guardian') {
        setSavingFirestore(true);
        setSaveError(null);
        try {
          const aptMap = Object.fromEntries(
            scored.aptitudeByArea.map((a) => [a.area, `${a.percent}%`]),
          );
          const wsMap = Object.fromEntries(
            scored.workStyleIndicators.map((w) => [w.style, w.level]),
          );
          const compactAnswersSummary: Record<string, string> = {
            level: scored.level,
            careerGoal,
            topInterests: scored.topInterestDimensions.join(' & '),
            creativeVsStructured: scored.preferenceProfile.creativeVsStructured,
            leaderVsSpecialist: scored.preferenceProfile.leaderVsSpecialist,
            logicalPct: aptMap.logical ?? '0%',
            numericalPct: aptMap.numerical ?? '0%',
            verbalPct: aptMap.verbal ?? '0%',
            patternPct: aptMap.pattern ?? '0%',
            teamworkLevel: wsMap.teamwork ?? 'low',
            selfControlLevel: wsMap.self_control ?? 'low',
            empathyLevel: wsMap.empathy ?? 'low',
            initiativeLevel: wsMap.initiative ?? 'low',
          };

          const topRec = scored.topRecommendations[0];
          const id = await saveAssessmentResultToFirestore({
            userId: signedInUser.uid,
            firstName: firstName.trim() || 'Student',
            ageGroup,
            shareConsent,
            level: scored.level,
            interestTrack: topRec
              ? `${topRec.familyLabel} (${scored.topInterestDimensions.join(' / ')})`
              : scored.topInterestDimensions.join(' / ') || 'Career-Fit Guidance',
            topClusters: scored.topRecommendations.map((r) => r.familyLabel).slice(0, 3),
            recommendedProgrammeIds: scored.topRecommendations.map((r) => r.programmeId),
            topProgrammeNames: scored.topRecommendations.map((r) => r.programmeName),
            topMatchPercentages: scored.topRecommendations.map((r) => r.matchPercentage),
            aptitudeSummary: scored.aptitudeByArea.map((a) => ({
              area: a.area,
              label: a.label,
              percent: a.percent,
            })),
            workStyleSummary: scored.workStyleIndicators.map((w) => ({
              style: w.style,
              label: w.label,
              level: w.level,
            })),
            interestSummary: scored.interestProfile.map((i) => ({
              dimension: i.dimension,
              percent: i.percent,
            })),
            futurePlan,
            answers: compactAnswersSummary,
          });
          setSavedDocId(id);
        } catch {
          setSaveError('Could not save summary to your account right now.');
        } finally {
          setSavingFirestore(false);
        }
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Could not complete scoring. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const aptCount = aptQuestions.length || 20;
  const sjtCount = sjtQuestions.length || 12;
  const intOnlyCount = interestItems.length || 15;
  const prefOnlyCount = preferenceItems.length || 4;
  const combinedInterestCount = combinedInterestItems.length || intOnlyCount + prefOnlyCount;

  const totalProgressSteps = 2 + aptCount + sjtCount + combinedInterestCount + 1;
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
                  void handleStartFresh();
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
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>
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
                  Explore which KRMU programmes fit your strengths and goals
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong>About 20 to 25 minutes, 47 questions in 4 parts. You can pause between parts.</strong>{' '}
                  Progress is {signedInUser ? 'saved to your account' : 'saved in your browser'}, and this is{' '}
                  <strong>guidance only</strong> — never an official admission test or clinical evaluation.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                    1. Aptitude
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    20 timed questions (45s each) — 5 each across logical, numerical, verbal, and pattern reasoning.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                    2. Work-style
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    12 campus scenarios exploring teamwork, self-control, empathy, and initiative.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                    3. Interests
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    15 forced-choice activity pairs exploring People, Data, Things, and Ideas.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                    4. Preferences &amp; Plan
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                    4 work-style preference items plus your future career and campus plan.
                  </p>
                </div>
              </div>

              {savedDraft && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-krmu-gold/50 bg-krmu-gold-soft/60 p-4 dark:border-amber-700/60 dark:bg-amber-950/30">
                  <div className="text-xs">
                    <p className="font-bold text-krmu-navy dark:text-amber-200">
                      Saved progress found ({STAGE_LABELS[savedDraft.stage]})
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
                  onClick={() => void handleStartFresh()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  <span>
                    {attemptLoading
                      ? 'Preparing Questions...'
                      : savedDraft
                        ? 'Start New Assessment'
                        : 'Begin Assessment'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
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
                  onClick={() => setStage('aptitude')}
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
              onRequestSignIn={onRequestSignIn}
              onRetake={() => void handleStartFresh()}
              onAskKavyaAboutProgramme={onAskKavyaAboutProgramme}
              onOpenEligibilityWithIds={onOpenEligibilityWithIds}
            />
          )}
        </section>
      </div>
    </div>
  );
}
