import { onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Compass,
  ExternalLink,
  GraduationCap,
  Link2Off,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  ASSESSMENT_REPORT_SOURCES,
} from '../assessment/narrativeValidation';
import {
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  QUICK_INDICATIVE_LABEL,
} from '../assessment/questions';
import { auth, formatFirebaseAuthError, googleProvider } from '../firebase';
import type { ParentShareRecord } from '../types/platform';
import { fetchParentShareLink } from '../utils/platformFirebase';

interface SharedParentReportViewProps {
  shareId: string;
  onExitToPlatform: () => void;
}

export function SharedParentReportView({
  shareId,
  onExitToPlatform,
}: SharedParentReportViewProps) {
  const [signedInUid, setSignedInUid] = useState<string | null>(
    () => auth.currentUser?.uid ?? null,
  );
  const [authChecking, setAuthChecking] = useState<boolean>(
    () => !auth.currentUser,
  );
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<ParentShareRecord | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setSignedInUid(user?.uid ?? null);
      setAuthChecking(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (authChecking) return;
    if (!signedInUid) {
      setLoading(false);
      setRecord(null);
      return;
    }

    let active = true;
    setLoading(true);
    fetchParentShareLink(shareId)
      .then((res) => {
        if (active) {
          setRecord(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setRecord(null);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [authChecking, shareId, signedInUid]);

  const handleSignInToView = async () => {
    setSigningIn(true);
    setSignInError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const info = formatFirebaseAuthError(err);
      setSignInError(info.displayText);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExitToPlatform}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Open KRMU Campus Platform</span>
          </button>
          <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            Parent / Guardian Shared View
          </span>
        </div>

        {/* Mandatory Disclaimer */}
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <span>{ASSESSMENT_GUIDANCE_DISCLAIMER}</span>
        </div>

        {authChecking || loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <Loader2 className="h-6 w-6 animate-spin text-krmu-navy dark:text-krmu-gold" />
            <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
              Loading shared Career-Fit summary...
            </p>
          </div>
        ) : !signedInUid ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <ShieldCheck className="mx-auto h-8 w-8 text-krmu-navy dark:text-krmu-gold" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Sign in with Google to view this shared report
            </h2>
            <p className="mx-auto max-w-md text-xs text-slate-600 dark:text-slate-300">
              Shared summaries require a signed-in Google account so student assessment data is never publicly readable.
            </p>
            {signInError && (
              <div
                role="alert"
                className="mx-auto max-w-md rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
              >
                <span className="break-all">{signInError}</span>
              </div>
            )}
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignInToView()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : !record ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center dark:border-rose-900/60 dark:bg-slate-900 space-y-3">
            <Link2Off className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              This share link is unavailable
            </h2>
            <p className="mx-auto max-w-md text-xs text-slate-600 dark:text-slate-300">
              The link may have expired after 7 days or been revoked by the student. Ask the student to generate a fresh link if needed.
            </p>
            <button
              type="button"
              onClick={onExitToPlatform}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950"
            >
              <span>Go to KRMU Platform Hub</span>
            </button>
          </div>
        ) : (
          (() => {
            const isQuickShare = record.assessmentType === 'quick' || record.statusLabel === 'Indicative';
            return (
              <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-krmu-navy dark:text-krmu-gold">
                      K.R. Mangalam University · Shared Summary
                    </p>
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                        isQuickShare
                          ? 'border border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200'
                          : 'border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                      }`}
                    >
                      {isQuickShare ? 'Quick Assessment · Indicative' : 'Detailed Assessment'}
                    </span>
                  </div>
                  <h1 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {record.firstName}&apos;s Career-Fit Summary ({record.level})
                  </h1>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {isQuickShare
                      ? 'Shows first name, indicative fit levels, and top recommendations · '
                      : 'Shows first name, scores, and top recommendations only · '}
                    Link expires {new Date(record.expiresAtIso).toLocaleDateString('en-IN')}
                  </p>
                  {isQuickShare && (
                    <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                      {record.indicativeNote || QUICK_INDICATIVE_LABEL}
                    </div>
                  )}
                </div>

                {!isQuickShare && (record.aptitudeByArea.length > 0 || record.interestProfile.length > 0) && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                        <BarChart3 className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Aptitude by Area</span>
                      </p>
                      <div className="space-y-2.5">
                        {record.aptitudeByArea.map((a) => (
                          <div key={a.area} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>{a.label}</span>
                              <span className="font-mono font-bold">{a.percent}%</span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-krmu-navy dark:bg-krmu-gold"
                                style={{ width: `${Math.max(4, a.percent)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                        <Compass className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Interest Profile</span>
                      </p>
                      <div className="space-y-2.5">
                        {record.interestProfile.map((i) => (
                          <div key={i.dimension} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>{i.dimension}</span>
                              <span className="font-mono font-bold">{i.percent}%</span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className="h-full rounded-full bg-amber-600 dark:bg-amber-400"
                                style={{ width: `${Math.max(4, i.percent)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <h2 className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100">
                    <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                    <span>Top Programme Recommendations</span>
                  </h2>
                  {record.topRecommendations.map((rec, idx) => (
                    <div
                      key={rec.programmeId}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-700 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            #{idx + 1} {rec.programmeName}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            School of {rec.school} · {rec.duration} · 2026-27 Fee: {rec.feePerYearDisplay} (Confirm with admissions)
                          </p>
                        </div>
                        {isQuickShare || typeof rec.matchPercentage !== 'number' ? (
                          <span className="shrink-0 rounded-lg border border-krmu-gold/50 bg-amber-50 px-2.5 py-1 text-xs font-bold text-krmu-navy dark:bg-slate-800 dark:text-krmu-gold">
                            {rec.fitLevel || 'Possible fit'}
                          </span>
                        ) : (
                          <span className="font-display text-lg font-extrabold text-krmu-navy dark:text-krmu-gold">
                            {rec.matchPercentage}%
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        Eligibility: {rec.eligibilityStatus}
                      </p>
                      {rec.reasons?.length > 0 && (
                        <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                          {rec.reasons.map((reason, rIdx) => (
                            <li key={rIdx}>• {reason}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Sources:{' '}
                    {ASSESSMENT_REPORT_SOURCES.map((s) => s.url).join(' · ')}
                  </div>
                  <a
                    href="https://admissions.krmangalam.edu.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <span>Apply on Official Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
