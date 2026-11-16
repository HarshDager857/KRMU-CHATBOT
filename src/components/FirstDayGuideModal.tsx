import { useEffect, useState } from 'react';
import {
  Bus,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  MapPin,
  MessageSquarePlus,
  Phone,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { CAMPUS_OVERVIEW, PENDING_LOCATION_TEXT } from '../data/campusLocations';

interface FirstDayGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCampusGuide: () => void;
  onAskUniversityHelp: (querySeed: string) => void;
}

interface WalkthroughStep {
  id: string;
  stepNumber: number;
  title: string;
  subtitle: string;
}

const FIRST_DAY_STEPS: WalkthroughStep[] = [
  {
    id: 'what-to-bring',
    stepNumber: 1,
    title: 'What to bring',
    subtitle: 'Checklist of papers & ID to carry on day one',
  },
  {
    id: 'how-to-reach',
    stepNumber: 2,
    title: 'How to reach the campus',
    subtitle: 'Campus address, bus routes & metro shuttle info',
  },
  {
    id: 'where-to-report',
    stepNumber: 3,
    title: 'Where to report',
    subtitle: 'Reporting desk, block & room confirmation',
  },
  {
    id: 'orientation',
    stepNumber: 4,
    title: 'What to expect at orientation',
    subtitle: 'Aarambh freshmen orientation overview',
  },
  {
    id: 'help',
    stepNumber: 5,
    title: 'Who to ask for help',
    subtitle: 'Helpline, virtual tour & staff support',
  },
];

const ITEMS_TO_BRING = [
  'Offer letter (printed copy + digital copy on your phone)',
  'Original academic documents and photocopies',
  'Fee payment receipt',
  'Passport-size photographs',
  'Valid government photo ID proof',
];

