import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  CheckCircle2,
  Columns3,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  MessageSquarePlus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CLASS_12_STREAM_OPTIONS,
  ELIGIBILITY_RULES,
  ELIGIBILITY_SUBJECT_OPTIONS,
  ENTRANCE_EXAM_OPTIONS,
  UNRULED_PROGRAMMES,
  type Class12Stream,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import type { StudentProfile } from '../types/chat';
import {
  ADVISORY_ELIGIBILITY_DISCLAIMER,
  evaluateMultipleProgrammes,
  type EligibilityCheckerInput,
  type EligibilityOutcome,
  type ProgrammeEligibilityResult,
} from '../utils/eligibilityEngine';
import { trackDailyStat } from '../utils/dailyStatsClient';
import { MultiSelectDropdown } from './MultiSelectDropdown';

const CLASS_10_BOARD_OPTIONS = [
  'CBSE',
  'ICSE / ISC',
  'State Board',
  'IB',
  'IGCSE / Cambridge',
  'NIOS',
  'Other',
];

interface EligibilityCheckerModalProps {
  isOpen: boolean;
  initialTab?: 'checker' | 'compare';
  initialSelectedProgrammes?: string[];
  studentProfile: StudentProfile;
  onUpdateProfile: (next: StudentProfile) => void;
  onClearProfile: () => void;
  onRequestEscalation: (programmeName: string) => void;
  onClose: () => void;
}

function getOutcomeBadgeClasses(outcome: EligibilityOutcome): string {
  switch (outcome) {
    case 'Eligible':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200';
    case 'Potentially eligible, additional verification required':
      return 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-200';
    case 'Not eligible under the published criteria':
      return 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-200';
    case 'More information required':
      return 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
  }
}

function OutcomeIcon({ outcome }: { outcome: EligibilityOutcome }) {
  switch (outcome) {
    case 'Eligible':
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case 'Potentially eligible, additional verification required':
      return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />;
    case 'Not eligible under the published criteria':
      return <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />;
    case 'More information required':
      return <HelpCircle className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />;
  }
}

