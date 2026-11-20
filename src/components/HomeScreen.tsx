import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  CreditCard,
  GraduationCap,
  KeyRound,
  Laptop,
  LayoutDashboard,
  Send,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import type { JourneyMode } from '../types/chat';
import { KavyaAvatar } from './KrmuLogo';

interface HomeScreenProps {
  journeyMode: JourneyMode;
  uiCopy: UiCopy;
  hasSelectedCourse: boolean;
  isPortalUnlocked: boolean;
  onboardingCompletedCount: number;
  onboardingTotalCount: number;
  onSelectJourney: (mode: JourneyMode) => void;
  onAskQuestion: (question: string) => void;
  onSelectStarterChip?: (chip: string) => void;
  onOpenProgrammeFinder?: () => void;
  onOpenCourseEnrollment?: () => void;
  onOpenOnboardingChecklist?: () => void;
  onOpenUniversitySetup?: () => void;
  onOpenFirstDayGuide?: () => void;
  onOpenStudentDashboard?: () => void;
  onOpenStudentLogin?: () => void;
  disabled?: boolean;
}

export function HomeScreen({
  journeyMode,
  uiCopy,
  hasSelectedCourse,
  isPortalUnlocked,
  onboardingCompletedCount,
  onboardingTotalCount,
  onSelectJourney,
  onAskQuestion,
  onSelectStarterChip,
  onOpenProgrammeFinder,
  onOpenCourseEnrollment,
  onOpenOnboardingChecklist,
  onOpenUniversitySetup,
  onOpenFirstDayGuide,
  onOpenStudentDashboard,
  onOpenStudentLogin,
  disabled = false,
}: HomeScreenProps) {
  const [query, setQuery] = useState('');

  const isNewStudent = journeyMode === 'new_student';
  const inputPlaceholder = isNewStudent
    ? uiCopy.journey.newStudentInputPlaceholder
    : uiCopy.journey.admissionInputPlaceholder;

  const onboardingPercent =
    onboardingTotalCount > 0
      ? Math.round((onboardingCompletedCount / onboardingTotalCount) * 100)
      : 0;
  const newStudentStarterChips = uiCopy.journey.admittedQuickChips.slice(0, 3);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || disabled) return;
    onAskQuestion(trimmed);
    setQuery('');
  };

  if (isNewStudent) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-8 sm:px-10 sm:py-12">
        <div className="w-full max-w-[760px] space-y-6">
          {/* New Student Hero Header */}
          <div className="text-center space-y-3">
            <div className="mx-auto flex justify-center">
              <KavyaAvatar size="md" />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300/80 bg-teal-50/90 px-3 py-1 text-xs font-semibold text-teal-900 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-200">
              <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
              <span>{uiCopy.journey.newStudentModeLabel}</span>
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome to KRMU! Let&apos;s get you ready for your first day
            </h2>
          </div>

          {/* Onboarding Progress Card */}
          <div className="rounded-2xl border border-teal-200/85 bg-white p-4 sm:p-5 shadow-2xs dark:border-teal-800/60 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Onboarding progress
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {onboardingCompletedCount} of {onboardingTotalCount} steps completed ({onboardingPercent}%)
                  </p>
                </div>
              </div>

              {onOpenOnboardingChecklist && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={onOpenOnboardingChecklist}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100/80 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-200"
                >
                  <span>View checklist</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                style={{ width: `${onboardingPercent}%` }}
              />
            </div>
          </div>

          {/* 3 Next-Step Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenOnboardingChecklist}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-2xs transition-all hover:border-teal-500/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-teal-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300" />
                </div>
                <h3 className="mt-3 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                  Complete your onboarding checklist
                </h3>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                10-step post-admission tracker
              </p>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={onOpenUniversitySetup}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-2xs transition-all hover:border-teal-500/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-teal-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    <Laptop className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300" />
                </div>
                <h3 className="mt-3 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                  Set up ERP, LMS and library access
                </h3>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Logins, ID &amp; student systems
              </p>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={onOpenFirstDayGuide}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 text-left shadow-2xs transition-all hover:border-teal-500/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-teal-500/60"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                    <Sun className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300" />
                </div>
                <h3 className="mt-3 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-white">
                  Plan your first day
                </h3>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Aarambh orientation &amp; campus prep
              </p>
            </button>
          </div>

          {/* Primary Action Button (Open Student Dashboard for verified users; Enter roll/admission number otherwise) */}
          {(isPortalUnlocked ? Boolean(onOpenStudentDashboard) : Boolean(onOpenStudentLogin)) && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  isPortalUnlocked ? onOpenStudentDashboard?.() : onOpenStudentLogin?.()
                }
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-60 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                {isPortalUnlocked ? (
                  <>
                    <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Open Student Dashboard</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Enter your roll or admission number</span>
                  </>
                )}
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 3 Starter Chips */}
          <div
            className="flex flex-wrap items-center justify-center gap-2.5"
            aria-label="New student starter questions"
          >
            {newStudentStarterChips.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onSelectStarterChip ? onSelectStarterChip(chip) : onAskQuestion(chip)
                }
                className="inline-flex min-h-[44px] items-center rounded-xl border border-teal-200/80 bg-white px-4 py-2 text-xs sm:text-[13px] font-medium text-teal-900 shadow-2xs transition-colors hover:border-teal-500 hover:bg-teal-50/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-50 dark:border-teal-800/70 dark:bg-slate-900 dark:text-teal-200 dark:hover:border-teal-500"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Free-text Prompt Box */}
          <form onSubmit={handleSubmit} className="w-full">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/85 bg-white p-2 shadow-2xs transition-colors focus-within:border-teal-600/70 focus-within:ring-2 focus-within:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-900 dark:focus-within:border-teal-400">
              <label htmlFor="krmu-home-input" className="sr-only">
                {inputPlaceholder}
              </label>
              <input
                id="krmu-home-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={inputPlaceholder}
                disabled={disabled}
                className="min-h-[44px] flex-1 bg-transparent px-3 text-base leading-[1.6] text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={disabled || !query.trim()}
                aria-label="Send message"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-teal-600 px-3.5 text-white transition-colors hover:bg-teal-700 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2.5 text-center text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">
              {uiCopy.disclaimer}
            </p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-8 sm:px-10 sm:py-12">
      <div className="w-full max-w-[760px] space-y-7">
        {/* Admission Hero Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex justify-center">
            <KavyaAvatar size="md" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/80 bg-amber-50/85 px-3 py-1 text-xs font-semibold text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            <span className="h-2 w-2 rounded-full bg-krmu-gold" aria-hidden="true" />
            <span>{uiCopy.journey.admissionModeLabel}</span>
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-krmu-navy dark:text-white">
            {uiCopy.journey.homeTitle}
          </h2>
          <p className="mx-auto max-w-2xl text-base leading-[1.7] text-slate-600 dark:text-slate-300">
            {uiCopy.journey.homeSubtitle}
          </p>
        </div>

        {/* Two Large Journey Cards */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Card 1: Admission Mode */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectJourney('admission')}
            className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/75 bg-white p-5 sm:p-6 text-left shadow-2xs transition-all hover:border-krmu-navy/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-60 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-krmu-gold/70"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                  <Compass className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-krmu-navy dark:group-hover:text-krmu-gold" />
              </div>

              <h3 className="mt-4 font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white">
                {uiCopy.journey.admissionCardTitle}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {uiCopy.journey.admissionCardAudience}
              </p>

              <ul className="mt-4 space-y-2">
                {uiCopy.journey.admissionCardBullets.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-krmu-navy dark:text-krmu-gold" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </button>

          {/* Card 2: New Student Mode */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelectJourney('new_student')}
            className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/75 bg-white p-5 sm:p-6 text-left shadow-2xs transition-all hover:border-teal-500/60 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 disabled:opacity-60 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-teal-500/60"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700 dark:group-hover:text-teal-300" />
              </div>

              <h3 className="mt-4 font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white">
                {uiCopy.journey.newStudentCardTitle}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {uiCopy.journey.newStudentCardAudience}
              </p>

              <ul className="mt-4 space-y-2">
                {uiCopy.journey.newStudentCardBullets.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </button>
        </div>

        {/* Admission Primary Action + Conditional Course Selection */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onOpenProgrammeFinder && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenProgrammeFinder}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-krmu-gold dark:text-slate-950" aria-hidden="true" />
              <span>Find my programme</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          )}

          {!hasSelectedCourse && onOpenCourseEnrollment && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenCourseEnrollment}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200/85 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-emerald-400 hover:text-emerald-800 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
            >
              <CreditCard className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Select Course &amp; Demo Fee (₹0 Real Charge)</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Free-text Prompt Box */}
        <form onSubmit={handleSubmit} className="w-full">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/85 bg-white p-2 shadow-2xs transition-colors focus-within:border-krmu-navy/60 focus-within:ring-2 focus-within:ring-krmu-navy/10 dark:border-slate-700/80 dark:bg-slate-900 dark:focus-within:border-krmu-gold">
            <label htmlFor="krmu-home-input" className="sr-only">
              {inputPlaceholder}
            </label>
            <input
              id="krmu-home-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={inputPlaceholder}
              disabled={disabled}
              className="min-h-[44px] flex-1 bg-transparent px-3 text-base leading-[1.6] text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={disabled || !query.trim()}
              aria-label="Send message"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-krmu-navy px-3.5 text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2.5 text-center text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">
            {uiCopy.disclaimer}
          </p>
        </form>
      </div>
    </div>
  );
}
