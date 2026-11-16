import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  CreditCard,
  GraduationCap,
  Send,
} from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import type { JourneyMode } from '../types/chat';
import { KavyaAvatar } from './KrmuLogo';

interface HomeScreenProps {
  uiCopy: UiCopy;
  onSelectJourney: (mode: JourneyMode) => void;
  onAskQuestion: (question: string) => void;
  onOpenCourseEnrollment?: () => void;
  disabled?: boolean;
}

export function HomeScreen({
  uiCopy,
  onSelectJourney,
  onAskQuestion,
  onOpenCourseEnrollment,
  disabled = false,
}: HomeScreenProps) {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || disabled) return;
    onAskQuestion(trimmed);
    setQuery('');
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-8 sm:px-10 sm:py-12">
      <div className="w-full max-w-[760px] space-y-7">
        {/* Hero Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex justify-center">
            <KavyaAvatar size="md" />
          </div>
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
            className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/75 bg-white p-5 sm:p-6 text-left shadow-2xs transition-all hover:border-krmu-gold hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-60 dark:border-slate-800/80 dark:bg-slate-900 dark:hover:border-krmu-gold/70"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-gold-soft text-krmu-navy dark:bg-amber-500/20 dark:text-amber-300">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-krmu-navy dark:group-hover:text-krmu-gold" />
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
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-krmu-gold" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </button>
        </div>

        {onOpenCourseEnrollment && (
          <div className="flex justify-center">
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenCourseEnrollment}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200/85 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-emerald-400 hover:text-emerald-800 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
            >
              <CreditCard className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Select Course &amp; Demo Fee (₹0 Real Charge)</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>
          </div>
        )}

        {/* Free-text Prompt Box */}
        <form onSubmit={handleSubmit} className="w-full">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200/85 bg-white p-2 shadow-2xs transition-colors focus-within:border-krmu-navy/60 focus-within:ring-2 focus-within:ring-krmu-navy/10 dark:border-slate-700/80 dark:bg-slate-900 dark:focus-within:border-krmu-gold">
            <label htmlFor="krmu-home-input" className="sr-only">
              {uiCopy.journey.homeInputPlaceholder}
            </label>
            <input
              id="krmu-home-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={uiCopy.journey.homeInputPlaceholder}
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