export function FirstDayGuideModal({
  isOpen,
  onClose,
  onOpenCampusGuide,
  onAskUniversityHelp,
}: FirstDayGuideModalProps) {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeStep = FIRST_DAY_STEPS[currentStepIdx] ?? FIRST_DAY_STEPS[0];
  const progressPercent = Math.round(((currentStepIdx + 1) / FIRST_DAY_STEPS.length) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-day-guide-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Sun className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="first-day-guide-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                First day at KRMU
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Step-by-step first-day walkthrough using verified KRMU information only.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close First day at KRMU guide"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Indicator */}
        <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-semibold text-krmu-navy dark:text-amber-300">
              Step {currentStepIdx + 1} of {FIRST_DAY_STEPS.length}: {activeStep.title}
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {progressPercent}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-krmu-navy transition-all duration-300 dark:bg-krmu-gold"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="First-day walkthrough steps">
            {FIRST_DAY_STEPS.map((step, idx) => {
              const isCurrent = idx === currentStepIdx;
              const isPast = idx < currentStepIdx;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => setCurrentStepIdx(idx)}
                  className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                    isCurrent
                      ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                      : isPast
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {isPast ? (
                    <Check className="h-3 w-3 shrink-0" />
                  ) : (
                    <span className="font-mono">{step.stepNumber}</span>
                  )}
                  <span className="hidden sm:inline truncate">{step.title.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5">
          {activeStep.id === 'what-to-bring' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                  1. What to bring
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Keep these standard admission and identity items ready in a folder on your first
                  day:
                </p>
              </div>

              <ul className="space-y-2">
                {ITEMS_TO_BRING.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-800 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100"
                  >
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <p className="font-medium leading-snug">
                    Confirm the exact list with your department (some programmes or labs may require
                    additional forms or equipment).
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeStep.id === 'how-to-reach' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                  2. How to reach the campus
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Use the verified KRMU address and official transport PDF before starting your
                  commute:
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                  <div>
                    <p className="text-xs font-semibold text-krmu-navy dark:text-white">
                      Campus address
                    </p>
                    <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-200">
                      {CAMPUS_OVERVIEW.address}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 space-y-1.5 dark:border-amber-700/60 dark:bg-amber-950/40">
                <div className="flex items-start gap-2.5">
                  <Bus className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div className="text-xs text-amber-950 dark:text-amber-100">
                    <p className="font-semibold">Metro shuttle &amp; university buses (reported)</p>
                    <p className="mt-1 leading-relaxed">
                      Metro shuttle services from <strong>Rajiv Chowk</strong> and{' '}
                      <strong>HUDA City Centre</strong> are reported in university transport
                      information. Exact timings, pick-up points, and route schedules can change —
                      please confirm timings before travelling.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={CAMPUS_OVERVIEW.transportRoutesPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <span>Transport routes PDF</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <a
                  href={CAMPUS_OVERVIEW.campusTourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                >
                  <span>Schedule a campus tour</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCampusGuide();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Open Campus guide &amp; map</span>
                </button>
              </div>
            </div>
          )}

          {activeStep.id === 'where-to-report' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                  3. Where to report
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Specific building blocks, reporting rooms, and departmental welcome desks vary by
                  school and intake batch.
                </p>
              </div>

              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Reporting block / room: {PENDING_LOCATION_TEXT}
                    </p>
                    <p className="leading-relaxed">
                      Exact reporting rooms and check-in counters are pending until verified by your
                      school or the admissions office. Please check your official welcome email/ERP
                      notice or ask at the campus helpline.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCampusGuide();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Check Campus guide</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAskUniversityHelp(
                      'First day reporting inquiry: Where should newly admitted students report on campus?',
                    );
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>Ask university team</span>
                </button>
              </div>
            </div>
          )}

          {activeStep.id === 'orientation' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                  4. What to expect at orientation
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Verified overview of KRMU&apos;s freshmen welcome programme:
                </p>
              </div>

              <div className="rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 p-4 space-y-2 dark:border-amber-500/25 dark:bg-slate-800/80">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                  <div className="text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                    <p className="font-semibold text-krmu-navy dark:text-white">
                      Aarambh — Freshmen Orientation Programme
                    </p>
                    <p className="leading-relaxed">
                      KRMU&apos;s freshmen orientation and induction programme is called{' '}
                      <strong>Aarambh</strong>.
                    </p>
                    <p className="leading-relaxed">
                      Exact schedule, session timings, and auditorium/venue details for the current
                      intake are <strong>pending</strong> — {PENDING_LOCATION_TEXT}.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeStep.id === 'help' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                  5. Who to ask for help
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Verified university support contacts for your first day on campus:
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                  <div>
                    <p className="font-semibold text-krmu-navy dark:text-white">
                      KRMU Official Helpline
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Call for campus reporting or transport confirmation
                    </p>
                  </div>
                  <a
                    href={`tel:${CAMPUS_OVERVIEW.helpline.replace(/\s+/g, '')}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 font-mono text-xs font-semibold text-white tabular-nums hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{CAMPUS_OVERVIEW.helpline}</span>
                  </a>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs space-y-1 dark:border-slate-800 dark:bg-slate-900/70">
                  <p className="font-semibold text-krmu-navy dark:text-white">
                    Department Coordinator, Student Welfare &amp; Counselling Cell
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    Exact office room numbers &amp; desk hours: {PENDING_LOCATION_TEXT}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={CAMPUS_OVERVIEW.virtualTourUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                >
                  <span>360° Virtual Tour</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAskUniversityHelp(
                      'First-day support request: I need verified first-day reporting or campus orientation help.',
                    );
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Contact university team</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            disabled={currentStepIdx === 0}
            onClick={() => setCurrentStepIdx((prev) => Math.max(0, prev - 1))}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-2">
            {currentStepIdx < FIRST_DAY_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentStepIdx((prev) => Math.min(FIRST_DAY_STEPS.length - 1, prev + 1))
                }
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <span>Next step</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
