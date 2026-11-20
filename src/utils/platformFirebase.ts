import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { signOut, type User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { AdmissionChecklistTrackerState } from '../data/admissionChecklistTracker';
import type { NewStudentOnboardingState } from '../data/newStudentOnboarding';
import type {
  EscalationRecord,
  EscalationStatus,
  StudentProfile,
} from '../types/chat';
import {
  CONSENT_VERSION,
  type AgeAttestation,
  type AnalyticsCounts,
  type AnalyticsEventType,
  type AssessmentDraftDoc,
  type AssessmentFuturePlan,
  type AssessmentHistoryEntry,
  type AssessmentStatusLabel,
  type AssessmentType,
  type CareerAssessmentSavedDoc,
  type ConsentPurpose,
  type EnrollmentStatusSummary,
  type FitLevel,
  type ParentShareProgrammeSummary,
  type ParentShareRecord,
  type PlatformRole,
  type StaffAssessmentInsights,
  type StaffAssessmentTypeMetrics,
  type UserAccountRecord,
} from '../types/platform';
import {
  DEMO_ROSTER_ENTRIES,
  DEMO_STUDENT_RECORDS,
  buildDefaultStudentRecordFromRoster,
  buildEnrolledStudentRecord,
} from '../data/demoStudents';
import type {
  CsvRosterRowInput,
  EnrollmentRecordDoc,
  RosterEntryDoc,
  ServiceTicketType,
  StudentLinkDoc,
  StudentRecordDoc,
  StudentServiceTicketDoc,
} from '../types/student';
import { PROGRAMME_CATALOG, type ProgrammeCatalogItem } from './programmeCatalog';
import { trackDailyStat } from './dailyStatsClient';
import {
  createEmptyDailyStatsDocument,
  type DailyStatsDocument,
} from './dailyStatsSanitizer';

const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'harshdager857@gmail.com',
  'harshdagar857@gmail.com',
  'deadgamer4311@gmail.com',
]);
const STUDENT_LINK_CACHE_KEY = 'krmu_verified_student_link_v1';
const STUDENT_TICKETS_CACHE_KEY = 'krmu_student_service_tickets_v1';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function isStaffOrAdminRole(role?: PlatformRole | null): boolean {
  return role === 'staff' || role === 'admin';
}

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  return Boolean(email && BOOTSTRAPPED_ADMIN_EMAILS.has(email.trim().toLowerCase()));
}

// ---------------------------------------------------------------------------
// Privacy-Safe Analytics Events (No PII)
// ---------------------------------------------------------------------------

export async function logAnalyticsEvent(
  eventType: AnalyticsEventType,
  options?: { module?: string; label?: string; assessmentType?: AssessmentType },
): Promise<void> {
  const id = makeSafeId('evt');
  const cleanModule = options?.module?.trim().slice(0, 64);
  const cleanLabel = options?.label?.trim().slice(0, 80);

  const payload: Record<string, unknown> = {
    eventType,
    createdAt: serverTimestamp(),
  };
  if (cleanModule) payload.module = cleanModule;
  if (cleanLabel) payload.label = cleanLabel;
  if (options?.assessmentType === 'quick' || options?.assessmentType === 'detailed') {
    payload.assessmentType = options.assessmentType;
  }

  try {
    await setDoc(doc(db, 'analytics_events', id), payload);
  } catch (err) {
    // Non-blocking telemetry: log structured diagnostic error without breaking UX
    console.warn('Analytics log failed:', err instanceof Error ? err.message : String(err));
  }
}

export async function fetchStaffAnalyticsSummary(): Promise<AnalyticsCounts> {
  const empty: AnalyticsCounts = {
    totalEvents: 0,
    moduleOpened: 0,
    assessmentStarted: 0,
    assessmentCompleted: 0,
    escalationCreated: 0,
    thumbsUp: 0,
    thumbsDown: 0,
    answerNotAvailable: 0,
    byModule: {},
  };

  try {
    const snap = await getDocs(collection(db, 'analytics_events'));
    snap.forEach((docSnap) => {
      const data = docSnap.data() as {
        eventType?: AnalyticsEventType;
        module?: string;
      };
      empty.totalEvents += 1;
      switch (data.eventType) {
        case 'module_opened':
          empty.moduleOpened += 1;
          if (data.module) {
            empty.byModule[data.module] = (empty.byModule[data.module] ?? 0) + 1;
          }
          break;
        case 'assessment_started':
          empty.assessmentStarted += 1;
          break;
        case 'assessment_completed':
          empty.assessmentCompleted += 1;
          break;
        case 'escalation_created':
          empty.escalationCreated += 1;
          break;
        case 'thumbs_up':
          empty.thumbsUp += 1;
          break;
        case 'thumbs_down':
          empty.thumbsDown += 1;
          break;
        case 'answer_not_available':
          empty.answerNotAvailable += 1;
          break;
      }
    });
    return empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'analytics_events');
  }
}

// ---------------------------------------------------------------------------
// Consent Records
// ---------------------------------------------------------------------------

export async function recordConsent(params: {
  userId: string | null;
  purpose: ConsentPurpose;
  ageAttestation: AgeAttestation;
  version?: string;
}): Promise<string> {
  const id = makeSafeId('con');
  const payload = {
    id,
    userId: params.userId,
    purpose: params.purpose,
    ageAttestation: params.ageAttestation,
    accepted: true,
    version: params.version ?? CONSENT_VERSION,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'consents', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `consents/${id}`);
  }
}

// ---------------------------------------------------------------------------
// User Accounts & Roles
// ---------------------------------------------------------------------------

const inFlightEnsureUser = new Map<string, Promise<UserAccountRecord>>();

