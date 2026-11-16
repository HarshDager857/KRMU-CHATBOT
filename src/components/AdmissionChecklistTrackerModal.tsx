import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  Trash2,
  X,
} from 'lucide-react';
import {
  CHECKLIST_STATUS_OPTIONS,
  OFFICIAL_PORTAL_URL,
  TRACKER_STAGES,
  clearAdmissionTrackerState,
  createEmptyTrackerState,
  getChecklistItemsForLevel,
  getItemStatus,
  getWhatComesNext,
  inferProgrammeLevelFromProfile,
  loadAdmissionTrackerState,
  saveAdmissionTrackerState,
  type AdmissionChecklistTrackerState,
  type ChecklistItemStatus,
  type ChecklistProgrammeLevel,
} from '../data/admissionChecklistTracker';
import type { StudentProfile } from '../types/chat';
import {
  downloadAdmissionChecklistHtml,
  downloadAdmissionChecklistPdf,
} from '../utils/checklistExport';
import { trackDailyStat } from '../utils/dailyStatsClient';

interface AdmissionChecklistTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentProfile?: StudentProfile;
  onAskAdmissions?: (querySeed: string) => void;
  signedInUid?: string | null;
  remoteTrackerState?: AdmissionChecklistTrackerState;
  onPersistRemoteTracker?: (state: AdmissionChecklistTrackerState | null) => void;
}

