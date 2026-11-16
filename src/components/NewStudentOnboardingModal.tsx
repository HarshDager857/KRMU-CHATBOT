import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Info,
  Trash2,
  X,
} from 'lucide-react';
import {
  INTAKE_YEAR_OPTIONS,
  NEW_STUDENT_ONBOARDING_STEPS,
  ONBOARDING_PROGRAMME_SUGGESTIONS,
  ONBOARDING_SCHOOL_OPTIONS,
  clearNewStudentOnboardingState,
  createDefaultOnboardingState,
  loadNewStudentOnboardingState,
  saveNewStudentOnboardingState,
  type NewStudentOnboardingState,
} from '../data/newStudentOnboarding';
import { trackDailyStat } from '../utils/dailyStatsClient';

interface NewStudentOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  signedInUid?: string | null;
  remoteOnboardingState?: NewStudentOnboardingState;
  onPersistRemoteOnboarding?: (state: NewStudentOnboardingState | null) => void;
}

export function NewStudentOnboardingModal({
  isOpen,
  onClose,
  signedInUid,
  remoteOnboardingState,
  onPersistRemoteOnboarding,
}: NewStudentOnboardingModalProps) {
  const [state, setState] = useState<NewStudentOnboardingState>(() =>
    signedInUid && remoteOnboardingState
      ? remoteOnboardingState
      : loadNewStudentOnboardingState(),
  );
  const [editingProfile, setEditingProfile] = useState<boolean>(false);
  const [clearedNotice, setClearedNotice] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const loaded =
      signedInUid && remoteOnboardingState
        ? remoteOnboardingState
        : loadNewStudentOnboardingState();
    setState(loaded);
    setEditingProfile(!loaded.profileSaved);
    setClearedNotice(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, remoteOnboardingState, signedInUid]);

  const progress = useMemo(() => {
    const total = NEW_STUDENT_ONBOARDING_STEPS.length;
    const completed = NEW_STUDENT_ONBOARDING_STEPS.filter(
      (s) => state.completedStepIds[s.id] === true,
    ).length;
    const remaining = total - completed;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, remaining, percent };
  }, [state.completedStepIds]);

  const onboardingCreatedLoggedRef = useRef(false);

  if (!isOpen) return null;

  const updateState = (
    updater: (prev: NewStudentOnboardingState) => NewStudentOnboardingState,
  ) => {
    setClearedNotice(false);
    setState((prev) => {
      if (
        !onboardingCreatedLoggedRef.current &&
        !prev.profileSaved &&
        Object.values(prev.completedStepIds).every((v) => !v)
      ) {
        onboardingCreatedLoggedRef.current = true;
        trackDailyStat('checklist_tracker_created', {
          trackerType: 'onboarding_checklist',
        });
      }
      const next = updater(prev);
      saveNewStudentOnboardingState(next);
      if (signedInUid && onPersistRemoteOnboarding) {
        onPersistRemoteOnboarding(next);
      }
      return next;
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateState((prev) => ({
      ...prev,
      programme: prev.programme.trim(),
      school: prev.school.trim(),
      intakeYear: prev.intakeYear.trim() || '2026-27',
      profileSaved: true,
    }));
    setEditingProfile(false);
  };

  const handleToggleStep = (stepId: string) => {
    updateState((prev) => ({
      ...prev,
      completedStepIds: {
        ...prev.completedStepIds,
        [stepId]: !prev.completedStepIds[stepId],
      },
    }));
  };

  const handleClearDetails = () => {
    clearNewStudentOnboardingState();
    const fresh = createDefaultOnboardingState();
    setState(fresh);
    setEditingProfile(true);
    if (signedInUid && onPersistRemoteOnboarding) {
      onPersistRemoteOnboarding(null);
    }
    setClearedNotice(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-student-onboarding-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <ClipboardList className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="new-student-onboarding-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Personalised Onboarding Checklist
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {signedInUid
                  ? 'Track your post-admission setup at KRMU · Synced to your signed-in account.'
                  : 'Track your post-admission setup at KRMU. Saved locally in your browser.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close onboarding checklist"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {/* Student Context Setup Form or Summary */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                    Personalise your checklist
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {signedInUid ? 'Synced to your account' : 'Stored only in localStorage'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="onb-programme"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Programme
                    </label>
                    <input
                      id="onb-programme"
                      list="krmu-programme-suggestions"
                      value={state.programme}
                      onChange={(e) =>
                        updateState((prev) => ({ ...prev, programme: e.target.value }))
                      }
                      placeholder="e.g. B.Tech CSE, BBA, MBA"
                      className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <datalist id="krmu-programme-suggestions">
                      {ONBOARDING_PROGRAMME_SUGGESTIONS.map((p) => (
                        <option key={p} value={p} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-school"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      School
                    </label>
                    <select
                      id="onb-school"
                      value={state.school}
                      onChange={(e) =>
                        updateState((prev) => ({ ...prev, school: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select your school</option>
                      {ONBOARDING_SCHOOL_OPTIONS.map((school) => (
                        <option key={school} value={school}>
                          {school}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-intake"
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      Intake year
                    </label>
                    <select
                      id="onb-intake"
                      value={state.intakeYear}
                      onChange={(e) =>
                        updateState((prev) => ({ ...prev, intakeYear: e.target.value }))
                      }
                      className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {INTAKE_YEAR_OPTIONS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Save my details</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <p className="font-semibold text-krmu-navy dark:text-white">
                    {state.programme || 'Programme not set'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    <span>{state.school || 'School not selected'}</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-400">
                      ·
                    </span>
                    <span>Intake {state.intakeYear}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
                >
                  Edit details
                </button>
              </div>
            )}
          </section>

          {clearedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              Your saved onboarding details and progress have been cleared from this browser.
            </div>
          )}

          {/* Progress Summary */}
          <section className="rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 p-4 dark:border-amber-500/25 dark:bg-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-display font-semibold text-krmu-navy dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-krmu-navy dark:text-amber-300" />
                <span>Onboarding progress</span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-200">
                <span>
                  Completed: <strong>{progress.completed}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span>
                  Remaining: <strong>{progress.remaining}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span>{progress.percent}%</span>
              </div>
            </div>

            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-900">
              <div
                className="h-full rounded-full bg-krmu-navy transition-all duration-300 dark:bg-krmu-gold"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
          </section>

          {/* 10 Onboarding Steps */}
          <section aria-label="Onboarding checklist steps" className="space-y-2.5">
            {NEW_STUDENT_ONBOARDING_STEPS.map((step) => {
              const done = state.completedStepIds[step.id] === true;
              return (
                <div
                  key={step.id}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/45 dark:border-emerald-800/50 dark:bg-emerald-950/20'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`Mark "${step.title}" as ${done ? 'incomplete' : 'completed'}`}
                      onClick={() => handleToggleStep(step.id)}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        done
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                          : 'border-slate-300 bg-white text-transparent hover:border-krmu-gold dark:border-slate-600 dark:bg-slate-800'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4
                          className={`text-xs sm:text-[13px] font-semibold ${
                            done
                              ? 'text-slate-600 line-through dark:text-slate-300'
                              : 'text-krmu-navy dark:text-white'
                          }`}
                        >
                          {step.order}. {step.title}
                        </h4>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {done ? 'Completed' : 'Remaining'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed dark:text-slate-300">
                        {step.actionSummary}
                      </p>

                      <p className="text-[11px] text-slate-700 dark:text-slate-200">
                        <span className="font-semibold text-krmu-navy dark:text-amber-300">
                          Why this matters:{' '}
                        </span>
                        {step.whyThisMatters}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 text-[11px]">
                        {step.officialLink && (
                          <a
                            href={step.officialLink.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 hover:text-krmu-navy-light dark:text-amber-300 dark:decoration-amber-300/40"
                          >
                            <span>{step.officialLink.label}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                        {step.pendingNote && (
                          <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-200">
                            <Info className="h-3 w-3 shrink-0" />
                            <span>{step.pendingNote}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={handleClearDetails}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear my details</span>
          </button>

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
