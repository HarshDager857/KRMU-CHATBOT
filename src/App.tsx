/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { BolnaWebCall, type CallError, type CallState, type Session } from '@bolna/web-call';
import { AlertTriangle, CheckCircle2, GraduationCap, Trash2, X } from 'lucide-react';
import { AcademicLifeModal } from './components/AcademicLifeModal';
import { AdmissionChecklistTrackerModal } from './components/AdmissionChecklistTrackerModal';
import {
  AdmissionResolverModal,
  type ResolverEscalationPayload,
} from './components/AdmissionResolverModal';
import { CampusCommunityView } from './components/CampusCommunityView';
import { CampusGuideModal } from './components/CampusGuideModal';
import { CareerAssessmentView } from './components/CareerAssessmentView';
import { ChatInput } from './components/ChatInput';
import { CourseEnrollmentFeeModal } from './components/CourseEnrollmentFeeModal';
import { DemoScriptModal, type DemoScriptTarget } from './components/DemoScriptModal';
import { DocumentCheckModal } from './components/DocumentCheckModal';
import { EligibilityCheckerModal } from './components/EligibilityCheckerModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreProgrammesModal } from './components/ExploreProgrammesModal';
import { FirstDayGuideModal } from './components/FirstDayGuideModal';
import { GuidedTourModal } from './components/GuidedTourModal';
import { Header } from './components/Header';
import { HomeScreen } from './components/HomeScreen';
import { MessageBubble } from './components/MessageBubble';
import { ModeSwitchConfirmModal } from './components/ModeSwitchConfirmModal';
import { NewStudentOnboardingModal } from './components/NewStudentOnboardingModal';
import { PlatformHubScreen } from './components/PlatformHubScreen';
import { ProgrammeFinderModal } from './components/ProgrammeFinderModal';
import { SgpaCgpaCalculatorModal } from './components/SgpaCgpaCalculatorModal';
import { SharedParentReportView } from './components/SharedParentReportView';
import { Sidebar } from './components/Sidebar';
import { StaffAuthGateModal } from './components/StaffAuthGateModal';
import { StaffPanel } from './components/StaffPanel';
import { StudentDashboardView } from './components/StudentDashboardView';
import {
  StudentLoginModal,
  type StudentGoogleSignInResult,
} from './components/StudentLoginModal';
import { TerminologyTranslatorModal } from './components/TerminologyTranslatorModal';
import { TimetableExplainerModal } from './components/TimetableExplainerModal';
import { TrustPagesModal } from './components/TrustPagesModal';
import { UniversitySetupModal } from './components/UniversitySetupModal';
import { WebCallPanel, type WebCallUiState } from './components/WebCallPanel';
import { GOOGLE_SHEET_WEBHOOK_URL, isSourceDataStale } from './config/helpdeskConfig';
import { trackDailyStat } from './utils/dailyStatsClient';
import type { DailyStatsDocument } from './utils/dailyStatsSanitizer';
import { subscribeToUnreadNotifications } from './utils/communityFirebase';
import type { CommunitySubView } from './types/community';
import {
  createEmptyTrackerState,
  type AdmissionChecklistTrackerState,
} from './data/admissionChecklistTracker';
import {
  createDefaultOnboardingState,
  loadNewStudentOnboardingState,
  NEW_STUDENT_ONBOARDING_STEPS,
  type NewStudentOnboardingState,
} from './data/newStudentOnboarding';
import {
  auth,
  captureGoogleAccessToken,
  formatFirebaseAuthError,
  getCachedGoogleAccessToken,
  googleProvider,
  requestFreshGoogleAccessToken,
  setCachedGoogleAccessToken,
  type FirebaseAuthErrorInfo,
} from './firebase';
import { UI_TRANSLATIONS, type UiCopy } from './i18n/translations';
import type {
  ChatMessage,
  EscalationRecord,
  EscalationStatus,
  FeedbackVote,
  JourneyMode,
  StudentProfile,
  UnansweredQuestionEntry,
  VoiceLang,
} from './types/chat';
import type {
  AgeAttestation,
  AnalyticsCounts,
  EnrollmentStatusSummary,
  PlatformView,
  StaffAssessmentInsights,
  TrustPageId,
  UserAccountRecord,
} from './types/platform';
import type {
  ServiceTicketType,
  StudentLinkDoc,
  StudentRecordDoc,
  StudentServiceTicketDoc,
} from './types/student';
import {
  COUNSELLOR_STEPS,
  applyCounsellorAnswer,
  buildCounsellorSummaryMessage,
  getCounsellorPromptForStep,
} from './utils/admissionCounsellor';
import {
  archiveChatAnalytics,
  clearStudentProfile,
  computeTopTopics,
  hasSavedStudentProfile,
  loadArchivedAnalytics,
  loadCompletedChatsCount,
  loadDismissedEscalations,
  loadEscalationsFromStorage,
  loadMessagesFromStorage,
  loadSavedJourneyMode,
  loadSavedLanguage,
  loadStudentProfile,
  loadUnansweredQuestions,
  mergeUnansweredQuestions,
  recordUnansweredQuestion,
  saveCompletedChatsCount,
  saveDismissedEscalations,
  saveEscalationsToStorage,
  saveJourneyMode,
  saveLanguage,
  saveMessagesToStorage,
  saveStudentProfile,
  type ArchivedAnalytics,
} from './utils/analytics';
import { isApplicationStatusQuery } from './utils/applicationStatusQuery';
import { parseModelOutput } from './utils/parseModelOutput';
import {
  resolveCitedPdfDocs,
  type PdfCitation,
  type PdfKnowledgeHealthSummary,
} from './utils/pdfCitations';
import {
  changePortalCourse,
  clearUserProfileInFirestore,
  createStudentServiceTicket,
  deleteEscalationInFirestore,
  deleteMyAccountAndData,
  ensureUserAccountOnSignIn,
  fetchConsentedAssessmentInsights,
  fetchPortalStatus,
  fetchStaffAnalyticsSummary,
  fetchStaffDailyStatsFromFirestore,
  fetchStaffEscalationsFromFirestore,
  isBootstrappedAdminEmail,
  isStaffOrAdminRole,
  listStudentServiceTickets,
  loadUserProfileFromFirestore,
  loadUserTrackersFromFirestore,
  logAnalyticsEvent,
  PortalApiError,
  recordConsent,
  resendPortalCode,
  saveTrackerSliceToFirestore,
  saveUserProfileToFirestore,
  unlinkStudentAccount,
  updateEscalationStatusInFirestore,
  verifyPortalCode,
} from './utils/platformFirebase';
import type { ProgrammeCatalogItem } from './utils/programmeCatalog';
import { resolveDirectPlatformRoute } from './utils/routeAccess';

function formatTime(date = new Date()): string {
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function createWelcomeMessage(
  lang: VoiceLang = 'en-IN',
  mode: JourneyMode = 'admission',
): ChatMessage {
  const copy = UI_TRANSLATIONS[lang];
  const welcomeText =
    mode === 'new_student' ? copy.journey.admittedWelcomeMessage : copy.welcomeMessage;
  const followUps =
    mode === 'new_student' ? copy.journey.admittedQuickChips : copy.welcomeChips;
  return {
    id: `welcome-${Date.now()}`,
    role: 'model',
    rawText: welcomeText,
    displayText: welcomeText,
    followUps,
    timestamp: formatTime(),
    isWelcome: true,
  };
}

function detectChipTargetMode(text: string, copy: UiCopy): JourneyMode | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (
    trimmed === 'Admission Counsellor' ||
    trimmed === 'Smart Eligibility Checker' ||
    trimmed === 'Open Eligibility Checker' ||
    trimmed === 'Compare programmes' ||
    trimmed === 'Resend roll or admission number' ||
    trimmed === 'Resend my roll number'
  ) {
    return 'admission';
  }
  if (copy.admissionTopics.some((t) => t.label === trimmed || t.question === trimmed)) {
    return 'admission';
  }
  if (
    copy.newStudentTopics.some((t) => t.label === trimmed || t.question === trimmed) ||
    copy.journey.admittedQuickChips.some((chip) => chip === trimmed)
  ) {
    return 'new_student';
  }
  return null;
}

