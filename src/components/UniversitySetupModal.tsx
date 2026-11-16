import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Laptop,
  LifeBuoy,
  MessageSquarePlus,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  GENERIC_LOGIN_TROUBLESHOOTING_STEPS,
  UNIVERSITY_SETUP_GUIDES,
  UNIVERSITY_SETUP_OFFICIAL_LINKS,
  type SetupGuideItem,
} from '../data/universitySetupData';

interface UniversitySetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEscalateItSupport: (querySeed: string) => void;
}

export function UniversitySetupModal({
  isOpen,
  onClose,
  onEscalateItSupport,
}: UniversitySetupModalProps) {
  const [activeGuideId, setActiveGuideId] = useState<SetupGuideItem['id']>('erp');
  const [showTroubleshooting, setShowTroubleshooting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeGuide =
    UNIVERSITY_SETUP_GUIDES.find((g) => g.id === activeGuideId) ?? UNIVERSITY_SETUP_GUIDES[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="university-setup-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Laptop className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="university-setup-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                University Setup Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Step-by-step setup for ERP, LMS, university email, student ID, and library access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close University Setup Assistant"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {/* Security Notice */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <p className="leading-snug">
                <strong>Safety reminder:</strong> Never share your passwords, OTPs, or personal
                credentials with Kavya or anyone else. Always sign in directly on official KRMU
                portals.
              </p>
            </div>
          </div>

          {/* 6 Verified Official Links Directory */}
          <section aria-label="Official KRMU links">
            <h3 className="mb-2 font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
              Official University Links
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {UNIVERSITY_SETUP_OFFICIAL_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-amber-200 dark:hover:border-krmu-gold"
                >
                  <span className="truncate">{link.label}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" />
                </a>
              ))}
            </div>
          </section>

          {/* System Selector Tabs */}
          <div>
            <div
              role="tablist"
              aria-label="University setup systems"
              className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
            >
              {UNIVERSITY_SETUP_GUIDES.map((guide) => {
                const active = guide.id === activeGuide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveGuideId(guide.id)}
                    className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white text-krmu-navy shadow-xs dark:bg-slate-900 dark:text-amber-300'
                        : 'text-slate-600 hover:text-krmu-navy dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {guide.id === 'erp'
                      ? 'ERP'
                      : guide.id === 'lms'
                        ? 'LMS'
                        : guide.id === 'email'
                          ? 'University Email'
                          : guide.id === 'student_id'
                            ? 'Student ID'
                            : 'Library Access'}
                  </button>
                );
              })}
            </div>

            {/* Active System Guide Card */}
            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/70">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                    {activeGuide.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeGuide.subtitle}
                  </p>
                </div>

                {activeGuide.officialUrl && activeGuide.officialLinkLabel && (
                  <a
                    href={activeGuide.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <span>{activeGuide.officialLinkLabel}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              {activeGuide.secondaryNote && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    <p className="leading-relaxed">{activeGuide.secondaryNote}</p>
                  </div>
                </div>
              )}

              <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                {activeGuide.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>

              <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Source: {activeGuide.sourceNote}
              </p>
            </div>
          </div>

          {/* Login Troubleshooting & IT Support Escalation */}
          <section className="rounded-xl border border-krmu-navy/20 bg-krmu-gold-soft/45 p-4 space-y-3 dark:border-amber-500/30 dark:bg-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-krmu-navy dark:text-amber-300" />
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  Having trouble logging in?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTroubleshooting((prev) => !prev)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-white px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                <span>{showTroubleshooting ? 'Hide steps' : 'Login troubleshooting steps'}</span>
              </button>
            </div>

            {showTroubleshooting && (
              <div className="space-y-3 pt-1">
                <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                  {GENERIC_LOGIN_TROUBLESHOOTING_STEPS.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-krmu-navy/10 pt-3 dark:border-slate-700">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Still unable to sign in? Request help from IT support (no password needed).
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEscalateItSupport(
                        `IT Support / Portal Login issue (${activeGuide.title}): Unable to sign in after trying standard reset and browser steps.`,
                      );
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span>Escalate to IT support</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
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
