import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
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
  type CareerAssessmentSavedDoc,
  type ConsentPurpose,
  type EnrollmentStatusSummary,
  type ParentShareProgrammeSummary,
  type ParentShareRecord,
  type PlatformRole,
  type StaffAssessmentInsights,
  type UserAccountRecord,
} from '../types/platform';
import {
  DEMO_ROSTER_ENTRIES,
  DEMO_STUDENT_RECORDS,
  buildDefaultStudentRecordFromRoster,
} from '../data/demoStudents';
import type {
  CsvRosterRowInput,
  RosterEntryDoc,
  ServiceTicketType,
  StudentLinkDoc,
  StudentRecordDoc,
  StudentServiceTicketDoc,
} from '../types/student';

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
  options?: { module?: string; label?: string },
): Promise<void> {
  const id = makeSafeId('evt');
  const docPath = `analytics_events/${id}`;
  const cleanModule = options?.module?.trim().slice(0, 64);
  const cleanLabel = options?.label?.trim().slice(0, 80);

  const payload: Record<string, unknown> = {
    eventType,
    createdAt: serverTimestamp(),
  };
  if (cleanModule) payload.module = cleanModule;
  if (cleanLabel) payload.label = cleanLabel;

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
  interestTrack: string;
  topClusters: string[];
  recommendedProgrammeIds: string[];
  topProgrammeNames: string[];
  topMatchPercentages: number[];
  aptitudeSummary: Array<{ area: string; label: string; percent: number }>;
  workStyleSummary: Array<{ style: string; label: string; level: string }>;
  interestSummary: Array<{ dimension: string; percent: number }>;
  futurePlan: AssessmentFuturePlan;
  answers: Record<string, string>;
}): Promise<string> {
  const id = makeSafeId('asmt');
  const path = `assessments/${id}`;
  const docData: CareerAssessmentSavedDoc = {
    id,
    userId: params.userId,
    firstName: (params.firstName.trim() || 'Student').slice(0, 80),
    ageGroup: params.ageGroup,
    shareConsent: Boolean(params.shareConsent),
    level: params.level,
    interestTrack: params.interestTrack.slice(0, 100),
    topClusters: params.topClusters.slice(0, 5),
    recommendedProgrammeIds: params.recommendedProgrammeIds.slice(0, 10),
    topProgrammeNames: params.topProgrammeNames.slice(0, 5),
    topMatchPercentages: params.topMatchPercentages.slice(0, 5),
    aptitudeSummary: params.aptitudeSummary.slice(0, 6),
    workStyleSummary: params.workStyleSummary.slice(0, 6),
    interestSummary: params.interestSummary.slice(0, 6),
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

export async function fetchConsentedAssessmentInsights(
  analyticsCounts?: AnalyticsCounts | null,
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
    for (const d of docs) {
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
      });
    }

    const mostRecommendedProgrammes = Array.from(progCounts.entries())
      .map(([programmeId, info]) => ({
        programmeId,
        programmeName: info.programmeName,
        count: info.count,
      }))
      .sort((a, b) => b.count - a.count || a.programmeName.localeCompare(b.programmeName))
      .slice(0, 6);

    const recentConsentedSummaries = [...docs]
      .sort((a, b) =>
        String(b.createdAtIso || '').localeCompare(String(a.createdAtIso || '')),
      )
      .slice(0, 12)
      .map((d) => ({
        id: d.id,
        firstName: d.firstName || 'Student',
        level: d.level,
        interestTrack: d.interestTrack,
        topProgrammeNames:
          d.topProgrammeNames && d.topProgrammeNames.length > 0
            ? d.topProgrammeNames
            : d.recommendedProgrammeIds,
        scholarshipNeed: Boolean(d.futurePlan?.scholarshipNeed),
        hostelNeed: Boolean(d.futurePlan?.hostelNeed),
        createdAtIso: d.createdAtIso || '',
      }));

    const startedCount = analyticsCounts?.assessmentStarted ?? 0;
    const completedCount = analyticsCounts?.assessmentCompleted ?? 0;
    const completionRatePercent =
      startedCount > 0
        ? Math.min(100, Math.round((completedCount / startedCount) * 100))
        : null;

    return {
      consentedCount: docs.length,
      startedCount,
      completedCount,
      completionRatePercent,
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

  const shareDoc = {
    shareId,
    ownerUserId: params.ownerUserId,
    firstName: (params.firstName.trim() || 'Student').slice(0, 80),
    level: params.level,
    aptitudeByArea: params.aptitudeByArea.slice(0, 4),
    interestProfile: params.interestProfile.slice(0, 4),
    workStyleIndicators: params.workStyleIndicators.slice(0, 4),
    topRecommendations: params.topRecommendations.slice(0, 3),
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
// Escalations (Staff / Admin Direct Firestore Access)
// ---------------------------------------------------------------------------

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
      const idToken = await fbUser.getIdToken();
      await fetch('/api/portal/unlink', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
    } catch {
      // Non-fatal if portal unlink endpoint is unavailable
    }
  }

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
              'This roll number is already linked to a different Google account. Please contact the KRMU helpdesk.',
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
  _uid: string,
  _currentLink?: StudentLinkDoc | null,
): Promise<void> {
  writeCachedStudentLink(null);
  const fbUser = auth.currentUser;
  if (!fbUser) return;
  const idToken = await fbUser.getIdToken();
  const resp = await fetch('/api/portal/unlink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!resp.ok) {
    const body = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Unable to unlink student account.');
  }
}

export async function loadOwnStudentRecord(
  rollNumber: string,
): Promise<StudentRecordDoc | null> {
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      const resp = await fetch('/api/portal/record', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      if (resp.ok) {
        const json = (await resp.json()) as { record?: StudentRecordDoc | null };
        if (json.record) return json.record;
      }
    } catch {
      // Fallback to direct Firestore read below
    }
  }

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

  let serverSynced = false;
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const idToken = await fbUser.getIdToken();
      const resp = await fetch('/api/student-auth/roster-sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ rows }),
      });
      if (resp.ok) {
        serverSynced = true;
        if (!firestoreSynced) {
          uploadedCount = rows.length;
        }
      }
    } catch {
      // Ignore server sync error
    }
  }

  return { uploadedCount, firestoreSynced, serverSynced };
}

