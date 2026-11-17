import { useEffect } from 'react';
import { ArrowLeftRight, Check, Download, X } from 'lucide-react';
import type { JourneyMode } from '../types/chat';

interface ModeSwitchConfirmModalProps {
  isOpen: boolean;
  targetMode: JourneyMode;
  targetModeLabel: string;
  hasDownloaded: boolean;
  onConfirmSwitch: () => void;
  onDownloadFirst: () => void;
  onCancel: () => void;
}

export function ModeSwitchConfirmModal({
  isOpen,
  targetMode,
  targetModeLabel,
  hasDownloaded,
  onConfirmSwitch,
  onDownloadFirst,
  onCancel,
}: ModeSwitchConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isTeal = targetMode === 'new_student';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mode-switch-confirm-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isTeal
                  ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                  : 'bg-amber-50 text-krmu-navy dark:bg-amber-500/20 dark:text-amber-300'
              }`}
            >
              <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="mode-switch-confirm-title"
                className="font-display text-base sm:text-lg font-semibold leading-snug text-slate-900 dark:text-white"
              >
                Switching to {targetModeLabel} starts a new chat
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Your current chat messages will be cleared. Your student profile, checklists,
                tracker, theme, language, and signed-in account are kept.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {hasDownloaded && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Chat transcript downloaded.</span>
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={onConfirmSwitch}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold ${
              isTeal
                ? 'bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                : 'bg-krmu-navy hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover'
            }`}
          >
            Switch
          </button>

          <button
            type="button"
            onClick={onDownloadFirst}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download this chat first</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
