import { useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  ExternalLink,
  FileText,
  Info,
  X,
} from 'lucide-react';
import { ACADEMIC_LIFE_SECTIONS } from '../data/academicLifeContent';

interface AcademicLifeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCalculator: () => void;
}

export function AcademicLifeModal({
  isOpen,
  onClose,
  onOpenCalculator,
}: AcademicLifeModalProps) {
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    ACADEMIC_LIFE_SECTIONS[0].id,
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeSection =
    ACADEMIC_LIFE_SECTIONS.find((s) => s.id === selectedSectionId) ??
    ACADEMIC_LIFE_SECTIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="academic-life-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="academic-life-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Academic Life Explainer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simple explanations with examples, grounded in retrieved KRMU handbooks and rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Academic Life Explainer"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Section Navigation */}
            <nav
              aria-label="Academic life topics"
              className="md:col-span-5 space-y-1.5"
            >
              {ACADEMIC_LIFE_SECTIONS.map((sec) => {
                const active = sec.id === activeSection.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`flex w-full min-h-[44px] flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                        : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-krmu-gold hover:bg-krmu-gold-soft/40 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-semibold leading-snug">{sec.title}</span>
                    <span
                      className={`mt-0.5 text-[11px] leading-snug line-clamp-1 ${
                        active
                          ? 'text-white/80 dark:text-slate-900/80'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {sec.summary}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Section Detail Panel */}
            <div className="md:col-span-7 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900/70">
                <div>
                  <h3 className="font-display text-base font-semibold text-krmu-navy dark:text-white">
                    {activeSection.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {activeSection.summary}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-display text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    How it works
                  </h4>
                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed dark:text-slate-200">
                    {activeSection.simpleExplanation}
                  </p>
                </div>

                <div className="rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 p-3.5 dark:border-amber-500/25 dark:bg-slate-800/80">
                  <p className="font-display text-[11px] font-semibold text-krmu-navy uppercase tracking-wide dark:text-amber-300">
                    Example
                  </p>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                    {activeSection.example}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <h4 className="flex items-center gap-1.5 font-display text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    <FileText className="h-3.5 w-3.5" />
                    <span>KRMU Document Citations</span>
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    {activeSection.citations.map((cite, idx) => (
                      <li key={idx}>{cite}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 text-[11px] text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                    <span>{activeSection.checkHandbookReminder}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activeSection.officialUrl && activeSection.officialLinkLabel && (
                    <a
                      href={activeSection.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                    >
                      <span>{activeSection.officialLinkLabel}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {activeSection.id === 'sgpa-cgpa' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCalculator();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>Open SGPA &amp; CGPA Calculator</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Check the Examination Rules or your school handbook for exact programme-specific limits.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