// ---------------------------------------------------------------------------
// Server-Enforced Portal Unlock, Enrollment & Course Selection API
// ---------------------------------------------------------------------------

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

async function callPortalApi<T>(
  path: string,
  options: {
    method: 'GET' | 'POST';
    body?: Record<string, unknown>;
    gmailAccessToken?: string;
    fallbackError: string;
  },
): Promise<T> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw new PortalApiError(
      401,
      { code: 'AUTH_REQUIRED', error: 'Please sign in with Google first.' },
      'Please sign in with Google first.',
    );
  }

  const idToken = await fbUser.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.gmailAccessToken) {
    headers['X-Gmail-Access-Token'] = options.gmailAccessToken;
  }

  const resp = await fetch(path, {
    method: options.method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const payload = (await resp.json().catch(() => ({}))) as PortalApiErrorBody & T;
  if (!resp.ok) {
    throw new PortalApiError(resp.status, payload, options.fallbackError);
  }
  return payload;
}

export async function fetchPortalStatus(): Promise<PortalStatusResponse> {
  const result = await callPortalApi<PortalStatusResponse>('/api/portal/status', {
    method: 'GET',
    fallbackError: 'Unable to check portal unlock status right now.',
  });
  if (result.link) {
    writeCachedStudentLink(result.link);
  }
  return result;
}

export async function enrollInPortalCourse(
  selectedCourseId: string,
  gmailAccessToken: string,
): Promise<PortalEnrollResponse> {
  return callPortalApi<PortalEnrollResponse>('/api/portal/enroll', {
    method: 'POST',
    body: { selectedCourseId },
    gmailAccessToken,
    fallbackError: 'Unable to complete demo fee enrollment and email your roll number.',
  });
}

export async function resendPortalCode(
  gmailAccessToken: string,
): Promise<PortalResendResponse> {
  return callPortalApi<PortalResendResponse>('/api/portal/resend', {
    method: 'POST',
    body: {},
    gmailAccessToken,
    fallbackError: 'Unable to resend your roll number right now.',
  });
}

export async function verifyPortalCode(code: string): Promise<PortalVerifyResponse> {
  const result = await callPortalApi<PortalVerifyResponse>('/api/portal/verify', {
    method: 'POST',
    body: { code },
    fallbackError: 'Could not verify this numeric roll number.',
  });
  if (result.link) {
    writeCachedStudentLink(result.link);
  }
  return result;
}

export async function changePortalCourse(params: {
  selectedCourseId: string;
  issueNewRollNumber: boolean;
  gmailAccessToken?: string;
}): Promise<PortalChangeCourseResponse> {
  const result = await callPortalApi<PortalChangeCourseResponse>('/api/portal/change-course', {
    method: 'POST',
    body: {
      selectedCourseId: params.selectedCourseId,
      issueNewRollNumber: params.issueNewRollNumber,
    },
    gmailAccessToken: params.gmailAccessToken,
    fallbackError: 'Unable to update course selection right now.',
  });
  if (result.rollNumberChanged || !result.link) {
    writeCachedStudentLink(null);
  } else {
    writeCachedStudentLink(result.link);
  }
  return result;
}



