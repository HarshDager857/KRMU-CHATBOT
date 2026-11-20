import {
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type FirestoreError,
  type Query,
  type QuerySnapshot,
  type SetOptions,
  type Unsubscribe,
  type UpdateData,
  type WithFieldValue,
  type WriteBatch,
} from 'firebase/firestore';
import type { PlatformRole } from '../types/platform';

export interface FirestoreDiagnosticContext {
  role: PlatformRole | 'signed_out';
  emailVerified: boolean;
  verifiedStudent: boolean;
}

let diagnosticContext: FirestoreDiagnosticContext = {
  role: 'signed_out',
  emailVerified: false,
  verifiedStudent: false,
};

export function setFirestoreDiagnosticContext(
  next: Partial<FirestoreDiagnosticContext>,
): void {
  diagnosticContext = {
    role: next.role ?? diagnosticContext.role,
    emailVerified:
      typeof next.emailVerified === 'boolean'
        ? next.emailVerified
        : diagnosticContext.emailVerified,
    verifiedStudent:
      typeof next.verifiedStudent === 'boolean'
        ? next.verifiedStudent
        : diagnosticContext.verifiedStudent,
  };
}

export function getFirestoreDiagnosticContext(): FirestoreDiagnosticContext {
  return { ...diagnosticContext };
}

export function isPermissionDeniedError(err: unknown): boolean {
  if (!err) return false;
  const code = (err as { code?: unknown })?.code;
  if (code === 'permission-denied' || code === 'unauthenticated') {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission_denied') ||
    lower.includes('permission-denied')
  );
}

function isTransientTransportError(err: unknown): boolean {
  const code = (err as { code?: unknown })?.code;
  if (
    code === 'unavailable' ||
    code === 'aborted' ||
    code === 'deadline-exceeded' ||
    code === 'resource-exhausted' ||
    code === 'internal' ||
    code === 'unknown'
  ) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('transport') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('webchannel') ||
    msg.includes('offline')
  );
}

function logFirestoreDev(
  operation: string,
  path: string,
  status: 'start' | 'denied' | 'error' | 'retry',
  code?: string,
): void {
  if (!import.meta.env.DEV) return;
  const ctx = diagnosticContext;
  // Never log document contents or user PII — only operation, collection/doc path, role & verified flags.
  const payload = {
    operation,
    path,
    role: ctx.role,
    emailVerified: ctx.emailVerified,
    verifiedStudent: ctx.verifiedStudent,
    ...(code ? { code } : {}),
  };
  if (status === 'start') {
    console.debug('[Firestore]', payload);
  } else {
    console.debug(`[Firestore:${status}]`, payload);
  }
}

function extractErrorCode(err: unknown): string {
  const code = (err as { code?: unknown })?.code;
  if (typeof code === 'string' && code) return code;
  if (isPermissionDeniedError(err)) return 'permission-denied';
  return 'unknown';
}

