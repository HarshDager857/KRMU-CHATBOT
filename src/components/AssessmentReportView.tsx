import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  GraduationCap,
  Info,
  Link2Off,
  Loader2,
  Printer,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  buildCareerFitReportPdf,
  buildPlainTextReportSummary,
  buildPrintableReportHtml,
  triggerPdfBlobDownload,
} from '../utils/careerReportPdf';
import { trackDailyStat } from '../utils/dailyStatsClient';
import {
  ASSESSMENT_REPORT_SOURCES,
  GROUNDED_SCHOLARSHIP_NOTE,
  type AssessmentNarrativePayload,
} from '../assessment/narrativeValidation';
import {
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  QUICK_INDICATIVE_LABEL,
  QUICK_UPGRADE_BANNER,
} from '../assessment/questions';
import type { CareerFitAssessmentResult } from '../assessment/scoring';
import { GOOGLE_SHEET_WEBHOOK_URL, HELPLINE_NUMBER } from '../config/helpdeskConfig';
import type {
  AgeAttestation,
  AptitudeReviewExplanation,
  AssessmentBudgetTier,
  AssessmentFuturePlan,
} from '../types/platform';
import {
  PARENT_SHARE_LOCAL_KEYS,
  createEscalationInFirestore,
  createParentShareLink,
  logAnalyticsEvent,
  revokeParentShareLink,
} from '../utils/platformFirebase';

interface AssessmentReportViewProps {
  firstName: string;
  ageGroup: AgeAttestation;
  shareConsent: boolean;
  storageConsent: boolean;
  futurePlan: AssessmentFuturePlan;
  result: CareerFitAssessmentResult;
  aptitudeExplanations?: AptitudeReviewExplanation[];
  narrative: AssessmentNarrativePayload | null;
  narrativeLoading: boolean;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  savingFirestore: boolean;
  savedDocId: string | null;
  saveError: string | null;
  primaryNotice?: string | null;
  upgradedFromQuick?: boolean;
  onContinueToDetailed?: () => void;
  onRequestSignIn: () => void;
  onRetake: () => void;
  onAskKavyaAboutProgramme: (question: string) => void;
  onOpenEligibilityWithIds: (programmeIds: string[]) => void;
}

const BUDGET_LABELS: Record<AssessmentBudgetTier, string> = {
  under_1_5_lakh: 'Under ₹1.5 lakh / year',
  '1_5_to_2_5_lakh': '₹1.5 – ₹2.5 lakh / year',
  above_2_5_lakh: 'Above ₹2.5 lakh / year',
  flexible: 'Flexible budget',
};

function getEligibilityBadgeClasses(status: string): string {
  if (status === 'Eligible') {
    return 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200';
  }
  if (status === 'Potentially eligible, additional verification required') {
    return 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200';
  }
  if (status === 'More information required') {
    return 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200';
  }
  return 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200';
}