export function EligibilityCheckerModal({
  isOpen,
  initialTab = 'checker',
  initialSelectedProgrammes,
  studentProfile,
  onUpdateProfile,
  onClearProfile,
  onRequestEscalation,
  onClose,
}: EligibilityCheckerModalProps) {
  const [activeTab, setActiveTab] = useState<'checker' | 'compare'>(initialTab);
  const [selectedProgrammes, setSelectedProgrammes] = useState<string[]>(() =>
    initialSelectedProgrammes && initialSelectedProgrammes.length > 0
      ? initialSelectedProgrammes
      : ['btech', 'bba', 'bca'],
  );

  // Sync tab & preselected programmes when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialSelectedProgrammes && initialSelectedProgrammes.length > 0) {
      setSelectedProgrammes(initialSelectedProgrammes);
    }
  }, [initialSelectedProgrammes, initialTab, isOpen]);

  const checkerInput: EligibilityCheckerInput = useMemo(
    () => ({
      class10Percent: studentProfile.class10Percent ?? null,
      class10Board: studentProfile.class10Board,
      class12Percent: studentProfile.class12Percent ?? null,
      class12Stream: studentProfile.class12Stream,
      subjects: studentProfile.subjects ?? [],
      subjectsExplicitlySpecified:
        Array.isArray(studentProfile.subjects) && studentProfile.subjects.length > 0,
      class12Status: studentProfile.class12Status ?? 'appeared',
      graduationPercent: studentProfile.graduationPercent ?? null,
      graduationQualification: studentProfile.graduationQualification,
      graduationMaths: studentProfile.graduationMaths,
      entranceExams: studentProfile.entranceExams ?? [],
    }),
    [studentProfile],
  );

  const results: ProgrammeEligibilityResult[] = useMemo(
    () => evaluateMultipleProgrammes(selectedProgrammes, checkerInput),
    [checkerInput, selectedProgrammes],
  );

  const lastTrackedResultsRef = useRef<string>('');
  useEffect(() => {
    if (!isOpen) {
      lastTrackedResultsRef.current = '';
      return;
    }
    if (results.length === 0) return;
    const fingerprint = results
      .map((item) => `${item.programmeId}:${item.outcome}`)
      .join('|');
    if (fingerprint === lastTrackedResultsRef.current) return;

    const timer = window.setTimeout(() => {
      if (fingerprint === lastTrackedResultsRef.current) return;
      lastTrackedResultsRef.current = fingerprint;
      for (const item of results) {
        trackDailyStat('eligibility_check_run', {
          programme: item.programmeId,
          outcome: item.outcome,
        });
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [isOpen, results]);

  if (!isOpen) return null;

  const parsePctInput = (raw: string): number | null => {
    if (!raw.trim()) return null;
    const num = Number.parseFloat(raw);
    if (!Number.isFinite(num)) return null;
    return Math.max(0, Math.min(100, num));
  };

  const setExamScoreAvailable = (examName: string, scoreAvailable: boolean) => {
    const current = studentProfile.entranceExams ?? [];
    const next = current.map((e) =>
      e.exam === examName ? { ...e, scoreAvailable } : e,
    );
    onUpdateProfile({ ...studentProfile, entranceExams: next });
  };

  const unruledIdSet = new Set(UNRULED_PROGRAMMES.map((p) => p.id));
  const selectedRuledIds = selectedProgrammes.filter((id) => !unruledIdSet.has(id));
  const selectedUnruledIds = selectedProgrammes.filter((id) => unruledIdSet.has(id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2.5 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eligibility-checker-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-4 py-4 sm:px-6 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="eligibility-checker-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Smart Eligibility Checker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deterministic check against published KRMU criteria across multiple programmes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClearProfile}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Clear my details</span>
              <span className="sm:hidden">Clear</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Eligibility Checker"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* View Mode Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'checker'
                ? 'bg-krmu-navy text-white shadow-2xs dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Eligibility Checker</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('compare')}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'compare'
                ? 'bg-krmu-navy text-white shadow-2xs dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>Comparison View ({results.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-6 space-y-6">
          {activeTab === 'checker' ? (
            <>
              {/* Inputs Section */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Left Column: Class 12 & Class 10 */}
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                    1. Class 12 & School Academics
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="ec-class12-pct"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Class 12 Percentage (%)
                      </label>
                      <input
                        id="ec-class12-pct"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        placeholder="e.g. 68"
                        value={studentProfile.class12Percent ?? ''}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...studentProfile,
                            class12Percent: parsePctInput(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ec-class12-status"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Class 12 Status
                      </label>
                      <select
                        id="ec-class12-status"
                        value={studentProfile.class12Status ?? 'appeared'}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...studentProfile,
                            class12Status: e.target.value as 'appeared' | 'appearing',
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="appeared">Appeared (Completed)</option>
                        <option value="appearing">Appearing (Result awaited)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="ec-class12-stream"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      Class 12 Stream
                    </label>
                    <select
                      id="ec-class12-stream"
                      value={studentProfile.class12Stream ?? ''}
                      onChange={(e) =>
                        onUpdateProfile({
                          ...studentProfile,
                          class12Stream: e.target.value
                            ? (e.target.value as Class12Stream)
                            : undefined,
                        })
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="">Select stream...</option>
                      {CLASS_12_STREAM_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <MultiSelectDropdown
                    id="ec-class12-subjects"
                    label="Class 12 Subjects Taken"
                    placeholder="Select subjects taken..."
                    options={ELIGIBILITY_SUBJECT_OPTIONS.map((subj) => ({
                      id: subj.id,
                      label: subj.label,
                    }))}
                    selectedIds={studentProfile.subjects ?? []}
                    onChange={(nextIds) =>
                      onUpdateProfile({
                        ...studentProfile,
                        subjects: nextIds as EligibilitySubject[],
                      })
                    }
                  />

                  {/* Class 10 Reference Only */}
                  <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900/70">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="ec-class10-pct"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-300"
                        >
                          Class 10 Percentage (%)
                        </label>
                        <input
                          id="ec-class10-pct"
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          placeholder="e.g. 78"
                          value={studentProfile.class10Percent ?? ''}
                          onChange={(e) =>
                            onUpdateProfile({
                              ...studentProfile,
                              class10Percent: parsePctInput(e.target.value),
                            })
                          }
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="ec-class10-board"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-300"
                        >
                          Class 10 Board
                        </label>
                        <select
                          id="ec-class10-board"
                          value={studentProfile.class10Board ?? ''}
                          onChange={(e) =>
                            onUpdateProfile({
                              ...studentProfile,
                              class10Board: e.target.value,
                            })
                          }
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          <option value="">Not specified</option>
                          {CLASS_10_BOARD_OPTIONS.map((board) => (
                            <option key={board} value={board}>
                              {board}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                      Stored for reference only — NOT used in eligibility decisions because no published Class 10 rule exists.
                    </p>
                  </div>
                </div>

                {/* Right Column: PG/PhD & Entrance Exams */}
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                    2. Graduation (PG / PhD) & Entrance Exams
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="ec-grad-qual"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Completed Degree (for PG / PhD)
                      </label>
                      <select
                        id="ec-grad-qual"
                        value={studentProfile.graduationQualification ?? ''}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...studentProfile,
                            graduationQualification: e.target.value
                              ? (e.target.value as StudentProfile['graduationQualification'])
                              : undefined,
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="">Not specified</option>
                        <option value="none">Class 12 / No graduation yet</option>
                        <option value="bachelor">Bachelor&apos;s degree (General)</option>
                        <option value="btech">B.Tech degree</option>
                        <option value="masters">Master&apos;s degree</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="ec-grad-pct"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Graduation / Master&apos;s % (for PG/PhD)
                      </label>
                      <input
                        id="ec-grad-pct"
                        type="number"
                        min={0}
                        max={100}
                        step="0.1"
                        placeholder="e.g. 60"
                        value={studentProfile.graduationPercent ?? ''}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...studentProfile,
                            graduationPercent: parsePctInput(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(studentProfile.graduationMaths)}
                      onChange={(e) =>
                        onUpdateProfile({
                          ...studentProfile,
                          graduationMaths: e.target.checked,
                        })
                      }
                      className="h-3.5 w-3.5 accent-krmu-navy dark:accent-krmu-gold"
                    />
                    <span>Studied Mathematics in Graduation (applicable for MCA)</span>
                  </label>

                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="ec-entrance-exams"
                        className="text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        Entrance Exams Taken
                      </label>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        No cut-offs published
                      </span>
                    </div>

                    <MultiSelectDropdown
                      id="ec-entrance-exams"
                      placeholder="Select entrance exams..."
                      options={ENTRANCE_EXAM_OPTIONS.map((exam) => ({
                        id: exam,
                        label: exam,
                      }))}
                      selectedIds={(studentProfile.entranceExams ?? []).map((e) => e.exam)}
                      onChange={(nextExams) => {
                        const existingMap = new Map(
                          (studentProfile.entranceExams ?? []).map((e) => [
                            e.exam,
                            e.scoreAvailable,
                          ]),
                        );
                        onUpdateProfile({
                          ...studentProfile,
                          entranceExams: nextExams.map((exam) => ({
                            exam,
                            scoreAvailable: existingMap.get(exam) ?? true,
                          })),
                        });
                      }}
                    />

                    {(studentProfile.entranceExams ?? []).length > 0 && (
                      <div className="mt-2.5 space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                        {(studentProfile.entranceExams ?? []).map((entry) => (
                          <div
                            key={entry.exam}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-medium text-slate-800 dark:text-slate-100">
                              {entry.exam} — Score available?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setExamScoreAvailable(entry.exam, true)}
                                className={`min-h-[44px] sm:min-h-[30px] rounded-lg px-3 py-1 text-xs font-semibold ${
                                  entry.scoreAvailable
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setExamScoreAvailable(entry.exam, false)}
                                className={`min-h-[44px] sm:min-h-[30px] rounded-lg px-3 py-1 text-xs font-semibold ${
                                  !entry.scoreAvailable
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                No
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Programme Multi-Select */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                    3. Select Programmes to Check &amp; Compare ({selectedProgrammes.length} selected)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select multiple programmes to check eligibility together or view side-by-side comparison.
                  </p>
                </div>

                <MultiSelectDropdown
                  id="ec-ruled-programmes"
                  placeholder="Choose KRMU programmes to check..."
                  options={ELIGIBILITY_RULES.map((rule) => ({
                    id: rule.id,
                    label: rule.programmeName,
                  }))}
                  selectedIds={selectedRuledIds}
                  onChange={(nextRuled) =>
                    setSelectedProgrammes([...nextRuled, ...selectedUnruledIds])
                  }
                  showSelectAllClear
                  maxPreviewCount={3}
                />

                <details className="pt-1">
                  <summary className="cursor-pointer py-1.5 text-xs font-medium text-slate-600 hover:text-krmu-navy dark:text-slate-400 dark:hover:text-amber-300">
                    Other KRMU programmes (no published rule — requires admissions confirmation)
                  </summary>
                  <div className="mt-2">
                    <MultiSelectDropdown
                      id="ec-unruled-programmes"
                      placeholder="Select other KRMU programmes..."
                      options={UNRULED_PROGRAMMES.map((prog) => ({
                        id: prog.id,
                        label: prog.programmeName,
                      }))}
                      selectedIds={selectedUnruledIds}
                      onChange={(nextUnruled) =>
                        setSelectedProgrammes([...selectedRuledIds, ...nextUnruled])
                      }
                    />
                  </div>
                </details>
              </div>

              {/* Deterministic Results List */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                    Deterministic Eligibility Results
                  </h3>
                  {results.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('compare')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-krmu-navy/20 bg-krmu-gold-soft/70 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:bg-krmu-gold-soft dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      <Columns3 className="h-3.5 w-3.5" />
                      <span>Open Comparison View</span>
                    </button>
                  )}
                </div>

                {results.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>Select one or more programmes above to compute eligibility.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {results.map((res) => (
                      <div
                        key={res.programmeId}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                                {res.programmeName}
                              </h4>
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {res.degreeLevel}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold ${getOutcomeBadgeClasses(res.outcome)}`}
                          >
                            <OutcomeIcon outcome={res.outcome} />
                            <span>{res.outcome}</span>
                          </span>
                        </div>

                        {/* Line-by-line reasons */}
                        <ul className="mt-3 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                          {res.reasons.map((reason, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-krmu-gold" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>

                        {/* Missing details */}
                        {res.missingDetails.length > 0 && (
                          <div className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
                            <span className="font-semibold">Missing details: </span>
                            {res.missingDetails.join(', ')}
                          </div>
                        )}

                        {res.class10Note && (
                          <p className="mt-2 text-[11px] italic text-slate-500 dark:text-slate-400">
                            {res.class10Note}
                          </p>
                        )}

                        {/* Entrance Exam Note & Source */}
                        <div className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300 space-y-1">
                          <p>
                            <Award className="mr-1 inline h-3.5 w-3.5 text-krmu-navy dark:text-amber-300" />
                            <span>{res.entranceExamNote}.</span>
                          </p>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={res.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 dark:text-amber-300"
                              >
                                <span>admissions.krmangalam.edu.in</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <span className="font-mono text-[10px] text-slate-400">
                                Last verified: {res.lastVerified}
                              </span>
                            </div>

                            {res.offerEscalation && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRequestEscalation(res.programmeName);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-krmu-navy px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                              >
                                <MessageSquarePlus className="h-3 w-3" />
                                <span>Ask admissions team</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Comparison View */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                    Programme Comparison View
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Comparing {results.length} selected programme{results.length === 1 ? '' : 's'} with 2026-27 annual fees (subject to revision).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('checker')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Edit inputs &amp; selection
                </button>
              </div>

              {results.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No programmes selected. Switch to Eligibility Checker to choose programmes.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {results.map((res) => (
                    <div
                      key={res.programmeId}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                              {res.programmeName}
                            </h4>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {res.degreeLevel}
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${getOutcomeBadgeClasses(res.outcome)}`}
                          >
                            <OutcomeIcon outcome={res.outcome} />
                            <span>{res.outcome}</span>
                          </span>
                        </div>

                        <dl className="space-y-2 text-xs">
                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                            <dt className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                              Key Requirement
                            </dt>
                            <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                              {res.keyRequirement}
                            </dd>
                          </div>

                          <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                            <dt className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                              Accepted Exams
                            </dt>
                            <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                              {res.acceptedExamsDisplay}
                            </dd>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                              <dt className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                                Duration
                              </dt>
                              <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                                {res.duration}
                              </dd>
                            </div>

                            <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
                              <dt className="text-[11px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                                2026-27 Fee / Year
                              </dt>
                              <dd className="mt-0.5 font-mono font-semibold text-krmu-navy tabular-nums dark:text-amber-300">
                                {res.feePerYearDisplay}
                              </dd>
                            </div>
                          </div>
                        </dl>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                        <a
                          href={res.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 dark:text-amber-300"
                        >
                          <span>admissions.krmangalam.edu.in</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <span className="font-mono text-[10px] text-slate-400">
                          Verified {res.lastVerified}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 sm:px-6 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {ADVISORY_ELIGIBILITY_DISCLAIMER}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-xl bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
