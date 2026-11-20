import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Presentation,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { PlatformView, TrustPageId } from '../types/platform';

export interface DemoScriptTarget {
  type: 'hub' | 'tour' | 'module' | 'helpdesk_mode' | 'trust' | 'staff';
  module?: Exclude<PlatformView, 'hub'>;
  journeyMode?: 'admission' | 'new_student';
  trustTab?: TrustPageId;
  label: string;
}

interface DemoScriptStep {
  stepNumber: number;
  duration: string;
  title: string;
  talkingPoints: string;
  sampleCue?: string;
  target: DemoScriptTarget;
}

const DEMO_SCRIPT_STEPS: DemoScriptStep[] = [
  {
    stepNumber: 1,
    duration: '1 min',
    title: 'Platform Hub, Language Toggle & Guided Tour',
    talkingPoints:
      'Open on the 4-module Hub: Admission Helpdesk (Live), Career-Fit Assessment (Beta), Student Dashboard (Demo), and Campus Community (Pilot, invite-only). Show the EN / हिं header switch and "Replay tour" + governance links in the footer.',
    target: { type: 'tour', label: 'Replay 5-step tour' },
  },
  {
    stepNumber: 2,
    duration: '1.5 min',
    title: 'Admission Helpdesk (Live) — Grounded Q&A & Eligibility',
    talkingPoints:
      'Open Kavya in Admission Mode. Show handbook-grounded answers with citations/Fee Cards, plus the Smart Eligibility Checker and Course & Career Matchmaker.',
    sampleCue: 'Try asking: "What is the B.Tech CSE fee and eligibility at KRMU?"',
    target: {
      type: 'helpdesk_mode',
      journeyMode: 'admission',
      label: 'Open Admission Mode',
    },
  },
  {
    stepNumber: 3,
    duration: '1 min',
    title: 'Safety Guardrails, Hindi Chat & Automatic Escalation',
    talkingPoints:
      'Demonstrate factual boundaries (refuses unverified comparisons or seat promises) and automatic [[ESCALATE]] human handoff card backed by Firestore + Google Sheet webhook.',
    sampleCue: 'Try asking: "Is KRMU better than Amity?" or "Talk to a human counsellor"',
    target: {
      type: 'helpdesk_mode',
      journeyMode: 'admission',
      label: 'Test in Chat',
    },
  },
  {
    stepNumber: 4,
    duration: '1 min',
    title: 'New Student Mode & Post-Admission Toolkit',
    talkingPoints:
      'Switch Kavya to New Student Mode. Highlight Onboarding Checklist, University ERP/LMS Setup, Academic Life & SGPA Calculator, Timetable Explainer, and Campus Map Guide.',
    sampleCue: 'Click Sidebar -> Onboarding checklist / SGPA Calculator / Campus Guide',
    target: {
      type: 'helpdesk_mode',
      journeyMode: 'new_student',
      label: 'Open New Student Mode',
    },
  },
  {
    stepNumber: 5,
    duration: '1.5 min',
    title: 'Career-Fit Assessment (Beta)',
    talkingPoints:
      'Show the two assessment cards: Quick Assessment (~5 min, 15 questions, indicative fit levels without exact percentages) and Detailed Assessment (~20–25 min, 51 shuffled questions, full report & charts). Walk through consent, Quick-to-Detailed continuation reusing prior answers, "Guidance tool, not a clinical or official test." disclaimers, and revocable parent share report.',
    target: {
      type: 'module',
      module: 'assessment',
      label: 'Open Assessment',
    },
  },
  {
    stepNumber: 6,
    duration: '1.5 min',
    title: 'Student Dashboard (Demo Mode)',
    talkingPoints:
      'Open Student Login and sign in with DEMO-001 (on-screen OTP). Show Demo Data banner, Official ERP/LMS links, 75% attendance warning, Timetable, Results, Fees, Service Tickets, and embedded Kavya.',
    sampleCue: 'Demo Roll Numbers: DEMO-001, DEMO-002, DEMO-003 (on-screen OTP)',
    target: {
      type: 'module',
      module: 'student_dashboard',
      label: 'Open Student Dashboard',
    },
  },
  {
    stepNumber: 7,
    duration: '1.5 min',
    title: 'Campus Community (Pilot, invite-only)',
    talkingPoints:
      'Show 18+ verified student access gate, "Only me" privacy-by-default sections, text & HTTPS links only (no uploads/DMs), faculty-verified achievements, and Report / Block / Mute controls.',
    target: {
      type: 'module',
      module: 'campus_community',
      label: 'Open Campus Community',
    },
  },
  {
    stepNumber: 8,
    duration: '1 min',
    title: 'Governance, Delete-My-Data & Staff/Admin Dashboard',
    talkingPoints:
      'Show About & Roadmap, Privacy ("Delete my data"), Community Guidelines, and the RBAC-protected Staff Dashboard (analytics, knowledge gaps, escalations, CSV roster upload, and role admin).',
    target: { type: 'staff', label: 'Open Staff Dashboard' },
  },
];

interface DemoScriptModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onJump: (target: DemoScriptTarget) => void;
}

export function DemoScriptModal({
  isOpen,
  isAdmin,
  onClose,
  onJump,
}: DemoScriptModalProps) {
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !isAdmin) return null;

  const toggleStep = (stepNumber: number) => {
    setCompletedSteps((prev) =>
      prev.includes(stepNumber)
        ? prev.filter((n) => n !== stepNumber)
        : [...prev, stepNumber],
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-script-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Presentation className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="demo-script-title"
                  className="font-display text-base sm:text-lg font-bold text-krmu-navy dark:text-white"
                >
                  Admin Demo Script (8 Presentation Steps)
                </h2>
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-200">
                  Admin only
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Guided ~10-minute walkthrough checklist ({completedSteps.length}/8 covered)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {completedSteps.length > 0 && (
              <button
                type="button"
                onClick={() => setCompletedSteps([])}
                title="Reset step checklist"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo script"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Notice */}
        <div className="border-b border-slate-200 bg-amber-50/75 px-4 py-2.5 text-xs text-amber-950 sm:px-6 dark:border-slate-800 dark:bg-amber-950/35 dark:text-amber-200">
          <p className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
            <span>
              This mode is visible exclusively to signed-in admins. Guests, students, and standard staff never see this menu.
            </span>
          </p>
        </div>

        {/* 8 Demo Steps List */}
        <div className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-6 space-y-3">
          {DEMO_SCRIPT_STEPS.map((step) => {
            const done = completedSteps.includes(step.stepNumber);
            return (
              <article
                key={step.stepNumber}
                className={`rounded-xl border p-4 transition-colors ${
                  done
                    ? 'border-emerald-300 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/20'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/40'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleStep(step.stepNumber)}
                      aria-pressed={done}
                      aria-label={`Mark step ${step.stepNumber} as ${done ? 'incomplete' : 'completed'}`}
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-krmu-navy hover:bg-slate-100 dark:text-krmu-gold dark:hover:bg-slate-800"
                    >
                      {done ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-400" />
                      )}
                    </button>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wide text-krmu-navy dark:text-krmu-gold">
                          Step {step.stepNumber}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          ~{step.duration}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {step.talkingPoints}
                      </p>
                      {step.sampleCue && (
                        <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200">
                          {step.sampleCue}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onJump(step.target)}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-krmu-gold-soft/75 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-amber-200"
                  >
                    <span>{step.target.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