export async function fsGetDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  pathLabel?: string,
): Promise<DocumentSnapshot<T>> {
  const path = pathLabel || ref.path;
  logFirestoreDev('getDoc', path, 'start');
  try {
    return await getDoc(ref);
  } catch (err) {
    logFirestoreDev(
      'getDoc',
      path,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export async function fsGetDocFromServer<T = DocumentData>(
  ref: DocumentReference<T>,
  pathLabel?: string,
  options?: { suppressDevDeniedLog?: boolean },
): Promise<DocumentSnapshot<T>> {
  const path = pathLabel || ref.path;
  logFirestoreDev('getDocFromServer', path, 'start');
  try {
    return await getDocFromServer(ref);
  } catch (err) {
    if (!(options?.suppressDevDeniedLog && isPermissionDeniedError(err))) {
      logFirestoreDev(
        'getDocFromServer',
        path,
        isPermissionDeniedError(err) ? 'denied' : 'error',
        extractErrorCode(err),
      );
    }
    throw err;
  }
}

export async function fsGetDocs<T = DocumentData>(
  target: Query<T>,
  pathLabel: string,
): Promise<QuerySnapshot<T>> {
  logFirestoreDev('getDocs', pathLabel, 'start');
  try {
    return await getDocs(target);
  } catch (err) {
    logFirestoreDev(
      'getDocs',
      pathLabel,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export async function fsSetDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  data: WithFieldValue<T>,
  options?: SetOptions,
  pathLabel?: string,
): Promise<void> {
  const path = pathLabel || ref.path;
  logFirestoreDev('setDoc', path, 'start');
  try {
    if (options) {
      await setDoc(ref, data as Partial<WithFieldValue<T>>, options);
    } else {
      await setDoc(ref, data);
    }
  } catch (err) {
    logFirestoreDev(
      'setDoc',
      path,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export async function fsUpdateDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  data: UpdateData<T>,
  pathLabel?: string,
): Promise<void> {
  const path = pathLabel || ref.path;
  logFirestoreDev('updateDoc', path, 'start');
  try {
    await updateDoc(ref, data);
  } catch (err) {
    logFirestoreDev(
      'updateDoc',
      path,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export async function fsDeleteDoc<T = DocumentData>(
  ref: DocumentReference<T>,
  pathLabel?: string,
): Promise<void> {
  const path = pathLabel || ref.path;
  logFirestoreDev('deleteDoc', path, 'start');
  try {
    await deleteDoc(ref);
  } catch (err) {
    logFirestoreDev(
      'deleteDoc',
      path,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export async function fsCommitBatch(
  batch: WriteBatch,
  pathLabel: string,
): Promise<void> {
  logFirestoreDev('batchCommit', pathLabel, 'start');
  try {
    await batch.commit();
  } catch (err) {
    logFirestoreDev(
      'batchCommit',
      pathLabel,
      isPermissionDeniedError(err) ? 'denied' : 'error',
      extractErrorCode(err),
    );
    throw err;
  }
}

export interface ResilientListenerOptions {
  onError?: (err: unknown) => void;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
}

/**
 * Wraps Firestore onSnapshot with:
 * - Dev-only diagnostic logging (operation, path, role, verified flags — zero doc content)
 * - Duplicate-listener prevention for a subscription lifecycle
 * - Single-warning cap + exponential backoff retry on recoverable WebChannel transport errors
 * - Immediate teardown (zero retries) on permission-denied / unauthenticated
 */
export function fsSubscribe<T = DocumentData>(
  target: Query<T>,
  pathLabel: string,
  onNext: (snapshot: QuerySnapshot<T>) => void,
  options: ResilientListenerOptions = {},
): Unsubscribe {
  const maxRetries = options.maxRetries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 1000;
  const maxDelayMs = options.maxDelayMs ?? 30000;

  let active = true;
  let retryAttempt = 0;
  let warnedOnce = false;
  let currentUnsub: Unsubscribe | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupCurrent = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (currentUnsub) {
      const fn = currentUnsub;
      currentUnsub = null;
      fn();
    }
  };

  const attach = () => {
    if (!active || currentUnsub !== null) return;
    logFirestoreDev('onSnapshot', pathLabel, 'start');
    currentUnsub = onSnapshot(
      target,
      (snapshot) => {
        if (!active) return;
        retryAttempt = 0;
        onNext(snapshot);
      },
      (err: FirestoreError) => {
        if (!active) return;
        const denied = isPermissionDeniedError(err);
        logFirestoreDev(
          'onSnapshot',
          pathLabel,
          denied ? 'denied' : 'error',
          extractErrorCode(err),
        );

        // Tear down errored stream cleanly before deciding whether to retry
        cleanupCurrent();

        if (denied) {
          options.onError?.(err);
          return;
        }

        if (isTransientTransportError(err) && retryAttempt < maxRetries) {
          if (!warnedOnce) {
            warnedOnce = true;
            console.warn(
              `[Firestore] Realtime listener on "${pathLabel}" encountered a transient connection error; retrying with backoff.`,
            );
          }
          const delay = Math.min(
            maxDelayMs,
            baseDelayMs * 2 ** retryAttempt + Math.floor(Math.random() * 250),
          );
          retryAttempt += 1;
          logFirestoreDev('onSnapshot', pathLabel, 'retry', `attempt_${retryAttempt}`);
          retryTimer = setTimeout(() => {
            retryTimer = null;
            attach();
          }, delay);
          return;
        }

        if (!warnedOnce) {
          warnedOnce = true;
          console.warn(
            `[Firestore] Realtime listener on "${pathLabel}" stopped:`,
            err instanceof Error ? err.message : String(err),
          );
        }
        options.onError?.(err);
      },
    );
  };

  attach();

  return () => {
    active = false;
    cleanupCurrent();
  };
}
