import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { UiCopy } from '../i18n/translations';

export type TourHighlightModule =
  | 'overview'
  | 'helpdesk'
  | 'assessment'
  | 'student_dashboard'
  | 'campus_community';

interface GuidedTourModalProps {
  isOpen: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onSkip: () => void;
  onFinish: () => void;
  modulesVisible?: boolean;
  uiCopy: UiCopy;
}

const STEP_ICONS: Record<TourHighlightModule, typeof Compass> = {
  overview: Compass,
  helpdesk: MessageSquareText,
  assessment: Sparkles,
  student_dashboard: LayoutDashboard,
  campus_community: Users,
};

export function GuidedTourModal({
  isOpen,
  stepIndex,
  onStepChange,
  onSkip,
  onFinish,
  modulesVisible = false,
  uiCopy,
}: GuidedTourModalProps) {
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const rawSteps = uiCopy.platform.tour.steps;
  const steps = modulesVisible
    ? rawSteps
    : rawSteps
        .filter(
          (step) =>
            step.moduleKey === 'overview' ||
            step.moduleKey === 'helpdesk' ||
            step.moduleKey === 'assessment',
        )
        .map((step) =>
          step.moduleKey === 'overview'
            ? { ...step, description: uiCopy.platform.tour.overviewPublicDescription }
            : step,
        );
  const totalSteps = steps.length;
  const safeIndex = Math.max(0, Math.min(stepIndex, totalSteps - 1));
  const current = steps[safeIndex];

  useEffect(() => {
    if (!isOpen) return;
    nextBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onSkip();
      } else if (event.key === 'ArrowRight') {
        if (safeIndex < totalSteps - 1) {
          onStepChange(safeIndex + 1);
        }
      } else if (event.key === 'ArrowLeft') {
        if (safeIndex > 0) {
          onStepChange(safeIndex - 1);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onSkip, onStepChange, safeIndex, totalSteps]);

  if (!isOpen || !current) return null;

  const Icon = STEP_ICONS[current.moduleKey];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === totalSteps - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={uiCopy.platform.tour.dialogLabel}
      aria-labelledby="guided-tour-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Progress bar & top bar */}
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center rounded-md border border-krmu-navy/20 bg-krmu-gold-soft px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200">
                {current.tag}
              </span>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                {uiCopy.platform.tour.stepOfPrefix} {safeIndex + 1} {uiCopy.platform.tour.stepOfMiddle}{' '}
                {totalSteps}
              </span>
            </div>

            <button
              type="button"
              onClick={onSkip}
              aria-label={uiCopy.platform.tour.skip}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className="mt-2.5 flex gap-1.5"
            role="progressbar"
            aria-valuenow={safeIndex + 1}
            aria-valuemin={1}
            aria-valuemax={totalSteps}
          >
            {steps.map((step, idx) => (
              <button
                key={step.moduleKey}
                type="button"
                onClick={() => onStepChange(idx)}
                aria-label={`${uiCopy.platform.tour.stepOfPrefix} ${idx + 1}: ${step.title}`}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  idx <= safeIndex
                    ? 'bg-krmu-navy dark:bg-krmu-gold'
                    : 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-3">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <h2
                id="guided-tour-title"
                className="font-display text-base sm:text-lg font-bold text-krmu-navy dark:text-white"
              >
                {current.title}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {current.description}
              </p>
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-[40px] items-center rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {uiCopy.platform.tour.skip}
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => onStepChange(safeIndex - 1)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uiCopy.platform.tour.back}</span>
              </button>
            )}

            <button
              ref={nextBtnRef}
              type="button"
              onClick={() => (isLast ? onFinish() : onStepChange(safeIndex + 1))}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              {isLast ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uiCopy.platform.tour.finish}</span>
                </>
              ) : (
                <>
                  <span>{uiCopy.platform.tour.next}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
