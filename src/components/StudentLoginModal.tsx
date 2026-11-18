import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import {
  getCachedGoogleAccessToken,
  requestFreshGoogleAccessToken,
  type FirebaseAuthErrorInfo,
} from '../firebase';
import type { EnrollmentStatusSummary } from '../types/platform';
import type { StudentLinkDoc, StudentRecordDoc } from '../types/student';
import {
  fetchPortalStatus,
  PortalApiError,
  resendPortalCode,
  verifyPortalCode,
} from '../utils/platformFirebase';

export interface SignedInUserBasic {
  uid: string;
  email: string;
  displayName: string;
}

export interface StudentGoogleSignInResult {
  user: SignedInUserBasic | null;
  redirecting?: boolean;
  error?: FirebaseAuthErrorInfo | null;
}

interface StudentLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetModule?: 'student_dashboard' | 'campus_community' | null;
  signedInUser: SignedInUserBasic | null;
  currentLink: StudentLinkDoc | null;
  enrollmentStatus: EnrollmentStatusSummary | null;
  initialAuthError?: FirebaseAuthErrorInfo | null;
  onGoogleSignIn: () => Promise<StudentGoogleSignInResult>;
  onStatusUpdated: (status: EnrollmentStatusSummary) => void;
  onUnlockComplete: (params: {
    link: StudentLinkDoc;
    record: StudentRecordDoc;
    status: EnrollmentStatusSummary;
    targetModule?: 'student_dashboard' | 'campus_community' | null;
  }) => void;
  onChooseCourse: () => void;
  onChangeCourse: () => void;
  onOpenModuleAfterUnlock: (target: 'student_dashboard' | 'campus_community') => void;
}

function formatDurationClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins <= 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function StudentLoginModal({
  isOpen,
  onClose,
  targetModule,
  signedInUser,
  currentLink,
  enrollmentStatus,
  initialAuthError,
  onGoogleSignIn,
  onStatusUpdated,
  onUnlockComplete,
  onChooseCourse,
  onChangeCourse,
  onOpenModuleAfterUnlock,
}: StudentLoginModalProps) {
  const [status, setStatus] = useState<EnrollmentStatusSummary | null>(enrollmentStatus);
  const [statusLoading, setStatusLoading] = useState(false);
  const [numericCodeInput, setNumericCodeInput] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [justVerifiedRoll, setJustVerifiedRoll] = useState<string | null>(null);

  useEffect(() => {
    setStatus(enrollmentStatus);
    if (enrollmentStatus) {
      setCooldownSeconds(enrollmentStatus.cooldownRemainingSeconds || 0);
      setLockoutSeconds(enrollmentStatus.lockoutRemainingSeconds || 0);
    }
  }, [enrollmentStatus]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(initialAuthError ? initialAuthError.displayText : null);
    setInfoMsg(null);
    setNumericCodeInput('');
    setVerifyBusy(false);
    setResendBusy(false);
    setJustVerifiedRoll(null);

    if (signedInUser) {
      setStatusLoading(true);
      void fetchPortalStatus()
        .then((res) => {
          setStatus(res.status);
          setCooldownSeconds(res.status.cooldownRemainingSeconds || 0);
          setLockoutSeconds(res.status.lockoutRemainingSeconds || 0);
          onStatusUpdated(res.status);
        })
        .catch(() => {
          // Retain cached enrollmentStatus prop if network request fails
        })
        .finally(() => setStatusLoading(false));
    } else {
      setStatus(null);
      setCooldownSeconds(0);
      setLockoutSeconds(0);
    }
  }, [isOpen, signedInUser, initialAuthError, onStatusUpdated]);

  useEffect(() => {
    if (!isOpen || (cooldownSeconds <= 0 && lockoutSeconds <= 0)) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setLockoutSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, cooldownSeconds, lockoutSeconds]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !verifyBusy && !resendBusy) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, verifyBusy, resendBusy, onClose]);

  if (!isOpen) return null;

  const destinationModule: 'student_dashboard' | 'campus_community' =
    targetModule === 'campus_community' ? 'campus_community' : 'student_dashboard';
  const destinationLabel =
    destinationModule === 'campus_community' ? 'Campus Community' : 'Student Dashboard';
  const headerTitle =
    targetModule === 'campus_community'
      ? 'Unlock Campus Community'
      : targetModule === 'student_dashboard'
        ? 'Unlock Student Dashboard'
        : 'Unlock Portal';

  const isVerifiedState = Boolean(
    justVerifiedRoll || (signedInUser && (status?.portalUnlocked || currentLink)),
  );
  const verifiedRollDisplay =
    justVerifiedRoll || status?.enrolledRollNumber || currentLink?.rollNumber || '';
  const isCodeIssuedState = Boolean(signedInUser && !isVerifiedState && status?.codeIssued);
  const isNoCodeState = Boolean(signedInUser && !isVerifiedState && !status?.codeIssued);

  const isLockedOut = lockoutSeconds > 0 || Boolean(status?.isLockedOut && lockoutSeconds > 0);
  const resendsRemaining = status?.resendsRemainingThisHour ?? 3;

  const handleGoogleLoginClick = async () => {
    if (authBusy) return;
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      const res = await onGoogleSignIn();
      if (!res.user && res.error) {
        setErrorMsg(res.error.displayText);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasteCode = async () => {
    setErrorMsg(null);
    try {
      if (!navigator.clipboard?.readText) {
        setErrorMsg('Clipboard paste is not supported in this browser. Please type the digits.');
        return;
      }
      const clip = await navigator.clipboard.readText();
      const digits = clip.replace(/\D/g, '').slice(0, 12);
      if (!digits) {
        setErrorMsg('Clipboard does not contain a numeric roll number.');
        return;
      }
      setNumericCodeInput(digits);
    } catch {
      setErrorMsg('Clipboard permission denied. Please paste manually into the box.');
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!signedInUser || verifyBusy || isLockedOut) return;

    const digitsOnly = numericCodeInput.replace(/\D/g, '').trim();
    if (!/^\d{6,12}$/.test(digitsOnly)) {
      setErrorMsg('Enter the numeric roll number sent to your email (digits only).');
      return;
    }

    setVerifyBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const result = await verifyPortalCode(digitsOnly);
      setStatus(result.status);
      setJustVerifiedRoll(result.link.rollNumber);
      onStatusUpdated(result.status);
      onUnlockComplete({
        link: result.link,
        record: result.record,
        status: result.status,
        targetModule,
      });
    } catch (err) {
      if (err instanceof PortalApiError) {
        if (typeof err.lockoutRemainingSeconds === 'number' && err.lockoutRemainingSeconds > 0) {
          setLockoutSeconds(err.lockoutRemainingSeconds);
        }
        if (err.code === 'CODE_EXPIRED' && status) {
          const next = { ...status, isExpired: true };
          setStatus(next);
          onStatusUpdated(next);
        } else if (typeof err.attemptsRemaining === 'number' && status) {
          const next = {
            ...status,
            attemptsRemaining: err.attemptsRemaining,
            isLockedOut: err.code === 'LOCKED_OUT',
            lockedUntilIso: err.lockedUntilIso ?? status.lockedUntilIso,
          };
          setStatus(next);
          onStatusUpdated(next);
        }
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not verify this numeric roll number. Please try again.',
      );
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleResendClick = async (forceRefreshToken = false) => {
    if (!signedInUser || resendBusy || cooldownSeconds > 0 || resendsRemaining <= 0) return;

    setResendBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      let accessToken = forceRefreshToken ? null : getCachedGoogleAccessToken();
      if (!accessToken) {
        accessToken = await requestFreshGoogleAccessToken();
      }

      let result;
      try {
        result = await resendPortalCode(accessToken);
      } catch (err) {
        if (
          err instanceof PortalApiError &&
          err.code === 'GMAIL_PERMISSION_REQUIRED' &&
          !forceRefreshToken
        ) {
          const fresh = await requestFreshGoogleAccessToken();
          result = await resendPortalCode(fresh);
        } else {
          throw err;
        }
      }

      setStatus(result.status);
      setCooldownSeconds(result.status.cooldownRemainingSeconds || 60);
      setLockoutSeconds(0);
      onStatusUpdated(result.status);
      setInfoMsg(
        `A fresh roll number has been emailed to ${result.maskedEmail}. Check spam if you don't see it.`,
      );
    } catch (err) {
      if (err instanceof PortalApiError) {
        if (typeof err.cooldownRemainingSeconds === 'number' && err.cooldownRemainingSeconds > 0) {
          setCooldownSeconds(err.cooldownRemainingSeconds);
        }
        if (err.code === 'RESEND_LIMIT_REACHED' && status) {
          const next = { ...status, resendsRemainingThisHour: 0 };
          setStatus(next);
          onStatusUpdated(next);
        }
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to resend your roll number right now.',
      );
    } finally {
      setResendBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-portal-modal-title"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto chat-scroll rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              {isVerifiedState ? (
                <Unlock className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="unlock-portal-modal-title"
                className="font-display text-base font-bold text-krmu-navy dark:text-white"
              >
                {headerTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isVerifiedState
                  ? 'Your account is verified (Demo-grade verification) for Student Dashboard and Campus Community.'
                  : 'Demo-grade verification required once per account to open Student Dashboard and Campus Community.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close unlock popup"
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Signed-out visitor */}
          {!signedInUser ? (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Sign in with Google to unlock Student Dashboard and Campus Community.
              </p>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleLoginClick()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-krmu-navy-light disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{authBusy ? 'Signing in with Google...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : statusLoading && !status ? (
            <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Checking unlock status...
            </p>
          ) : isVerifiedState ? (
            /* State C: Verified */
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100 space-y-1.5">
                <p className="flex items-center gap-1.5 font-display text-sm font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Portal verified and unlocked</span>
                </p>
                <p>
                  Roll number:{' '}
                  <strong className="font-mono">{verifiedRollDisplay}</strong>
                  {status?.selectedProgrammeName ? ` · ${status.selectedProgrammeName}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenModuleAfterUnlock(destinationModule);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <Unlock className="h-4 w-4" aria-hidden="true" />
                <span>Open {destinationLabel}</span>
              </button>
            </div>
          ) : isNoCodeState ? (
            /* State A: No roll number issued yet */
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Choose your course and complete the demo fee in Admission Helpdesk first. We
                will email a numeric roll number to your Google account so you can unlock this
                module.
              </p>

              <ol className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/50">
                <li className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>1 Signed in with Google (done)</span>
                </li>
                <li className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-400 text-[10px] font-bold">
                    2
                  </span>
                  <span>2 Choose your course and complete the demo fee</span>
                </li>
                <li className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[10px] font-bold dark:border-slate-600">
                    3
                  </span>
                  <span>3 Enter your roll number</span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onChooseCourse();
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                <span>Choose your course</span>
              </button>
            </div>
          ) : (
            /* State B: Roll number has been issued */
            <div className="space-y-4">
              <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs text-sky-950 dark:border-sky-800/60 dark:bg-sky-950/35 dark:text-sky-100 space-y-0.5">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Mail className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                  <span>Code sent to {status?.maskedEmail}</span>
                </p>
                {status?.selectedProgrammeName && (
                  <p className="text-[11px] opacity-90">
                    Course: <strong>{status.selectedProgrammeName}</strong>
                  </p>
                )}
              </div>

              {status?.isExpired && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100">
                  This code has expired. Tap <strong>Resend code</strong> below to receive a fresh
                  roll number.
                </div>
              )}

              {isLockedOut && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Too many incorrect attempts. Locked for{' '}
                    <strong>{formatDurationClock(lockoutSeconds)}</strong>.
                  </span>
                </div>
              )}

              <form onSubmit={handleVerifySubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="unlock-numeric-code-input"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                    <span>Enter your roll number</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="unlock-numeric-code-input"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="one-time-code"
                      disabled={isLockedOut}
                      value={numericCodeInput}
                      onChange={(e) => setNumericCodeInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="Digits only, e.g. 2026481927"
                      maxLength={12}
                      className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-base font-semibold tracking-widest text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:tracking-normal placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
                    />
                    <button
                      type="button"
                      disabled={isLockedOut}
                      onClick={() => void handlePasteCode()}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Paste</span>
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={
                    verifyBusy || isLockedOut || numericCodeInput.replace(/\D/g, '').length < 6
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>{verifyBusy ? 'Verifying...' : 'Verify and unlock'}</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <button
                  type="button"
                  disabled={resendBusy || cooldownSeconds > 0 || resendsRemaining <= 0}
                  onClick={() => void handleResendClick(false)}
                  className="inline-flex items-center gap-1.5 font-semibold text-krmu-navy hover:underline disabled:text-slate-400 disabled:no-underline dark:text-krmu-gold dark:disabled:text-slate-500"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${resendBusy ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {resendBusy
                      ? 'Sending...'
                      : cooldownSeconds > 0
                        ? `Resend code (${cooldownSeconds}s)`
                        : resendsRemaining <= 0
                          ? 'Resend limit reached (3/hr)'
                          : `Resend code (${resendsRemaining} left)`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onChangeCourse();
                  }}
                  className="text-xs font-medium text-slate-600 underline-offset-2 hover:underline dark:text-slate-300"
                >
                  Change my course
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