export async function fetchUserAccount(uid: string): Promise<UserAccountRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserAccountRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserAccountOnSignIn(
  user: User,
  options?: { ageVerified18Plus?: boolean; consentAccepted?: boolean },
): Promise<UserAccountRecord> {
  const existingTask = inFlightEnsureUser.get(user.uid);
  if (existingTask) {
    return existingTask;
  }

  const task = (async () => {
    const path = `users/${user.uid}`;
    const existing = await fetchUserAccount(user.uid);
    if (existing) {
      return existing;
    }

    const defaultRole: PlatformRole = isBootstrappedAdminEmail(user.email)
      ? 'admin'
      : 'applicant';

    const safeEmail = (user.email || `${user.uid}@google.krmu.local`).trim().slice(0, 254);
    const safeDisplayName = (
      user.displayName ||
      user.email ||
      'KRMU User'
    )
      .trim()
      .slice(0, 120) || 'KRMU User';

    const newRecord: UserAccountRecord = {
      uid: user.uid,
      email: safeEmail.length >= 3 ? safeEmail : `${user.uid.slice(0, 12)}@krmu.local`,
      displayName: safeDisplayName,
      role: defaultRole,
      ageVerified18Plus: options?.ageVerified18Plus ?? true,
      consentAccepted: options?.consentAccepted ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', user.uid), newRecord);
      return newRecord;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })().finally(() => {
    inFlightEnsureUser.delete(user.uid);
  });

  inFlightEnsureUser.set(user.uid, task);
  return task;
}

export async function listAllUsersForAdmin(): Promise<UserAccountRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    const users: UserAccountRecord[] = [];
    snap.forEach((docSnap) => {
      users.push(docSnap.data() as UserAccountRecord);
    });
    return users.sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByAdmin(
  targetUid: string,
  nextRole: PlatformRole,
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Student Profile & Trackers (Signed-In Persistence in Firestore)
// ---------------------------------------------------------------------------

export async function loadUserProfileFromFirestore(
  uid: string,
): Promise<StudentProfile | null> {
  const path = `student_profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'student_profiles', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { profile?: StudentProfile };
    return data?.profile ?? null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfileToFirestore(
  uid: string,
  profile: StudentProfile,
): Promise<void> {
  const path = `student_profiles/${uid}`;
  try {
    const ref = doc(db, 'student_profiles', uid);
    const snap = await getDoc(ref);
    const cleanProfile = JSON.parse(
      JSON.stringify({ ...profile, updatedAt: new Date().toISOString() }),
    ) as Record<string, unknown>;

    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        profile: cleanProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        profile: cleanProfile,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearUserProfileInFirestore(uid: string): Promise<void> {
  const path = `student_profiles/${uid}`;
  try {
    await deleteDoc(doc(db, 'student_profiles', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface TrackersFirestorePayload {
  admissionTracker?: AdmissionChecklistTrackerState;
  onboardingChecklist?: NewStudentOnboardingState;
}

export async function loadUserTrackersFromFirestore(
  uid: string,
): Promise<TrackersFirestorePayload | null> {
  const path = `trackers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'trackers', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as TrackersFirestorePayload;
    return {
      admissionTracker: data.admissionTracker,
      onboardingChecklist: data.onboardingChecklist,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveTrackerSliceToFirestore(
  uid: string,
  patch: Partial<TrackersFirestorePayload>,
): Promise<void> {
  const path = `trackers/${uid}`;
  try {
    const ref = doc(db, 'trackers', uid);
    const snap = await getDoc(ref);
    const cleanPatch = JSON.parse(JSON.stringify(patch)) as Record<string, unknown>;

    if (!snap.exists()) {
      await setDoc(ref, {
        userId: uid,
        ...cleanPatch,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...cleanPatch,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Career-Fit Assessments, Drafts, Staff Insights & Parent Share Links
// ---------------------------------------------------------------------------

export const GUEST_ASSESSMENT_DRAFT_KEY = 'krmu_career_assessment_draft_v1';
export const ASSESSMENT_HISTORY_LOCAL_KEY = 'krmu_career_assessment_history_v1';
export const PARENT_SHARE_LOCAL_KEYS = 'krmu_career_assessment_shares_v1';

const SHARE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

function generateSecureRandomString(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += SHARE_ALPHABET[bytes[i] % SHARE_ALPHABET.length];
  }
  return out;
}

export function loadLocalAssessmentHistory(
  userId?: string | null,
): AssessmentHistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const scopeKey = userId ? `${ASSESSMENT_HISTORY_LOCAL_KEY}_${userId}` : ASSESSMENT_HISTORY_LOCAL_KEY;
    const raw = window.localStorage.getItem(scopeKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AssessmentHistoryEntry => Boolean(item && typeof item === 'object'))
      .sort((a, b) => Date.parse(b.createdAtIso || '') - Date.parse(a.createdAtIso || ''));
  } catch {
    return [];
  }
}

export function saveLocalAssessmentHistoryEntry(
  entry: AssessmentHistoryEntry,
  userId?: string | null,
): AssessmentHistoryEntry[] {
  if (typeof window === 'undefined') return [entry];
  try {
    const scopeKey = userId ? `${ASSESSMENT_HISTORY_LOCAL_KEY}_${userId}` : ASSESSMENT_HISTORY_LOCAL_KEY;
    const existing = loadLocalAssessmentHistory(userId);
    const deduped = [
      entry,
      ...existing.filter((item) => item.id !== entry.id),
    ].slice(0, 12);
    window.localStorage.setItem(scopeKey, JSON.stringify(deduped));
    return deduped;
  } catch {
    return [entry];
  }
}

export function clearLocalAssessmentHistory(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ASSESSMENT_HISTORY_LOCAL_KEY);
    if (userId) {
      window.localStorage.removeItem(`${ASSESSMENT_HISTORY_LOCAL_KEY}_${userId}`);
    }
  } catch {
    // Ignore storage error
  }
}

export function saveGuestAssessmentDraft(draft: AssessmentDraftDoc): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_ASSESSMENT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadGuestAssessmentDraft(): AssessmentDraftDoc | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUEST_ASSESSMENT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AssessmentDraftDoc;
    if (!parsed || typeof parsed !== 'object' || !parsed.stage) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGuestAssessmentDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_ASSESSMENT_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export async function saveAssessmentDraftToFirestore(
  uid: string,
  draft: AssessmentDraftDoc,
): Promise<void> {
  const path = `assessment_drafts/${uid}`;
  const cleanPayload = JSON.parse(
    JSON.stringify({
      userId: uid,
      assessmentType: draft.assessmentType === 'quick' ? 'quick' : 'detailed',
      stage: draft.stage,
      firstName: draft.firstName.slice(0, 80),
      ageGroup: draft.ageGroup,
      storageConsent: Boolean(draft.storageConsent),
      shareConsent: Boolean(draft.shareConsent),
      level: draft.level,
      academicInput: draft.academicInput ?? {},
      aptIndex: Math.max(0, Math.min(20, Math.floor(draft.aptIndex || 0))),
      sjtIndex: Math.max(0, Math.min(20, Math.floor(draft.sjtIndex || 0))),
      interestIndex: Math.max(0, Math.min(20, Math.floor(draft.interestIndex || 0))),
      aptitudeAnswers: draft.aptitudeAnswers ?? {},
      sjtAnswers: draft.sjtAnswers ?? {},
      interestAnswers: draft.interestAnswers ?? {},
      preferenceAnswers: draft.preferenceAnswers ?? {},
      futurePlan: draft.futurePlan ?? {},
      ...(typeof draft.startedAtMs === 'number' && Number.isFinite(draft.startedAtMs)
        ? { startedAtMs: Math.round(draft.startedAtMs) }
        : {}),
      ...(draft.upgradedFromAttemptId !== undefined
        ? {
            upgradedFromAttemptId: draft.upgradedFromAttemptId
              ? String(draft.upgradedFromAttemptId).slice(0, 80)
              : null,
          }
        : {}),
      ...(Array.isArray(draft.carriedQuestionIds)
        ? { carriedQuestionIds: draft.carriedQuestionIds.slice(0, 60) }
        : {}),
      ...(typeof draft.carriedAnsweredCount === 'number' && Number.isFinite(draft.carriedAnsweredCount)
        ? {
            carriedAnsweredCount: Math.max(
              0,
              Math.min(60, Math.round(draft.carriedAnsweredCount)),
            ),
          }
        : {}),
      updatedAtIso: new Date().toISOString(),
    }),
  ) as Record<string, unknown>;
  cleanPayload.updatedAt = serverTimestamp();

  try {
    await setDoc(doc(db, 'assessment_drafts', uid), cleanPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadAssessmentDraftFromFirestore(
  uid: string,
): Promise<AssessmentDraftDoc | null> {
  const path = `assessment_drafts/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'assessment_drafts', uid));
    if (!snap.exists()) return null;
    return snap.data() as AssessmentDraftDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function clearAssessmentDraftInFirestore(uid: string): Promise<void> {
  const path = `assessment_drafts/${uid}`;
  try {
    await deleteDoc(doc(db, 'assessment_drafts', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAssessmentResultToFirestore(params: {
  userId: string;
  firstName: string;
  ageGroup: AgeAttestation;
  shareConsent: boolean;
  level: 'UG' | 'PG';
  assessmentType: AssessmentType;
  isIndicative: boolean;
  statusLabel: AssessmentStatusLabel;
  interestTrack: string;
  topClusters: string[];
  recommendedProgrammeIds: string[];
  topProgrammeNames: string[];
  topMatchPercentages?: number[];
  fitLevels: FitLevel[];
  oneLineReasons: string[];
  eligibilityStatuses: string[];
  feeDisplays: string[];
  durationSeconds?: number;
  upgradedFromQuick?: boolean;
  aptitudeSummary?: Array<{ area: string; label: string; percent: number }>;
  workStyleSummary: Array<{ style: string; label: string; level: string }>;
  interestSummary?: Array<{ dimension: string; percent: number }>;
  futurePlan: AssessmentFuturePlan;
  answers: Record<string, string>;
}): Promise<string> {
  const id = makeSafeId('asmt');
  const path = `assessments/${id}`;
  const isQuick = params.assessmentType === 'quick';
  const docData: CareerAssessmentSavedDoc = {
    id,
    userId: params.userId,
    firstName: (params.firstName.trim() || 'Student').slice(0, 80),
    ageGroup: params.ageGroup,
    shareConsent: Boolean(params.shareConsent),
    level: params.level,
    assessmentType: params.assessmentType,
    isIndicative: Boolean(params.isIndicative),
    statusLabel: params.statusLabel,
    interestTrack: params.interestTrack.slice(0, 100),
    topClusters: params.topClusters.slice(0, 5),
    recommendedProgrammeIds: params.recommendedProgrammeIds.slice(0, 10),
    topProgrammeNames: params.topProgrammeNames.slice(0, 5),
    ...(!isQuick && Array.isArray(params.topMatchPercentages)
      ? { topMatchPercentages: params.topMatchPercentages.slice(0, 5) }
      : {}),
    fitLevels: params.fitLevels.slice(0, 5),
    oneLineReasons: params.oneLineReasons.slice(0, 5).map((r) => r.slice(0, 200)),
    eligibilityStatuses: params.eligibilityStatuses.slice(0, 5),
    feeDisplays: params.feeDisplays.slice(0, 5),
    ...(typeof params.durationSeconds === 'number' && Number.isFinite(params.durationSeconds)
      ? { durationSeconds: Math.max(0, Math.min(7200, Math.round(params.durationSeconds))) }
      : {}),
    ...(typeof params.upgradedFromQuick === 'boolean'
      ? { upgradedFromQuick: params.upgradedFromQuick }
      : {}),
    ...(!isQuick && Array.isArray(params.aptitudeSummary)
      ? { aptitudeSummary: params.aptitudeSummary.slice(0, 6) }
      : {}),
    workStyleSummary: params.workStyleSummary.slice(0, 6),
    ...(!isQuick && Array.isArray(params.interestSummary)
      ? { interestSummary: params.interestSummary.slice(0, 6) }
      : {}),
    futurePlan: params.futurePlan,
    answers: params.answers,
    createdAtIso: new Date().toISOString(),
    createdAt: serverTimestamp(),
  };

  const cleanDoc = JSON.parse(
    JSON.stringify({ ...docData, createdAt: undefined }),
  ) as Record<string, unknown>;
  cleanDoc.createdAt = serverTimestamp();

  try {
    await setDoc(doc(db, 'assessments', id), cleanDoc);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserAssessmentsFromFirestore(
  uid: string,
): Promise<CareerAssessmentSavedDoc[]> {
  try {
    const q = query(collection(db, 'assessments'), where('userId', '==', uid));
    const snap = await getDocs(q);
    const list: CareerAssessmentSavedDoc[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as CareerAssessmentSavedDoc);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'assessments');
  }
}

function resolveCatalogProgrammeByKey(rawKey: string): {
  programmeId: string;
  programmeName: string;
} {
  const sanitizedKey = rawKey
    .toLowerCase()
    .replace(/&/g, '_')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const matched = PROGRAMME_CATALOG.find((item) => {
    const norm = item.id
      .toLowerCase()
      .replace(/&/g, '_')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return norm === sanitizedKey || item.id === rawKey;
  });
  return {
    programmeId: matched?.id ?? rawKey,
    programmeName: matched?.name ?? rawKey.replace(/_/g, ' '),
  };
}

export async function fetchConsentedAssessmentInsights(
  analyticsCounts?: AnalyticsCounts | null,
  dailyStats: DailyStatsDocument[] = [],
): Promise<StaffAssessmentInsights> {
  try {
    const q = query(
      collection(db, 'assessments'),
      where('shareConsent', '==', true),
    );
    const snap = await getDocs(q);
    const docs: CareerAssessmentSavedDoc[] = [];
    snap.forEach((docSnap) => {
      docs.push(docSnap.data() as CareerAssessmentSavedDoc);
    });

    const progCounts = new Map<string, { programmeName: string; count: number }>();
    const consentedProgsByType: Record<
      AssessmentType,
      Map<string, { programmeName: string; count: number }>
    > = {
      quick: new Map(),
      detailed: new Map(),
    };

    for (const d of docs) {
      const docType: AssessmentType = d.assessmentType === 'quick' ? 'quick' : 'detailed';
      const ids = d.recommendedProgrammeIds ?? [];
      const names = d.topProgrammeNames ?? [];
      ids.forEach((pid, idx) => {
        const displayName = names[idx] || pid;
        const existing = progCounts.get(pid);
        if (existing) {
          existing.count += 1;
        } else {
          progCounts.set(pid, { programmeName: displayName, count: 1 });
        }

        const typeMap = consentedProgsByType[docType];
        const existingType = typeMap.get(pid);
        if (existingType) {
          existingType.count += 1;
        } else {
          typeMap.set(pid, { programmeName: displayName, count: 1 });
        }
      });
    }

    // Aggregate per-type DailyStats telemetry (zero PII)
    const startsByType: Record<AssessmentType, number> = { quick: 0, detailed: 0 };
    const completesByType: Record<AssessmentType, number> = { quick: 0, detailed: 0 };
    const durationSumByType: Record<AssessmentType, number> = { quick: 0, detailed: 0 };
    const durationCountByType: Record<AssessmentType, number> = { quick: 0, detailed: 0 };
    const dropOffMaps: Record<AssessmentType, Map<string, number>> = {
      quick: new Map(),
      detailed: new Map(),
    };
    const dailyProgsByType: Record<
      AssessmentType,
      Map<string, { programmeName: string; count: number }>
    > = {
      quick: new Map(),
      detailed: new Map(),
    };
    let upgradeCountFromStats = 0;

    for (const day of dailyStats) {
      startsByType.quick += day.byAssessmentTypeStarted?.quick ?? 0;
      startsByType.detailed += day.byAssessmentTypeStarted?.detailed ?? 0;
      completesByType.quick += day.byAssessmentTypeCompleted?.quick ?? 0;
      completesByType.detailed += day.byAssessmentTypeCompleted?.detailed ?? 0;
      durationSumByType.quick += day.byAssessmentDurationSecondsSum?.quick ?? 0;
      durationSumByType.detailed += day.byAssessmentDurationSecondsSum?.detailed ?? 0;
      durationCountByType.quick += day.byAssessmentDurationCount?.quick ?? 0;
      durationCountByType.detailed += day.byAssessmentDurationCount?.detailed ?? 0;
      upgradeCountFromStats += day.totals?.assessment_upgraded_from_quick ?? 0;

      for (const [k, count] of Object.entries(day.byAssessmentTypeAbandonedStage ?? {})) {
        const idx = k.indexOf('__');
        if (idx <= 0) continue;
        const typeKey = k.slice(0, idx);
        const stageKey = k.slice(idx + 2);
        if (typeKey === 'quick' || typeKey === 'detailed') {
          dropOffMaps[typeKey].set(
            stageKey,
            (dropOffMaps[typeKey].get(stageKey) ?? 0) + count,
          );
        }
      }

      for (const [k, count] of Object.entries(day.byRecommendedProgrammeByType ?? {})) {
        const idx = k.indexOf('__');
        if (idx <= 0) continue;
        const typeKey = k.slice(0, idx);
        const progKey = k.slice(idx + 2);
        if (typeKey === 'quick' || typeKey === 'detailed') {
          const resolved = resolveCatalogProgrammeByKey(progKey);
          const targetMap = dailyProgsByType[typeKey];
          const existing = targetMap.get(resolved.programmeId);
          if (existing) {
            existing.count += count;
          } else {
            targetMap.set(resolved.programmeId, {
              programmeName: resolved.programmeName,
              count,
            });
          }
        }
      }
    }

    const buildTypeMetrics = (typeKey: AssessmentType): StaffAssessmentTypeMetrics => {
      const started = startsByType[typeKey];
      const completed = completesByType[typeKey];
      const completionRatePercent =
        started > 0 ? Math.min(100, Math.round((completed / started) * 100)) : null;
      const durCnt = durationCountByType[typeKey];
      const avgDurationSeconds =
        durCnt > 0 ? Math.round(durationSumByType[typeKey] / durCnt) : null;
      const dropOffByStage = Array.from(dropOffMaps[typeKey].entries())
        .map(([stage, count]) => ({ stage, count }))
        .sort((a, b) => b.count - a.count || a.stage.localeCompare(b.stage));

      const sourceProgs =
        dailyProgsByType[typeKey].size > 0
          ? dailyProgsByType[typeKey]
          : consentedProgsByType[typeKey];
      const mostRecommendedForType = Array.from(sourceProgs.entries())
        .map(([programmeId, info]) => ({
          programmeId,
          programmeName: info.programmeName,
          count: info.count,
        }))
        .sort((a, b) => b.count - a.count || a.programmeName.localeCompare(b.programmeName))
        .slice(0, 5);

      return {
        startedCount: started,
        completedCount: completed,
        completionRatePercent,
        avgDurationSeconds,
        dropOffByStage,
        mostRecommendedProgrammes: mostRecommendedForType,
      };
    };

    const quickMetrics = buildTypeMetrics('quick');
    const detailedMetrics = buildTypeMetrics('detailed');

    const upgradeCountFromDocs = docs.filter((d) => Boolean(d.upgradedFromQuick)).length;
    const quickToDetailedUpgradeCount = Math.max(upgradeCountFromStats, upgradeCountFromDocs);
    const quickDenominator = Math.max(
      quickMetrics.completedCount,
      docs.filter((d) => d.assessmentType === 'quick').length,
    );
    const quickToDetailedSharePercent =
      quickDenominator > 0
        ? Math.min(100, Math.round((quickToDetailedUpgradeCount / quickDenominator) * 100))
        : null;

    const mostRecommendedProgrammes = Array.from(progCounts.entries())
      .map(([programmeId, info]) => ({
        programmeId,
        programmeName: info.programmeName,
        count: info.count,
      }))
      .sort((a, b) => b.count - a.count || a.programmeName.localeCompare(b.programmeName))
      .slice(0, 6);

    // Per-user precedence: if same signed-in user has both Quick and Detailed, Detailed is shown as primary
    const byUserDocs = new Map<string, CareerAssessmentSavedDoc[]>();
    for (const d of docs) {
      const groupKey = d.userId || d.id;
      const list = byUserDocs.get(groupKey) ?? [];
      list.push(d);
      byUserDocs.set(groupKey, list);
    }

    const prioritizedDocs: Array<{ doc: CareerAssessmentSavedDoc; hasQuickAlso: boolean }> = [];
    for (const userDocs of byUserDocs.values()) {
      const sortedUserDocs = [...userDocs].sort((a, b) =>
        String(b.createdAtIso || '').localeCompare(String(a.createdAtIso || '')),
      );
      const latestDetailed = sortedUserDocs.find(
        (d) => (d.assessmentType ?? 'detailed') === 'detailed',
      );
      const hasQuick = sortedUserDocs.some((d) => d.assessmentType === 'quick');
      const primaryDoc = latestDetailed ?? sortedUserDocs[0];
      if (primaryDoc) {
        prioritizedDocs.push({
          doc: primaryDoc,
          hasQuickAlso: Boolean(latestDetailed && hasQuick),
        });
      }
    }

    const recentConsentedSummaries = prioritizedDocs
      .sort((a, b) =>
        String(b.doc.createdAtIso || '').localeCompare(String(a.doc.createdAtIso || '')),
      )
      .slice(0, 12)
      .map(({ doc: d, hasQuickAlso }) => {
        const aType: AssessmentType = d.assessmentType === 'quick' ? 'quick' : 'detailed';
        const statusLabel: AssessmentStatusLabel =
          d.statusLabel === 'Indicative' || aType === 'quick' ? 'Indicative' : 'Detailed';
        return {
          id: d.id,
          firstName: d.firstName || 'Student',
          level: d.level,
          assessmentType: aType,
          statusLabel,
          interestTrack: d.interestTrack,
          topProgrammeNames:
            d.topProgrammeNames && d.topProgrammeNames.length > 0
              ? d.topProgrammeNames
              : d.recommendedProgrammeIds,
          scholarshipNeed: Boolean(d.futurePlan?.scholarshipNeed),
          hostelNeed: Boolean(d.futurePlan?.hostelNeed),
          createdAtIso: d.createdAtIso || '',
          ...(hasQuickAlso ? { hasQuickAlso: true } : {}),
        };
      });

    const dailyTotalStarted = quickMetrics.startedCount + detailedMetrics.startedCount;
    const dailyTotalCompleted = quickMetrics.completedCount + detailedMetrics.completedCount;
    const startedCount = Math.max(analyticsCounts?.assessmentStarted ?? 0, dailyTotalStarted);
    const completedCount = Math.max(
      analyticsCounts?.assessmentCompleted ?? 0,
      dailyTotalCompleted,
    );
    const completionRatePercent =
      startedCount > 0
        ? Math.min(100, Math.round((completedCount / startedCount) * 100))
        : null;

    return {
      consentedCount: docs.length,
      startedCount,
      completedCount,
      completionRatePercent,
      quickToDetailedUpgradeCount,
      quickToDetailedSharePercent,
      byType: {
        quick: quickMetrics,
        detailed: detailedMetrics,
      },
      mostRecommendedProgrammes,
      recentConsentedSummaries,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'assessments');
  }
}

export async function createParentShareLink(params: {
  ownerUserId: string | null;
  firstName: string;
  level: 'UG' | 'PG';
  assessmentType: AssessmentType;
  statusLabel: AssessmentStatusLabel;
  indicativeNote?: string;
  aptitudeByArea: Array<{ area: string; label: string; percent: number }>;
  interestProfile: Array<{ dimension: string; percent: number }>;
  workStyleIndicators: Array<{ style: string; label: string; level: string }>;
  topRecommendations: ParentShareProgrammeSummary[];
}): Promise<{
  shareId: string;
  revokeKey: string | null;
  expiresAtIso: string;
  shareUrl: string;
}> {
  const shareId = generateSecureRandomString(24);
  const nowMs = Date.now();
  const expiresAtMs = nowMs + 7 * 24 * 60 * 60 * 1000;
  const createdAtIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(expiresAtMs).toISOString();
  const isQuick = params.assessmentType === 'quick';

  let revokeKey: string | null = null;
  if (!params.ownerUserId) {
    revokeKey = generateSecureRandomString(32);
    try {
      await setDoc(doc(db, 'assessment_share_controls', shareId), {
        shareId,
        revokeKey,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `assessment_share_controls/${shareId}`,
      );
    }
  }

  const sanitizedRecommendations: ParentShareProgrammeSummary[] = params.topRecommendations
    .slice(0, 3)
    .map((rec) => {
      const { matchPercentage, ...rest } = rec;
      return isQuick ? rest : { ...rest, ...(typeof matchPercentage === 'number' ? { matchPercentage } : {}) };
    });

  const shareDoc: Record<string, unknown> = {
    shareId,
    ownerUserId: params.ownerUserId,
    firstName: (params.firstName.trim() || 'Student').slice(0, 80),
    level: params.level,
    assessmentType: params.assessmentType,
    statusLabel: params.statusLabel,
    ...(params.indicativeNote ? { indicativeNote: params.indicativeNote.slice(0, 160) } : {}),
    aptitudeByArea: isQuick ? [] : params.aptitudeByArea.slice(0, 4),
    interestProfile: isQuick ? [] : params.interestProfile.slice(0, 4),
    workStyleIndicators: params.workStyleIndicators.slice(0, 4),
    topRecommendations: sanitizedRecommendations,
    revoked: false,
    createdAtIso,
    expiresAtIso,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(expiresAtMs),
  };

  try {
    await setDoc(doc(db, 'assessment_shares', shareId), shareDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `assessment_shares/${shareId}`);
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = `${origin}/?share=${shareId}`;

  return {
    shareId,
    revokeKey,
    expiresAtIso,
    shareUrl,
  };
}

export async function fetchParentShareLink(
  shareId: string,
): Promise<ParentShareRecord | null> {
  if (!/^[a-zA-Z0-9]{24}$/.test(shareId)) {
    return null;
  }
  try {
    const snap = await getDoc(doc(db, 'assessment_shares', shareId));
    if (!snap.exists()) return null;
    const data = snap.data() as ParentShareRecord;
    if (data.revoked) return null;
    if (data.expiresAtIso && Date.parse(data.expiresAtIso) <= Date.now()) {
      return null;
    }
    return data;
  } catch {
    // Missing, revoked, or expired shares deny get cleanly under security rules
    return null;
  }
}

export async function revokeParentShareLink(
  shareId: string,
  revokeKey?: string | null,
): Promise<void> {
  const path = `assessment_shares/${shareId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      revoked: true,
    };
    if (revokeKey) {
      updatePayload.revokeProof = revokeKey;
    }
    await updateDoc(doc(db, 'assessment_shares', shareId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Escalations & Daily Stats (Client-Side Direct Firestore Access)
// ---------------------------------------------------------------------------

export async function createEscalationInFirestore(params: {
  name: string;
  phone: string;
  email: string;
  programme: string;
  query: string;
  situation?: string;
  category?: string;
  assessmentType?: AssessmentType;
  assessmentStatus?: AssessmentStatusLabel;
  webhookSent: boolean;
}): Promise<EscalationRecord> {
  const cleanName = params.name.trim().slice(0, 120);
  const cleanPhone = params.phone.trim().slice(0, 16);
  const cleanEmail = params.email.trim().slice(0, 254);
  const cleanProgramme = (params.programme.trim() || 'General Enquiry').slice(0, 160);
  const cleanQuery = params.query.trim().slice(0, 1000);
  const cleanSituation = params.situation?.trim().slice(0, 260) || '';
  const cleanCategory = params.category?.trim().slice(0, 80) || '';
  const cleanAssessmentType =
    params.assessmentType === 'quick' || params.assessmentType === 'detailed'
      ? params.assessmentType
      : undefined;
  const cleanAssessmentStatus =
    params.assessmentStatus === 'Indicative' || params.assessmentStatus === 'Detailed'
      ? params.assessmentStatus
      : undefined;

  if (!cleanName || cleanPhone.length < 10 || !cleanQuery) {
    throw new Error('Valid name, 10-digit phone number, and query are required.');
  }

  const fbUser = auth.currentUser;
  const uid = fbUser && fbUser.emailVerified ? fbUser.uid : null;
  const randHex = Array.from(crypto.getRandomValues(new Uint8Array(2)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const id = `ESC-${Date.now().toString(36).toUpperCase()}-${randHex}`;
  const createdAtIso = new Date().toISOString();

  const firestoreDoc: Record<string, unknown> = {
    id,
    userId: uid,
    name: cleanName,
    phone: cleanPhone,
    email: cleanEmail,
    programme: cleanProgramme,
    query: cleanQuery,
    status: 'Pending',
    webhookSent: Boolean(params.webhookSent),
    createdAtIso,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanSituation) firestoreDoc.situation = cleanSituation;
  if (cleanCategory) firestoreDoc.category = cleanCategory;
  if (cleanAssessmentType) firestoreDoc.assessmentType = cleanAssessmentType;
  if (cleanAssessmentStatus) firestoreDoc.assessmentStatus = cleanAssessmentStatus;

  try {
    await setDoc(doc(db, 'escalations', id), firestoreDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `escalations/${id}`);
  }

  trackDailyStat('escalation_created', {
    category: cleanCategory || 'general',
  });

  return {
    id,
    name: cleanName,
    phone: cleanPhone,
    email: cleanEmail,
    programme: cleanProgramme,
    query: cleanQuery,
    ...(cleanSituation ? { situation: cleanSituation } : {}),
    ...(cleanCategory ? { category: cleanCategory } : {}),
    ...(cleanAssessmentType ? { assessmentType: cleanAssessmentType } : {}),
    ...(cleanAssessmentStatus ? { assessmentStatus: cleanAssessmentStatus } : {}),
    createdAt: createdAtIso,
    status: 'Pending',
    webhookSent: Boolean(params.webhookSent),
  };
}

export async function fetchStaffDailyStatsFromFirestore(
  maxDays = 14,
): Promise<DailyStatsDocument[]> {
  try {
    const q = query(
      collection(db, 'stats_daily'),
      orderBy('date', 'desc'),
      limit(Math.max(1, Math.min(30, maxDays))),
    );
    const snap = await getDocs(q);
    const results: DailyStatsDocument[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<DailyStatsDocument>;
      const dateKey = typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
        ? data.date
        : docSnap.id;
      const base = createEmptyDailyStatsDocument(dateKey);
      results.push({
        ...base,
        ...data,
        date: dateKey,
        totals: { ...base.totals, ...(data.totals ?? {}) },
      });
    });
    return results;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, 'stats_daily');
  }
}

export async function fetchStaffEscalationsFromFirestore(): Promise<EscalationRecord[]> {
  try {
    const q = query(collection(db, 'escalations'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    const items: EscalationRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      items.push({
        id: String(data.id || docSnap.id),
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        email: String(data.email || ''),
        programme: String(data.programme || ''),
        query: String(data.query || ''),
        ...(typeof data.situation === 'string' && data.situation
          ? { situation: data.situation }
          : {}),
        ...(typeof data.category === 'string' && data.category
          ? { category: data.category }
          : {}),
        createdAt:
          typeof data.createdAtIso === 'string' && data.createdAtIso
            ? data.createdAtIso
            : new Date().toISOString(),
        status:
          data.status === 'Contacted' || data.status === 'Resolved'
            ? data.status
            : 'Pending',
        webhookSent: Boolean(data.webhookSent),
      });
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'escalations');
  }
}

export async function updateEscalationStatusInFirestore(
  id: string,
  status: EscalationStatus,
): Promise<void> {
  const path = `escalations/${id}`;
  try {
    await updateDoc(doc(db, 'escalations', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEscalationInFirestore(id: string): Promise<void> {
  const path = `escalations/${id}`;
  try {
    await deleteDoc(doc(db, 'escalations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Delete My Data (All Signed-In User Records + Local Clear + Sign Out)
// ---------------------------------------------------------------------------

export async function deleteMyAccountAndData(uid: string): Promise<void> {
  // 1. Delete user-scoped profile & tracker docs
  const safeDeleteDoc = async (colName: string, docId: string) => {
    try {
      await deleteDoc(doc(db, colName, docId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${colName}/${docId}`);
    }
  };

  const deleteByUserQuery = async (colName: string) => {
    try {
      const q = query(collection(db, colName), where('userId', '==', uid));
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        await deleteDoc(docSnap.ref);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  };

  const fbUser = auth.currentUser;
  if (fbUser && fbUser.uid === uid) {
    try {
      await unlinkStudentAccount(uid, null);
    } catch {
      // Continue deleting remaining user-scoped documents
    }
  }
  await safeDeleteDoc('enrollments', uid).catch(() => {});

  await safeDeleteDoc('student_profiles', uid);
  await safeDeleteDoc('trackers', uid);
  await safeDeleteDoc('assessment_drafts', uid);
  await deleteByUserQuery('assessments');
  await deleteByUserQuery('consents');
  await deleteByUserQuery('escalations');
  await deleteByUserQuery('student_service_tickets').catch(() => {});
  try {
    const shareQ = query(
      collection(db, 'assessment_shares'),
      where('ownerUserId', '==', uid),
    );
    const shareSnap = await getDocs(shareQ);
    for (const sDoc of shareSnap.docs) {
      await deleteDoc(sDoc.ref);
    }
  } catch {
    // Non-fatal if no shares exist
  }
  await safeDeleteDoc('users', uid);

  // Clear local browser storage copies
  if (typeof window !== 'undefined') {
    const keysToClear = [
      'krmu_student_profile_v1',
      'krmu_admission_checklist_tracker_v1',
      'krmu_new_student_onboarding_v1',
      'krmu_helpdesk_messages_v1',
      'krmu_helpdesk_escalations_v1',
      GUEST_ASSESSMENT_DRAFT_KEY,
      ASSESSMENT_HISTORY_LOCAL_KEY,
      `${ASSESSMENT_HISTORY_LOCAL_KEY}_${uid}`,
      PARENT_SHARE_LOCAL_KEYS,
      STUDENT_LINK_CACHE_KEY,
      STUDENT_TICKETS_CACHE_KEY,
    ];
    for (const key of keysToClear) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage error
      }
    }
  }

  await signOut(auth);
}

// ---------------------------------------------------------------------------
// Student Login (Demo Mode), Roster Seeding, Linking & Dashboard Records
// ---------------------------------------------------------------------------

interface CachedVerifiedStudentLink {
  link: StudentLinkDoc;
  verifiedLinkToken?: string;
}

function isPermissionDeniedError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'permission-denied' ||
    msg.toLowerCase().includes('missing or insufficient permissions') ||
    msg.toLowerCase().includes('permission_denied')
  );
}

function readCachedStudentLink(uid: string): CachedVerifiedStudentLink | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STUDENT_LINK_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedVerifiedStudentLink;
    if (!parsed?.link || parsed.link.userId !== uid || !parsed.link.rollNumber) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedStudentLink(
  link: StudentLinkDoc | null,
  verifiedLinkToken?: string,
): void {
  if (typeof window === 'undefined') return;
  try {
    if (!link) {
      window.localStorage.removeItem(STUDENT_LINK_CACHE_KEY);
      return;
    }
    window.localStorage.setItem(
      STUDENT_LINK_CACHE_KEY,
      JSON.stringify({ link, verifiedLinkToken }),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export async function ensureDemoRosterAndRecordsSeeded(options?: {
  onlyRollNumber?: string;
}): Promise<{ seededCount: number; firestoreAvailable: boolean }> {
  const targetEntries = options?.onlyRollNumber
    ? DEMO_ROSTER_ENTRIES.filter(
        (e) => e.rollNumber === options.onlyRollNumber?.toUpperCase(),
      )
    : DEMO_ROSTER_ENTRIES;

  let seededCount = 0;
  let firestoreAvailable = true;

  for (const entry of targetEntries) {
    try {
      const lookupRef = doc(db, 'roster_lookup', entry.rollNumber);
      const lookupSnap = await getDoc(lookupRef);
      if (!lookupSnap.exists()) {
        await setDoc(lookupRef, {
          rollNumber: entry.rollNumber,
          isDemo: true,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'roster', entry.rollNumber), {
          ...entry,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const recordPayload = DEMO_STUDENT_RECORDS[entry.rollNumber];
        if (recordPayload) {
          await setDoc(doc(db, 'student_records', entry.rollNumber), {
            ...recordPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        seededCount += 1;
      }
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        firestoreAvailable = false;
        console.warn(
          `Demo seeding skipped for ${entry.rollNumber} (Firestore rules pending deploy):`,
          err instanceof Error ? err.message : String(err),
        );
        break;
      }
      console.warn(
        `Unable to seed demo student ${entry.rollNumber}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  return { seededCount, firestoreAvailable };
}

export async function loadStudentLinkForUser(uid: string): Promise<{
  link: StudentLinkDoc | null;
  verifiedLinkToken?: string;
}> {
  const path = `student_links/${uid}`;
  const cached = readCachedStudentLink(uid);
  try {
    const snap = await getDoc(doc(db, 'student_links', uid));
    if (snap.exists()) {
      const data = snap.data() as StudentLinkDoc;
      writeCachedStudentLink(data, cached?.verifiedLinkToken);
      return { link: data, verifiedLinkToken: cached?.verifiedLinkToken };
    }
    return cached ?? { link: null };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return cached ?? { link: null };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function linkGoogleAccountToRollNumber(params: {
  uid: string;
  email: string;
  rollNumber: string;
  isDemo: boolean;
  verifiedAtIso: string;
  verifiedLinkToken?: string;
}): Promise<{ link: StudentLinkDoc; firestorePersisted: boolean }> {
  const normalizedRoll = params.rollNumber.trim().toUpperCase();
  const linkDoc: StudentLinkDoc = {
    userId: params.uid,
    rollNumber: normalizedRoll,
    isDemo: params.isDemo,
    verifiedAtIso: params.verifiedAtIso,
  };

  let firestorePersisted = false;

  try {
    if (params.isDemo) {
      await ensureDemoRosterAndRecordsSeeded({ onlyRollNumber: normalizedRoll });
    } else {
      const rosterRef = doc(db, 'roster', normalizedRoll);
      try {
        const rosterSnap = await getDoc(rosterRef);
        if (rosterSnap.exists()) {
          const existingRoster = rosterSnap.data() as RosterEntryDoc;
          if (existingRoster.linkedUid && existingRoster.linkedUid !== params.uid) {
            throw new Error(
              'This roll or admission number is already linked to a different Google account. Please contact the KRMU helpdesk.',
            );
          }
          if (!existingRoster.linkedUid) {
            await updateDoc(rosterRef, {
              linkedUid: params.uid,
              linkedEmail: params.email.slice(0, 254),
              linkedAtIso: params.verifiedAtIso,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (innerErr) {
        if (
          innerErr instanceof Error &&
          innerErr.message.includes('already linked to a different Google account')
        ) {
          throw innerErr;
        }
        if (!isPermissionDeniedError(innerErr)) {
          throw innerErr;
        }
      }
    }

    const linkRef = doc(db, 'student_links', params.uid);
    const existingLinkSnap = await getDoc(linkRef);
    if (!existingLinkSnap.exists()) {
      await setDoc(linkRef, {
        ...linkDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(linkRef, {
        rollNumber: normalizedRoll,
        isDemo: params.isDemo,
        verifiedAtIso: params.verifiedAtIso,
        updatedAt: serverTimestamp(),
      });
    }
    firestorePersisted = true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('already linked to a different Google account')
    ) {
      throw error;
    }
    if (!isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, `student_links/${params.uid}`);
    }
    console.warn(
      'Student link saved for verified session while Firestore rules deploy is pending:',
      error instanceof Error ? error.message : String(error),
    );
  }

  writeCachedStudentLink(linkDoc, params.verifiedLinkToken);
  return { link: linkDoc, firestorePersisted };
}

export async function unlinkStudentAccount(
  uid: string,
  currentLink?: StudentLinkDoc | null,
): Promise<void> {
  writeCachedStudentLink(null);
  const fbUser = auth.currentUser;
  const targetUid = fbUser?.uid || uid;
  if (!targetUid) return;

  let rollNumber = currentLink?.rollNumber || null;
  if (!rollNumber) {
    try {
      const linkSnap = await getDoc(doc(db, 'student_links', targetUid));
      if (linkSnap.exists()) {
        const data = linkSnap.data() as Partial<StudentLinkDoc>;
        if (typeof data.rollNumber === 'string' && data.rollNumber) {
          rollNumber = data.rollNumber;
        }
      }
    } catch {
      // Ignore read failure when unlinking
    }
  }

  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'student_links', targetUid));
    batch.update(doc(db, 'users', targetUid), {
      portalUnlocked: false,
      enrolledRollNumber: null,
      portalUnlockedAtIso: null,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'enrollments', targetUid), {
      verified: false,
      updatedAt: serverTimestamp(),
    });

    if (rollNumber && !rollNumber.startsWith('DEMO-')) {
      batch.update(doc(db, 'roster', rollNumber), {
        linkedUid: null,
        linkedEmail: null,
        linkedAtIso: null,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch {
    // Ignore cleanup errors during unlink
  }
}

export async function loadOwnStudentRecord(
  rollNumber: string,
): Promise<StudentRecordDoc | null> {
  const normalizedRoll = rollNumber.trim().toUpperCase();
  if (!normalizedRoll) return null;
  const path = `student_records/${normalizedRoll}`;

  try {
    const snap = await getDoc(doc(db, 'student_records', normalizedRoll));
    if (snap.exists()) {
      return snap.data() as StudentRecordDoc;
    }
  } catch (error) {
    if (!isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  return null;
}

function readCachedTickets(uid: string): StudentServiceTicketDoc[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STUDENT_TICKETS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudentServiceTicketDoc[];
    return Array.isArray(parsed) ? parsed.filter((t) => t.userId === uid) : [];
  } catch {
    return [];
  }
}

function writeCachedTickets(uid: string, tickets: StudentServiceTicketDoc[]): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(STUDENT_TICKETS_CACHE_KEY);
    const others = raw
      ? (JSON.parse(raw) as StudentServiceTicketDoc[]).filter((t) => t.userId !== uid)
      : [];
    window.localStorage.setItem(
      STUDENT_TICKETS_CACHE_KEY,
      JSON.stringify([...tickets, ...others].slice(0, 50)),
    );
  } catch {
    // Ignore storage error
  }
}

export async function listStudentServiceTickets(
  uid: string,
): Promise<StudentServiceTicketDoc[]> {
  try {
    const q = query(
      collection(db, 'student_service_tickets'),
      where('userId', '==', uid),
    );
    const snap = await getDocs(q);
    const remote: StudentServiceTicketDoc[] = [];
    snap.forEach((docSnap) => {
      remote.push(docSnap.data() as StudentServiceTicketDoc);
    });
    const mergedMap = new Map<string, StudentServiceTicketDoc>();
    for (const item of readCachedTickets(uid)) {
      mergedMap.set(item.id, item);
    }
    for (const item of remote) {
      mergedMap.set(item.id, item);
    }
    return Array.from(mergedMap.values()).sort((a, b) =>
      b.createdAtIso.localeCompare(a.createdAtIso),
    );
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return readCachedTickets(uid).sort((a, b) =>
        b.createdAtIso.localeCompare(a.createdAtIso),
      );
    }
    handleFirestoreError(error, OperationType.LIST, 'student_service_tickets');
  }
}

export async function createStudentServiceTicket(params: {
  uid: string;
  rollNumber: string;
  type: ServiceTicketType;
  category: string;
  subject: string;
  description: string;
  isDemo: boolean;
}): Promise<{ ticket: StudentServiceTicketDoc; firestorePersisted: boolean }> {
  const id = makeSafeId(params.type === 'certificate' ? 'cert' : 'grv');
  const prefix = params.type === 'certificate' ? 'KRMU-CERT' : 'KRMU-GRV';
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const referenceNumber = `${prefix}-${suffix}`;
  const createdAtIso = new Date().toISOString();

  const ticket: StudentServiceTicketDoc = {
    id,
    referenceNumber,
    userId: params.uid,
    rollNumber: params.rollNumber.trim().toUpperCase(),
    type: params.type,
    category: params.category.trim().slice(0, 100),
    subject: params.subject.trim().slice(0, 160),
    description: params.description.trim().slice(0, 1200),
    status: 'Submitted',
    isDemo: params.isDemo,
    createdAtIso,
  };

  let firestorePersisted = false;
  try {
    await setDoc(doc(db, 'student_service_tickets', id), {
      ...ticket,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    firestorePersisted = true;
  } catch (error) {
    if (!isPermissionDeniedError(error)) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `student_service_tickets/${id}`,
      );
    }
  }

  const existing = readCachedTickets(params.uid);
  writeCachedTickets(params.uid, [ticket, ...existing]);
  return { ticket, firestorePersisted };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseStudentRosterCsv(csvText: string): {
  rows: CsvRosterRowInput[];
  errors: string[];
} {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV file is empty.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, ''),
  );
  const rollIdx = headerCells.findIndex((h) =>
    ['rollnumber', 'rollno', 'roll', 'enrollmentno', 'enrolmentno'].includes(h),
  );
  const nameIdx = headerCells.findIndex((h) =>
    ['name', 'studentname', 'fullname'].includes(h),
  );
  const progIdx = headerCells.findIndex((h) =>
    ['programme', 'program', 'course', 'degree'].includes(h),
  );
  const batchIdx = headerCells.findIndex((h) =>
    ['batch', 'cohort', 'year', 'session'].includes(h),
  );

  if (rollIdx === -1 || nameIdx === -1 || progIdx === -1 || batchIdx === -1) {
    return {
      rows: [],
      errors: [
        'CSV header must include columns: roll number, name, programme, batch.',
      ],
    };
  }

  const rows: CsvRosterRowInput[] = [];
  const errors: string[] = [];
  const seenRolls = new Set<string>();

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const rollNumber = (cols[rollIdx] || '').trim().toUpperCase().slice(0, 64);
    const name = (cols[nameIdx] || '').trim().slice(0, 120);
    const programme = (cols[progIdx] || '').trim().slice(0, 160);
    const batch = (cols[batchIdx] || '').trim().slice(0, 60);

    if (!rollNumber || !/^[a-zA-Z0-9_-]{2,64}$/.test(rollNumber)) {
      errors.push(`Row ${i + 1}: invalid roll number "${cols[rollIdx] || ''}" (use letters, numbers, - or _).`);
      continue;
    }
    if (!name || !programme || !batch) {
      errors.push(`Row ${i + 1} (${rollNumber}): name, programme, and batch are required.`);
      continue;
    }
    if (seenRolls.has(rollNumber)) {
      errors.push(`Row ${i + 1}: duplicate roll number "${rollNumber}" skipped.`);
      continue;
    }
    seenRolls.add(rollNumber);
    rows.push({ rollNumber, name, programme, batch });
  }

  return { rows, errors };
}

export async function listRosterForStaff(): Promise<RosterEntryDoc[]> {
  try {
    const snap = await getDocs(collection(db, 'roster'));
    const list: RosterEntryDoc[] = [];
    snap.forEach((docSnap) => {
      list.push(docSnap.data() as RosterEntryDoc);
    });
    return list.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return DEMO_ROSTER_ENTRIES.map((e) => ({ ...e }));
    }
    handleFirestoreError(error, OperationType.LIST, 'roster');
  }
}

export async function uploadRosterCsvBatchToFirestore(
  rows: CsvRosterRowInput[],
): Promise<{
  uploadedCount: number;
  firestoreSynced: boolean;
  serverSynced: boolean;
}> {
  let uploadedCount = 0;
  let firestoreSynced = true;

  for (const row of rows) {
    const isDemo = row.rollNumber.startsWith('DEMO-');
    try {
      const lookupRef = doc(db, 'roster_lookup', row.rollNumber);
      await setDoc(lookupRef, {
        rollNumber: row.rollNumber,
        isDemo,
        updatedAt: serverTimestamp(),
      });

      const rosterRef = doc(db, 'roster', row.rollNumber);
      const rosterSnap = await getDoc(rosterRef);
      if (!rosterSnap.exists()) {
        await setDoc(rosterRef, {
          rollNumber: row.rollNumber,
          name: row.name,
          programme: row.programme,
          batch: row.batch,
          isDemo,
          linkedUid: null,
          linkedEmail: null,
          linkedAtIso: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(rosterRef, {
          name: row.name,
          programme: row.programme,
          batch: row.batch,
          isDemo,
          updatedAt: serverTimestamp(),
        });
      }

      const recRef = doc(db, 'student_records', row.rollNumber);
      const recSnap = await getDoc(recRef);
      if (!recSnap.exists()) {
        const defaultRec = buildDefaultStudentRecordFromRoster(row);
        await setDoc(recRef, {
          ...defaultRec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      uploadedCount += 1;
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        firestoreSynced = false;
        break;
      }
      handleFirestoreError(error, OperationType.WRITE, `roster/${row.rollNumber}`);
    }
  }

  return { uploadedCount, firestoreSynced, serverSynced: false };
}

// ---------------------------------------------------------------------------
// Demo-grade verification: Client-Side Portal Unlock, Enrollment & Course Selection
// (Starter Tier compatible — no firebase-admin; Gmail sent directly via OAuth token)
// ---------------------------------------------------------------------------

const PORTAL_CODE_EXPIRY_MS = 24 * 60 * 60 * 1000;
const PORTAL_RESEND_COOLDOWN_MS = 60 * 1000;
const PORTAL_RESEND_WINDOW_MS = 60 * 60 * 1000;
const PORTAL_MAX_RESENDS_PER_HOUR = 3;
const PORTAL_MAX_ATTEMPTS = 5;
const PORTAL_LOCKOUT_MS = 10 * 60 * 1000;

export interface PortalApiErrorBody {
  error?: string;
  code?: string;
  attemptsRemaining?: number;
  cooldownRemainingSeconds?: number;
  resendsRemainingThisHour?: number;
  lockoutRemainingSeconds?: number;
  lockedUntilIso?: string;
}

export class PortalApiError extends Error {
  status: number;
  code: string;
  attemptsRemaining?: number;
  cooldownRemainingSeconds?: number;
  resendsRemainingThisHour?: number;
  lockoutRemainingSeconds?: number;
  lockedUntilIso?: string;

  constructor(status: number, body: PortalApiErrorBody, fallbackMessage: string) {
    super(body.error || fallbackMessage);
    this.name = 'PortalApiError';
    this.status = status;
    this.code = body.code || 'PORTAL_API_ERROR';
    this.attemptsRemaining = body.attemptsRemaining;
    this.cooldownRemainingSeconds = body.cooldownRemainingSeconds;
    this.resendsRemainingThisHour = body.resendsRemainingThisHour;
    this.lockoutRemainingSeconds = body.lockoutRemainingSeconds;
    this.lockedUntilIso = body.lockedUntilIso;
  }
}

export interface PortalStatusResponse {
  status: EnrollmentStatusSummary;
  isPrivilegedBypass: boolean;
  role: PlatformRole;
  link: StudentLinkDoc | null;
  record: StudentRecordDoc | null;
}

export interface PortalEnrollResponse {
  ok: true;
  emailSent: true;
  deliveryMethod: 'gmail_oauth';
  maskedEmail: string;
  programmeName: string;
  issuedAtIso: string;
  status: EnrollmentStatusSummary;
}

export interface PortalResendResponse {
  ok: true;
  emailSent: true;
  deliveryMethod: 'gmail_oauth';
  maskedEmail: string;
  status: EnrollmentStatusSummary;
}

export interface PortalVerifyResponse {
  verified: true;
  link: StudentLinkDoc;
  record: StudentRecordDoc;
  status: EnrollmentStatusSummary;
}

export interface PortalChangeCourseResponse {
  ok: true;
  rollNumberChanged: boolean;
  maskedEmail?: string;
  status: EnrollmentStatusSummary;
  link: StudentLinkDoc | null;
  record: StudentRecordDoc | null;
}

function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0 || atIndex === clean.length - 1) {
    return 'your Google email';
  }
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

function isPrivilegedPortalRole(role?: PlatformRole | null): boolean {
  return role === 'admin' || role === 'staff' || role === 'moderator';
}

function findProgrammeById(courseId: string): ProgrammeCatalogItem | null {
  const clean = courseId.trim().toLowerCase();
  return PROGRAMME_CATALOG.find((p) => p.id.toLowerCase() === clean) ?? null;
}

function generateClientNumericRollNumber(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const sixDigits = 100000 + (bytes[0] % 900000);
  return `2026${sixDigits}`;
}

function generateSaltHexClient(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashRollNumberWithSaltClient(
  uid: string,
  salt: string,
  rollNumber: string,
): Promise<string> {
  const data = new TextEncoder().encode(`${uid}:${salt}:${rollNumber}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function encodeBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function sanitizeMailHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

async function sendRollNumberEmailDirectViaGmailApi(params: {
  accessToken: string;
  toEmail: string;
  studentName: string;
  programmeName: string;
  annualFeeInr: number;
  receiptRef: string;
  numericRollNumber: string;
  isResend?: boolean;
}): Promise<void> {
  const cleanToken = params.accessToken.trim();
  if (!cleanToken) {
    throw new PortalApiError(
      401,
      {
        code: 'GMAIL_PERMISSION_REQUIRED',
        error: 'Gmail sending permission is required so we can email your roll or admission number to your Google inbox.',
      },
      'Gmail sending permission is required.',
    );
  }

  const toEmail = sanitizeMailHeader(params.toEmail);
  if (!toEmail || !toEmail.includes('@')) {
    throw new PortalApiError(
      400,
      {
        code: 'INVALID_VERIFIED_EMAIL',
        error: 'Your signed-in Google account does not have a verified email address.',
      },
      'Missing verified email address.',
    );
  }

  const formattedFee = `Rs. ${Math.max(0, Math.round(params.annualFeeInr || 0)).toLocaleString('en-IN')}`;
  const cleanName = sanitizeMailHeader(params.studentName || 'Student');
  const cleanProgramme = sanitizeMailHeader(params.programmeName);
  const cleanRoll = sanitizeMailHeader(params.numericRollNumber);
  const cleanRef = sanitizeMailHeader(params.receiptRef);

  const subject = `${params.isResend ? '[Resent] ' : ''}KRMU Roll or Admission Number (Demo-grade verification): ${cleanRoll}`;

  const bodyLines = [
    `Hello ${cleanName},`,
    '',
    params.isResend
      ? 'Here is your freshly generated KRMU roll or admission number (Demo-grade verification, valid for 24 hours):'
      : 'Your course selection and demo fee confirmation at K.R. Mangalam University (KRMU Campus Platform · Demo-grade verification) are complete.',
    '',
    '====================================================',
    `ROLL OR ADMISSION NUMBER: ${cleanRoll}`,
    '====================================================',
    '',
    'Demo Fee Summary (Demo-grade verification · Demo fee. No real payment.):',
    `- Selected Programme: ${cleanProgramme}`,
    `- Reference Annual Fee: ${formattedFee}`,
    `- Demo Reference ID: ${cleanRef}`,
    `- Verified Account Email: ${toEmail}`,
    '',
    'How to unlock student services for admitted students:',
    '1. Return to the KRMU Campus Platform.',
    '2. Open "I have my roll or admission number" in your account menu or inside Admission Helpdesk.',
    `3. Enter your roll or admission number (${cleanRoll}) and select Verify.`,
    '',
    'This code expires in 24 hours. Please confirm official admission details with the KRMU admissions office.',
    '',
    'Warm regards,',
    'Kavya · KRMU Campus Platform Helpdesk',
  ];

  const mimeMessage = [
    `From: ${toEmail}`,
    `To: ${toEmail}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    bodyLines.join('\r\n'),
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(mimeMessage);
  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    if (response.status === 401 || response.status === 403) {
      throw new PortalApiError(
        401,
        {
          code: 'GMAIL_PERMISSION_REQUIRED',
          error: 'Please grant Gmail sending permission when prompted by Google so we can email your roll or admission number.',
        },
        'Gmail sending permission is required.',
      );
    }
    throw new PortalApiError(
      502,
      {
        code: 'EMAIL_DELIVERY_FAILED',
        error: `Gmail API returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 160)}` : ''}`,
      },
      'Unable to send roll or admission number email via Gmail.',
    );
  }
}

function buildPortalStatusSummary(
  email: string,
  enrollment: EnrollmentRecordDoc | null,
  portalUnlocked: boolean,
  enrolledRollNumber: string | null,
  nowMs: number = Date.now(),
): EnrollmentStatusSummary {
  const maskedEmail = maskEmailAddress(email);
  const codeIssued = Boolean(enrollment && enrollment.rollNumberHash);

  const lastSentMs = enrollment?.lastSentAtIso ? Date.parse(enrollment.lastSentAtIso) : 0;
  const cooldownRemainingSeconds =
    lastSentMs > 0
      ? Math.max(0, Math.ceil((lastSentMs + PORTAL_RESEND_COOLDOWN_MS - nowMs) / 1000))
      : 0;

  const freshResends = (enrollment?.resendTimestampsIso ?? []).filter((iso) => {
    const ts = Date.parse(iso);
    return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
  });
  const resendsRemainingThisHour = Math.max(
    0,
    PORTAL_MAX_RESENDS_PER_HOUR - freshResends.length,
  );

  const lockedUntilMs = enrollment?.lockedUntilIso ? Date.parse(enrollment.lockedUntilIso) : 0;
  const isLockedOut = Number.isFinite(lockedUntilMs) && lockedUntilMs > nowMs;
  const lockoutRemainingSeconds = isLockedOut
    ? Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000))
    : 0;

  const attemptsUsed = isLockedOut
    ? PORTAL_MAX_ATTEMPTS
    : lockedUntilMs > 0 && lockedUntilMs <= nowMs
      ? 0
      : Math.max(0, enrollment?.attemptsUsed ?? 0);
  const attemptsRemaining = Math.max(0, PORTAL_MAX_ATTEMPTS - attemptsUsed);

  const expiresMs = enrollment?.expiresAtIso ? Date.parse(enrollment.expiresAtIso) : 0;
  const isExpired = Boolean(
    codeIssued && Number.isFinite(expiresMs) && expiresMs > 0 && expiresMs <= nowMs,
  );

  return {
    portalUnlocked,
    codeIssued,
    maskedEmail,
    selectedCourseId: enrollment?.selectedCourseId || null,
    selectedProgrammeName: enrollment?.selectedProgrammeName || null,
    annualFeeInr: enrollment?.annualFeeInr || 0,
    isExpired,
    expiresAtIso: enrollment?.expiresAtIso || null,
    cooldownRemainingSeconds,
    resendsRemainingThisHour,
    attemptsRemaining,
    isLockedOut,
    lockedUntilIso:
      isLockedOut && enrollment?.lockedUntilIso ? enrollment.lockedUntilIso : null,
    lockoutRemainingSeconds,
    enrolledRollNumber: portalUnlocked ? enrolledRollNumber : null,
  };
}

function requireSignedInPortalUser(): {
  uid: string;
  email: string;
  displayName: string;
} {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) {
    throw new PortalApiError(
      401,
      { code: 'AUTH_REQUIRED', error: 'Please sign in with Google first.' },
      'Please sign in with Google first.',
    );
  }
  return {
    uid: fbUser.uid,
    email: fbUser.email,
    displayName: fbUser.displayName || fbUser.email,
  };
}

async function resolveDemoGradePortalState(uid: string, email: string): Promise<{
  role: PlatformRole;
  userDoc: UserAccountRecord | null;
  enrollment: EnrollmentRecordDoc | null;
  link: StudentLinkDoc | null;
  portalUnlocked: boolean;
  enrolledRollNumber: string | null;
}> {
  const [userSnap, enrollmentSnap, linkSnap] = await Promise.all([
    getDoc(doc(db, 'users', uid)).catch(() => null),
    getDoc(doc(db, 'enrollments', uid)).catch(() => null),
    getDoc(doc(db, 'student_links', uid)).catch(() => null),
  ]);

  const userDoc = userSnap?.exists() ? (userSnap.data() as UserAccountRecord) : null;
  const enrollment = enrollmentSnap?.exists()
    ? (enrollmentSnap.data() as EnrollmentRecordDoc)
    : null;
  const link = linkSnap?.exists() ? (linkSnap.data() as StudentLinkDoc) : null;

  let role: PlatformRole = 'applicant';
  if (isBootstrappedAdminEmail(email)) {
    role = 'admin';
  } else if (userDoc?.role) {
    role = userDoc.role;
  }

  // Demo-grade verification check: requires matching verified enrollment, link doc, and user flag
  const linkRoll = link?.rollNumber || null;
  const userRoll = userDoc?.enrolledRollNumber || null;
  const enrolledRollNumber = linkRoll && userRoll && linkRoll === userRoll ? linkRoll : null;
  const portalUnlocked = Boolean(
    enrolledRollNumber &&
      userDoc?.portalUnlocked === true &&
      enrollment?.verified === true,
  );

  return {
    role,
    userDoc,
    enrollment,
    link,
    portalUnlocked,
    enrolledRollNumber,
  };
}

export async function fetchPortalStatus(): Promise<PortalStatusResponse> {
  const user = requireSignedInPortalUser();
  const state = await resolveDemoGradePortalState(user.uid, user.email);
  const isPrivilegedBypass = isPrivilegedPortalRole(state.role);
  const status = buildPortalStatusSummary(
    user.email,
    state.enrollment,
    state.portalUnlocked,
    state.enrolledRollNumber,
  );

  let record: StudentRecordDoc | null = null;
  if (state.portalUnlocked && state.enrolledRollNumber && !isPrivilegedBypass) {
    record = await loadOwnStudentRecord(state.enrolledRollNumber);
    if (!record && state.enrollment) {
      record = buildEnrolledStudentRecord({
        rollNumber: state.enrolledRollNumber,
        name: user.displayName || state.enrollment.displayName || 'KRMU Student',
        programme: state.enrollment.selectedProgrammeName,
        annualFeeInr: state.enrollment.annualFeeInr,
        paymentMode: state.enrollment.paymentMode || 'Demo fee (No real payment)',
        paymentRef:
          state.enrollment.paymentRef || `DEMO-${state.enrolledRollNumber.slice(-6)}`,
        issuedAtIso: state.enrollment.issuedAtIso || new Date().toISOString(),
      }) as StudentRecordDoc;
    }
  }

  const effectiveLink = isPrivilegedBypass ? null : state.link;
  if (effectiveLink) {
    writeCachedStudentLink(effectiveLink);
  } else {
    writeCachedStudentLink(null);
  }

  return {
    status,
    isPrivilegedBypass,
    role: state.role,
    link: effectiveLink,
    record,
  };
}

export async function enrollInPortalCourse(
  selectedCourseId: string,
  gmailAccessToken: string,
): Promise<PortalEnrollResponse> {
  const user = requireSignedInPortalUser();
  const course = findProgrammeById(selectedCourseId);
  if (!course) {
    throw new PortalApiError(
      400,
      {
        code: 'INVALID_COURSE',
        error: 'Please select a valid KRMU programme before confirming enrollment.',
      },
      'Please select a valid KRMU programme.',
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const expiresAtIso = new Date(nowMs + PORTAL_CODE_EXPIRY_MS).toISOString();

  const rollNumber = generateClientNumericRollNumber();
  const codeSalt = generateSaltHexClient();
  const rollNumberHash = await hashRollNumberWithSaltClient(
    user.uid,
    codeSalt,
    rollNumber,
  );
  const paymentRef = `DEMO-${Date.now().toString(36).slice(-6).toUpperCase()}`;

  await sendRollNumberEmailDirectViaGmailApi({
    accessToken: gmailAccessToken,
    toEmail: user.email,
    studentName: user.displayName,
    programmeName: course.name,
    annualFeeInr: course.feePerYear,
    receiptRef: paymentRef,
    numericRollNumber: rollNumber,
    isResend: false,
  });

  const existingSnap = await getDoc(doc(db, 'enrollments', user.uid)).catch(() => null);
  const existingEnrollment = existingSnap?.exists()
    ? (existingSnap.data() as EnrollmentRecordDoc)
    : null;
  const prevResends = (existingEnrollment?.resendTimestampsIso ?? []).filter((iso) => {
    const ts = Date.parse(iso);
    return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
  });

  const enrollmentDoc: EnrollmentRecordDoc = {
    userId: user.uid,
    email: user.email.slice(0, 254),
    displayName: (user.displayName || user.email || 'KRMU Student').slice(0, 120),
    selectedCourseId: course.id.slice(0, 120),
    selectedProgrammeName: course.name.slice(0, 160),
    annualFeeInr: Math.max(0, Math.round(course.feePerYear || 0)),
    paymentMode: 'Demo fee (No real payment)',
    paymentRef,
    rollNumberHash,
    codeSalt,
    feeStatus: 'simulated_paid',
    issuedAtIso: nowIso,
    expiresAtIso,
    lastSentAtIso: nowIso,
    attemptsUsed: 0,
    lockedUntilIso: '',
    resendTimestampsIso: prevResends,
    verified: false,
  };

  try {
    const batch = writeBatch(db);
    const enrollmentRef = doc(db, 'enrollments', user.uid);
    if (existingSnap?.exists()) {
      batch.update(enrollmentRef, {
        ...enrollmentDoc,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(enrollmentRef, {
        ...enrollmentDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', user.uid), {
      portalUnlocked: false,
      enrolledRollNumber: null,
      portalUnlockedAtIso: null,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'student_links', user.uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `enrollments/${user.uid}`);
  }
  writeCachedStudentLink(null);

  const status = buildPortalStatusSummary(user.email, enrollmentDoc, false, null, nowMs);

  return {
    ok: true,
    emailSent: true,
    deliveryMethod: 'gmail_oauth',
    maskedEmail: status.maskedEmail,
    programmeName: course.name,
    issuedAtIso: nowIso,
    status,
  };
}

export async function resendPortalCode(
  gmailAccessToken: string,
): Promise<PortalResendResponse> {
  const user = requireSignedInPortalUser();
  const state = await resolveDemoGradePortalState(user.uid, user.email);
  const existing = state.enrollment;
  if (!existing || !existing.rollNumberHash) {
    throw new PortalApiError(
      400,
      {
        code: 'NO_ENROLLMENT',
        error: 'Please choose your course first so we can generate and email your roll or admission number.',
      },
      'Please choose your course first.',
    );
  }
  if (state.portalUnlocked) {
    throw new PortalApiError(
      400,
      { code: 'ALREADY_UNLOCKED', error: 'Your portal is already unlocked.' },
      'Your portal is already unlocked.',
    );
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const lastSentMs = existing.lastSentAtIso ? Date.parse(existing.lastSentAtIso) : 0;
  const cooldownLeft =
    lastSentMs > 0
      ? Math.ceil((lastSentMs + PORTAL_RESEND_COOLDOWN_MS - nowMs) / 1000)
      : 0;
  if (cooldownLeft > 0) {
    throw new PortalApiError(
      429,
      {
        code: 'RESEND_COOLDOWN',
        error: `Please wait ${cooldownLeft}s before requesting another code.`,
        cooldownRemainingSeconds: cooldownLeft,
      },
      'Please wait before requesting another code.',
    );
  }

  const recentResends = (existing.resendTimestampsIso ?? []).filter((iso) => {
    const ts = Date.parse(iso);
    return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
  });
  if (recentResends.length >= PORTAL_MAX_RESENDS_PER_HOUR) {
    throw new PortalApiError(
      429,
      {
        code: 'RESEND_LIMIT_REACHED',
        error: 'Resend limit reached (3 per hour). Please try again later.',
        resendsRemainingThisHour: 0,
      },
      'Resend limit reached.',
    );
  }

  const freshRollNumber = generateClientNumericRollNumber();
  const freshSalt = generateSaltHexClient();
  const freshHash = await hashRollNumberWithSaltClient(
    user.uid,
    freshSalt,
    freshRollNumber,
  );
  const expiresAtIso = new Date(nowMs + PORTAL_CODE_EXPIRY_MS).toISOString();

  await sendRollNumberEmailDirectViaGmailApi({
    accessToken: gmailAccessToken,
    toEmail: user.email,
    studentName: user.displayName || existing.displayName,
    programmeName: existing.selectedProgrammeName,
    annualFeeInr: existing.annualFeeInr,
    receiptRef: existing.paymentRef || `DEMO-${freshRollNumber.slice(-6)}`,
    numericRollNumber: freshRollNumber,
    isResend: true,
  });

  const updatedResends = [...recentResends, nowIso];
  const updatedEnrollment: EnrollmentRecordDoc = {
    ...existing,
    codeSalt: freshSalt,
    rollNumberHash: freshHash,
    issuedAtIso: nowIso,
    expiresAtIso,
    lastSentAtIso: nowIso,
    resendTimestampsIso: updatedResends,
    attemptsUsed: 0,
    lockedUntilIso: '',
    verified: false,
  };

  try {
    await updateDoc(doc(db, 'enrollments', user.uid), {
      codeSalt: freshSalt,
      rollNumberHash: freshHash,
      issuedAtIso: nowIso,
      expiresAtIso,
      lastSentAtIso: nowIso,
      resendTimestampsIso: updatedResends,
      attemptsUsed: 0,
      lockedUntilIso: '',
      verified: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enrollments/${user.uid}`);
  }

  const status = buildPortalStatusSummary(user.email, updatedEnrollment, false, null, nowMs);
  return {
    ok: true,
    emailSent: true,
    deliveryMethod: 'gmail_oauth',
    maskedEmail: status.maskedEmail,
    status,
  };
}

export async function verifyPortalCode(code: string): Promise<PortalVerifyResponse> {
  const user = requireSignedInPortalUser();
  trackDailyStat('student_login_attempt', { stage: 'verify_otp' });

  const cleanCode = code.replace(/\D/g, '').trim();
  if (!/^\d{6,12}$/.test(cleanCode)) {
    trackDailyStat('student_login_failure', { reason: 'INVALID_CODE_FORMAT' });
    throw new PortalApiError(
      400,
      {
        code: 'INVALID_CODE_FORMAT',
        error: 'Please enter the numeric roll or admission number emailed to you (digits only).',
      },
      'Invalid numeric roll or admission number format.',
    );
  }

  const state = await resolveDemoGradePortalState(user.uid, user.email);
  const enrollment = state.enrollment;
  if (!enrollment || !enrollment.rollNumberHash) {
    trackDailyStat('student_login_failure', { reason: 'NO_ENROLLMENT' });
    throw new PortalApiError(
      400,
      {
        code: 'NO_ENROLLMENT',
        error: 'No roll or admission number has been issued yet. Choose your course first.',
      },
      'No roll or admission number has been issued yet.',
    );
  }

  const nowMs = Date.now();
  const lockedUntilMs = enrollment.lockedUntilIso ? Date.parse(enrollment.lockedUntilIso) : 0;
  if (Number.isFinite(lockedUntilMs) && lockedUntilMs > nowMs) {
    const remainingSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
    const mins = Math.max(1, Math.ceil(remainingSeconds / 60));
    trackDailyStat('student_login_failure', { reason: 'LOCKED_OUT' });
    throw new PortalApiError(
      429,
      {
        code: 'LOCKED_OUT',
        error: `Too many incorrect attempts. Locked for 10 minutes — try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
        attemptsRemaining: 0,
        lockoutRemainingSeconds: remainingSeconds,
        lockedUntilIso: enrollment.lockedUntilIso,
      },
      'Too many incorrect attempts.',
    );
  }

  let currentAttempts =
    lockedUntilMs > 0 && lockedUntilMs <= nowMs ? 0 : Math.max(0, enrollment.attemptsUsed || 0);

  const expiresMs = enrollment.expiresAtIso ? Date.parse(enrollment.expiresAtIso) : 0;
  if (Number.isFinite(expiresMs) && expiresMs > 0 && expiresMs <= nowMs) {
    trackDailyStat('student_login_failure', { reason: 'CODE_EXPIRED' });
    throw new PortalApiError(
      400,
      {
        code: 'CODE_EXPIRED',
        error: 'This code has expired. Tap Resend code to receive a fresh roll or admission number.',
      },
      'Code expired.',
    );
  }

  const expectedHash = enrollment.rollNumberHash;
  const candidateHash = enrollment.codeSalt
    ? await hashRollNumberWithSaltClient(user.uid, enrollment.codeSalt, cleanCode)
    : await hashRollNumberWithSaltClient(user.uid, '', cleanCode);

  if (candidateHash !== expectedHash) {
    currentAttempts += 1;
    const attemptsRemaining = Math.max(0, PORTAL_MAX_ATTEMPTS - currentAttempts);
    const willLockOut = currentAttempts >= PORTAL_MAX_ATTEMPTS;
    const lockedUntilIso = willLockOut
      ? new Date(nowMs + PORTAL_LOCKOUT_MS).toISOString()
      : '';

    await updateDoc(doc(db, 'enrollments', user.uid), {
      attemptsUsed: currentAttempts,
      lockedUntilIso,
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    if (willLockOut) {
      trackDailyStat('student_login_failure', { reason: 'LOCKED_OUT' });
      throw new PortalApiError(
        429,
        {
          code: 'LOCKED_OUT',
          error: 'Too many incorrect attempts. Try again in 10 minutes.',
          attemptsRemaining: 0,
          lockoutRemainingSeconds: Math.ceil(PORTAL_LOCKOUT_MS / 1000),
          lockedUntilIso,
        },
        'Too many incorrect attempts.',
      );
    }

    trackDailyStat('student_login_failure', { reason: 'INVALID_CODE' });
    throw new PortalApiError(
      400,
      {
        code: 'INVALID_CODE',
        error: `That roll or admission number does not match the one we emailed you. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining.`,
        attemptsRemaining,
      },
      'Roll or admission number mismatch.',
    );
  }

  // Demo-grade verification succeeded: commit all unlock docs in one atomic batch
  // so Firestore security rules can cross-verify getAfter() state across enrollments, users, roster, and student_links.
  const nowIso = new Date(nowMs).toISOString();
  const studentName = (user.displayName || enrollment.displayName || 'KRMU Student').slice(
    0,
    120,
  );
  const linkDoc: StudentLinkDoc = {
    userId: user.uid,
    rollNumber: cleanCode,
    isDemo: false,
    verifiedAtIso: nowIso,
  };

  const builtRecord = buildEnrolledStudentRecord({
    rollNumber: cleanCode,
    name: studentName,
    programme: enrollment.selectedProgrammeName,
    annualFeeInr: enrollment.annualFeeInr,
    paymentMode: enrollment.paymentMode || 'Demo fee (No real payment)',
    paymentRef: enrollment.paymentRef || `DEMO-${cleanCode.slice(-6)}`,
    issuedAtIso: enrollment.issuedAtIso || nowIso,
  }) as StudentRecordDoc;

  try {
    const [existingRosterSnap, existingLinkSnap, existingRecordSnap] = await Promise.all([
      getDoc(doc(db, 'roster', cleanCode)).catch(() => null),
      getDoc(doc(db, 'student_links', user.uid)).catch(() => null),
      getDoc(doc(db, 'student_records', cleanCode)).catch(() => null),
    ]);

    const batch = writeBatch(db);

    // 1. Mark enrollment verified
    batch.update(doc(db, 'enrollments', user.uid), {
      verified: true,
      attemptsUsed: 0,
      lockedUntilIso: '',
      updatedAt: serverTimestamp(),
    });

    // 2. Mark user doc portalUnlocked
    batch.update(doc(db, 'users', user.uid), {
      portalUnlocked: true,
      enrolledRollNumber: cleanCode,
      portalUnlockedAtIso: nowIso,
      updatedAt: serverTimestamp(),
    });

    // 3. Upsert roster_lookup/{rollNumber}
    batch.set(doc(db, 'roster_lookup', cleanCode), {
      rollNumber: cleanCode,
      isDemo: false,
      updatedAt: serverTimestamp(),
    });

    // 4. Upsert roster/{rollNumber} with linkedUid
    if (existingRosterSnap?.exists()) {
      batch.update(doc(db, 'roster', cleanCode), {
        name: studentName,
        programme: enrollment.selectedProgrammeName,
        batch: '2026-2030',
        isDemo: false,
        linkedUid: user.uid,
        linkedEmail: user.email,
        linkedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'roster', cleanCode), {
        rollNumber: cleanCode,
        name: studentName,
        programme: enrollment.selectedProgrammeName,
        batch: '2026-2030',
        isDemo: false,
        linkedUid: user.uid,
        linkedEmail: user.email,
        linkedAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 5. Write student_links/{uid}
    if (existingLinkSnap?.exists()) {
      batch.update(doc(db, 'student_links', user.uid), {
        ...linkDoc,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'student_links', user.uid), {
        ...linkDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 6. Ensure student_records/{rollNumber} exists
    if (!existingRecordSnap?.exists()) {
      batch.set(doc(db, 'student_records', cleanCode), {
        ...builtRecord,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `student_links/${user.uid}`);
  }

  writeCachedStudentLink(linkDoc);
  const updatedEnrollment: EnrollmentRecordDoc = {
    ...enrollment,
    verified: true,
    attemptsUsed: 0,
    lockedUntilIso: '',
  };
  const status = buildPortalStatusSummary(
    user.email,
    updatedEnrollment,
    true,
    cleanCode,
    nowMs,
  );

  return {
    verified: true,
    link: linkDoc,
    record: builtRecord,
    status,
  };
}

export async function changePortalCourse(params: {
  selectedCourseId: string;
  issueNewRollNumber: boolean;
  gmailAccessToken?: string;
}): Promise<PortalChangeCourseResponse> {
  const user = requireSignedInPortalUser();
  const course = findProgrammeById(params.selectedCourseId);
  if (!course) {
    throw new PortalApiError(
      400,
      {
        code: 'INVALID_COURSE',
        error: 'Please select a valid KRMU programme before saving.',
      },
      'Invalid programme selected.',
    );
  }

  const state = await resolveDemoGradePortalState(user.uid, user.email);
  if (!state.portalUnlocked || !state.enrolledRollNumber) {
    throw new PortalApiError(
      403,
      {
        code: 'PORTAL_NOT_UNLOCKED',
        error: 'Please unlock student services first before changing your course.',
      },
      'Student services are locked.',
    );
  }

  if (params.issueNewRollNumber) {
    const enrolled = await enrollInPortalCourse(
      course.id,
      params.gmailAccessToken || '',
    );
    writeCachedStudentLink(null);
    return {
      ok: true,
      rollNumberChanged: true,
      maskedEmail: enrolled.maskedEmail,
      status: enrolled.status,
      link: null,
      record: null,
    };
  }

  const rollNumber = state.enrolledRollNumber;
  const existingRecord =
    (await loadOwnStudentRecord(rollNumber)) ||
    (state.enrollment
      ? (buildEnrolledStudentRecord({
          rollNumber,
          name: user.displayName || state.enrollment.displayName || 'KRMU Student',
          programme: state.enrollment.selectedProgrammeName,
          annualFeeInr: state.enrollment.annualFeeInr,
          paymentMode: state.enrollment.paymentMode || 'Demo fee (No real payment)',
          paymentRef: state.enrollment.paymentRef || `DEMO-${rollNumber.slice(-6)}`,
          issuedAtIso: state.enrollment.issuedAtIso || new Date().toISOString(),
        }) as StudentRecordDoc)
      : null);

  if (!existingRecord) {
    throw new PortalApiError(
      404,
      {
        code: 'RECORD_NOT_FOUND',
        error: 'Student record not found for your roll or admission number.',
      },
      'Student record not found.',
    );
  }

  const updatedProgramme = course.name.slice(0, 160);
  const feeAmount = Math.max(0, Math.round(course.feePerYear || 0));
  const updatedCourses =
    existingRecord.courses.length > 0
      ? [
          {
            ...existingRecord.courses[0],
            title: `${updatedProgramme} — Core Foundation`,
          },
          ...existingRecord.courses.slice(1),
        ]
      : [
          {
            courseCode: 'KRMU-101',
            title: `${updatedProgramme} — Core Foundation`,
            credits: 4,
            faculty: 'School Programme Coordinator',
            syllabusUrl: 'https://www.krmangalam.edu.in/',
            category: 'Programme Core',
          },
        ];

  const updatedFees = {
    ...existingRecord.fees,
    totalAnnualFeeInr: feeAmount > 0 ? feeAmount : existingRecord.fees.totalAnnualFeeInr,
    paidInr: feeAmount > 0 ? feeAmount : existingRecord.fees.paidInr,
    pendingDueInr: 0,
    schedule: [
      {
        installment: `${updatedProgramme} — Annual Fee (Demo fee. No real payment.)`,
        dueDate:
          existingRecord.fees.schedule[0]?.dueDate ||
          new Date().toISOString().slice(0, 10),
        amountInr: feeAmount,
        status: 'Paid' as const,
      },
    ],
  };

  const nextRecord: StudentRecordDoc = {
    ...existingRecord,
    programme: updatedProgramme,
    courses: updatedCourses,
    fees: updatedFees,
  };

  const updatedEnrollment: EnrollmentRecordDoc | null = state.enrollment
    ? {
        ...state.enrollment,
        selectedCourseId: course.id.slice(0, 120),
        selectedProgrammeName: updatedProgramme,
        annualFeeInr: feeAmount,
      }
    : null;

  await Promise.all([
    updateDoc(doc(db, 'student_records', rollNumber), {
      programme: updatedProgramme,
      courses: updatedCourses,
      fees: updatedFees,
      updatedAt: serverTimestamp(),
    }).catch(() => {}),
    updateDoc(doc(db, 'roster', rollNumber), {
      programme: updatedProgramme,
      updatedAt: serverTimestamp(),
    }).catch(() => {}),
    updatedEnrollment
      ? updateDoc(doc(db, 'enrollments', user.uid), {
          selectedCourseId: course.id.slice(0, 120),
          selectedProgrammeName: updatedProgramme,
          annualFeeInr: feeAmount,
          updatedAt: serverTimestamp(),
        }).catch(() => {})
      : Promise.resolve(),
  ]);

  const status = buildPortalStatusSummary(
    user.email,
    updatedEnrollment,
    true,
    rollNumber,
  );

  if (state.link) {
    writeCachedStudentLink(state.link);
  }

  return {
    ok: true,
    rollNumberChanged: false,
    status,
    link: state.link,
    record: nextRecord,
  };
}