export function AssessmentReportView({
  firstName,
  ageGroup,
  shareConsent,
  storageConsent,
  futurePlan,
  result,
  aptitudeExplanations = [],
  narrative,
  narrativeLoading,
  signedInUser,
  savingFirestore,
  savedDocId,
  saveError,
  primaryNotice,
  upgradedFromQuick = false,
  onContinueToDetailed,
  onRequestSignIn,
  onRetake,
  onAskKavyaAboutProgramme,
  onOpenEligibilityWithIds,
}: AssessmentReportViewProps) {
  const isQuick = result.assessmentType === 'quick';
  const [expandedBreakdownId, setExpandedBreakdownId] = useState<string | null>(
    result.topRecommendations[0]?.programmeId ?? null,
  );
  const [showIneligibleList, setShowIneligibleList] = useState(false);
  const [showAptitudeExplanations, setShowAptitudeExplanations] = useState(false);

  // Counsellor escalation modal/inline drawer (only active if shareConsent === true)
  const [counsellorOpen, setCounsellorOpen] = useState(false);
  const [counsellorPhone, setCounsellorPhone] = useState('');
  const [counsellorEmail, setCounsellorEmail] = useState(signedInUser?.email || '');
  const [counsellorNote, setCounsellorNote] = useState('');
  const [counsellorSubmitting, setCounsellorSubmitting] = useState(false);
  const [counsellorError, setCounsellorError] = useState('');
  const [counsellorSubmitted, setCounsellorSubmitted] = useState(false);

  // Parent share link state
  const [creatingShare, setCreatingShare] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [activeShare, setActiveShare] = useState<{
    shareId: string;
    revokeKey: string | null;
    shareUrl: string;
    expiresAtIso: string;
    revoked: boolean;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [revokingShare, setRevokingShare] = useState(false);

  // Rule-based strengths fallback when narrative isn't used
  const sortedAptitudes = [...result.aptitudeByArea].sort((a, b) => b.percent - a.percent);
  const sortedInterests = [...result.interestProfile].sort((a, b) => b.percent - a.percent);
  const highWorkStyles = result.workStyleIndicators.filter((w) => w.level !== 'low');

  const ruleBasedStrengths = [
    sortedAptitudes[0]
      ? `Top aptitude area: ${sortedAptitudes[0].label} (${sortedAptitudes[0].percent}%).`
      : 'Completed multi-area aptitude reflection.',
    sortedInterests[0]
      ? `Strongest interest themes: ${result.topInterestDimensions.join(' & ')} (${sortedInterests[0].percent}%).`
      : 'Explored People, Data, Things, and Ideas interest pairs.',
    highWorkStyles.length > 0
      ? `Notable campus work-style strengths: ${highWorkStyles.map((w) => `${w.label} (${w.level})`).join(', ')}.`
      : 'Balanced campus situational judgement approach across all four styles.',
  ];

  const displayedStrengths = narrative?.strengths ?? ruleBasedStrengths;
  const narrativeByProgId = new Map(
    (narrative?.programmeNarratives ?? []).map((item) => [item.programmeId, item]),
  );

  // PDF download & fallback state
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<
    { type: 'success' | 'error'; message: string } | null
  >(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    setPdfStatus(null);

    type InterventionReportLike = {
      type?: string;
      body?: { id?: string; message?: string };
    };
    type ReportingObserverCtor = new (
      cb: (reports: InterventionReportLike[]) => void,
      opts?: { types?: string[]; buffered?: boolean },
    ) => { observe: () => void; disconnect: () => void };

    let observer: { observe: () => void; disconnect: () => void } | null = null;
    let interventionBlockedReason: string | null = null;

    try {
      // Yield one tick so the button renders its loading state while jsPDF builds
      await new Promise<void>((resolve) => window.setTimeout(resolve, 16));

      const { blob, fileName } = buildCareerFitReportPdf({
        firstName,
        futurePlan,
        result,
        narrative,
      });

      const ReportingObs = (
        window as unknown as { ReportingObserver?: ReportingObserverCtor }
      ).ReportingObserver;

      if (typeof ReportingObs === 'function') {
        try {
          observer = new ReportingObs(
            (reports) => {
              for (const rep of reports) {
                const bodyId = String(rep.body?.id || '');
                const bodyMsg = String(rep.body?.message || '');
                if (
                  bodyId === 'DownloadDisallowed' ||
                  /download/i.test(bodyMsg)
                ) {
                  interventionBlockedReason =
                    bodyMsg || 'Download was disallowed by browser or frame sandbox.';
                }
              }
            },
            { types: ['intervention'], buffered: false },
          );
          observer.observe();
        } catch {
          observer = null;
        }
      }

      triggerPdfBlobDownload(blob, fileName);

      if (observer) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 150));
      }

      if (interventionBlockedReason) {
        throw new Error(interventionBlockedReason);
      }

      setPdfStatus({
        type: 'success',
        message: 'Report downloaded',
      });
      trackDailyStat('report_downloaded', { action: 'pdf' });
    } catch (err) {
      console.error('Career-Fit assessment PDF download failed:', err);
      const detail =
        err instanceof Error && err.message
          ? err.message
          : 'Your browser or embedded preview blocked the automatic download.';
      setPdfStatus({
        type: 'error',
        message: `Could not download the PDF automatically (${detail}). Use one of the fallback options below:`,
      });
    } finally {
      if (observer) {
        try {
          observer.disconnect();
        } catch {
          // Ignore disconnect error
        }
      }
      setDownloadingPdf(false);
    }
  };

  const handleOpenPrintableReport = () => {
    try {
      const html = buildPrintableReportHtml({
        firstName,
        futurePlan,
        result,
        narrative,
      });
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
        printWin.opener = null;
        printWin.focus();
        trackDailyStat('report_downloaded', { action: 'printable' });
        return;
      }

      const htmlBlob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(htmlBlob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      trackDailyStat('report_downloaded', { action: 'printable' });
    } catch (err) {
      console.error('Failed to open printable report in a new tab:', err);
      setPdfStatus({
        type: 'error',
        message:
          'Could not open a new tab in this view. Please use "Copy report summary" instead.',
      });
    }
  };

  const handleCopyReportSummary = async () => {
    const text = buildPlainTextReportSummary({
      firstName,
      futurePlan,
      result,
      narrative,
    });
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopiedSummary(true);
      trackDailyStat('report_downloaded', { action: 'copy_summary' });
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch (err) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) {
          throw err;
        }
        setCopiedSummary(true);
        trackDailyStat('report_downloaded', { action: 'copy_summary' });
        window.setTimeout(() => setCopiedSummary(false), 2500);
      } catch (fallbackErr) {
        console.error('Failed to copy report summary to clipboard:', fallbackErr);
        setPdfStatus({
          type: 'error',
          message:
            'Could not copy to the clipboard. Try "Open printable report" instead.',
        });
      }
    }
  };

  const handleCreateParentShare = async () => {
    setCreatingShare(true);
    setShareError(null);
    try {
      const created = await createParentShareLink({
        ownerUserId: signedInUser?.uid ?? null,
        firstName: firstName.trim() || 'Student',
        level: result.level,
        assessmentType: result.assessmentType,
        statusLabel: result.statusLabel,
        indicativeNote: isQuick ? QUICK_INDICATIVE_LABEL : undefined,
        aptitudeByArea: isQuick
          ? []
          : result.aptitudeByArea.map((a) => ({
              area: a.area,
              label: a.label,
              percent: a.percent,
            })),
        interestProfile: isQuick
          ? []
          : result.interestProfile.map((i) => ({
              dimension: i.dimension,
              percent: i.percent,
            })),
        workStyleIndicators: result.workStyleIndicators.map((w) => ({
          style: w.style,
          label: w.label,
          level: w.level,
        })),
        topRecommendations: result.topRecommendations.map((r) => ({
          programmeId: r.programmeId,
          programmeName: r.programmeName,
          school: r.school,
          degreeLevel: r.degreeLevel,
          duration: r.duration,
          feePerYearDisplay: r.feePerYearDisplay,
          fitLevel: r.fitLevel,
          ...(isQuick || typeof r.matchPercentage !== 'number'
            ? {}
            : { matchPercentage: r.matchPercentage }),
          eligibilityStatus: r.eligibilityStatus,
          reasons: isQuick ? [r.oneLineReason] : r.breakdown.contributingFactors.slice(0, 3),
        })),
      });

      if (typeof window !== 'undefined' && created.revokeKey) {
        try {
          const existingRaw = window.localStorage.getItem(PARENT_SHARE_LOCAL_KEYS);
          const map = existingRaw ? (JSON.parse(existingRaw) as Record<string, string>) : {};
          map[created.shareId] = created.revokeKey;
          window.localStorage.setItem(PARENT_SHARE_LOCAL_KEYS, JSON.stringify(map));
        } catch {
          // Ignore storage error
        }
      }

      setActiveShare({
        ...created,
        revoked: false,
      });
      trackDailyStat('report_shared', { action: 'parent_share' });
    } catch {
      setShareError('Unable to create parent link right now. Please try again.');
    } finally {
      setCreatingShare(false);
    }
  };

  const handleRevokeShare = async () => {
    if (!activeShare || activeShare.revoked) return;
    setRevokingShare(true);
    setShareError(null);
    try {
      await revokeParentShareLink(activeShare.shareId, activeShare.revokeKey);
      setActiveShare((prev) => (prev ? { ...prev, revoked: true } : null));
    } catch {
      setShareError('Could not revoke the share link. Please try again.');
    } finally {
      setRevokingShare(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!activeShare) return;
    try {
      await navigator.clipboard.writeText(activeShare.shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmitCounsellor = async (e: FormEvent) => {
    e.preventDefault();
    if (!shareConsent) return;
    setCounsellorError('');

    const normalizedPhone = counsellorPhone.trim().replace(/[\s-]/g, '');
    const indianMobileMatch = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(normalizedPhone);
    if (!indianMobileMatch) {
      setCounsellorError(
        'Please enter a valid 10-digit Indian mobile number (starting with 6–9).',
      );
      return;
    }
    const validPhone = indianMobileMatch[1];
    const cleanName = (firstName.trim() || 'Student').slice(0, 120);
    const topProg = result.topRecommendations[0]?.programmeName || 'Career-Fit Guidance';

    const compactSummary = (
      isQuick
        ? [
            `Quick Career-Fit Summary (${result.level}, Indicative)`,
            `Top Matches: ${result.topRecommendations
              .map((r) => `${r.programmeName} (${r.fitLevel}, ${r.eligibilityStatus})`)
              .join('; ')}`,
            `Plan: Budget=${BUDGET_LABELS[futurePlan.budget]}, Scholarship=${futurePlan.scholarshipNeed ? 'Yes' : 'No'}, Hostel=${futurePlan.hostelNeed ? 'Yes' : 'No'}`,
            counsellorNote.trim() ? `Student note: ${counsellorNote.trim()}` : '',
          ]
        : [
            `Detailed Career-Fit Report (${result.level}, Detailed)`,
            `Aptitude: ${result.aptitudeByArea.map((a) => `${a.area}:${a.percent}%`).join(', ')}`,
            `Top Interests: ${result.topInterestDimensions.join(' & ')}`,
            `Top Matches: ${result.topRecommendations
              .map((r) => `${r.programmeName} (${r.matchPercentage ?? 0}%, ${r.eligibilityStatus})`)
              .join('; ')}`,
            `Plan: Budget=${BUDGET_LABELS[futurePlan.budget]}, Scholarship=${futurePlan.scholarshipNeed ? 'Yes' : 'No'}, Hostel=${futurePlan.hostelNeed ? 'Yes' : 'No'}`,
            counsellorNote.trim() ? `Student note: ${counsellorNote.trim()}` : '',
          ]
    )
      .filter(Boolean)
      .join(' | ')
      .slice(0, 950);

    setCounsellorSubmitting(true);
    try {
      const webhookUrl = GOOGLE_SHEET_WEBHOOK_URL.trim();
      let webhookSent = false;
      if (webhookUrl) {
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
              name: cleanName,
              phone: validPhone,
              email: counsellorEmail.trim(),
              programme: topProg,
              category: 'Career-Fit Assessment',
              situation: 'Report Counsellor Review',
              assessmentType: result.assessmentType,
              assessmentStatus: result.statusLabel,
              query: compactSummary,
            }),
          });
          webhookSent = true;
        } catch {
          webhookSent = false;
        }
      }

      await createEscalationInFirestore({
        name: cleanName,
        phone: validPhone,
        email: counsellorEmail.trim(),
        programme: topProg,
        category: 'Career-Fit Assessment',
        situation: 'Report Counsellor Review',
        assessmentType: result.assessmentType,
        assessmentStatus: result.statusLabel,
        query: compactSummary,
        webhookSent,
      });

      void logAnalyticsEvent('escalation_created', {
        module: 'career_assessment',
        assessmentType: result.assessmentType,
        label: 'report_counsellor',
      });
      trackDailyStat('report_shared', {
        action: 'counsellor_share',
        assessmentType: result.assessmentType,
      });
      setCounsellorSubmitted(true);
    } catch {
      setCounsellorError(
        `Could not submit request right now. You can also call admissions directly on ${HELPLINE_NUMBER}.`,
      );
    } finally {
      setCounsellorSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Mandatory Result Disclaimer */}
      <div
        role="note"
        className="print-avoid-break flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200 print:border-amber-400 print:bg-amber-50 print:text-slate-900"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
        <span>{ASSESSMENT_GUIDANCE_DISCLAIMER}</span>
      </div>

      {primaryNotice && (
        <div
          role="status"
          className="print:hidden flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>{primaryNotice}</span>
        </div>
      )}

      {/* Report Cover / Summary Header */}
      <div className="print-avoid-break rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/40 print:border-slate-300 print:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-krmu-navy dark:text-krmu-gold">
                K.R. Mangalam University · {isQuick ? 'Quick Assessment Summary' : 'Detailed Guidance Report'}
              </p>
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                  isQuick
                    ? 'border border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200'
                    : 'border border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                }`}
              >
                {isQuick ? 'Quick · Indicative' : 'Detailed'}
              </span>
              {upgradedFromQuick && !isQuick && (
                <span className="rounded-md border border-krmu-gold/50 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  Upgraded from Quick
                </span>
              )}
            </div>
            <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white print:text-slate-900">
              {firstName.trim() || 'Student'}&apos;s Career-Fit {isQuick ? 'Summary' : 'Profile'} ({result.level})
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 print:text-slate-700">
              Preferred City: {futurePlan.preferredCity || 'Any'} · Budget:{' '}
              {BUDGET_LABELS[futurePlan.budget]} · Scholarship Interest:{' '}
              {futurePlan.scholarshipNeed ? 'Yes' : 'No'} · Hostel Interest:{' '}
              {futurePlan.hostelNeed ? 'Yes' : 'No'}
            </p>
          </div>
          <span className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
            Generated {new Date().toLocaleDateString('en-IN')}
          </span>
        </div>

        {isQuick && (
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs font-semibold text-sky-950 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-100">
            {QUICK_INDICATIVE_LABEL}
          </div>
        )}

        {/* Account Save Status (hidden when printing) */}
        <div className="mt-3 print:hidden">
          {ageGroup === 'under_18_with_guardian' ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
              <strong>Under-18 privacy protection:</strong> Results are shown in this browser session only and are not stored in a cloud account.
            </div>
          ) : !storageConsent ? (
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              Storage consent was not enabled — this report is visible in your current browser session only.
            </div>
          ) : signedInUser ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                {savingFirestore
                  ? 'Saving report summary to your signed-in profile...'
                  : savedDocId
                    ? `Saved to your KRMU account${shareConsent ? ' (shared with admissions insights)' : ' (private — not shared with staff)'}.`
                    : saveError || 'Ready.'}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <span>Guest session only (not saved to a cloud profile).</span>
              <button
                type="button"
                onClick={onRequestSignIn}
                className="inline-flex items-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <span>Sign in (18+) to save</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Primary Action Toolbar (hidden when printing) */}
      <div className="print:hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap gap-2.5">
          <a
            href="https://admissions.krmangalam.edu.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            <span>Apply now</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            disabled={!shareConsent}
            onClick={() => setCounsellorOpen((v) => !v)}
            title={
              shareConsent
                ? 'Request an admissions counsellor callback with your report summary'
                : 'Enable sharing consent in Stage 1 to send your report summary to a counsellor'
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-krmu-navy bg-white px-4 py-2 text-xs font-semibold text-krmu-navy hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-krmu-gold dark:bg-slate-900 dark:text-krmu-gold dark:hover:bg-slate-800"
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Talk to a counsellor</span>
          </button>

          <button
            type="button"
            disabled={downloadingPdf}
            aria-busy={downloadingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-65 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {downloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{downloadingPdf ? 'Creating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            disabled={creatingShare}
            onClick={() => void handleCreateParentShare()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {creatingShare ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span>{activeShare && !activeShare.revoked ? 'Create new parent link' : 'Share with parents'}</span>
          </button>
        </div>

        {pdfStatus?.type === 'success' && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{pdfStatus.message}</span>
          </div>
        )}

        {pdfStatus?.type === 'error' && (
          <div
            role="alert"
            className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-100"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <p className="font-medium leading-relaxed">{pdfStatus.message}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleOpenPrintableReport}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Open printable report</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyReportSummary()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {copiedSummary ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedSummary ? 'Report summary copied' : 'Copy report summary'}</span>
              </button>
            </div>
          </div>
        )}

        {!shareConsent && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            <strong>Note:</strong> &ldquo;Talk to a counsellor&rdquo; attaches your report summary and is disabled because sharing consent with the admissions team was not ticked in Stage 1. You can still call{' '}
            <span className="font-mono font-semibold">{HELPLINE_NUMBER}</span> directly.
          </p>
        )}

        {shareError && (
          <p className="text-xs text-rose-700 dark:text-rose-300">{shareError}</p>
        )}

        {/* Active 24-Char Expiring Parent Share Panel */}
        {activeShare && (
          <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs dark:border-sky-800/70 dark:bg-sky-950/35 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-sky-950 dark:text-sky-100">
                {activeShare.revoked
                  ? 'Parent share link revoked'
                  : 'Parent report link ready (expires in 7 days)'}
              </p>
              {!activeShare.revoked && (
                <button
                  type="button"
                  disabled={revokingShare}
                  onClick={() => void handleRevokeShare()}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-300"
                >
                  <Link2Off className="h-3 w-3" />
                  <span>{revokingShare ? 'Revoking...' : 'Revoke link'}</span>
                </button>
              )}
            </div>

            {!activeShare.revoked ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={activeShare.shareUrl}
                    aria-label="Parent share link URL"
                    className="flex-1 min-w-[200px] rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:border-sky-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="inline-flex items-center gap-1 rounded-lg bg-krmu-navy px-3 py-1.5 text-[11px] font-semibold text-white dark:bg-krmu-gold dark:text-slate-950"
                  >
                    {copiedShare ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedShare ? 'Copied' : 'Copy link'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-sky-900/90 dark:text-sky-200">
                  Shows only your first name, scores, and programme recommendations. Valid until{' '}
                  {new Date(activeShare.expiresAtIso).toLocaleDateString('en-IN')}.
                </p>
              </>
            ) : (
              <p className="text-[11px] text-rose-800 dark:text-rose-200">
                This link has been deactivated and can no longer be viewed.
              </p>
            )}
          </div>
        )}

        {/* Inline Counsellor Escalation Drawer (shareConsent-gated) */}
        {counsellorOpen && shareConsent && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
            {counsellorSubmitted ? (
              <div className="flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">
                    Your report summary has been sent to the KRMU admissions team!
                  </p>
                  <p className="mt-0.5 text-emerald-800 dark:text-emerald-300">
                    A human counsellor will review your scores and contact you. Helpline:{' '}
                    <span className="font-mono font-semibold">{HELPLINE_NUMBER}</span>
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitCounsellor} className="space-y-3">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Request Human Counsellor Review (includes your Career-Fit summary)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      10-digit Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={counsellorPhone}
                      onChange={(e) => setCounsellorPhone(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Email (optional)
                    </label>
                    <input
                      type="email"
                      value={counsellorEmail}
                      onChange={(e) => setCounsellorEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Specific question for the counsellor (optional)
                  </label>
                  <input
                    type="text"
                    value={counsellorNote}
                    onChange={(e) => setCounsellorNote(e.target.value)}
                    placeholder="e.g. Confirm eligibility criteria or scholarship slab"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                {counsellorError && (
                  <p className="text-xs text-rose-700 dark:text-rose-300">{counsellorError}</p>
                )}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCounsellorOpen(false)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={counsellorSubmitting}
                    className="rounded-lg bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                  >
                    {counsellorSubmitting ? 'Sending...' : 'Send Report Summary'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {isQuick ? (
        /* STRICT ONE-PAGE QUICK SUMMARY (NO EXACT PERCENTAGES) */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
              <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900">
                Top 3 Programme Recommendations (Indicative)
              </h4>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenEligibilityWithIds(
                  result.topRecommendations.map((r) => r.programmeId),
                )
              }
              className="print:hidden text-xs font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
            >
              Open in Eligibility Checker
            </button>
          </div>

          <div className="space-y-3">
            {result.topRecommendations.slice(0, 3).map((rec, index) => (
              <div
                key={rec.programmeId}
                className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 print:border-slate-300 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-krmu-navy text-xs font-bold text-krmu-gold">
                        #{index + 1}
                      </span>
                      <h5 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white print:text-slate-900">
                        {rec.programmeName}
                      </h5>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-700">
                      School of {rec.school} · {rec.degreeLevel} · Duration: {rec.duration}
                    </p>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 print:text-slate-900">
                      2026-27 Fee: {rec.feePerYearDisplay}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        (confirm with admissions)
                      </span>
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      rec.fitLevel === 'Strong fit'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : rec.fitLevel === 'Good fit'
                          ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/50 dark:text-sky-200'
                          : 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {rec.fitLevel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getEligibilityBadgeClasses(rec.eligibilityStatus)}`}
                  >
                    Eligibility: {rec.eligibilityStatus}
                  </span>
                </div>
                {rec.eligibilityReasons.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-700">
                    {rec.eligibilityReasons.join(' ')}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800/40">
                  <p className="text-slate-700 dark:text-slate-200">{rec.oneLineReason}</p>
                  <button
                    type="button"
                    onClick={() =>
                      onAskKavyaAboutProgramme(
                        `Tell me about ${rec.programmeName} eligibility, 2026-27 fees, and admission process.`,
                      )
                    }
                    className="print:hidden inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-krmu-navy border border-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-krmu-gold dark:border-slate-700"
                  >
                    <span>Ask Kavya</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Upgrade Banner with Continue to Detailed Assessment */}
          <div className="print-avoid-break rounded-2xl border-2 border-krmu-navy/25 bg-gradient-to-r from-krmu-navy/5 via-sky-50 to-amber-50/60 p-4 sm:p-5 dark:border-krmu-gold/40 dark:from-slate-900 dark:via-slate-800/80 dark:to-slate-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-krmu-navy dark:text-krmu-gold">
                  Want deeper programme insights?
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {QUICK_UPGRADE_BANNER}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Your Quick Assessment answers and eligibility details are carried forward automatically, so you only answer the remaining questions.
                </p>
              </div>
              {onContinueToDetailed && (
                <button
                  type="button"
                  onClick={onContinueToDetailed}
                  className="print:hidden inline-flex shrink-0 min-h-[42px] items-center justify-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>Continue to Detailed Assessment</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Excluded programmes notice (No % shown) */}
          {result.flaggedIneligibleProgrammes.length > 0 && (
            <div className="print:hidden rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowIneligibleList((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  Programmes Excluded by Published Eligibility Criteria (
                  {result.flaggedIneligibleProgrammes.length})
                </span>
                <span>{showIneligibleList ? 'Hide' : 'Show'}</span>
              </button>

              {showIneligibleList && (
                <ul className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  {result.flaggedIneligibleProgrammes.map((item) => (
                    <li
                      key={item.programmeId}
                      className="rounded-lg bg-rose-50/70 px-3 py-2 text-xs text-rose-950 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <span className="font-semibold">{item.programmeName}</span>{' '}
                      <span className="text-[11px] opacity-80">(Excluded): </span>
                      <span className="text-[11px]">{item.eligibilityReasons.join(' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Repeat Result Disclaimer at Footer */}
          <div className="print-avoid-break flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0" />
              {ASSESSMENT_GUIDANCE_DISCLAIMER}
            </span>

            <button
              type="button"
              onClick={onRetake}
              className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retake Quick Assessment</span>
            </button>
          </div>
        </div>
      ) : (
        /* FULL 2-3 PAGE DETAILED ASSESSMENT REPORT */
        <>
          {/* SECTION 1: Strengths & Aptitude Bar Chart (Page 1) */}
          <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900">
                  1. Your Key Strengths
                </h4>
              </div>
              {narrativeLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 print:hidden">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Personalising insights...
                </span>
              )}
            </div>

            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 print:text-slate-800">
              {displayedStrengths.map((str, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-krmu-gold" />
                  <span>{str}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Aptitude Bar Chart + Interest Profile Chart */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Aptitude Bar Chart */}
            <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
              <div className="mb-3 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900">
                  2. Aptitude Bar Chart
                </h4>
              </div>
              <div className="space-y-3" role="img" aria-label="Aptitude scores bar chart">
                {result.aptitudeByArea.map((area) => (
                  <div key={area.area} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 print:text-slate-800">
                        {area.label}
                      </span>
                      <span className="font-mono font-bold text-krmu-navy tabular-nums dark:text-krmu-gold">
                        {area.percent}% ({area.correct}/{area.total})
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 print:bg-slate-200">
                      <div
                        className="h-full rounded-full bg-krmu-navy dark:bg-krmu-gold print:bg-krmu-navy"
                        style={{ width: `${Math.max(4, area.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Interest Profile Chart */}
            <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
              <div className="mb-3 flex items-center gap-2">
                <Compass className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900">
                  3. Interest Profile Chart
                </h4>
              </div>
              <div className="space-y-3" role="img" aria-label="Interest profile bar chart">
                {result.interestProfile.map((item) => (
                  <div key={item.dimension} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 print:text-slate-800">
                        {item.dimension}
                      </span>
                      <span className="font-mono font-bold text-slate-800 tabular-nums dark:text-slate-100">
                        {item.percent}% ({item.rawCount}/{item.appearances})
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 print:bg-slate-200">
                      <div
                        className="h-full rounded-full bg-amber-600 dark:bg-amber-400 print:bg-amber-600"
                        style={{ width: `${Math.max(4, item.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
                Work preferences: <span className="capitalize">{result.preferenceProfile.creativeVsStructured}</span> ·{' '}
                <span className="capitalize">{result.preferenceProfile.leaderVsSpecialist}</span>
              </p>
            </div>
          </div>

          {/* Work-style Indicators */}
          <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-slate-300">
            <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900 mb-2.5">
              4. Work-style Indicators (Qualitative — No Total Score)
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {result.workStyleIndicators.map((ws) => (
                <div
                  key={ws.style}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40 print:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white print:text-slate-900">
                      {ws.label}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ws.level === 'high'
                          ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200'
                          : ws.level === 'medium'
                            ? 'bg-sky-100 text-sky-900 dark:bg-sky-900/60 dark:text-sky-200'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {ws.level}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 print:text-slate-700">
                    {ws.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Page break hint before Top 3 Programmes for clean 2-3 page PDF */}
          <div className="print-page-break space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900">
                  5. Top 3 Eligible Programme Recommendations
                </h4>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenEligibilityWithIds(
                    result.topRecommendations.map((r) => r.programmeId),
                  )
                }
                className="print:hidden text-xs font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
              >
                Open in Eligibility Checker
              </button>
            </div>

            <div className="space-y-4">
              {result.topRecommendations.map((rec, index) => {
                const progNar = narrativeByProgId.get(rec.programmeId);
                const showBreakdown = expandedBreakdownId === rec.programmeId;
                return (
                  <div
                    key={rec.programmeId}
                    className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-900 print:border-slate-300 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-krmu-navy text-xs font-bold text-krmu-gold">
                            #{index + 1}
                          </span>
                          <h5 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white print:text-slate-900">
                            {rec.programmeName}
                          </h5>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 print:text-slate-700">
                          School of {rec.school} · {rec.degreeLevel} · Duration: {rec.duration}
                        </p>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 print:text-slate-900">
                          2026-27 Fee: {rec.feePerYearDisplay}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            (Confirm with admissions; fees subject to revision)
                          </span>
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="font-display text-xl font-extrabold text-krmu-navy tabular-nums dark:text-krmu-gold">
                          {rec.matchPercentage ?? 0}%
                        </span>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Match
                        </span>
                      </div>
                    </div>

                    {/* Eligibility Result Badge & Reasons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${getEligibilityBadgeClasses(rec.eligibilityStatus)}`}
                      >
                        Eligibility: {rec.eligibilityStatus}
                      </span>
                    </div>
                    {rec.eligibilityReasons.length > 0 && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-700">
                        {rec.eligibilityReasons.join(' ')}
                      </p>
                    )}

                    {/* Validated AI Narrative OR Deterministic Reasons */}
                    {progNar ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40 print:bg-slate-50">
                        <div>
                          <p className="font-bold text-krmu-navy dark:text-krmu-gold mb-1">
                            Why it fits (Guidance)
                          </p>
                          <p className="leading-relaxed text-slate-700 dark:text-slate-200 print:text-slate-800">
                            {progNar.whyItFits}
                          </p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-slate-100 mb-1">
                            What to work on
                          </p>
                          <p className="leading-relaxed text-slate-700 dark:text-slate-200 print:text-slate-800">
                            {progNar.whatToWorkOn}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/40 print:bg-slate-50">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">
                          Match Reasons
                        </p>
                        <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                          {rec.breakdown.contributingFactors.map((factor, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-krmu-gold" />
                              <span>{factor}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Breakdown Toggle & Ask Kavya */}
                    <div className="print:hidden flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBreakdownId(showBreakdown ? null : rec.programmeId)
                        }
                        className="text-[11px] font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
                      >
                        {showBreakdown ? 'Hide score breakdown' : 'View score weights (50/30/20)'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onAskKavyaAboutProgramme(
                            `Tell me about ${rec.programmeName} eligibility, 2026-27 fees, and admission process.`,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <span>Ask Kavya</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    {showBreakdown && (
                      <div className="print:hidden rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 space-y-1">
                        <p>
                          Aptitude 50%: {rec.breakdown.aptitudeFitPercent ?? 0}% ({rec.breakdown.aptitudeWeightedContribution ?? 0}/50) · Interest 30%: {rec.breakdown.interestFitPercent ?? 0}% ({rec.breakdown.interestWeightedContribution ?? 0}/30) · Preferences &amp; Goal 20%: {rec.breakdown.goalPreferenceFitPercent ?? 0}% ({rec.breakdown.goalPreferenceWeightedContribution ?? 0}/20)
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 6: Next Steps, Grounded Scholarship Note & Official Sources (Page 3) */}
          <div className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-slate-300 space-y-4">
            {narrative?.nextSteps && narrative.nextSteps.length > 0 && (
              <div>
                <h4 className="font-display text-sm font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100 print:text-slate-900 mb-2">
                  6. Recommended Next Steps
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 print:text-slate-800">
                  {narrative.nextSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-krmu-navy dark:text-krmu-gold">
                        {i + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-800/60 dark:bg-amber-950/30 print:bg-amber-50">
              <div className="flex items-center gap-1.5 font-bold text-amber-950 dark:text-amber-100 mb-1">
                <Award className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                <span>{GROUNDED_SCHOLARSHIP_NOTE.title}</span>
              </div>
              <p className="leading-relaxed text-amber-950/90 dark:text-amber-200 print:text-slate-800">
                {GROUNDED_SCHOLARSHIP_NOTE.summary}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                {GROUNDED_SCHOLARSHIP_NOTE.disclaimer}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/40 print:bg-white">
              <p className="font-bold text-slate-800 dark:text-slate-100 print:text-slate-900 mb-1.5">
                Official KRMU Sources &amp; Verification
              </p>
              <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-700">
                {ASSESSMENT_REPORT_SOURCES.map((src) => (
                  <li key={src.url}>
                    {src.label}:{' '}
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-krmu-navy underline dark:text-krmu-gold"
                    >
                      {src.url}
                    </a>
                  </li>
                ))}
                <li>
                  Admissions Helpline: <span className="font-mono font-semibold">{HELPLINE_NUMBER}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Flagged Ineligible Programmes (collapsible, hidden when printing if collapsed) */}
          {result.flaggedIneligibleProgrammes.length > 0 && (
            <div className="print:hidden rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setShowIneligibleList((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  Programmes Excluded by Published Eligibility Criteria (
                  {result.flaggedIneligibleProgrammes.length})
                </span>
                <span>{showIneligibleList ? 'Hide' : 'Show'}</span>
              </button>

              {showIneligibleList && (
                <ul className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                  {result.flaggedIneligibleProgrammes.map((item) => (
                    <li
                      key={item.programmeId}
                      className="rounded-lg bg-rose-50/70 px-3 py-2 text-xs text-rose-950 dark:bg-rose-950/30 dark:text-rose-200"
                    >
                      <span className="font-semibold">{item.programmeName}</span>{' '}
                      <span className="text-[11px] opacity-80">
                        (Profile match {item.matchPercentage ?? 0}% — Excluded):{' '}
                      </span>
                      <span className="text-[11px]">{item.eligibilityReasons.join(' ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Optional Aptitude Answer Explanations (shown only if student clicks to expand) */}
          {aptitudeExplanations.length > 0 && (
            <div className="print:hidden rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <button
                type="button"
                aria-expanded={showAptitudeExplanations}
                onClick={() => setShowAptitudeExplanations((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                  Review Aptitude Answer Explanations ({aptitudeExplanations.length})
                </span>
                <span>{showAptitudeExplanations ? 'Hide' : 'Show'}</span>
              </button>

              {showAptitudeExplanations && (
                <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto border-t border-slate-200 pt-3 pr-1 chat-scroll dark:border-slate-700">
                  {aptitudeExplanations.map((item, idx) => (
                    <li
                      key={item.questionId}
                      className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/40"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Q{idx + 1}. {item.category}{' '}
                          <span className="font-normal capitalize text-slate-500 dark:text-slate-400">
                            ({item.difficulty})
                          </span>
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.isCorrect
                              ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/60 dark:text-emerald-200'
                              : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {item.isCorrect
                            ? `Correct (${item.correctOption})`
                            : item.selectedOption
                              ? `Your choice: ${item.selectedOption} · Answer: ${item.correctOption}`
                              : `Skipped · Answer: ${item.correctOption}`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.explanation}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Repeat Result Disclaimer at Footer */}
          <div className="print-avoid-break flex items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0" />
              {ASSESSMENT_GUIDANCE_DISCLAIMER}
            </span>

            <button
              type="button"
              onClick={onRetake}
              className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retake Detailed Assessment</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
