import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  reauthenticateWithPopup,
  signInWithPopup,
  type UserCredential,
} from 'firebase/auth';
import {
  doc,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { fsGetDocFromServer } from './utils/firestoreWrapper';

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
const configuredDbId = (
  firebaseConfig as { firestoreDatabaseId?: string }
).firestoreDatabaseId?.trim();
export const db = (() => {
  const settings = { experimentalAutoDetectLongPolling: true };
  try {
    return configuredDbId
      ? initializeFirestore(firebaseApp, settings, configuredDbId)
      : initializeFirestore(firebaseApp, settings);
  } catch {
    return configuredDbId
      ? getFirestore(firebaseApp, configuredDbId)
      : getFirestore(firebaseApp);
  }
})();

export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('https://www.googleapis.com/auth/gmail.send');
googleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory only OAuth access token (never stored in localStorage/sessionStorage)
let cachedGoogleAccessToken: string | null = null;

export function getCachedGoogleAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export function setCachedGoogleAccessToken(token: string | null): void {
  cachedGoogleAccessToken = token && token.trim() ? token.trim() : null;
}

export function captureGoogleAccessToken(result: UserCredential): string | null {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken ?? null;
  if (token) {
    cachedGoogleAccessToken = token;
  }
  return token;
}

export async function requestFreshGoogleAccessToken(): Promise<string> {
  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, googleProvider)
    : await signInWithPopup(auth, googleProvider);
  const token = captureGoogleAccessToken(result);
  if (!token) {
    throw new Error(
      'Google did not return a Gmail send access token. Please allow email sending permission and try again.',
    );
  }
  return token;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Firestore connection on application boot
async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fsGetDocFromServer(doc(db, 'test', 'connection'), 'test/connection', {
      suppressDevDeniedLog: true,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface FirebaseAuthErrorInfo {
  code: string;
  fix: string;
  displayText: string;
  isPopupBlocked: boolean;
}

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function extractFirebaseAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object') {
    const rawCode = (error as { code?: unknown }).code;
    if (typeof rawCode === 'string' && rawCode.trim()) {
      return rawCode.trim();
    }
  }
  if (error instanceof Error && error.message) {
    const match = error.message.match(/\b(auth\/[a-z0-9-]+)\b/i);
    if (match?.[1]) {
      return match[1].toLowerCase();
    }
  }
  return 'auth/unknown-error';
}

export function formatFirebaseAuthError(error: unknown): FirebaseAuthErrorInfo {
  const code = extractFirebaseAuthErrorCode(error);
  const isUserDismissed =
    code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request';
  if (isUserDismissed) {
    console.warn('[Firebase Auth]', code);
  } else {
    console.error('[Firebase Auth Error]', code, error);
  }

  let fix: string;
  switch (code) {
    case 'auth/popup-blocked':
      fix = 'Allow popups for this site and try again';
      break;
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      fix = 'The sign-in window was closed. Please try again';
      break;
    case 'auth/unauthorized-domain': {
      const host =
        typeof window !== 'undefined' && window.location.hostname
          ? window.location.hostname
          : 'this domain';
      const project = firebaseConfig.projectId || 'your Firebase project';
      fix = `Add "${host}" in Firebase Console (project ${project}) > Authentication > Settings > Authorized domains`;
      break;
    }
    case 'auth/operation-not-allowed':
      fix = 'Google sign-in is not enabled';
      break;
    default:
      fix =
        error instanceof Error && error.message
          ? error.message
          : 'Unable to complete Google sign-in. Please try again.';
      break;
  }

  return {
    code,
    fix,
    displayText: `${code}: ${fix}`,
    isPopupBlocked: code === 'auth/popup-blocked',
  };
}

export interface PendingStudentRedirectState {
  rollNumber: string;
  isDemo: boolean;
  verifiedAtIso: string;
  verifiedLinkToken?: string;
  redirectPending: boolean;
  createdAtMs: number;
}

const PENDING_STUDENT_REDIRECT_KEY = 'krmu_pending_student_redirect_v1';

export function readPendingStudentRedirect(): PendingStudentRedirectState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_STUDENT_REDIRECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingStudentRedirectState;
    if (
      !parsed ||
      typeof parsed.rollNumber !== 'string' ||
      !parsed.rollNumber.trim() ||
      typeof parsed.verifiedAtIso !== 'string'
    ) {
      return null;
    }
    if (
      typeof parsed.createdAtMs === 'number' &&
      Date.now() - parsed.createdAtMs > 30 * 60 * 1000
    ) {
      window.sessionStorage.removeItem(PENDING_STUDENT_REDIRECT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function savePendingStudentRedirect(state: PendingStudentRedirectState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_STUDENT_REDIRECT_KEY, JSON.stringify(state));
  } catch {
    // Ignore sessionStorage error
  }
}

export function clearPendingStudentRedirect(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_STUDENT_REDIRECT_KEY);
  } catch {
    // Ignore sessionStorage error
  }
}