function sanitizeBolnaSummary(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, '[REDACTED]')
    .replace(/\b(?:bn|sk|AIza)[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
}

function summarizeBolnaSessionFailure(
  status: number,
  body: unknown,
  copy: UiCopy,
): string {
  if (body && typeof body === 'object') {
    const obj = body as Record<string, unknown>;
    let msg = '';
    if (typeof obj.message === 'string' && obj.message.trim()) {
      msg = obj.message;
    } else if (typeof obj.detail === 'string' && obj.detail.trim()) {
      msg = obj.detail;
    } else if (Array.isArray(obj.detail)) {
      msg = obj.detail
        .map((item) =>
          item && typeof item === 'object' && typeof (item as { msg?: unknown }).msg === 'string'
            ? (item as { msg: string }).msg
            : '',
        )
        .filter(Boolean)
        .join('; ');
    } else if (typeof obj.error === 'string' && obj.error.trim()) {
      msg = obj.error;
    } else if (
      obj.error &&
      typeof obj.error === 'object' &&
      typeof (obj.error as { message?: unknown }).message === 'string'
    ) {
      msg = (obj.error as { message: string }).message;
    }

    const scope = typeof obj.scope === 'string' ? sanitizeBolnaSummary(obj.scope) : '';
    const safeMsg = msg ? sanitizeBolnaSummary(msg) : '';

    if (safeMsg) {
      const scopeSuffix =
        scope && !safeMsg.toLowerCase().includes(scope.toLowerCase())
          ? ` (scope: ${scope})`
          : '';
      return `Bolna (${status}): ${safeMsg}${scopeSuffix}`;
    }
    if (scope) {
      return `Bolna (${status}): Rate limit reached (scope: ${scope}).`;
    }
  } else if (typeof body === 'string' && body.trim()) {
    return `Bolna (${status}): ${sanitizeBolnaSummary(body)}`;
  }

  return status === 429
    ? `Bolna (429): Too many requests or capacity reached.`
    : copy.webCall.errSession;
}

function mapBolnaErrorMessage(
  err: CallError,
  copy: UiCopy,
  sessionFailureSummary: string | null,
): string {
  if (sessionFailureSummary) {
    return sessionFailureSummary;
  }
  switch (err?.code) {
    case 'microphone_denied':
      return copy.webCall.errMicDenied;
    case 'autoplay_blocked':
      return copy.webCall.errAutoplayBlocked;
    case 'at_capacity':
      return err.scope
        ? `Bolna (429): Rate limit reached (scope: ${sanitizeBolnaSummary(err.scope)}).`
        : copy.webCall.errAtCapacity;
    case 'already_active':
      return copy.webCall.errAlreadyActive;
    case 'mint_failed':
    case 'call_rejected':
    case 'connect_failed':
    default:
      return copy.webCall.errSession;
  }
}

export default function App() {
  // Theme state synced with <html class="dark">
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = window.localStorage.getItem('krmu_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    window.localStorage.setItem('krmu_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Language & localization state
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(() => {
    if (typeof window === 'undefined') return 'en-IN';
    return loadSavedLanguage();
  });

  const uiCopy = UI_TRANSLATIONS[voiceLang];

  useEffect(() => {
    document.documentElement.lang = voiceLang === 'hi-IN' ? 'hi' : 'en';
  }, [voiceLang]);

  // Journey mode state (persisted in localStorage)
  const [journeyMode, setJourneyMode] = useState<JourneyMode>(() => {
    if (typeof window === 'undefined') return 'admission';
    return loadSavedJourneyMode();
  });

  useEffect(() => {
    saveJourneyMode(journeyMode);
  }, [journeyMode]);

  const [pendingModeSwitch, setPendingModeSwitch] = useState<{
    targetMode: JourneyMode;
    showHomeScreen: boolean;
  } | null>(null);
  const [modeSwitchDownloaded, setModeSwitchDownloaded] = useState(false);
  const [modeToast, setModeToast] = useState<{
    text: string;
    mode: JourneyMode;
  } | null>(null);

  // Home screen shown on first load (when no saved conversation exists) and on New chat
  const [showHomeScreen, setShowHomeScreen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const savedMessages = loadMessagesFromStorage();
    if (savedMessages && savedMessages.some((m) => !m.isWelcome)) {
      return false;
    }
    return true;
  });

  // Chat state (restored from localStorage)
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === 'undefined') return [createWelcomeMessage('en-IN', 'admission')];
    const savedMessages = loadMessagesFromStorage();
    if (savedMessages && savedMessages.some((m) => !m.isWelcome)) {
      return savedMessages;
    }
    return [createWelcomeMessage(loadSavedLanguage(), loadSavedJourneyMode())];
  });

  const [completedChatsCount, setCompletedChatsCount] = useState<number>(() =>
    typeof window === 'undefined' ? 0 : loadCompletedChatsCount(),
  );
  const [archivedAnalytics, setArchivedAnalytics] = useState<ArchivedAnalytics>(() =>
    typeof window === 'undefined'
      ? { thumbsUp: 0, thumbsDown: 0, topicCounts: {} }
      : loadArchivedAnalytics(),
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exploreProgrammesOpen, setExploreProgrammesOpen] = useState(false);
  const [programmeFinderOpen, setProgrammeFinderOpen] = useState(false);
  const [admissionResolverOpen, setAdmissionResolverOpen] = useState(false);
  const [checklistTrackerOpen, setChecklistTrackerOpen] = useState(false);
  const [documentCheckOpen, setDocumentCheckOpen] = useState(false);
  const [newStudentOnboardingOpen, setNewStudentOnboardingOpen] = useState(false);
  const [universitySetupOpen, setUniversitySetupOpen] = useState(false);
  const [academicLifeOpen, setAcademicLifeOpen] = useState(false);
  const [sgpaCalculatorOpen, setSgpaCalculatorOpen] = useState(false);
  const [timetableExplainerOpen, setTimetableExplainerOpen] = useState(false);
  const [terminologyTranslatorOpen, setTerminologyTranslatorOpen] = useState(false);
  const [firstDayGuideOpen, setFirstDayGuideOpen] = useState(false);
  const [campusGuideOpen, setCampusGuideOpen] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [eligibilityCheckerOpen, setEligibilityCheckerOpen] = useState(false);
  const [eligibilityCheckerTab, setEligibilityCheckerTab] = useState<'checker' | 'compare'>('checker');
  const [eligibilityPreselectIds, setEligibilityPreselectIds] = useState<string[] | undefined>(
    undefined,
  );
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() =>
    typeof window === 'undefined' ? {} : loadStudentProfile(),
  );
  const [counsellorStepIndex, setCounsellorStepIndex] = useState<number | null>(null);
  const [bolnaCallEnabled, setBolnaCallEnabled] = useState(false);

  // KRMU Campus Platform navigation, Auth, Consent & RBAC state
  const [platformView, setPlatformView] = useState<PlatformView>('hub');
  const [signedInUser, setSignedInUser] = useState<{
    uid: string;
    email: string;
    displayName: string;
  } | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccountRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [trustPageOpen, setTrustPageOpen] = useState(false);
  const [trustPageInitialTab, setTrustPageInitialTab] = useState<TrustPageId>('about');
  const [remoteAdmissionTracker, setRemoteAdmissionTracker] = useState<
    AdmissionChecklistTrackerState | undefined
  >(undefined);
  const [remoteOnboardingChecklist, setRemoteOnboardingChecklist] = useState<
    NewStudentOnboardingState | undefined
  >(undefined);

  // Google-Only Portal Unlock, Course Selection & Simulated Fee state
  const [studentLoginOpen, setStudentLoginOpen] = useState(false);
  const [unlockTargetModule, setUnlockTargetModule] = useState<
    'student_dashboard' | 'campus_community' | null
  >(null);
  const [courseEnrollmentOpen, setCourseEnrollmentOpen] = useState(false);
  const [enrollmentPreselectCourse, setEnrollmentPreselectCourse] = useState<string | undefined>(
    undefined,
  );
  const [studentLink, setStudentLink] = useState<StudentLinkDoc | null>(null);
  const [studentRecord, setStudentRecord] = useState<StudentRecordDoc | null>(null);
  const [studentRecordLoading, setStudentRecordLoading] = useState(false);
  const [studentTickets, setStudentTickets] = useState<StudentServiceTicketDoc[]>([]);
  const [studentTicketsLoading, setStudentTicketsLoading] = useState(false);
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatusSummary | null>(null);
  const [resendCardBusy, setResendCardBusy] = useState(false);
  const [resendCardCooldownSeconds, setResendCardCooldownSeconds] = useState(0);
  const [resendCardStatusNote, setResendCardStatusNote] = useState<string | null>(null);
  const [studentAuthErrorInfo, setStudentAuthErrorInfo] =
    useState<FirebaseAuthErrorInfo | null>(null);

  const [staffViewOpen, setStaffViewOpen] = useState(false);
  const [staffAuthGateOpen, setStaffAuthGateOpen] = useState(false);
  const [staffAnalyticsCounts, setStaffAnalyticsCounts] =
    useState<AnalyticsCounts | null>(null);
  const [staffDailyStats, setStaffDailyStats] = useState<DailyStatsDocument[]>([]);
  const [staffAssessmentInsights, setStaffAssessmentInsights] =
    useState<StaffAssessmentInsights | null>(null);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadNotifBadge, setUnreadNotifBadge] = useState<string | null>(null);
  const [communitySubView, setCommunitySubView] = useState<CommunitySubView>(null);
  const [activeParentShareId, setActiveParentShareId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const shareParam = new URLSearchParams(window.location.search).get('share');
    return shareParam && /^[a-zA-Z0-9]{24}$/.test(shareParam) ? shareParam : null;
  });

  const isAdmin = Boolean(
    signedInUser &&
      (userAccount?.role === 'admin' || isBootstrappedAdminEmail(signedInUser.email)),
  );
  const hasPrivilegedAccess = Boolean(
    signedInUser &&
      (isAdmin || userAccount?.role === 'staff' || userAccount?.role === 'moderator'),
  );
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const shareParam = new URLSearchParams(window.location.search).get('share');
    if (shareParam && /^[a-zA-Z0-9]{24}$/.test(shareParam)) return false;
    return window.localStorage.getItem('krmu_platform_tour_v1') !== 'done';
  });
  const [tourStep, setTourStep] = useState(0);
  const [demoScriptOpen, setDemoScriptOpen] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      setDemoScriptOpen(false);
    }
  }, [isAdmin]);
  const [escalations, setEscalations] = useState<EscalationRecord[]>(() =>
    typeof window === 'undefined' ? [] : loadEscalationsFromStorage(),
  );
  const [unansweredQuestions, setUnansweredQuestions] = useState<UnansweredQuestionEntry[]>(() =>
    typeof window === 'undefined' ? [] : loadUnansweredQuestions(),
  );
  const [pdfHealth, setPdfHealth] = useState<PdfKnowledgeHealthSummary | null>(null);

  // Bolna Web Call ("Talk to Kavya") state
  const [webCallPanelOpen, setWebCallPanelOpen] = useState(false);
  const [webCallUiState, setWebCallUiState] = useState<WebCallUiState>('idle');
  const [webCallDuration, setWebCallDuration] = useState(0);
  const [webCallMuted, setWebCallMuted] = useState(false);
  const [webCallError, setWebCallError] = useState<string | null>(null);
  const [webCallVolume, setWebCallVolume] = useState(0);
  const [sessionCallsLastMinute, setSessionCallsLastMinute] = useState(0);

  // Voice capabilities & state
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const speechRecognitionSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const speechSynthesisSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }, []);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const authSeqRef = useRef(0);
  const webCallRef = useRef<BolnaWebCall | null>(null);
  const webCallInFlightRef = useRef(false);
  const sessionErrorSummaryRef = useRef<string | null>(null);
  const localSessionCallTimestampsRef = useRef<number[]>([]);
  const callDurationTimerRef = useRef<number | null>(null);
  const speakingDecayTimerRef = useRef<number | null>(null);
  const modeToastTimerRef = useRef<number | null>(null);
  const uiCopyRef = useRef<UiCopy>(uiCopy);
  uiCopyRef.current = uiCopy;

  const hasSelectedCourse = Boolean(
    hasPrivilegedAccess ||
      studentLink ||
      enrollmentStatus?.codeIssued ||
      enrollmentStatus?.portalUnlocked ||
      enrollmentStatus?.selectedCourseId,
  );

  const isPortalUnlocked = Boolean(
    hasPrivilegedAccess ||
      (signedInUser &&
        (studentLink || enrollmentStatus?.portalUnlocked || userAccount?.portalUnlocked)),
  );

  const onboardingTotalCount = NEW_STUDENT_ONBOARDING_STEPS.length;
  const onboardingCompletedCount = useMemo(() => {
    const state =
      signedInUser && remoteOnboardingChecklist
        ? remoteOnboardingChecklist
        : loadNewStudentOnboardingState();
    return NEW_STUDENT_ONBOARDING_STEPS.filter(
      (step) => state.completedStepIds[step.id] === true,
    ).length;
  }, [signedInUser, remoteOnboardingChecklist, newStudentOnboardingOpen]);

  // Persist messages & escalations to localStorage
  useEffect(() => {
    saveMessagesToStorage(messages);
  }, [messages]);

  useEffect(() => {
    saveEscalationsToStorage(escalations);
  }, [escalations]);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const handleChangeLanguage = useCallback(
    (nextLang: VoiceLang) => {
      setVoiceLang(nextLang);
      saveLanguage(nextLang);
      trackDailyStat('language_used', {
        language: nextLang === 'hi-IN' ? 'HI' : 'EN',
      });
      const copy = UI_TRANSLATIONS[nextLang];
      const nextWelcomeText =
        journeyMode === 'new_student' ? copy.journey.admittedWelcomeMessage : copy.welcomeMessage;
      const nextWelcomeChips =
        journeyMode === 'new_student' ? copy.journey.admittedQuickChips : copy.welcomeChips;
      setMessages((prev) =>
        prev.map((m) =>
          m.isWelcome
            ? {
                ...m,
                rawText: nextWelcomeText,
                displayText: nextWelcomeText,
                followUps: nextWelcomeChips,
              }
            : m,
        ),
      );
    },
    [journeyMode],
  );

  const showModeToast = useCallback((text: string, mode: JourneyMode) => {
    if (modeToastTimerRef.current !== null) {
      window.clearTimeout(modeToastTimerRef.current);
    }
    setModeToast({ text, mode });
    modeToastTimerRef.current = window.setTimeout(() => {
      setModeToast(null);
      modeToastTimerRef.current = null;
    }, 4500);
  }, []);

  const closeAllWorkspacePanels = useCallback(() => {
    setMobileMenuOpen(false);
    setExploreProgrammesOpen(false);
    setProgrammeFinderOpen(false);
    setAdmissionResolverOpen(false);
    setChecklistTrackerOpen(false);
    setDocumentCheckOpen(false);
    setNewStudentOnboardingOpen(false);
    setUniversitySetupOpen(false);
    setAcademicLifeOpen(false);
    setSgpaCalculatorOpen(false);
    setTimetableExplainerOpen(false);
    setTerminologyTranslatorOpen(false);
    setFirstDayGuideOpen(false);
    setCampusGuideOpen(false);
    setEligibilityCheckerOpen(false);
    setCourseEnrollmentOpen(false);
    setStudentLoginOpen(false);
    setTrustPageOpen(false);
    setStaffViewOpen(false);
    setStaffAuthGateOpen(false);
    setDemoScriptOpen(false);
    setWebCallPanelOpen(false);
  }, []);

  const autoSwitchModeForItem = useCallback(
    (targetMode: JourneyMode, itemLabel?: string) => {
      if (journeyMode === targetMode) return;
      setJourneyMode(targetMode);
      saveJourneyMode(targetMode);
      trackDailyStat('mode_used', { mode: targetMode });
      setCounsellorStepIndex(null);
      const targetLabel =
        targetMode === 'new_student'
          ? uiCopy.journey.newStudentModeLabel
          : uiCopy.journey.admissionModeLabel;
      const toastText = itemLabel
        ? `Switched to ${targetLabel} for "${itemLabel}".`
        : `Switched to ${targetLabel}.`;
      showModeToast(toastText, targetMode);
    },
    [
      journeyMode,
      showModeToast,
      uiCopy.journey.admissionModeLabel,
      uiCopy.journey.newStudentModeLabel,
    ],
  );

  const handleUpdateStudentProfile = useCallback(
    (next: StudentProfile) => {
      setStudentProfile(next);
      saveStudentProfile(next);
      if (signedInUser) {
        void saveUserProfileToFirestore(signedInUser.uid, next).catch(() => {
          // Non-fatal Firestore sync error
        });
      }
    },
    [signedInUser],
  );

  const handleClearStudentProfile = useCallback(() => {
    setStudentProfile({});
    clearStudentProfile();
    if (signedInUser) {
      void clearUserProfileInFirestore(signedInUser.uid).catch(() => {
        // Non-fatal Firestore delete error
      });
    }
  }, [signedInUser]);

  useEffect(() => {
    if (resendCardCooldownSeconds <= 0) return;
    const id = window.setInterval(() => {
      setResendCardCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCardCooldownSeconds]);

  // Single lightweight realtime listener for unread Campus Community notifications (limit 10)
  useEffect(() => {
    const canListen = Boolean(
      signedInUser &&
        isPortalUnlocked &&
        (studentLink !== null || hasPrivilegedAccess || platformView === 'campus_community'),
    );
    if (!canListen || !signedInUser) {
      setUnreadNotifCount(0);
      setUnreadNotifBadge(null);
      return;
    }

    const unsub = subscribeToUnreadNotifications(
      signedInUser.uid,
      (summary) => {
        setUnreadNotifCount(summary.count);
        setUnreadNotifBadge(summary.badgeLabel);
      },
      () => {
        setUnreadNotifCount(0);
        setUnreadNotifBadge(null);
      },
    );

    return () => {
      unsub();
    };
  }, [hasPrivilegedAccess, isPortalUnlocked, platformView, signedInUser, studentLink]);

  // Listen to Firebase Auth state & hydrate signed-in user's Firestore account/profile/trackers
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      const seq = ++authSeqRef.current;
      if (!fbUser) {
        setCachedGoogleAccessToken(null);
        setSignedInUser(null);
        setUserAccount(null);
        setRemoteAdmissionTracker(undefined);
        setRemoteOnboardingChecklist(undefined);
        setStaffViewOpen(false);
        setStaffAnalyticsCounts(null);
        setStudentLink(null);
        setStudentRecord(null);
        setStudentTickets([]);
        setEnrollmentStatus(null);
        setResendCardCooldownSeconds(0);
        setResendCardStatusNote(null);
        setAuthReady(true);
        setPortalReady(true);
        return;
      }

      setPortalReady(false);
      const basicUser = {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email || 'KRMU User',
      };
      setSignedInUser(basicUser);
      setAuthReady(true);

      try {
        const account = await ensureUserAccountOnSignIn(fbUser, {
          ageVerified18Plus: true,
          consentAccepted: true,
        });
        if (seq !== authSeqRef.current) return;
        setUserAccount(account);

        const [remoteProfile, remoteTrackers, portalState] = await Promise.all([
          loadUserProfileFromFirestore(fbUser.uid),
          loadUserTrackersFromFirestore(fbUser.uid),
          fetchPortalStatus().catch(() => null),
        ]);
        if (seq !== authSeqRef.current) return;

        if (remoteProfile) {
          setStudentProfile(remoteProfile);
          saveStudentProfile(remoteProfile);
        } else {
          const localProf = loadStudentProfile();
          if (hasSavedStudentProfile(localProf)) {
            await saveUserProfileToFirestore(fbUser.uid, localProf);
          }
        }

        if (remoteTrackers?.admissionTracker) {
          setRemoteAdmissionTracker(remoteTrackers.admissionTracker);
        }
        if (remoteTrackers?.onboardingChecklist) {
          setRemoteOnboardingChecklist(remoteTrackers.onboardingChecklist);
        }

        if (portalState) {
          setEnrollmentStatus(portalState.status);
          setResendCardCooldownSeconds(portalState.status.cooldownRemainingSeconds || 0);
          if (portalState.isPrivilegedBypass) {
            setStudentLink(null);
            setStudentRecord(null);
            setStudentTickets([]);
          } else if (portalState.link) {
            setStudentLink(portalState.link);
            setStudentRecord(portalState.record);
            setStudentRecordLoading(false);
            setStudentTicketsLoading(true);
            void listStudentServiceTickets(fbUser.uid)
              .then((tickets) => setStudentTickets(tickets))
              .catch(() => setStudentTickets([]))
              .finally(() => setStudentTicketsLoading(false));
          } else {
            setStudentLink(null);
            setStudentRecord(null);
            setStudentTickets([]);
          }
        }
      } catch (err) {
        console.warn(
          'Unable to sync account state:',
          err instanceof Error ? err.message : String(err),
        );
      } finally {
        if (seq === authSeqRef.current) {
          setPortalReady(true);
        }
      }
    });

    return () => unsub();
  }, []);

  const handleReturnHomeClean = useCallback(() => {
    setPlatformView('hub');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      for (const key of ['view', 'module', 'page', 'tab']) {
        url.searchParams.delete(key);
      }
      window.history.replaceState({}, '', `/${url.search}`);
    }
  }, []);

  const evaluateDirectRoute = useCallback(() => {
    if (typeof window === 'undefined' || !authReady || !portalReady) return;
    const resolution = resolveDirectPlatformRoute({
      pathname: window.location.pathname,
      search: window.location.search,
      hash: window.location.hash,
      isSignedIn: Boolean(signedInUser),
      isVerifiedOrPrivileged: isPortalUnlocked,
    });
    if (!resolution.requestedTarget) return;

    if (resolution.shouldRedirectHome) {
      handleReturnHomeClean();
      return;
    }

    if (resolution.shouldShowNotFound) {
      setPlatformView('not_found');
      return;
    }

    if (resolution.resolvedView) {
      setPlatformView(resolution.resolvedView);
    }
  }, [authReady, handleReturnHomeClean, isPortalUnlocked, portalReady, signedInUser]);

  useEffect(() => {
    evaluateDirectRoute();
  }, [evaluateDirectRoute]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onNav = () => evaluateDirectRoute();
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, [evaluateDirectRoute]);

  useEffect(() => {
    if (!authReady || !portalReady) return;
    if (
      (platformView === 'student_dashboard' || platformView === 'campus_community') &&
      !isPortalUnlocked
    ) {
      if (!signedInUser) {
        handleReturnHomeClean();
      } else {
        setPlatformView('not_found');
      }
    }
  }, [authReady, handleReturnHomeClean, isPortalUnlocked, platformView, portalReady, signedInUser]);

  useEffect(() => {
    if (platformView === 'not_found') {
      document.title = 'Page not found — KRMU Campus Platform';
      return;
    }
    if (platformView === 'student_dashboard' && isPortalUnlocked) {
      document.title = 'Student Dashboard — KRMU Campus Platform';
      return;
    }
    if (platformView === 'campus_community' && isPortalUnlocked) {
      document.title = 'Campus Community — KRMU Campus Platform';
      return;
    }
    if (platformView === 'assessment') {
      document.title = 'Career-Fit Assessment — KRMU Campus Platform';
      return;
    }
    if (platformView === 'helpdesk') {
      document.title = 'Admission Helpdesk — KRMU Campus Platform';
      return;
    }
    document.title = 'KRMU Campus Platform — Admission Helpdesk & Career-Fit Assessment';
  }, [isPortalUnlocked, platformView]);

  const openTrustPage = useCallback((page: TrustPageId) => {
    setTrustPageInitialTab(page);
    setTrustPageOpen(true);
  }, []);

  const openUnlockPopup = useCallback(() => {
    setUnlockTargetModule(null);
    setStudentLoginOpen(true);
  }, []);

  const handleVerifyRollNumberFromCard = useCallback(async (code: string) => {
    const result = await verifyPortalCode(code);
    setStudentAuthErrorInfo(null);
    setStudentLink(result.link);
    setStudentRecord(result.record);
    setEnrollmentStatus(result.status);
    setUserAccount((prev) =>
      prev
        ? {
            ...prev,
            portalUnlocked: true,
            enrolledRollNumber: result.link.rollNumber,
          }
        : prev,
    );
    if (auth.currentUser) {
      setStudentTicketsLoading(true);
      void listStudentServiceTickets(auth.currentUser.uid)
        .then((tickets) => setStudentTickets(tickets))
        .catch(() => {})
        .finally(() => setStudentTicketsLoading(false));
    }
  }, []);

  const handleOpenModule = useCallback(
    (target: Exclude<PlatformView, 'hub'>) => {
      if (target === 'not_found') {
        setPlatformView('not_found');
        return;
      }
      if (target === 'helpdesk' || target === 'assessment') {
        void logAnalyticsEvent('module_opened', { module: target });
        setPlatformView(target);
        return;
      }
      if (isPortalUnlocked) {
        void logAnalyticsEvent('module_opened', { module: target });
        setPlatformView(target);
        return;
      }
      setPlatformView(signedInUser ? 'not_found' : 'hub');
    },
    [isPortalUnlocked, signedInUser],
  );

  const performGoogleSignIn = useCallback(
    async (recordPlatformConsent: boolean): Promise<StudentGoogleSignInResult> => {
      setAuthLoading(true);
      setAuthError(null);
      setStudentAuthErrorInfo(null);
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        captureGoogleAccessToken(cred);
        try {
          await cred.user.getIdToken(true);
        } catch {
          // Proceed with existing ID token if forced refresh is transient
        }

        try {
          const account = await ensureUserAccountOnSignIn(cred.user, {
            ageVerified18Plus: true,
            consentAccepted: true,
          });
          setUserAccount(account);
          if (recordPlatformConsent) {
            await recordConsent({
              userId: cred.user.uid,
              purpose: 'platform_account',
              ageAttestation: '18_or_older',
            });
          }
        } catch (firestoreErr) {
          console.warn(
            'Signed in via Google, but Firestore profile sync failed:',
            firestoreErr instanceof Error ? firestoreErr.message : String(firestoreErr),
          );
          setUserAccount({
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: cred.user.displayName || cred.user.email || 'KRMU User',
            role: isBootstrappedAdminEmail(cred.user.email) ? 'admin' : 'applicant',
            ageVerified18Plus: true,
            consentAccepted: true,
            createdAt: null,
            updatedAt: null,
          });
        }

        return {
          user: {
            uid: cred.user.uid,
            email: cred.user.email || '',
            displayName: cred.user.displayName || cred.user.email || 'KRMU User',
          },
          error: null,
        };
      } catch (err) {
        const info = formatFirebaseAuthError(err);
        setAuthError(info.displayText);
        setStudentAuthErrorInfo(info);
        return { user: null, redirecting: false, error: info };
      } finally {
        setAuthLoading(false);
      }
    },
    [],
  );

  const handleRequestSignIn = useCallback(() => {
    void performGoogleSignIn(true);
  }, [performGoogleSignIn]);

  const handleSignOutUser = useCallback(async () => {
    setCachedGoogleAccessToken(null);
    await signOut(auth);
    setStaffAuthGateOpen(false);
    setStaffViewOpen(false);
    setStudentLink(null);
    setStudentRecord(null);
    setStudentTickets([]);
    setEnrollmentStatus(null);
    setResendCardCooldownSeconds(0);
    setResendCardStatusNote(null);
    setCourseEnrollmentOpen(false);
    setStudentLoginOpen(false);
    setPlatformView((curr) =>
      curr === 'student_dashboard' || curr === 'campus_community' ? 'hub' : curr,
    );
  }, []);

  const handleUnlinkStudent = useCallback(async () => {
    if (!signedInUser) return;
    await unlinkStudentAccount(signedInUser.uid, studentLink);
    setStudentLink(null);
    setStudentRecord(null);
    setStudentTickets([]);
    setEnrollmentStatus((prev) =>
      prev ? { ...prev, portalUnlocked: false, codeIssued: false, enrolledRollNumber: null } : null,
    );
    setUserAccount((prev) =>
      prev ? { ...prev, portalUnlocked: false, enrolledRollNumber: null } : prev,
    );
    setPlatformView((curr) =>
      curr === 'student_dashboard' || curr === 'campus_community' ? 'hub' : curr,
    );
  }, [signedInUser, studentLink]);

  const handleChangeStudentCourse = useCallback(
    async ({
      course,
      issueNewRollNumber,
    }: {
      course: ProgrammeCatalogItem;
      issueNewRollNumber: boolean;
    }): Promise<{ rollNumberChanged: boolean; maskedEmail?: string }> => {
      if (!signedInUser || !studentLink) {
        throw new Error('Please unlock your student portal first.');
      }

      let accessToken: string | undefined;
      if (issueNewRollNumber) {
        accessToken = getCachedGoogleAccessToken() || (await requestFreshGoogleAccessToken());
      }

      let res;
      try {
        res = await changePortalCourse({
          selectedCourseId: course.id,
          issueNewRollNumber,
          gmailAccessToken: accessToken,
        });
      } catch (err) {
        if (
          issueNewRollNumber &&
          err instanceof PortalApiError &&
          err.code === 'GMAIL_PERMISSION_REQUIRED'
        ) {
          const fresh = await requestFreshGoogleAccessToken();
          res = await changePortalCourse({
            selectedCourseId: course.id,
            issueNewRollNumber,
            gmailAccessToken: fresh,
          });
        } else {
          throw err;
        }
      }

      setEnrollmentStatus(res.status);
      setResendCardCooldownSeconds(res.status.cooldownRemainingSeconds || 0);

      if (res.rollNumberChanged) {
        setStudentLink(null);
        setStudentRecord(null);
        setPlatformView('hub');
        setUnlockTargetModule('student_dashboard');
        setStudentLoginOpen(true);
      } else {
        if (res.link) setStudentLink(res.link);
        if (res.record) setStudentRecord(res.record);
      }

      return {
        rollNumberChanged: res.rollNumberChanged,
        maskedEmail: res.maskedEmail,
      };
    },
    [signedInUser, studentLink],
  );

  const handleResendRollNumber = useCallback(async () => {
    if (!signedInUser || resendCardBusy) return;
    setResendCardBusy(true);
    setResendCardStatusNote(null);

    try {
      let token = getCachedGoogleAccessToken();
      if (!token) {
        token = await requestFreshGoogleAccessToken();
      }

      let res;
      try {
        res = await resendPortalCode(token);
      } catch (err) {
        if (err instanceof PortalApiError && err.code === 'GMAIL_PERMISSION_REQUIRED') {
          const fresh = await requestFreshGoogleAccessToken();
          res = await resendPortalCode(fresh);
        } else {
          throw err;
        }
      }

      setEnrollmentStatus(res.status);
      setResendCardCooldownSeconds(res.status.cooldownRemainingSeconds || 60);
      const note = `A new roll or admission number was emailed to ${res.maskedEmail}. Check spam if you don't see it.`;
      setResendCardStatusNote(note);
      return note;
    } catch (err) {
      if (err instanceof PortalApiError && typeof err.cooldownRemainingSeconds === 'number') {
        setResendCardCooldownSeconds(err.cooldownRemainingSeconds);
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to resend your roll or admission number right now.';
      setResendCardStatusNote(msg);
      return msg;
    } finally {
      setResendCardBusy(false);
    }
  }, [resendCardBusy, signedInUser]);

  const handleOpenCourseEnrollment = useCallback((preselectCourse?: string) => {
    setEnrollmentPreselectCourse(preselectCourse);
    setCourseEnrollmentOpen(true);
  }, []);

  const handleCreateServiceTicket = useCallback(
    async (params: {
      type: ServiceTicketType;
      category: string;
      subject: string;
      description: string;
    }): Promise<StudentServiceTicketDoc> => {
      if (signedInUser && studentLink) {
        const { ticket } = await createStudentServiceTicket({
          uid: signedInUser.uid,
          rollNumber: studentLink.rollNumber,
          type: params.type,
          category: params.category,
          subject: params.subject,
          description: params.description,
          isDemo: studentLink.isDemo,
        });
        setStudentTickets((prev) => [ticket, ...prev]);
        return ticket;
      }

      throw new Error('Please unlock your student portal first.');
    },
    [signedInUser, studentLink],
  );

  const handleDeleteMyData = useCallback(async () => {
    if (!signedInUser) return;
    trackDailyStat('delete_my_data_requested', { scope: 'authenticated' });
    await deleteMyAccountAndData(signedInUser.uid);
    setStudentProfile({});
    setRemoteAdmissionTracker(undefined);
    setRemoteOnboardingChecklist(undefined);
    setStudentLink(null);
    setStudentRecord(null);
    setStudentTickets([]);
    setMessages([createWelcomeMessage(voiceLang, journeyMode)]);
    setShowHomeScreen(true);
    setPlatformView('hub');
  }, [journeyMode, signedInUser, voiceLang]);

  const openEligibilityChecker = useCallback(
    (tab: 'checker' | 'compare' = 'checker', preselectIds?: string[]) => {
      autoSwitchModeForItem(
        'admission',
        tab === 'compare' ? 'Compare programmes' : 'Smart Eligibility Checker',
      );
      setEligibilityCheckerTab(tab);
      if (preselectIds && preselectIds.length > 0) {
        setEligibilityPreselectIds(preselectIds);
      }
      setEligibilityCheckerOpen(true);
    },
    [autoSwitchModeForItem],
  );

  const handleStartCounsellor = useCallback(() => {
    autoSwitchModeForItem('admission', 'Admission Counsellor');
    setShowHomeScreen(false);
    setCounsellorStepIndex(0);
    const payload = getCounsellorPromptForStep('class12Percent', studentProfile, voiceLang);
    const nowTime = formatTime();
    setMessages((prev) => [
      ...prev,
      {
        id: `counsellor-step-${Date.now()}`,
        role: 'model',
        rawText: payload.text,
        displayText: payload.text,
        timestamp: nowTime,
        followUps: payload.chips,
        counsellorStep: payload.counsellorStep,
      },
    ]);
  }, [autoSwitchModeForItem, studentProfile, voiceLang]);

  const handleCounsellorCallback = useCallback(
    (querySeed: string) => {
      const promptText =
        voiceLang === 'hi-IN'
          ? 'कृपया नीचे अपना संपर्क विवरण दें ताकि हमारी प्रवेश टीम आपसे व्यक्तिगत रूप से संपर्क कर सके।'
          : 'Please share your contact details below and our admissions team will reach out to help you.';
      setShowHomeScreen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `counsellor-callback-${Date.now()}`,
          role: 'model',
          rawText: promptText,
          displayText: promptText,
          timestamp: formatTime(),
          needsEscalation: true,
          forceShowEscalationForm: true,
          escalationQuerySeed: querySeed,
        },
      ]);
    },
    [voiceLang],
  );

  const handleResolverEscalation = useCallback(
    ({ situation, category, querySeed }: ResolverEscalationPayload) => {
      const promptText =
        voiceLang === 'hi-IN'
          ? `कृपया नीचे अपना विवरण दें। हमने आपकी स्थिति (**${situation}**) नोट कर ली है ताकि हमारी प्रवेश टीम आपकी सहायता कर सके।`
          : `Please share your contact details below. I have prefilled your situation (**${situation}**) so our admissions team can help you directly.`;
      setShowHomeScreen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `resolver-esc-${Date.now()}`,
          role: 'model',
          rawText: promptText,
          displayText: promptText,
          timestamp: formatTime(),
          needsEscalation: true,
          forceShowEscalationForm: true,
          escalationSituation: situation,
          escalationCategory: category,
          escalationQuerySeed: querySeed,
        },
      ]);
    },
    [voiceLang],
  );

  const handleItSupportEscalation = useCallback(
    (querySeed: string) => {
      const promptText =
        voiceLang === 'hi-IN'
          ? 'कृपया नीचे अपना संपर्क विवरण दें (अपना पासवर्ड या OTP कभी न लिखें)। हमारी टीम आपका अनुरोध IT सहायता के पास भेज देगी।'
          : 'Please share your contact details below (never include your password or OTP) so our team can connect you with IT support.';
      setShowHomeScreen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `it-support-esc-${Date.now()}`,
          role: 'model',
          rawText: promptText,
          displayText: promptText,
          timestamp: formatTime(),
          needsEscalation: true,
          forceShowEscalationForm: true,
          escalationCategory: 'IT Support / Portal Login',
          escalationQuerySeed: querySeed,
        },
      ]);
    },
    [voiceLang],
  );

  const handleCampusHelpEscalation = useCallback(
    (querySeed: string) => {
      const promptText =
        voiceLang === 'hi-IN'
          ? 'हमारे पास अभी इसका सत्यापित कैंपस विवरण नहीं है। नीचे अपना संपर्क विवरण दें, विश्वविद्यालय टीम आपको सही दिशा और समय की पुष्टि देगी।'
          : 'Please share your contact details below so our university team can send you verified campus directions or reporting details.';
      setShowHomeScreen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `campus-loc-esc-${Date.now()}`,
          role: 'model',
          rawText: promptText,
          displayText: promptText,
          timestamp: formatTime(),
          needsEscalation: true,
          forceShowEscalationForm: true,
          escalationCategory: 'Campus Location',
          escalationQuerySeed: querySeed,
        },
      ]);
    },
    [voiceLang],
  );

  // Auto-scroll chat area on message updates
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  // Fetch authenticated Firestore escalations, daily stats, analytics & knowledge health for Staff / Admin
  const loadStaffDashboardData = useCallback(async () => {
    const fbUser = auth.currentUser;
    if (!fbUser) return;

    fetchStaffEscalationsFromFirestore()
      .then((list) => {
        setEscalations(list);
      })
      .catch(() => {
        // Silently ignore if rules prevent read
      });

    Promise.all([
      fetchStaffDailyStatsFromFirestore(14).catch(() => []),
      fetchStaffAnalyticsSummary().catch(() => null),
    ])
      .then(([days, counts]) => {
        setStaffDailyStats(days);
        if (counts) {
          setStaffAnalyticsCounts(counts);
        }
        return fetchConsentedAssessmentInsights(counts, days);
      })
      .then((insights) => setStaffAssessmentInsights(insights))
      .catch(() => {
        // Ignore analytics summary error
      });
  }, []);

  const handleOpenStaffPortal = useCallback(() => {
    if (signedInUser && isStaffOrAdminRole(userAccount?.role)) {
      void loadStaffDashboardData();
      setStaffViewOpen(true);
      return;
    }
    setStaffAuthGateOpen(true);
  }, [loadStaffDashboardData, signedInUser, userAccount?.role]);

  const handleDismissTour = useCallback(() => {
    setTourOpen(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('krmu_platform_tour_v1', 'done');
    }
  }, []);

  const handleReplayTour = useCallback(() => {
    setPlatformView('hub');
    setTourStep(0);
    setTourOpen(true);
  }, []);

  const visibleTourSteps = useMemo(() => {
    const rawSteps = uiCopy.platform.tour.steps;
    if (isPortalUnlocked) return rawSteps;
    return rawSteps.filter(
      (step) =>
        step.moduleKey === 'overview' ||
        step.moduleKey === 'helpdesk' ||
        step.moduleKey === 'assessment',
    );
  }, [isPortalUnlocked, uiCopy.platform.tour.steps]);

  useEffect(() => {
    if (tourStep >= visibleTourSteps.length && visibleTourSteps.length > 0) {
      setTourStep(visibleTourSteps.length - 1);
    }
  }, [tourStep, visibleTourSteps.length]);

  const highlightedTourModule = useMemo(() => {
    if (!tourOpen || platformView !== 'hub') return null;
    return visibleTourSteps[tourStep]?.moduleKey ?? null;
  }, [platformView, tourOpen, tourStep, visibleTourSteps]);

  const handleDemoScriptJump = useCallback(
    (target: DemoScriptTarget) => {
      setDemoScriptOpen(false);
      if (target.type === 'tour') {
        handleReplayTour();
        return;
      }
      if (target.type === 'hub') {
        setPlatformView('hub');
        return;
      }
      if (target.type === 'module' && target.module) {
        handleOpenModule(target.module);
        return;
      }
      if (target.type === 'helpdesk_mode') {
        const nextMode = target.journeyMode ?? 'admission';
        setJourneyMode(nextMode);
        saveJourneyMode(nextMode);
        setCounsellorStepIndex(null);
        setMessages([createWelcomeMessage(voiceLang, nextMode)]);
        setPlatformView('helpdesk');
        setShowHomeScreen(true);
        return;
      }
      if (target.type === 'trust' && target.trustTab) {
        openTrustPage(target.trustTab);
        return;
      }
      if (target.type === 'staff') {
        handleOpenStaffPortal();
      }
    },
    [handleOpenModule, handleOpenStaffPortal, handleReplayTour, openTrustPage, voiceLang],
  );

  // Open Staff Auth Gate ONLY when URL explicitly contains ?staff=1
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('staff') === '1') {
        setStaffAuthGateOpen(true);
      }
    }

    fetch('/api/request-call/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.enabled === 'boolean') {
          setBolnaCallEnabled(data.enabled);
        }
      })
      .catch(() => {
        setBolnaCallEnabled(false);
      });

    fetch('/api/bolna-session/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.callsLastMinute === 'number') {
          setSessionCallsLastMinute(data.callsLastMinute);
        }
      })
      .catch(() => {
        // Ignore stats fetch failure
      });
  }, []);

  const clearWebCallTimers = useCallback(() => {
    if (callDurationTimerRef.current !== null) {
      window.clearInterval(callDurationTimerRef.current);
      callDurationTimerRef.current = null;
    }
    if (speakingDecayTimerRef.current !== null) {
      window.clearTimeout(speakingDecayTimerRef.current);
      speakingDecayTimerRef.current = null;
    }
  }, []);

  // Stop speech synthesis & active Bolna Web Call on unmount or tab close
  useEffect(() => {
    const handleTabClose = () => {
      void webCallRef.current?.stop();
    };
    window.addEventListener('beforeunload', handleTabClose);
    window.addEventListener('pagehide', handleTabClose);

    return () => {
      window.removeEventListener('beforeunload', handleTabClose);
      window.removeEventListener('pagehide', handleTabClose);
      clearWebCallTimers();
      if (modeToastTimerRef.current !== null) {
        window.clearTimeout(modeToastTimerRef.current);
        modeToastTimerRef.current = null;
      }
      void webCallRef.current?.stop();
      abortRef.current?.abort();
      if (speechSynthesisSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [clearWebCallTimers, speechSynthesisSupported]);

  // Must be invoked synchronously inside a click handler so the browser permits WebRTC audio
  const handleStartWebCall = useCallback(() => {
    if (!bolnaCallEnabled || webCallInFlightRef.current) return;

    const existing = webCallRef.current;
    const existingState = existing?.getState();
    if (
      existing &&
      (existingState === 'connecting' ||
        existingState === 'ringing' ||
        existingState === 'active')
    ) {
      setWebCallPanelOpen(true);
      return;
    }

    // Stop any previous BolnaWebCall instance before creating a new one
    if (existing) {
      webCallRef.current = null;
      void existing.stop().catch(() => {});
    }

    if (speechSynthesisSupported) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
    }

    webCallInFlightRef.current = true;
    sessionErrorSummaryRef.current = null;
    clearWebCallTimers();
    setWebCallError(null);
    setWebCallDuration(0);
    setWebCallMuted(false);
    setWebCallVolume(0);
    setWebCallUiState('connecting');
    setWebCallPanelOpen(true);

    // Use getSession so /api/bolna-session is called exactly once per click with zero retries
    const call = new BolnaWebCall({
      getSession: async (): Promise<Session> => {
        const now = Date.now();
        localSessionCallTimestampsRef.current = localSessionCallTimestampsRef.current.filter(
          (ts) => now - ts < 60_000,
        );
        localSessionCallTimestampsRef.current.push(now);
        const fallbackCount = localSessionCallTimestampsRef.current.length;
        setSessionCallsLastMinute((prev) => Math.max(prev + 1, fallbackCount));

        const response = await fetch('/api/bolna-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user_data: { language: voiceLang } }),
        });

        const headerCountRaw = response.headers.get('X-Session-Calls-Last-Minute');
        if (headerCountRaw) {
          const parsedCount = Number.parseInt(headerCountRaw, 10);
          if (Number.isFinite(parsedCount)) {
            setSessionCallsLastMinute(parsedCount);
          }
        }

        const rawText = await response.text();
        let parsedBody: unknown = null;
        try {
          parsedBody = rawText ? JSON.parse(rawText) : null;
        } catch {
          parsedBody = rawText;
        }

        if (!response.ok) {
          const summary = summarizeBolnaSessionFailure(
            response.status,
            parsedBody,
            uiCopyRef.current,
          );
          sessionErrorSummaryRef.current = summary;
          throw new Error(summary);
        }

        if (
          !parsedBody ||
          typeof parsedBody !== 'object' ||
          !(parsedBody as Session).run_id ||
          !(parsedBody as Session).wss_url ||
          !(parsedBody as Session).sip_username
        ) {
          const summary = uiCopyRef.current.webCall.errSession;
          sessionErrorSummaryRef.current = summary;
          throw new Error(summary);
        }

        return parsedBody as Session;
      },
    });
    webCallRef.current = call;

    call.on('state-change', (state: CallState) => {
      if (webCallRef.current !== call) return;
      if (state === 'connecting' || state === 'ringing') {
        setWebCallUiState('connecting');
      } else if (state === 'active') {
        setWebCallUiState((curr) => (curr === 'speaking' ? 'speaking' : 'listening'));
      } else if (state === 'ended') {
        webCallInFlightRef.current = false;
        clearWebCallTimers();
        setWebCallVolume(0);
        setWebCallUiState('ended');
      }
    });

    call.on('call-start', () => {
      if (webCallRef.current !== call) return;
      setWebCallUiState('listening');
      setWebCallDuration(0);
      if (callDurationTimerRef.current !== null) {
        window.clearInterval(callDurationTimerRef.current);
      }
      callDurationTimerRef.current = window.setInterval(() => {
        setWebCallDuration((s) => s + 1);
      }, 1000);
    });

    call.on('volume-level', (level: number) => {
      if (webCallRef.current !== call) return;
      setWebCallVolume(level);
      if (call.getState() !== 'active') return;
      if (level > 0.05) {
        setWebCallUiState('speaking');
        if (speakingDecayTimerRef.current !== null) {
          window.clearTimeout(speakingDecayTimerRef.current);
        }
        speakingDecayTimerRef.current = window.setTimeout(() => {
          if (webCallRef.current === call && call.getState() === 'active') {
            setWebCallUiState('listening');
          }
        }, 450);
      }
    });

    call.on('call-end', () => {
      if (webCallRef.current !== call) return;
      webCallInFlightRef.current = false;
      clearWebCallTimers();
      setWebCallVolume(0);
      setWebCallUiState('ended');
    });

    call.on('error', (err: CallError) => {
      if (webCallRef.current !== call) return;
      webCallInFlightRef.current = false;
      clearWebCallTimers();
      setWebCallVolume(0);
      setWebCallError(
        mapBolnaErrorMessage(err, uiCopyRef.current, sessionErrorSummaryRef.current),
      );
      setWebCallUiState('ended');
      if (err.code === 'autoplay_blocked') {
        void call.stop();
      }
    });

    // Call start() directly inside the click handler (no automatic retries)
    void call.start().catch(() => {
      webCallInFlightRef.current = false;
      // Friendly error state is already set by the 'error' event listener
    });
  }, [bolnaCallEnabled, clearWebCallTimers, speechSynthesisSupported, voiceLang]);

  const handleEndWebCall = useCallback(() => {
    webCallInFlightRef.current = false;
    clearWebCallTimers();
    setWebCallVolume(0);
    setWebCallUiState('ended');
    void webCallRef.current?.stop();
  }, [clearWebCallTimers]);

  const handleToggleWebCallMute = useCallback(() => {
    const call = webCallRef.current;
    if (!call) return;
    const nextMuted = !webCallMuted;
    call.setMuted(nextMuted);
    setWebCallMuted(nextMuted);
  }, [webCallMuted]);

  const webCallActive =
    webCallUiState === 'connecting' ||
    webCallUiState === 'thinking' ||
    webCallUiState === 'listening' ||
    webCallUiState === 'speaking';

  const speakText = useCallback(
    (messageId: string, text: string) => {
      if (!speechSynthesisSupported) return;

      // Strip markdown formatting for natural speech output
      const plainText = text
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^[-*•]\s+/gm, '')
        .trim();

      if (!plainText) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(plainText);

      // Detect Devanagari script to switch speech voice to Hindi automatically
      const hasHindi = /[\u0900-\u097F]/.test(plainText);
      const targetLang = hasHindi ? 'hi-IN' : voiceLang;
      utterance.lang = targetLang;

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.slice(0, 2)));
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onend = () => {
        setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
      };
      utterance.onerror = () => {
        setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
      };

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [speechSynthesisSupported, voiceLang],
  );

  const handleStopSpeaking = useCallback(() => {
    if (!speechSynthesisSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingMessageId(null);
  }, [speechSynthesisSupported]);

  const handleToggleSpeak = useCallback(
    (messageId: string, text: string) => {
      if (!speechSynthesisSupported) return;
      if (speakingMessageId === messageId) {
        handleStopSpeaking();
        return;
      }
      speakText(messageId, text);
    },
    [handleStopSpeaking, speakText, speakingMessageId, speechSynthesisSupported],
  );

  const sendMessage = useCallback(
    async (
      rawInput: string,
      options?: {
        isRetry?: boolean;
        isFreeText?: boolean;
        bypassCounsellor?: boolean;
        forceJourneyMode?: JourneyMode;
      },
    ) => {
      const prompt = rawInput.trim();
      if (!prompt || isStreaming) return;

      // Intercept local action triggers before API/counsellor routing
      if (!options?.isRetry) {
        if (prompt === 'Admission Counsellor') {
          handleStartCounsellor();
          return;
        }
        if (prompt === 'Smart Eligibility Checker' || prompt === 'Open Eligibility Checker') {
          openEligibilityChecker('checker');
          return;
        }
        if (prompt === 'Compare programmes') {
          openEligibilityChecker('compare');
          return;
        }
        if (prompt === 'Resend roll or admission number' || prompt === 'Resend my roll number') {
          autoSwitchModeForItem('admission', 'Resend roll or admission number');
          setShowHomeScreen(false);
          void handleResendRollNumber().then((note) => {
            if (!note) return;
            setMessages((prev) => [
              ...prev,
              {
                id: `resend-${Date.now()}`,
                role: 'model',
                rawText: note,
                displayText: note,
                timestamp: formatTime(),
                enrollmentFollowUpCard: enrollmentStatus?.maskedEmail
                  ? {
                      maskedEmail: enrollmentStatus.maskedEmail,
                      programmeName:
                        enrollmentStatus.selectedProgrammeName || 'Selected KRMU Course',
                      issuedAtIso: new Date().toISOString(),
                    }
                  : undefined,
              },
            ]);
          });
          return;
        }
      }

      let detectedChipMode: JourneyMode | null = null;
      if (!options?.isRetry && !options?.isFreeText) {
        detectedChipMode = detectChipTargetMode(prompt, uiCopy);
        if (
          !options?.forceJourneyMode &&
          detectedChipMode &&
          detectedChipMode !== journeyMode
        ) {
          autoSwitchModeForItem(detectedChipMode);
        }
      }

      setShowHomeScreen(false);

      if (speechSynthesisSupported) {
        window.speechSynthesis.cancel();
        setSpeakingMessageId(null);
      }

      const nowTime = formatTime();
      const userMsgId = `user-${Date.now()}`;
      const botMsgId = `bot-${Date.now() + 1}`;
      const isFreeText = Boolean(options?.isFreeText);

      // Handle interactive step-by-step Admission Counsellor conversation locally
      if (
        counsellorStepIndex !== null &&
        !options?.isRetry &&
        !options?.bypassCounsellor &&
        counsellorStepIndex < COUNSELLOR_STEPS.length
      ) {
        if (!messages.some((m) => m.role === 'user')) {
          trackDailyStat('chat_started');
        }
        trackDailyStat('message_sent');
        trackDailyStat('mode_used', { mode: options?.forceJourneyMode ?? journeyMode });
        trackDailyStat('language_used', {
          language: voiceLang === 'hi-IN' ? 'HI' : 'EN',
        });

        const currentStep = COUNSELLOR_STEPS[counsellorStepIndex];
        const nextProfile = applyCounsellorAnswer(currentStep, prompt, studentProfile);
        handleUpdateStudentProfile(nextProfile);

        const nextIndex = counsellorStepIndex + 1;
        if (nextIndex < COUNSELLOR_STEPS.length) {
          const nextStep = COUNSELLOR_STEPS[nextIndex];
          const nextPayload = getCounsellorPromptForStep(nextStep, nextProfile, voiceLang);
          setCounsellorStepIndex(nextIndex);
          setMessages((prev) => [
            ...prev,
            {
              id: userMsgId,
              role: 'user',
              rawText: prompt,
              displayText: prompt,
              timestamp: nowTime,
            },
            {
              id: botMsgId,
              role: 'model',
              rawText: nextPayload.text,
              displayText: nextPayload.text,
              timestamp: formatTime(),
              followUps: nextPayload.chips,
              counsellorStep: nextPayload.counsellorStep,
            },
          ]);
        } else {
          setCounsellorStepIndex(null);
          const summary = buildCounsellorSummaryMessage(nextProfile, voiceLang);
          setMessages((prev) => [
            ...prev,
            {
              id: userMsgId,
              role: 'user',
              rawText: prompt,
              displayText: prompt,
              timestamp: nowTime,
            },
            {
              id: botMsgId,
              role: 'model',
              rawText: summary.text,
              displayText: summary.text,
              timestamp: formatTime(),
              sourceTopic: 'eligibility',
              counsellorStep: 'summary',
              counsellorPreselectIds: summary.preselectIds,
              escalationQuerySeed: summary.escalationSeed,
            },
          ]);
        }
        return;
      }

      // Build conversation history in memory excluding welcome & error cards
      const historyPayload = messages
        .filter((m) => !m.isWelcome && !m.isError && m.displayText.trim().length > 0)
        .map((m) => ({
          role: m.role,
          text: m.displayText,
        }));

      setMessages((prev) => {
        // If retrying, remove the previous error bubble
        const cleaned = options?.isRetry
          ? prev.filter((m, idx) => !(idx === prev.length - 1 && m.isError))
          : prev;

        const nextMessages: ChatMessage[] = [...cleaned];
        if (!options?.isRetry) {
          nextMessages.push({
            id: userMsgId,
            role: 'user',
            rawText: prompt,
            displayText: prompt,
            timestamp: nowTime,
          });
        }
        nextMessages.push({
          id: botMsgId,
          role: 'model',
          rawText: '',
          displayText: '',
          timestamp: nowTime,
          isStreaming: true,
          isFreeText,
          escalationQuerySeed: prompt,
        });
        return nextMessages;
      });

      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;
      let clientTimedOut = false;
      const clientTimeoutId = window.setTimeout(() => {
        clientTimedOut = true;
        controller.abort();
      }, 30_000);

      try {
        const effectiveJourneyMode =
          options?.forceJourneyMode ?? detectedChipMode ?? journeyMode;
        const idToken = auth.currentUser
          ? await auth.currentUser.getIdToken().catch(() => null)
          : null;
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          },
          body: JSON.stringify({
            message: prompt,
            history: historyPayload,
            journeyMode: effectiveJourneyMode,
            studentProfile,
            language: voiceLang === 'hi-IN' ? 'HI' : 'EN',
            isRetry: Boolean(options?.isRetry),
            unlocked: isPortalUnlocked,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errMsg =
            response.status === 429
              ? 'Our AI helpdesk is currently busy or rate-limited. Please wait a few seconds and tap Retry.'
              : response.status === 504
                ? 'The request timed out after 30 seconds. Please tap Retry.'
                : 'Unable to reach Kavya right now. Please check your connection and retry.';
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // Keep default friendly message
          }
          throw new Error(errMsg);
        }

        if (!response.body) {
          throw new Error('Streaming response unavailable. Please retry.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';
        let accumulatedRaw = '';
        let streamError: string | null = null;
        let hasExpiredEntries = false;
        let lastVerified: string | undefined;
        let currentAcademicYear: string | undefined;
        let pdfCandidates: PdfCitation[] = [];
        let qaBelowThreshold = false;

        const processSseEvent = (evt: string) => {
          const line = evt
            .split(/\r?\n/)
            .find((l) => l.startsWith('data:'));
          if (!line) return;

          const jsonStr = line.slice(5).trim();
          if (!jsonStr) return;

          let payload: {
            text?: string;
            error?: string;
            done?: boolean;
            hasExpiredEntries?: boolean;
            lastVerified?: string;
            currentAcademicYear?: string;
            pdfCandidates?: PdfCitation[];
            qaBelowThreshold?: boolean;
          };
          try {
            payload = JSON.parse(jsonStr);
          } catch {
            return;
          }

          if (payload.error) {
            streamError = payload.error;
            return;
          }

          if (typeof payload.hasExpiredEntries === 'boolean') {
            hasExpiredEntries = payload.hasExpiredEntries;
          }
          if (typeof payload.lastVerified === 'string' && payload.lastVerified.trim()) {
            lastVerified = payload.lastVerified;
          }
          if (typeof payload.currentAcademicYear === 'string' && payload.currentAcademicYear.trim()) {
            currentAcademicYear = payload.currentAcademicYear;
          }
          if (Array.isArray(payload.pdfCandidates)) {
            pdfCandidates = payload.pdfCandidates;
          }
          if (typeof payload.qaBelowThreshold === 'boolean') {
            qaBelowThreshold = payload.qaBelowThreshold;
          }

          if (payload.text) {
            accumulatedRaw += payload.text;
            const parsed = parseModelOutput(accumulatedRaw, true);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botMsgId
                  ? {
                      ...m,
                      rawText: accumulatedRaw,
                      displayText: parsed.displayText,
                    }
                  : m,
              ),
            );
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          const events = sseBuffer.split(/\r?\n\r?\n/);
          sseBuffer = events.pop() || '';

          for (const evt of events) {
            processSseEvent(evt);
            if (streamError) break;
          }

          if (streamError) break;
        }

        if (!streamError && sseBuffer.trim()) {
          processSseEvent(sseBuffer);
        }

        if (streamError) {
          throw new Error(streamError);
        }

        // Final parse once stream is complete
        const finalParsed = parseModelOutput(accumulatedRaw, false);
        if (!finalParsed.displayText) {
          throw new Error('Kavya did not receive a reply in time. Please tap Retry.');
        }

        const finalText = finalParsed.displayText;

        // Check if user explicitly asked for human/counsellor or model stated it lacks confirmed info
        const userRequestedHuman =
          /\b(human|counsellor|counselor|agent|callback|call back|talk to someone|admissions team|complaint)\b/i.test(
            prompt,
          ) || /(?:काउंसलर|इंसान|बात कर)/.test(prompt);

        const modelLacksInformation =
          /\b(?:don't|do not)\s+have\s+(?:confirmed\s+)?information\b|\bnot\s+in\s+(?:my|the)\s+knowledge\s+base\b|\bcan\s+connect\s+you\s+with\s+our\s+admissions\s+team\b/i.test(
            finalText,
          ) || /(?:प्रमाणित जानकारी नहीं|उपलब्ध नहीं है)/.test(finalText);

        const needsEscalation =
          finalParsed.needsEscalation || userRequestedHuman || modelLacksInformation;

        const resolvedSourceTopic =
          finalParsed.sourceTopic ?? (modelLacksInformation ? 'unavailable' : undefined);

        let resolvedPdfCitations = resolveCitedPdfDocs(
          finalParsed.docCites,
          finalText,
          pdfCandidates,
        );
        if (
          resolvedPdfCitations.length === 0 &&
          qaBelowThreshold &&
          !needsEscalation &&
          pdfCandidates.length > 0
        ) {
          resolvedPdfCitations = [pdfCandidates[0]];
        }

        const isStatusQuery = isApplicationStatusQuery(prompt);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  rawText: accumulatedRaw,
                  displayText: finalText,
                  isStreaming: false,
                  needsEscalation,
                  ...(isStatusQuery
                    ? {
                        forceShowEscalationForm: true,
                        escalationCategory: 'Application Status',
                      }
                    : {}),
                  sourceTopic: resolvedSourceTopic,
                  hasExpiredEntries,
                  lastVerified,
                  pdfCitations:
                    resolvedPdfCitations.length > 0 ? resolvedPdfCitations : undefined,
                  currentAcademicYear,
                  detectedJourney: finalParsed.journey,
                  followUps: finalParsed.followUps,
                  timestamp: formatTime(),
                }
              : m,
          ),
        );

        // When the not-available card shows, log anonymous {type: "unanswered_question", query, timestamp}
        if (needsEscalation && !options?.isRetry) {
          const timestamp = new Date().toISOString();
          void logAnalyticsEvent('answer_not_available', { module: 'admission_helpdesk' });
          setUnansweredQuestions((prev) => {
            const updatedLocal = recordUnansweredQuestion(prompt, timestamp);
            return mergeUnansweredQuestions(updatedLocal, prev, 10);
          });

          const webhookUrl = GOOGLE_SHEET_WEBHOOK_URL.trim();
          if (webhookUrl) {
            void fetch(webhookUrl, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({
                type: 'unanswered_question',
                query: prompt,
                timestamp,
              }),
            }).catch(() => {
              // Ignore webhook network error silently
            });
          }

          void fetch('/api/unanswered-questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: prompt, timestamp }),
          }).catch(() => {
            // Ignore logging error silently
          });
        }

        if (autoSpeak) {
          speakText(botMsgId, finalText);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' && !clientTimedOut) {
          return;
        }
        const friendlyError = clientTimedOut
          ? 'The request timed out after 30 seconds. Please tap Retry.'
          : err instanceof Error && err.message
            ? err.message
            : 'Network error while contacting KRMU Helpdesk. Please retry.';

        setMessages((prev) =>
          prev.map((m) =>
            m.id === botMsgId
              ? {
                  ...m,
                  isStreaming: false,
                  isError: true,
                  displayText: friendlyError,
                  retryPrompt: prompt,
                  timestamp: formatTime(),
                }
              : m,
          ),
        );
      } finally {
        window.clearTimeout(clientTimeoutId);
        setMessages((prev) =>
          prev.map((m) => (m.id === botMsgId && m.isStreaming ? { ...m, isStreaming: false } : m)),
        );
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [
      autoSpeak,
      autoSwitchModeForItem,
      counsellorStepIndex,
      enrollmentStatus?.maskedEmail,
      enrollmentStatus?.selectedProgrammeName,
      handleResendRollNumber,
      handleStartCounsellor,
      handleUpdateStudentProfile,
      isPortalUnlocked,
      isStreaming,
      journeyMode,
      messages,
      openEligibilityChecker,
      speakText,
      speechSynthesisSupported,
      studentProfile,
      uiCopy,
      voiceLang,
    ],
  );

  const resolveQuickReplyQuestion = useCallback(
    (chipOrQuestion: string) => {
      if (
        chipOrQuestion === 'Admission Counsellor' ||
        chipOrQuestion === 'Smart Eligibility Checker' ||
        chipOrQuestion === 'Open Eligibility Checker' ||
        chipOrQuestion === 'Compare programmes' ||
        chipOrQuestion === 'Resend roll or admission number' ||
        chipOrQuestion === 'Resend my roll number'
      ) {
        return chipOrQuestion;
      }
      const matched = [
        ...uiCopy.newStudentTopics,
        ...uiCopy.admissionTopics,
        ...uiCopy.topics,
      ].find((topic) => topic.label === chipOrQuestion);
      return matched ? matched.question : chipOrQuestion;
    },
    [uiCopy],
  );

  const hasUserMessages = messages.some((m) => m.role === 'user');

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setCounsellorStepIndex(null);
    if (speechSynthesisSupported) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
    }
    if (hasUserMessages) {
      const nextCount = completedChatsCount + 1;
      setCompletedChatsCount(nextCount);
      saveCompletedChatsCount(nextCount);
      setArchivedAnalytics((prev) => archiveChatAnalytics(prev, messages));
    }
    setMessages([createWelcomeMessage(voiceLang, journeyMode)]);
    setShowHomeScreen(true);
  };

  const handleDownloadChat = () => {
    const lines = messages
      .filter((m) => !m.isError)
      .map((m) => {
        const speaker = m.role === 'user' ? 'You' : 'Kavya (KRMU Helpdesk)';
        return `[${m.timestamp}] ${speaker}:\n${m.displayText}\n`;
      });

    const header = [
      'K.R. Mangalam University — KRMU Helpdesk Transcript',
      `Exported: ${new Date().toLocaleString('en-IN')}`,
      '------------------------------------------------------------',
      '',
    ].join('\n');

    const blob = new Blob([header + lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `krmu-helpdesk-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const executeModeSwitchReset = (
    nextMode: JourneyMode,
    opts?: { showHomeScreen?: boolean },
  ) => {
    // 1. Cancel any in-flight AI stream request
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);

    // 2. Stop text-to-speech playback
    if (speechSynthesisSupported) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
    }

    // 3. Stop any active Bolna web voice call
    webCallInFlightRef.current = false;
    clearWebCallTimers();
    setWebCallVolume(0);
    setWebCallUiState('ended');
    void webCallRef.current?.stop().catch(() => {});

    // 4. Close all open drawers, modals, and panels & clear counsellor flow
    closeAllWorkspacePanels();
    setCounsellorStepIndex(null);

    // 5. Archive previous conversation counts for analytics if user spoke
    if (hasUserMessages) {
      const nextCount = completedChatsCount + 1;
      setCompletedChatsCount(nextCount);
      saveCompletedChatsCount(nextCount);
      setArchivedAnalytics((prev) => archiveChatAnalytics(prev, messages));
    }

    // 6. Drop old conversation from model context & load target mode welcome + home
    setJourneyMode(nextMode);
    saveJourneyMode(nextMode);
    trackDailyStat('mode_used', { mode: nextMode });
    setMessages([createWelcomeMessage(voiceLang, nextMode)]);
    setPlatformView('helpdesk');
    setShowHomeScreen(opts?.showHomeScreen ?? true);

    const nextModeLabel =
      nextMode === 'new_student'
        ? uiCopy.journey.newStudentModeLabel
        : uiCopy.journey.admissionModeLabel;
    showModeToast(`Switched to ${nextModeLabel}. Started a new chat.`, nextMode);
  };

  const handleSwitchJourneyMode = (
    targetMode?: JourneyMode,
    opts?: { showHomeScreen?: boolean },
  ) => {
    const nextMode: JourneyMode =
      targetMode ?? (journeyMode === 'admission' ? 'new_student' : 'admission');
    if (nextMode === journeyMode) {
      if (opts?.showHomeScreen === false) {
        setShowHomeScreen(false);
      }
      return;
    }

    const nextShowHome = opts?.showHomeScreen ?? true;
    const hasConversation = messages.some((m) => !m.isWelcome);
    if (hasConversation) {
      setModeSwitchDownloaded(false);
      setPendingModeSwitch({ targetMode: nextMode, showHomeScreen: nextShowHome });
      return;
    }

    executeModeSwitchReset(nextMode, { showHomeScreen: nextShowHome });
  };

  const handleSelectHomeJourney = (mode: JourneyMode) => {
    if (mode === journeyMode) {
      setCounsellorStepIndex(null);
      setShowHomeScreen(false);
      return;
    }
    handleSwitchJourneyMode(mode, { showHomeScreen: true });
  };

  const handleConfirmPendingModeSwitch = () => {
    if (!pendingModeSwitch) return;
    const { targetMode, showHomeScreen: nextShowHome } = pendingModeSwitch;
    setPendingModeSwitch(null);
    setModeSwitchDownloaded(false);
    executeModeSwitchReset(targetMode, { showHomeScreen: nextShowHome });
  };

  const handleDownloadBeforeModeSwitch = () => {
    handleDownloadChat();
    setModeSwitchDownloaded(true);
  };

  const handleFeedback = (messageId: string, vote: FeedbackVote) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, feedback: vote } : m)),
    );
    trackDailyStat(vote === 'up' ? 'thumbs_up' : 'thumbs_down', {
      mode: journeyMode,
    });
    void logAnalyticsEvent(vote === 'up' ? 'thumbs_up' : 'thumbs_down', {
      module: 'admission_helpdesk',
    });
  };

  const handleEscalationSuccess = (messageId: string, record: EscalationRecord) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, escalationSubmitted: true } : m,
      ),
    );
    setEscalations((prev) => [record, ...prev]);
  };

  const handleRequestProgrammeCallback = useCallback(
    (area: string, specialisation: string, displayTitle: string) => {
      const promptText =
        voiceLang === 'hi-IN'
          ? `कृपया नीचे अपना संपर्क विवरण दें, हमारी प्रवेश टीम **${displayTitle}** के बारे में आपसे संपर्क करेगी।`
          : `Please share your contact details below and our admissions team will call you back regarding **${displayTitle}**.`;
      const querySeed =
        voiceLang === 'hi-IN'
          ? `${displayTitle} के लिए कॉलबैक अनुरोध (फीस, पात्रता और प्रवेश जानकारी)`
          : `Callback request for ${displayTitle} (fees, eligibility & admission details)`;

      setShowHomeScreen(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `callback-${Date.now()}`,
          role: 'model',
          rawText: promptText,
          displayText: promptText,
          timestamp: formatTime(),
          needsEscalation: true,
          forceShowEscalationForm: true,
          escalationProgrammeArea: area,
          escalationSpecialisation: specialisation,
          escalationQuerySeed: querySeed,
        },
      ]);
    },
    [voiceLang],
  );

  const handleUpdateEscalationStatus = async (
    id: string,
    status: EscalationStatus,
  ) => {
    setEscalations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item)),
    );
    try {
      await updateEscalationStatusInFirestore(id, status);
    } catch {
      // Reload clean Firestore state if rule rejected (e.g. Resolved lock for non-admin)
      void loadStaffDashboardData();
    }
  };

  const handleDeleteSingleEscalation = async (id: string) => {
    try {
      await deleteEscalationInFirestore(id);
      setEscalations((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore or refresh
    }
  };

  const handleClearAllEscalations = async () => {
    const ids = escalations.map((e) => e.id);
    await Promise.allSettled(ids.map((id) => deleteEscalationInFirestore(id)));
    saveDismissedEscalations({ clearedBeforeMs: Date.now(), deletedIds: [] });
    setEscalations([]);
  };

  // Staff Dashboard Analytics
  const totalChats = completedChatsCount + (hasUserMessages ? 1 : 0);

  const { thumbsUpCount, thumbsDownCount } = useMemo(() => {
    let up = archivedAnalytics.thumbsUp;
    let down = archivedAnalytics.thumbsDown;
    for (const m of messages) {
      if (m.role === 'model' && !m.isWelcome) {
        if (m.feedback === 'up') up += 1;
        if (m.feedback === 'down') down += 1;
      }
    }
    return { thumbsUpCount: up, thumbsDownCount: down };
  }, [archivedAnalytics, messages]);

  const topTopics = useMemo(
    () => computeTopTopics(messages, escalations, archivedAnalytics.topicCounts, 5),
    [archivedAnalytics.topicCounts, escalations, messages],
  );

  if (activeParentShareId) {
    return (
      <ErrorBoundary>
        <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <SharedParentReportView
            shareId={activeParentShareId}
            onExitToPlatform={() => {
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href);
                url.searchParams.delete('share');
                window.history.replaceState({}, '', url.pathname + url.search);
              }
              setActiveParentShareId(null);
              setPlatformView('hub');
            }}
          />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex h-dvh flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 print:h-auto print:overflow-visible print:bg-white print:text-slate-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-krmu-navy focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-lg dark:focus:bg-krmu-gold dark:focus:text-slate-950"
        >
          {uiCopy.platform.skipToMain}
        </a>
        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm print:hidden">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}
        <div className="print:hidden">
          <Header
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onNewChat={handleNewChat}
            onDownloadChat={handleDownloadChat}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            hasMessages={hasUserMessages}
            journeyMode={journeyMode}
            onSwitchJourneyMode={(targetMode) => handleSwitchJourneyMode(targetMode)}
            uiCopy={uiCopy}
            voiceLang={voiceLang}
            onChangeVoiceLang={handleChangeLanguage}
            platformView={platformView}
            onReturnToHub={handleReturnHomeClean}
            signedInUser={signedInUser}
            userAccount={userAccount}
            onRequestSignIn={handleRequestSignIn}
            onSignOut={() => void handleSignOutUser()}
            onOpenTrustPage={openTrustPage}
            onOpenStaffDashboard={handleOpenStaffPortal}
            isAdmin={isAdmin}
            onOpenDemoScript={isAdmin ? () => setDemoScriptOpen(true) : undefined}
            unreadNotifCount={unreadNotifCount}
            unreadNotifBadge={unreadNotifBadge}
            modulesVisible={isPortalUnlocked}
            onOpenStudentLogin={openUnlockPopup}
            onOpenCommunitySubView={(subView) => {
              if (!isPortalUnlocked) return;
              setPlatformView('campus_community');
              setCommunitySubView(subView);
            }}
          />
        </div>

        {modeToast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed top-[72px] sm:top-[76px] left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 print:hidden"
          >
            <div
              className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium shadow-lg backdrop-blur-md ${
                modeToast.mode === 'new_student'
                  ? 'border-teal-300 bg-teal-50/95 text-teal-950 dark:border-teal-700/70 dark:bg-teal-950/95 dark:text-teal-100'
                  : 'border-amber-300 bg-amber-50/95 text-krmu-navy dark:border-amber-500/40 dark:bg-slate-900/95 dark:text-amber-200'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    modeToast.mode === 'new_student'
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-krmu-gold'
                  }`}
                  aria-hidden="true"
                />
                <span className="leading-snug">{modeToast.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setModeToast(null)}
                aria-label="Dismiss notification"
                className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-current/70 hover:bg-black/5 hover:text-current dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {platformView === 'hub' ? (
          <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto chat-scroll focus:outline-none">
            <PlatformHubScreen
              onOpenModule={handleOpenModule}
              onOpenTrustPage={openTrustPage}
              onRequestSignIn={handleRequestSignIn}
              onOpenStaffPortal={handleOpenStaffPortal}
              onReplayTour={handleReplayTour}
              highlightedModule={highlightedTourModule}
              signedInUser={signedInUser}
              userAccount={userAccount}
              studentLink={studentLink}
              enrollmentStatus={enrollmentStatus}
              hasPrivilegedAccess={hasPrivilegedAccess}
              modulesVisible={isPortalUnlocked}
              uiCopy={uiCopy}
              isAdmin={isAdmin}
              onOpenDemoScript={isAdmin ? () => setDemoScriptOpen(true) : undefined}
              authError={authError}
              onDismissAuthError={() => setAuthError(null)}
            />
          </main>
        ) : platformView === 'assessment' ? (
          <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto chat-scroll focus:outline-none print:flex-none print:overflow-visible">
            <CareerAssessmentView
              onBackToHub={() => setPlatformView('hub')}
              onAskKavyaAboutProgramme={(question) => {
                setPlatformView('helpdesk');
                setJourneyMode('admission');
                setShowHomeScreen(false);
                void sendMessage(question, { bypassCounsellor: true });
              }}
              onOpenEligibilityWithIds={(programmeIds) => {
                setPlatformView('helpdesk');
                setJourneyMode('admission');
                openEligibilityChecker('compare', programmeIds);
              }}
              signedInUser={signedInUser}
              ageAttestation={signedInUser ? '18_or_older' : null}
              studentProfile={studentProfile}
              onAssessmentCompleted={(summary) =>
                handleUpdateStudentProfile({
                  ...studentProfile,
                  careerAssessmentSummary: summary,
                })
              }
              onRequestSignIn={handleRequestSignIn}
              uiCopy={uiCopy}
            />
          </main>
        ) : platformView === 'student_dashboard' && isPortalUnlocked ? (
          <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto chat-scroll focus:outline-none">
            <StudentDashboardView
              signedInUser={signedInUser}
              studentLink={studentLink}
              studentRecord={studentRecord}
              recordLoading={studentRecordLoading}
              serviceTickets={studentTickets}
              ticketsLoading={studentTicketsLoading}
              isPrivilegedPreview={hasPrivilegedAccess}
              onOpenStudentLogin={openUnlockPopup}
              onUnlinkStudent={handleUnlinkStudent}
              onChangeCourse={handleChangeStudentCourse}
              onBackToHub={handleReturnHomeClean}
              onCreateServiceTicket={handleCreateServiceTicket}
              messages={messages}
              isStreaming={isStreaming}
              speakingMessageId={speakingMessageId}
              voiceLang={voiceLang}
              autoSpeak={autoSpeak}
              speechRecognitionSupported={speechRecognitionSupported}
              speechSynthesisSupported={speechSynthesisSupported}
              uiCopy={uiCopy}
              onSendNewStudentMessage={(text, opts) => {
                setJourneyMode('new_student');
                saveJourneyMode('new_student');
                const resolvedText = resolveQuickReplyQuestion(text);
                void sendMessage(resolvedText, {
                  ...opts,
                  bypassCounsellor: true,
                  forceJourneyMode: 'new_student',
                });
              }}
              onChangeVoiceLang={handleChangeLanguage}
              onToggleAutoSpeak={() => {
                setAutoSpeak((prev) => {
                  if (prev && speechSynthesisSupported) {
                    window.speechSynthesis.cancel();
                    setSpeakingMessageId(null);
                  }
                  return !prev;
                });
              }}
              onToggleSpeak={handleToggleSpeak}
              onStopSpeaking={handleStopSpeaking}
              onFeedback={handleFeedback}
              onEscalationSuccess={handleEscalationSuccess}
              onOpenFullHelpdeskNewStudent={() => {
                setPlatformView('helpdesk');
                setJourneyMode('new_student');
                saveJourneyMode('new_student');
                setShowHomeScreen(false);
              }}
            />
          </main>
        ) : platformView === 'campus_community' && isPortalUnlocked ? (
          <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto chat-scroll focus:outline-none">
            <CampusCommunityView
              signedInUser={signedInUser}
              userAccount={userAccount}
              studentLink={studentLink}
              studentRecord={studentRecord}
              onOpenStudentLogin={openUnlockPopup}
              onBackToHub={handleReturnHomeClean}
              uiCopy={uiCopy}
              unreadNotifCount={unreadNotifCount}
              unreadNotifBadge={unreadNotifBadge}
              externalSubView={communitySubView}
              onExternalSubViewConsumed={() => setCommunitySubView(null)}
            />
          </main>
        ) : platformView === 'not_found' ||
          platformView === 'student_dashboard' ||
          platformView === 'campus_community' ? (
          <main
            id="main-content"
            tabIndex={-1}
            className="flex min-h-0 flex-1 flex-col items-center justify-center bg-slate-50 px-4 py-12 text-center focus:outline-none dark:bg-slate-950"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <p className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
                404
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-krmu-navy dark:text-white">
                Page not found
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                The page you requested could not be found.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleReturnHomeClean}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-krmu-navy px-5 py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  Return to Platform Hub
                </button>
              </div>
            </div>
          </main>
        ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            isOpenMobile={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onSelectTopic={(question) => {
              setCounsellorStepIndex(null);
              void sendMessage(question, { bypassCounsellor: true });
            }}
            onOpenExploreProgrammes={() => setExploreProgrammesOpen(true)}
            onOpenProgrammeFinder={() => setProgrammeFinderOpen(true)}
            onOpenCourseEnrollment={() => handleOpenCourseEnrollment()}
            onOpenStudentDashboard={() => handleOpenModule('student_dashboard')}
            onOpenEligibilityChecker={() => openEligibilityChecker('checker')}
            onOpenAdmissionResolver={() => setAdmissionResolverOpen(true)}
            onOpenChecklistTracker={() => setChecklistTrackerOpen(true)}
            onOpenDocumentCheck={() => setDocumentCheckOpen(true)}
            onOpenNewStudentOnboarding={() => setNewStudentOnboardingOpen(true)}
            onOpenUniversitySetup={() => setUniversitySetupOpen(true)}
            onOpenAcademicLife={() => setAcademicLifeOpen(true)}
            onOpenSgpaCalculator={() => setSgpaCalculatorOpen(true)}
            onOpenTimetableExplainer={() => setTimetableExplainerOpen(true)}
            onOpenTerminologyTranslator={() => setTerminologyTranslatorOpen(true)}
            onOpenFirstDayGuide={() => setFirstDayGuideOpen(true)}
            onOpenCampusGuide={() => setCampusGuideOpen(true)}
            onStartCounsellor={handleStartCounsellor}
            onStartWebCall={handleStartWebCall}
            webCallActive={webCallActive}
            bolnaCallEnabled={bolnaCallEnabled}
            hasSelectedCourse={hasSelectedCourse}
            isPortalUnlocked={isPortalUnlocked}
            onOpenStudentLogin={openUnlockPopup}
            disabled={isStreaming}
            journeyMode={journeyMode}
            uiCopy={uiCopy}
          />

          {/* Main Chat Viewport */}
          <main id="main-content" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col bg-slate-50 dark:bg-slate-950 focus:outline-none">
            {isSourceDataStale() && (
              <div
                role="status"
                className="flex shrink-0 items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-200"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Some information may be out of date. Please confirm with admissions.</span>
              </div>
            )}

            {!showHomeScreen &&
              journeyMode === 'admission' &&
              (hasSavedStudentProfile(studentProfile) || counsellorStepIndex !== null) && (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/75 bg-white/90 px-4 py-2 text-xs dark:border-slate-800/80 dark:bg-slate-900/90 sm:px-10 lg:px-16">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-krmu-navy dark:text-amber-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {counsellorStepIndex !== null
                          ? `Admission Counsellor (${counsellorStepIndex + 1}/${COUNSELLOR_STEPS.length})`
                          : 'Saved student profile'}
                      </span>
                    </span>
                    {typeof studentProfile.class12Percent === 'number' && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        12th: {studentProfile.class12Percent}%
                      </span>
                    )}
                    {studentProfile.class12Stream && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {studentProfile.class12Stream}
                      </span>
                    )}
                    {studentProfile.preferredCourse && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {studentProfile.preferredCourse}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEligibilityChecker('checker')}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-krmu-navy/20 bg-krmu-gold-soft/65 px-2.5 py-1 text-[11px] font-semibold text-krmu-navy hover:bg-krmu-gold-soft dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      <GraduationCap className="h-3 w-3" />
                      <span>Check eligibility</span>
                    </button>
                    {counsellorStepIndex !== null && (
                      <button
                        type="button"
                        onClick={() => setCounsellorStepIndex(null)}
                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        Exit counsellor
                      </button>
                    )}
                    {hasSavedStudentProfile(studentProfile) && (
                      <button
                        type="button"
                        onClick={handleClearStudentProfile}
                        className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Clear my details</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

            {showHomeScreen ? (
              <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden chat-scroll">
                <HomeScreen
                  journeyMode={journeyMode}
                  uiCopy={uiCopy}
                  hasSelectedCourse={hasSelectedCourse}
                  isPortalUnlocked={isPortalUnlocked}
                  onboardingCompletedCount={onboardingCompletedCount}
                  onboardingTotalCount={onboardingTotalCount}
                  onSelectJourney={handleSelectHomeJourney}
                  onAskQuestion={(q) => sendMessage(q, { isFreeText: true })}
                  onSelectStarterChip={(chip) =>
                    sendMessage(resolveQuickReplyQuestion(chip), {
                      forceJourneyMode: journeyMode,
                    })
                  }
                  onOpenProgrammeFinder={() => setProgrammeFinderOpen(true)}
                  onOpenCourseEnrollment={() => handleOpenCourseEnrollment()}
                  onOpenOnboardingChecklist={() => setNewStudentOnboardingOpen(true)}
                  onOpenUniversitySetup={() => setUniversitySetupOpen(true)}
                  onOpenFirstDayGuide={() => setFirstDayGuideOpen(true)}
                  onOpenStudentDashboard={() => handleOpenModule('student_dashboard')}
                  onOpenStudentLogin={openUnlockPopup}
                  disabled={isStreaming}
                />
              </div>
            ) : (
              <>
                <div
                  className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden chat-scroll px-4 py-6 sm:px-10 sm:py-8 lg:px-16"
                  aria-live="polite"
                >
                  <div className="mx-auto max-w-[760px] space-y-6">
                    {messages.map((message, index) => {
                      let precedingUserPrompt = '';
                      if (message.role === 'model' && index > 0) {
                        for (let i = index - 1; i >= 0; i -= 1) {
                          if (messages[i].role === 'user') {
                            precedingUserPrompt = messages[i].displayText;
                            break;
                          }
                        }
                      }
                      return (
                        <MessageBubble
                          key={message.id}
                          message={message}
                          userPrompt={precedingUserPrompt}
                          isLatest={index === messages.length - 1}
                          isBusy={isStreaming}
                          speechSynthesisSupported={speechSynthesisSupported}
                          isSpeakingThis={speakingMessageId === message.id}
                          currentJourneyMode={journeyMode}
                          uiCopy={uiCopy}
                          onFeedback={handleFeedback}
                          onRetry={(prompt) => sendMessage(prompt, { isRetry: true })}
                          onQuickReply={(text) => {
                            const chipTargetMode = detectChipTargetMode(text, uiCopy);
                            if (chipTargetMode && chipTargetMode !== journeyMode) {
                              autoSwitchModeForItem(chipTargetMode, text);
                            }
                            void sendMessage(resolveQuickReplyQuestion(text), {
                              ...(chipTargetMode ? { forceJourneyMode: chipTargetMode } : {}),
                            });
                          }}
                          onToggleSpeak={handleToggleSpeak}
                          onEscalationSuccess={handleEscalationSuccess}
                          onOpenEligibilityChecker={(tab, ids) => openEligibilityChecker(tab, ids)}
                          onRequestCallbackFromCounsellor={handleCounsellorCallback}
                          onOpenAdmissionResolver={() => {
                            autoSwitchModeForItem('admission', 'Admission guidance');
                            setAdmissionResolverOpen(true);
                          }}
                          onOpenChecklistTracker={() => {
                            autoSwitchModeForItem('admission', 'Admission checklist & tracker');
                            setChecklistTrackerOpen(true);
                          }}
                          onOpenDocumentCheck={() => {
                            autoSwitchModeForItem('admission', 'AI Document Check');
                            setDocumentCheckOpen(true);
                          }}
                          onOpenNewStudentOnboarding={() => {
                            autoSwitchModeForItem('new_student', 'Onboarding checklist');
                            setNewStudentOnboardingOpen(true);
                          }}
                          onOpenUniversitySetup={() => {
                            autoSwitchModeForItem('new_student', 'University Setup Assistant');
                            setUniversitySetupOpen(true);
                          }}
                          onOpenAcademicLife={() => {
                            autoSwitchModeForItem('new_student', 'Academic life');
                            setAcademicLifeOpen(true);
                          }}
                          onOpenSgpaCalculator={() => {
                            autoSwitchModeForItem('new_student', 'SGPA / CGPA');
                            setSgpaCalculatorOpen(true);
                          }}
                          onOpenTimetableExplainer={() => {
                            autoSwitchModeForItem('new_student', 'Timetable explainer');
                            setTimetableExplainerOpen(true);
                          }}
                          onOpenTerminologyTranslator={() => {
                            autoSwitchModeForItem('new_student', 'Terminology translator');
                            setTerminologyTranslatorOpen(true);
                          }}
                          onOpenFirstDayGuide={() => {
                            autoSwitchModeForItem('new_student', 'First day guide');
                            setFirstDayGuideOpen(true);
                          }}
                          onOpenCampusGuide={() => {
                            autoSwitchModeForItem('new_student', 'Campus guide');
                            setCampusGuideOpen(true);
                          }}
                          showResendRollNumberChip={Boolean(
                            signedInUser &&
                              !hasPrivilegedAccess &&
                              enrollmentStatus?.codeIssued &&
                              !enrollmentStatus.portalUnlocked &&
                              !studentLink,
                          )}
                          isPortalUnlocked={isPortalUnlocked}
                          onVerifyRollNumberFromCard={handleVerifyRollNumberFromCard}
                          onOpenUnlockModalFromCard={openUnlockPopup}
                          onResendRollNumberFromCard={async () => {
                            await handleResendRollNumber();
                          }}
                          resendCardBusy={resendCardBusy}
                          resendCardCooldownSeconds={resendCardCooldownSeconds}
                          resendCardStatusNote={resendCardStatusNote}
                        />
                      );
                    })}
                    <div ref={scrollEndRef} className="h-1" />
                  </div>
                </div>

                <ChatInput
                  onSend={(text) => sendMessage(text, { isFreeText: true })}
                  isBusy={isStreaming}
                  isSpeakingReply={speakingMessageId !== null}
                  onStopSpeaking={handleStopSpeaking}
                  voiceLang={voiceLang}
                  onChangeVoiceLang={handleChangeLanguage}
                  autoSpeak={autoSpeak}
                  onToggleAutoSpeak={() => {
                    setAutoSpeak((prev) => {
                      if (prev && speechSynthesisSupported) {
                        window.speechSynthesis.cancel();
                        setSpeakingMessageId(null);
                      }
                      return !prev;
                    });
                  }}
                  speechRecognitionSupported={speechRecognitionSupported}
                  speechSynthesisSupported={speechSynthesisSupported}
                  journeyMode={journeyMode}
                  uiCopy={uiCopy}
                />
              </>
            )}
          </main>
        </div>
        )}

      <ExploreProgrammesModal
        isOpen={exploreProgrammesOpen}
        onClose={() => setExploreProgrammesOpen(false)}
        onAskKavya={(question) => sendMessage(question)}
        onRequestCallback={handleRequestProgrammeCallback}
        onSelectCourseForEnrollment={(programmeTitle) =>
          handleOpenCourseEnrollment(programmeTitle)
        }
        uiCopy={uiCopy}
        lang={voiceLang}
      />

      <ProgrammeFinderModal
        isOpen={programmeFinderOpen}
        onClose={() => setProgrammeFinderOpen(false)}
        onAskMore={(question) => sendMessage(question)}
        onOpenEligibilityChecker={(tab, preselectIds) =>
          openEligibilityChecker(tab, preselectIds)
        }
        onRequestCallback={handleRequestProgrammeCallback}
        studentProfile={studentProfile}
        uiCopy={uiCopy}
        lang={voiceLang}
      />

      <AdmissionResolverModal
        isOpen={admissionResolverOpen}
        onClose={() => setAdmissionResolverOpen(false)}
        onEscalate={handleResolverEscalation}
        onOpenMatchmaker={() => setProgrammeFinderOpen(true)}
        onOpenCompare={() => openEligibilityChecker('compare')}
      />

      <AdmissionChecklistTrackerModal
        isOpen={checklistTrackerOpen}
        onClose={() => setChecklistTrackerOpen(false)}
        studentProfile={studentProfile}
        onAskAdmissions={(querySeed) => handleCounsellorCallback(querySeed)}
        signedInUid={signedInUser?.uid}
        remoteTrackerState={remoteAdmissionTracker}
        onPersistRemoteTracker={(next) => {
          if (!signedInUser) return;
          const payload = next ?? createEmptyTrackerState('UG', '');
          setRemoteAdmissionTracker(payload);
          void saveTrackerSliceToFirestore(signedInUser.uid, {
            admissionTracker: payload,
          }).catch(() => {});
        }}
      />

      <DocumentCheckModal
        isOpen={documentCheckOpen}
        onClose={() => setDocumentCheckOpen(false)}
        onAskAdmissions={(querySeed) => handleCounsellorCallback(querySeed)}
      />

      <NewStudentOnboardingModal
        isOpen={newStudentOnboardingOpen}
        onClose={() => setNewStudentOnboardingOpen(false)}
        signedInUid={signedInUser?.uid}
        remoteOnboardingState={remoteOnboardingChecklist}
        onPersistRemoteOnboarding={(next) => {
          if (!signedInUser) return;
          const payload = next ?? createDefaultOnboardingState();
          setRemoteOnboardingChecklist(payload);
          void saveTrackerSliceToFirestore(signedInUser.uid, {
            onboardingChecklist: payload,
          }).catch(() => {});
        }}
      />

      <UniversitySetupModal
        isOpen={universitySetupOpen}
        onClose={() => setUniversitySetupOpen(false)}
        onEscalateItSupport={handleItSupportEscalation}
      />

      <AcademicLifeModal
        isOpen={academicLifeOpen}
        onClose={() => setAcademicLifeOpen(false)}
        onOpenCalculator={() => setSgpaCalculatorOpen(true)}
      />

      <SgpaCgpaCalculatorModal
        isOpen={sgpaCalculatorOpen}
        onClose={() => setSgpaCalculatorOpen(false)}
      />

      <TimetableExplainerModal
        isOpen={timetableExplainerOpen}
        onClose={() => setTimetableExplainerOpen(false)}
      />

      <TerminologyTranslatorModal
        isOpen={terminologyTranslatorOpen}
        onClose={() => setTerminologyTranslatorOpen(false)}
        onAskInChat={(question) => void sendMessage(question, { isFreeText: true })}
      />

      <FirstDayGuideModal
        isOpen={firstDayGuideOpen}
        onClose={() => setFirstDayGuideOpen(false)}
        onOpenCampusGuide={() => setCampusGuideOpen(true)}
        onAskUniversityHelp={handleCampusHelpEscalation}
      />

      <CampusGuideModal
        isOpen={campusGuideOpen}
        onClose={() => setCampusGuideOpen(false)}
        onEscalateLocationQuery={handleCampusHelpEscalation}
      />

      <EligibilityCheckerModal
        isOpen={eligibilityCheckerOpen}
        initialTab={eligibilityCheckerTab}
        initialSelectedProgrammes={eligibilityPreselectIds}
        studentProfile={studentProfile}
        onUpdateProfile={handleUpdateStudentProfile}
        onClearProfile={handleClearStudentProfile}
        onRequestEscalation={(progName) =>
          handleCounsellorCallback(`Eligibility enquiry for ${progName}`)
        }
        onClose={() => setEligibilityCheckerOpen(false)}
      />

      {bolnaCallEnabled && (
        <WebCallPanel
          isOpen={webCallPanelOpen}
          uiState={webCallUiState}
          durationSeconds={webCallDuration}
          isMuted={webCallMuted}
          errorMessage={webCallError}
          volumeLevel={webCallVolume}
          sessionCallsLastMinute={sessionCallsLastMinute}
          uiCopy={uiCopy}
          onStartAgain={handleStartWebCall}
          onEndCall={handleEndWebCall}
          onToggleMute={handleToggleWebCallMute}
          onClose={() => setWebCallPanelOpen(false)}
        />
      )}

      <TrustPagesModal
        isOpen={trustPageOpen}
        initialTab={trustPageInitialTab}
        onClose={() => setTrustPageOpen(false)}
        signedInUser={signedInUser}
        onDeleteMyData={handleDeleteMyData}
        modulesVisible={isPortalUnlocked}
        uiCopy={uiCopy}
      />

      <StaffAuthGateModal
        isOpen={staffAuthGateOpen}
        onClose={() => setStaffAuthGateOpen(false)}
        signedInUser={signedInUser}
        userAccount={userAccount}
        authLoading={authLoading}
        authError={authError}
        onGoogleSignInForStaff={() => void performGoogleSignIn(false)}
        onSignOut={() => void handleSignOutUser()}
        onEnterStaffDashboard={() => {
          setStaffAuthGateOpen(false);
          void loadStaffDashboardData();
          setStaffViewOpen(true);
        }}
      />

        <StaffPanel
          isOpen={staffViewOpen}
          onClose={() => setStaffViewOpen(false)}
          escalations={escalations}
          onUpdateStatus={handleUpdateEscalationStatus}
          onRequestDeleteEscalation={(id) => void handleDeleteSingleEscalation(id)}
          onRequestClearAllEscalations={() => void handleClearAllEscalations()}
          totalChats={totalChats}
          thumbsUpCount={thumbsUpCount}
          thumbsDownCount={thumbsDownCount}
          topTopics={topTopics}
          unansweredQuestions={unansweredQuestions}
          pdfHealth={pdfHealth}
          analyticsCounts={staffAnalyticsCounts}
          dailyStats={staffDailyStats}
          assessmentInsights={staffAssessmentInsights}
          currentUserRole={userAccount?.role}
          onOpenDemoScript={
            isAdmin
              ? () => {
                  setStaffViewOpen(false);
                  setDemoScriptOpen(true);
                }
              : undefined
          }
        />

        <GuidedTourModal
          isOpen={tourOpen && platformView === 'hub'}
          stepIndex={Math.min(tourStep, Math.max(0, visibleTourSteps.length - 1))}
          onStepChange={setTourStep}
          onSkip={handleDismissTour}
          onFinish={handleDismissTour}
          modulesVisible={isPortalUnlocked}
          uiCopy={uiCopy}
        />

        <DemoScriptModal
          isOpen={demoScriptOpen && isAdmin}
          isAdmin={isAdmin}
          onClose={() => setDemoScriptOpen(false)}
          onJump={handleDemoScriptJump}
        />

        <CourseEnrollmentFeeModal
          isOpen={courseEnrollmentOpen}
          onClose={() => setCourseEnrollmentOpen(false)}
          signedInUser={signedInUser}
          initialCourseNameOrId={enrollmentPreselectCourse}
          onGoogleSignIn={() => performGoogleSignIn(false)}
          onEnrollmentCompleted={({ maskedEmail, programmeName, issuedAtIso, status }) => {
            setEnrollmentStatus(status);
            setResendCardCooldownSeconds(status.cooldownRemainingSeconds || 60);
            setResendCardStatusNote(null);
            setCourseEnrollmentOpen(false);
            setPlatformView('helpdesk');
            setJourneyMode('admission');
            saveJourneyMode('admission');
            setShowHomeScreen(false);
            const confirmText = `Your course (**${programmeName}**) and demo fee step are confirmed. Your roll or admission number has been sent to **${maskedEmail}**. Enter it to unlock student services.`;
            setMessages((prev) => [
              ...prev,
              {
                id: `enroll-followup-${Date.now()}`,
                role: 'model',
                rawText: confirmText,
                displayText: confirmText,
                timestamp: formatTime(),
                enrollmentFollowUpCard: {
                  maskedEmail,
                  programmeName,
                  issuedAtIso,
                },
              },
            ]);
          }}
          onOpenUnlockModal={() => {
            setCourseEnrollmentOpen(false);
            openUnlockPopup();
          }}
        />

        <StudentLoginModal
          isOpen={studentLoginOpen}
          onClose={() => setStudentLoginOpen(false)}
          targetModule={unlockTargetModule}
          signedInUser={signedInUser}
          currentLink={studentLink}
          enrollmentStatus={enrollmentStatus}
          initialAuthError={studentAuthErrorInfo}
          onGoogleSignIn={() => performGoogleSignIn(false)}
          onStatusUpdated={(nextStatus) => {
            setEnrollmentStatus(nextStatus);
            if (nextStatus.cooldownRemainingSeconds > 0) {
              setResendCardCooldownSeconds(nextStatus.cooldownRemainingSeconds);
            }
          }}
          onUnlockComplete={({ link, record, status }) => {
            setStudentAuthErrorInfo(null);
            setStudentLink(link);
            setStudentRecord(record);
            setEnrollmentStatus(status);
            setUserAccount((prev) =>
              prev
                ? {
                    ...prev,
                    portalUnlocked: true,
                    enrolledRollNumber: link.rollNumber,
                  }
                : prev,
            );
            if (auth.currentUser) {
              setStudentTicketsLoading(true);
              void listStudentServiceTickets(auth.currentUser.uid)
                .then((tickets) => setStudentTickets(tickets))
                .catch(() => {})
                .finally(() => setStudentTicketsLoading(false));
            }
          }}
          onChooseCourse={() => {
            setStudentLoginOpen(false);
            setPlatformView('helpdesk');
            setJourneyMode('admission');
            saveJourneyMode('admission');
            setShowHomeScreen(false);
            setEnrollmentPreselectCourse(undefined);
            setCourseEnrollmentOpen(true);
          }}
          onChangeCourse={() => {
            setStudentLoginOpen(false);
            setEnrollmentPreselectCourse(
              enrollmentStatus?.selectedCourseId ||
                enrollmentStatus?.selectedProgrammeName ||
                undefined,
            );
            setCourseEnrollmentOpen(true);
          }}
          onOpenModuleAfterUnlock={(target) => {
            setStudentLoginOpen(false);
            setPlatformView(target);
          }}
        />

        <ModeSwitchConfirmModal
          isOpen={pendingModeSwitch !== null}
          targetMode={pendingModeSwitch?.targetMode ?? 'new_student'}
          targetModeLabel={
            (pendingModeSwitch?.targetMode ?? 'new_student') === 'new_student'
              ? uiCopy.journey.newStudentModeLabel
              : uiCopy.journey.admissionModeLabel
          }
          hasDownloaded={modeSwitchDownloaded}
          onConfirmSwitch={handleConfirmPendingModeSwitch}
          onDownloadFirst={handleDownloadBeforeModeSwitch}
          onCancel={() => {
            setPendingModeSwitch(null);
            setModeSwitchDownloaded(false);
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