export function AdmissionChecklistTrackerModal({
  isOpen,
  onClose,
  studentProfile,
  onAskAdmissions,
  signedInUid,
  remoteTrackerState,
  onPersistRemoteTracker,
}: AdmissionChecklistTrackerModalProps) {
  const [trackerState, setTrackerState] = useState<AdmissionChecklistTrackerState>(() =>
    signedInUid && remoteTrackerState
      ? remoteTrackerState
      : loadAdmissionTrackerState(studentProfile),
  );
  const [clearedNotice, setClearedNotice] = useState(false);

  // Reload from remote Firestore state (when signed in) or localStorage whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    setClearedNotice(false);
    if (signedInUid && remoteTrackerState) {
      setTrackerState(remoteTrackerState);
    } else {
      setTrackerState(loadAdmissionTrackerState(studentProfile));
    }
  }, [isOpen, remoteTrackerState, signedInUid, studentProfile]);

  const checklistItems = useMemo(
    () => getChecklistItemsForLevel(trackerState.programmeLevel),
    [trackerState.programmeLevel],
  );

  const checklistCounts = useMemo(() => {
    let uploaded = 0;
    let pending = 0;
    let missing = 0;
    for (const item of checklistItems) {
      const status = getItemStatus(trackerState, item.id);
      if (status === 'Uploaded to the official portal') uploaded += 1;
      else if (status === 'Pending verification') pending += 1;
      else missing += 1;
    }
    return { uploaded, pending, missing };
  }, [checklistItems, trackerState]);

  const progress = useMemo(
    () => getWhatComesNext(trackerState.completedStages),
    [trackerState.completedStages],
  );

  const trackerCreatedLoggedRef = useRef(false);

  if (!isOpen) return null;

  const updateState = (
    updater: (prev: AdmissionChecklistTrackerState) => AdmissionChecklistTrackerState,
  ) => {
    setClearedNotice(false);
    setTrackerState((prev) => {
      if (!trackerCreatedLoggedRef.current && !prev.updatedAt) {
        trackerCreatedLoggedRef.current = true;
        trackDailyStat('checklist_tracker_created', {
          trackerType: 'admission_checklist_tracker',
        });
      }
      const next = updater(prev);
      saveAdmissionTrackerState(next);
      if (signedInUid && onPersistRemoteTracker) {
        onPersistRemoteTracker(next);
      }
      return next;
    });
  };

  const handleSelectLevel = (level: ChecklistProgrammeLevel) => {
    updateState((prev) => ({
      ...prev,
      programmeLevel: level,
    }));
  };

  const handleChangeProgrammeName = (name: string) => {
    updateState((prev) => ({
      ...prev,
      programmeName: name,
    }));
  };

  const handleSetItemStatus = (itemId: string, status: ChecklistItemStatus) => {
    updateState((prev) => ({
      ...prev,
      checklistStatuses: {
        ...prev.checklistStatuses,
        [itemId]: status,
      },
    }));
  };

  const handleToggleStage = (stageId: string) => {
    updateState((prev) => ({
      ...prev,
      completedStages: {
        ...prev.completedStages,
        [stageId]: !prev.completedStages[stageId],
      },
    }));
  };

  const handleClearMyDetails = () => {
    clearAdmissionTrackerState();
    const freshLevel = inferProgrammeLevelFromProfile(null);
    setTrackerState(createEmptyTrackerState(freshLevel, ''));
    if (signedInUid && onPersistRemoteTracker) {
      onPersistRemoteTracker(null);
    }
    setClearedNotice(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admission-checklist-tracker-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <ClipboardCheck className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="admission-checklist-tracker-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Admission checklist and tracker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {signedInUid
                  ? 'Personalised for your programme level · Synced to your signed-in account'
                  : 'Personalised for your programme level · Saved only in your browser (localStorage)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admission checklist and tracker"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Personalisation & Export Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
              role="group"
              aria-label="Programme level"
            >
              {(['UG', 'PG'] as ChecklistProgrammeLevel[]).map((level) => {
                const active = trackerState.programmeLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handleSelectLevel(level)}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {level === 'UG' ? 'UG (Undergraduate)' : 'PG (Postgraduate)'}
                  </button>
                );
              })}
            </div>

            <label htmlFor="tracker-programme-name" className="sr-only">
              Target programme (optional)
            </label>
            <input
              id="tracker-programme-name"
              type="text"
              value={trackerState.programmeName}
              onChange={(e) => handleChangeProgrammeName(e.target.value)}
              placeholder={
                trackerState.programmeLevel === 'PG'
                  ? 'Programme (e.g. MBA, MCA) — optional'
                  : 'Programme (e.g. B.Tech CSE, BBA) — optional'
              }
              maxLength={80}
              className="min-h-[36px] w-56 max-w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-krmu-gold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadAdmissionChecklistPdf(trackerState)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light whitespace-nowrap dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={() => downloadAdmissionChecklistHtml(trackerState)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/40 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Print-friendly page</span>
            </button>

            <button
              type="button"
              onClick={handleClearMyDetails}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>Clear my details</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-6">
          {clearedNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Your local checklist and tracker details have been cleared from this browser.
              </span>
            </div>
          )}

          {/* Section 1: Personalised Document Checklist */}
          <section aria-labelledby="checklist-section-heading" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3
                  id="checklist-section-heading"
                  className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white"
                >
                  1. Document Checklist ({trackerState.programmeLevel})
                </h3>
                <p className="mt-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">
                  Typical documents; confirm the final list with admissions
                </p>
              </div>
              <div className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span>{checklistCounts.uploaded} uploaded</span>
                <span aria-hidden="true"> · </span>
                <span>{checklistCounts.pending} pending verification</span>
                <span aria-hidden="true"> · </span>
                <span>{checklistCounts.missing} missing</span>
              </div>
            </div>

            <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {checklistItems.map((item) => {
                const currentStatus = getItemStatus(trackerState, item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                        <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.label}
                        </span>
                      </div>
                      {item.note && (
                        <p className="mt-0.5 pl-5.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {item.note}
                        </p>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-1.5 shrink-0"
                      role="group"
                      aria-label={`Status for ${item.label}`}
                    >
                      {CHECKLIST_STATUS_OPTIONS.map((statusOption) => {
                        const isSelected = currentStatus === statusOption;
                        let selectedClasses =
                          'border-slate-300 bg-slate-100 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
                        if (isSelected && statusOption === 'Uploaded to the official portal') {
                          selectedClasses =
                            'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600 dark:text-white';
                        } else if (isSelected && statusOption === 'Pending verification') {
                          selectedClasses =
                            'border-amber-600 bg-amber-500 text-slate-950 dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950';
                        } else if (isSelected && statusOption === 'Missing') {
                          selectedClasses =
                            'border-krmu-navy bg-krmu-navy text-white dark:border-slate-500 dark:bg-slate-700 dark:text-white';
                        }

                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={() => handleSetItemStatus(item.id, statusOption)}
                            aria-pressed={isSelected}
                            className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              isSelected
                                ? selectedClasses
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            {isSelected && statusOption === 'Uploaded to the official portal' && (
                              <Check className="h-3 w-3 shrink-0" />
                            )}
                            {isSelected && statusOption === 'Pending verification' && (
                              <Clock className="h-3 w-3 shrink-0" />
                            )}
                            <span>{statusOption}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Self-Marked Admission Progress Tracker */}
          <section aria-labelledby="tracker-section-heading" className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3
                  id="tracker-section-heading"
                  className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white"
                >
                  2. Personal Admission Tracker
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Mark each stage below as you complete it.
                </p>
              </div>

              <a
                href={OFFICIAL_PORTAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light whitespace-nowrap dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
              >
                <span>Check official status</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>

            {/* Clear Self-Tracker Disclaimer */}
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>This is your own tracker, not your official application status.</span>
            </div>

            {/* Progress Bar */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Your progress
                </span>
                <span className="font-mono font-semibold text-krmu-navy tabular-nums dark:text-amber-300">
                  {progress.completedCount} of {progress.totalCount} stages marked done ({progress.percent}%)
                </span>
              </div>
              <div
                className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                role="progressbar"
                aria-valuenow={progress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Personal admission progress"
              >
                <div
                  className="h-full rounded-full bg-krmu-navy transition-all duration-200 dark:bg-krmu-gold"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>

            {/* Stages Checklist */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {TRACKER_STAGES.map((stage, idx) => {
                const isDone = Boolean(trackerState.completedStages[stage.id]);
                return (
                  <label
                    key={stage.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-xs transition-colors ${
                      isDone
                        ? 'border-emerald-300 bg-emerald-50/60 text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-krmu-gold dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() => handleToggleStage(stage.id)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 accent-krmu-navy dark:border-slate-600 dark:accent-krmu-gold"
                    />
                    <span className="font-mono text-[11px] font-semibold text-slate-400 tabular-nums dark:text-slate-500">
                      0{idx + 1}.
                    </span>
                    <span className={`font-medium ${isDone ? 'line-through opacity-80' : ''}`}>
                      {stage.label}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* What comes next */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-2.5">
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-krmu-gold" />
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="font-display text-xs font-semibold tracking-wide text-krmu-navy uppercase dark:text-amber-300">
                    What comes next
                  </h4>
                  {progress.allDone ? (
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      You have marked all 6 stages in your personal tracker as done. Check{' '}
                      <a
                        href={OFFICIAL_PORTAL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-krmu-navy underline underline-offset-2 dark:text-amber-300"
                      >
                        admissions.krmangalam.edu.in
                      </a>{' '}
                      or contact the admissions office (011 4888 4888) for official confirmation and onboarding steps.
                    </p>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        Next stage: {progress.nextStage?.label}
                      </p>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        {progress.nextStage?.nextGuidance}
                      </p>
                    </>
                  )}

                  {onAskAdmissions && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAskAdmissions(
                            `Help with my ${trackerState.programmeLevel} admission stage: ${
                              progress.nextStage?.label ?? 'Admission confirmation'
                            }`,
                          );
                        }}
                        className="text-xs font-semibold text-krmu-navy underline decoration-krmu-gold underline-offset-2 hover:text-krmu-navy-light dark:text-amber-300"
                      >
                        Need help from the admissions team? Open callback form
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Stored only in your browser · Never sent to the server
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
