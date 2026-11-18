import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  Lock,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  getCachedGoogleAccessToken,
  requestFreshGoogleAccessToken,
  type FirebaseAuthErrorInfo,
} from '../firebase';
import type { EnrollmentStatusSummary } from '../types/platform';
import { enrollInPortalCourse, PortalApiError } from '../utils/platformFirebase';
import { PROGRAMME_CATALOG, type ProgrammeCatalogItem } from '../utils/programmeCatalog';

interface SignedInUserBasic {
  uid: string;
  email: string;
  displayName: string;
}

export interface EnrollmentCompletionPayload {
  maskedEmail: string;
  programmeName: string;
  issuedAtIso: string;
  status: EnrollmentStatusSummary;
}

interface CourseEnrollmentFeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  signedInUser: SignedInUserBasic | null;
  initialCourseNameOrId?: string;
  onGoogleSignIn: () => Promise<{
    user: SignedInUserBasic | null;
    error?: FirebaseAuthErrorInfo | null;
  }>;
  onEnrollmentCompleted?: (payload: EnrollmentCompletionPayload) => void;
  onOpenUnlockForModule?: (target: 'student_dashboard' | 'campus_community') => void;
}

type ModalStep = 'course' | 'payment' | 'sent';

export function CourseEnrollmentFeeModal({
  isOpen,
  onClose,
  signedInUser,
  initialCourseNameOrId,
  onGoogleSignIn,
  onEnrollmentCompleted,
  onOpenUnlockForModule,
}: CourseEnrollmentFeeModalProps) {
  const [step, setStep] = useState<ModalStep>('course');
  const [selectedCourse, setSelectedCourse] = useState<ProgrammeCatalogItem>(
    PROGRAMME_CATALOG[0],
  );
  const [selectedArea, setSelectedArea] = useState<string>(
    PROGRAMME_CATALOG[0]?.area || 'Other',
  );
  const [emailConsentChecked, setEmailConsentChecked] = useState(false);

  const [busy, setBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsGmailReauth, setNeedsGmailReauth] = useState(false);
  const [sentMaskedEmail, setSentMaskedEmail] = useState<string>('');

  const programmeAreas = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const p of PROGRAMME_CATALOG) {
      const area = p.area || 'Other';
      if (!seen.has(area)) {
        seen.add(area);
        list.push(area);
      }
    }
    return list;
  }, []);

  const coursesInSelectedArea = useMemo(
    () =>
      PROGRAMME_CATALOG.filter(
        (p) => (p.area || 'Other') === selectedArea,
      ),
    [selectedArea],
  );

  useEffect(() => {
    if (!isOpen) return;
    setStep('course');
    setErrorMsg(null);
    setNeedsGmailReauth(false);
    setEmailConsentChecked(false);

    if (initialCourseNameOrId) {
      const needle = initialCourseNameOrId.trim().toLowerCase();
      const matched = PROGRAMME_CATALOG.find(
        (p) =>
          p.id.toLowerCase() === needle ||
          p.name.toLowerCase() === needle ||
          p.name.toLowerCase().includes(needle),
      );
      if (matched) {
        setSelectedCourse(matched);
        setSelectedArea(matched.area || 'Other');
      }
    }
  }, [isOpen, initialCourseNameOrId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

  const handleGoogleLoginClick = async () => {
    if (authBusy) return;
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      const result = await onGoogleSignIn();
      if (!result.user && result.error) {
        setErrorMsg(result.error.displayText);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCompleteDemoFeeAndSendEmail = async (forceRefreshToken = false) => {
    if (!signedInUser || busy) return;
    if (!emailConsentChecked) {
      setErrorMsg('Please confirm the demo fee step to email your roll number.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setNeedsGmailReauth(false);

    try {
      let accessToken = forceRefreshToken ? null : getCachedGoogleAccessToken();
      if (!accessToken) {
        accessToken = await requestFreshGoogleAccessToken();
      }

      let response;
      try {
        response = await enrollInPortalCourse(selectedCourse.id, accessToken);
      } catch (err) {
        const needsReauth =
          (err instanceof PortalApiError && err.code === 'GMAIL_PERMISSION_REQUIRED') ||
          (err instanceof Error && err.message.includes('GMAIL_PERMISSION_REQUIRED'));
        if (needsReauth && !forceRefreshToken) {
          const refreshedToken = await requestFreshGoogleAccessToken();
          response = await enrollInPortalCourse(selectedCourse.id, refreshedToken);
        } else {
          throw err;
        }
      }

      setSentMaskedEmail(response.maskedEmail);

      if (onEnrollmentCompleted) {
        onEnrollmentCompleted({
          maskedEmail: response.maskedEmail,
          programmeName: response.programmeName,
          issuedAtIso: response.issuedAtIso,
          status: response.status,
        });
      } else {
        setStep('sent');
      }
    } catch (err) {
      if (err instanceof PortalApiError && err.code === 'GMAIL_PERMISSION_REQUIRED') {
        setNeedsGmailReauth(true);
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to send your roll number via Gmail. Please retry.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-enrollment-title"
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto chat-scroll rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="course-enrollment-title"
                className="font-display text-base sm:text-lg font-bold text-krmu-navy dark:text-white"
              >
                Course Selection &amp; Demo Fee
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Demo-grade verification: choose your course and confirm the demo fee to receive a
                roll number on your signed-in email.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close enrollment modal"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 sm:p-6">
          {/* Step 1: Google Sign-In */}
          {!signedInUser ? (
            <div className="rounded-xl border border-krmu-navy/20 bg-slate-50 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-krmu-navy dark:text-krmu-gold" />
                <div className="space-y-1 text-xs">
                  <p className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                    Step 1 · Sign in with Google
                  </p>
                  <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                    Your numeric roll number is sent only to your verified Google email address.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleLoginClick()}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{authBusy ? 'Signing in with Google...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Signed in as <strong>{signedInUser.email}</strong>
                </span>
              </span>
              <span className="text-[11px] opacity-85">Code emailed to this address</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200 space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{errorMsg}</span>
              </div>
              {needsGmailReauth && signedInUser && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCompleteDemoFeeAndSendEmail(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Authorize Gmail &amp; Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Step 2: Select Course via Linked Programme Area & Specialisation Dropdowns */}
          {signedInUser && step === 'course' && (
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                Step 2 · Choose Your Course
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="enroll-programme-area"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Programme Area
                  </label>
                  <select
                    id="enroll-programme-area"
                    value={selectedArea}
                    onChange={(e) => {
                      const nextArea = e.target.value;
                      setSelectedArea(nextArea);
                      const firstMatch = PROGRAMME_CATALOG.find(
                        (p) => (p.area || 'Other') === nextArea,
                      );
                      if (firstMatch) {
                        setSelectedCourse(firstMatch);
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {programmeAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="enroll-programme-course"
                    className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Specialisation / Course
                  </label>
                  <select
                    id="enroll-programme-course"
                    value={selectedCourse.id}
                    onChange={(e) => {
                      const found = PROGRAMME_CATALOG.find((p) => p.id === e.target.value);
                      if (found) {
                        setSelectedCourse(found);
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {coursesInSelectedArea.map((prog) => (
                      <option key={prog.id} value={prog.id}>
                        {prog.name} ({prog.degreeLevel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/50 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                      {selectedCourse.name}
                    </p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        <span>School of {selectedCourse.school}</span>
                      </span>
                      <span>·</span>
                      <span>{selectedCourse.duration}</span>
                      <span>·</span>
                      <span>{selectedCourse.degreeLevel}</span>
                    </p>
                  </div>

                  <span className="shrink-0 font-mono text-xs sm:text-sm font-bold text-krmu-navy dark:text-krmu-gold">
                    {selectedCourse.feePerYear > 0
                      ? selectedCourse.feePerYearDisplay
                      : 'Fee on request'}
                  </span>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setStep('payment');
                    }}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <span>Continue to Demo Fee</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Demo Fee Confirmation (no card, UPI, or bank fields) */}
          {signedInUser && step === 'payment' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100">
                <p className="font-bold flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Demo fee. No real payment.</span>
                </p>
                <p className="mt-1 leading-relaxed text-[11px]">
                  This is a simulated admission fee confirmation. No card, UPI, or bank details
                  are collected, and zero real payment is processed.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/40 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">Course Selected</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-right">
                    {selectedCourse.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Annual Fee Reference
                  </span>
                  <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                    ₹{(selectedCourse.feePerYear || 0).toLocaleString('en-IN')} / year
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-slate-700">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    Demo Fee Amount Due Today
                  </span>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    ₹0 · Demo fee. No real payment.
                  </span>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={emailConsentChecked}
                  onChange={(e) => setEmailConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded accent-krmu-navy dark:accent-krmu-gold"
                />
                <span>
                  I understand this is a <strong>Demo fee. No real payment.</strong> Confirming
                  will issue a roll number on the server and email it via Gmail to{' '}
                  <strong className="text-krmu-navy dark:text-krmu-gold">
                    {signedInUser.email}
                  </strong>
                  .
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setStep('course')}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Course List</span>
                </button>

                <button
                  type="button"
                  disabled={busy || !emailConsentChecked}
                  onClick={() => void handleCompleteDemoFeeAndSendEmail(false)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-krmu-navy px-5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <MailCheck className="h-4 w-4" />
                  <span>
                    {busy ? 'Issuing & Emailing Roll Number...' : 'Confirm Demo Fee & Email Roll Number'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Fallback Step 4 (only shown if parent didn't close on completion) */}
          {signedInUser && step === 'sent' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100 space-y-2">
                <div className="flex items-start gap-3">
                  <MailCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-bold">
                      Your roll number has been emailed to {sentMaskedEmail}
                    </h3>
                    <p className="leading-relaxed">
                      Programme: <strong>{selectedCourse.name}</strong>. Didn&apos;t get it?
                      Check spam, or use Resend.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {onOpenUnlockForModule && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUnlockForModule('student_dashboard');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <Lock className="h-4 w-4" />
                      <span>Open Student Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUnlockForModule('campus_community');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-krmu-navy/30 bg-krmu-gold-soft/75 px-4 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200"
                    >
                      <Users className="h-4 w-4" />
                      <span>Open Campus Community</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
