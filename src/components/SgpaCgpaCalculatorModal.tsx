import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  ExternalLink,
  Info,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

interface SgpaCgpaCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface CourseRow {
  id: string;
  name: string;
  credits: string;
  gradePoints: string;
}

interface SemesterBlock {
  id: string;
  label: string;
  courses: CourseRow[];
}

const EXAMINATION_OFFICIAL_URL = 'https://www.krmangalam.edu.in/examination';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialSgpaCourses(): CourseRow[] {
  return [
    { id: makeId('c'), name: 'Course 1', credits: '4', gradePoints: '8' },
    { id: makeId('c'), name: 'Course 2', credits: '4', gradePoints: '9' },
    { id: makeId('c'), name: 'Course 3', credits: '3', gradePoints: '7' },
  ];
}

function createInitialSemesters(): SemesterBlock[] {
  return [
    {
      id: makeId('sem'),
      label: 'Semester 1',
      courses: [
        { id: makeId('c'), name: 'Course 1', credits: '4', gradePoints: '8' },
        { id: makeId('c'), name: 'Course 2', credits: '4', gradePoints: '9' },
      ],
    },
    {
      id: makeId('sem'),
      label: 'Semester 2',
      courses: [
        { id: makeId('c'), name: 'Course 1', credits: '4', gradePoints: '8.5' },
        { id: makeId('c'), name: 'Course 2', credits: '3', gradePoints: '8' },
      ],
    },
  ];
}

function evaluateCourses(courses: CourseRow[]) {
  let totalCredits = 0;
  let totalCreditPoints = 0;
  let validCount = 0;
  let hasInvalidInput = false;

  for (const row of courses) {
    const creditsTrim = row.credits.trim();
    const gpTrim = row.gradePoints.trim();
    if (!creditsTrim && !gpTrim) continue;

    const c = Number(creditsTrim);
    const g = Number(gpTrim);

    if (
      creditsTrim === '' ||
      gpTrim === '' ||
      !Number.isFinite(c) ||
      !Number.isFinite(g) ||
      c <= 0 ||
      g < 0
    ) {
      hasInvalidInput = true;
      continue;
    }

    totalCredits += c;
    totalCreditPoints += c * g;
    validCount += 1;
  }

  const average = totalCredits > 0 ? totalCreditPoints / totalCredits : null;

  return {
    totalCredits,
    totalCreditPoints,
    validCount,
    hasInvalidInput,
    average,
  };
}

export function SgpaCgpaCalculatorModal({
  isOpen,
  onClose,
}: SgpaCgpaCalculatorModalProps) {
  const [activeTab, setActiveTab] = useState<'sgpa' | 'cgpa'>('sgpa');
  const [sgpaCourses, setSgpaCourses] = useState<CourseRow[]>(createInitialSgpaCourses);
  const [semesters, setSemesters] = useState<SemesterBlock[]>(createInitialSemesters);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sgpaStats = useMemo(() => evaluateCourses(sgpaCourses), [sgpaCourses]);

  const cgpaStats = useMemo(() => {
    const perSemester = semesters.map((sem) => ({
      id: sem.id,
      label: sem.label,
      ...evaluateCourses(sem.courses),
    }));

    const allCourses = semesters.flatMap((sem) => sem.courses);
    const overall = evaluateCourses(allCourses);
    return { perSemester, overall };
  }, [semesters]);

  if (!isOpen) return null;

  const handleUpdateSgpaCourse = (
    id: string,
    field: 'name' | 'credits' | 'gradePoints',
    value: string,
  ) => {
    setSgpaCourses((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  };

  const handleAddSgpaCourse = () => {
    setSgpaCourses((prev) => [
      ...prev,
      { id: makeId('c'), name: `Course ${prev.length + 1}`, credits: '', gradePoints: '' },
    ]);
  };

  const handleRemoveSgpaCourse = (id: string) => {
    setSgpaCourses((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleAddSemester = () => {
    setSemesters((prev) => [
      ...prev,
      {
        id: makeId('sem'),
        label: `Semester ${prev.length + 1}`,
        courses: [
          { id: makeId('c'), name: 'Course 1', credits: '', gradePoints: '' },
          { id: makeId('c'), name: 'Course 2', credits: '', gradePoints: '' },
        ],
      },
    ]);
  };

  const handleRemoveSemester = (semId: string) => {
    setSemesters((prev) => (prev.length > 1 ? prev.filter((s) => s.id !== semId) : prev));
  };

  const handleAddSemCourse = (semId: string) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semId
          ? {
              ...sem,
              courses: [
                ...sem.courses,
                {
                  id: makeId('c'),
                  name: `Course ${sem.courses.length + 1}`,
                  credits: '',
                  gradePoints: '',
                },
              ],
            }
          : sem,
      ),
    );
  };

  const handleRemoveSemCourse = (semId: string, courseId: string) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semId && sem.courses.length > 1
          ? { ...sem, courses: sem.courses.filter((c) => c.id !== courseId) }
          : sem,
      ),
    );
  };

  const handleUpdateSemCourse = (
    semId: string,
    courseId: string,
    field: 'name' | 'credits' | 'gradePoints',
    value: string,
  ) => {
    setSemesters((prev) =>
      prev.map((sem) =>
        sem.id === semId
          ? {
              ...sem,
              courses: sem.courses.map((c) =>
                c.id === courseId ? { ...c, [field]: value } : c,
              ),
            }
          : sem,
      ),
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sgpa-cgpa-calculator-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Calculator className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="sgpa-cgpa-calculator-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                SGPA &amp; CGPA Calculator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter your course credits and grade points directly. No letter-grade scale is assumed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SGPA and CGPA Calculator"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {/* Required Examination Rules Notice & Formula */}
          <div className="rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 p-3.5 text-xs text-slate-700 space-y-2 dark:border-amber-500/25 dark:bg-slate-800/80 dark:text-slate-200">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                <div>
                  <p className="font-semibold text-krmu-navy dark:text-white">
                    KRMU&apos;s grade-point table is in the Examination Rules.
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    Look up the grade point for each letter grade in your official rules, then enter
                    credits and grade points below.
                  </p>
                </div>
              </div>
              <a
                href={EXAMINATION_OFFICIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-krmu-navy/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
              >
                <span>Examination page</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="rounded-lg border border-krmu-navy/10 bg-white/80 px-3 py-2 font-mono text-[11px] text-krmu-navy dark:border-slate-700 dark:bg-slate-900/70 dark:text-amber-200 space-y-1">
              <div>SGPA = sum(credits × grade points) / sum(credits)</div>
              <div>CGPA = sum(all semester credits × grade points) / sum(all semester credits)</div>
            </div>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Calculator mode"
            className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sgpa'}
              onClick={() => setActiveTab('sgpa')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'sgpa'
                  ? 'bg-white text-krmu-navy shadow-xs dark:bg-slate-900 dark:text-amber-300'
                  : 'text-slate-600 hover:text-krmu-navy dark:text-slate-300'
              }`}
            >
              SGPA (Single Semester)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cgpa'}
              onClick={() => setActiveTab('cgpa')}
              className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'cgpa'
                  ? 'bg-white text-krmu-navy shadow-xs dark:bg-slate-900 dark:text-amber-300'
                  : 'text-slate-600 hover:text-krmu-navy dark:text-slate-300'
              }`}
            >
              CGPA (Across Semesters)
            </button>
          </div>

          {activeTab === 'sgpa' ? (
            <div className="space-y-4">
              {/* SGPA Result Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Calculated SGPA
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-krmu-navy tabular-nums dark:text-white">
                      {sgpaStats.average !== null ? sgpaStats.average.toFixed(2) : '--'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400">
                        Total Credits
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {sgpaStats.totalCredits}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400">
                        Credit Points
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {Number(sgpaStats.totalCreditPoints.toFixed(2))}
                      </span>
                    </div>
                  </div>
                </div>

                {sgpaStats.hasInvalidInput && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Rows with missing, zero/negative credits, or negative grade points are ignored.
                    </span>
                  </p>
                )}
              </div>

              {/* Course Rows */}
              <div className="space-y-2">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <div className="col-span-5">Course name (optional)</div>
                  <div className="col-span-3">Credits</div>
                  <div className="col-span-3">Grade points</div>
                  <div className="col-span-1 text-right">Del</div>
                </div>

                {sgpaCourses.map((row, idx) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 sm:items-center dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        aria-label={`Course ${idx + 1} name`}
                        value={row.name}
                        onChange={(e) =>
                          handleUpdateSgpaCourse(row.id, 'name', e.target.value)
                        }
                        placeholder={`Course ${idx + 1}`}
                        className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:contents gap-2">
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          aria-label={`Course ${idx + 1} credits`}
                          value={row.credits}
                          onChange={(e) =>
                            handleUpdateSgpaCourse(row.id, 'credits', e.target.value)
                          }
                          placeholder="Credits"
                          className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          aria-label={`Course ${idx + 1} grade points`}
                          value={row.gradePoints}
                          onChange={(e) =>
                            handleUpdateSgpaCourse(row.id, 'gradePoints', e.target.value)
                          }
                          placeholder="Grade pts"
                          className="w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={sgpaCourses.length <= 1}
                        onClick={() => handleRemoveSgpaCourse(row.id)}
                        aria-label={`Remove course ${idx + 1}`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAddSgpaCourse}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add course</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSgpaCourses(createInitialSgpaCourses())}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset example</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Cumulative CGPA Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Cumulative CGPA ({semesters.length} semesters)
                    </p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-krmu-navy tabular-nums dark:text-white">
                      {cgpaStats.overall.average !== null
                        ? cgpaStats.overall.average.toFixed(2)
                        : '--'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400">
                        All Credits
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {cgpaStats.overall.totalCredits}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-slate-400">
                        All Credit Points
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {Number(cgpaStats.overall.totalCreditPoints.toFixed(2))}
                      </span>
                    </div>
                  </div>
                </div>
                {cgpaStats.overall.hasInvalidInput && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Courses with empty, zero/negative credits, or negative grade points are
                      excluded.
                    </span>
                  </p>
                )}
              </div>

              {/* Semesters */}
              <div className="space-y-3">
                {semesters.map((sem, semIdx) => {
                  const semSummary = cgpaStats.perSemester[semIdx];
                  return (
                    <div
                      key={sem.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                            {sem.label}
                          </h3>
                          <span className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-slate-300">
                            SGPA:{' '}
                            <strong>
                              {semSummary?.average !== null
                                ? semSummary.average.toFixed(2)
                                : '--'}
                            </strong>{' '}
                            ({semSummary?.totalCredits ?? 0} credits)
                          </span>
                        </div>

                        <button
                          type="button"
                          disabled={semesters.length <= 1}
                          onClick={() => handleRemoveSemester(sem.id)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 dark:text-slate-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {sem.courses.map((course, cIdx) => (
                          <div
                            key={course.id}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:items-center"
                          >
                            <div className="sm:col-span-5">
                              <input
                                type="text"
                                aria-label={`${sem.label} Course ${cIdx + 1} name`}
                                value={course.name}
                                onChange={(e) =>
                                  handleUpdateSemCourse(sem.id, course.id, 'name', e.target.value)
                                }
                                placeholder={`Course ${cIdx + 1}`}
                                className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div className="grid grid-cols-2 sm:contents gap-2">
                              <div className="sm:col-span-3">
                                <input
                                  type="number"
                                  min="0.5"
                                  step="0.5"
                                  aria-label={`${sem.label} Course ${cIdx + 1} credits`}
                                  value={course.credits}
                                  onChange={(e) =>
                                    handleUpdateSemCourse(
                                      sem.id,
                                      course.id,
                                      'credits',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="Credits"
                                  className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                              </div>
                              <div className="sm:col-span-3">
                                <input
                                  type="number"
                                  min="0"
                                  step="0.1"
                                  aria-label={`${sem.label} Course ${cIdx + 1} grade points`}
                                  value={course.gradePoints}
                                  onChange={(e) =>
                                    handleUpdateSemCourse(
                                      sem.id,
                                      course.id,
                                      'gradePoints',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="Grade pts"
                                  className="w-full min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                              </div>
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                disabled={sem.courses.length <= 1}
                                onClick={() => handleRemoveSemCourse(sem.id, course.id)}
                                aria-label={`Remove ${sem.label} Course ${cIdx + 1}`}
                                className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddSemCourse(sem.id)}
                        className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-semibold text-krmu-navy hover:underline dark:text-amber-300"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add course to {sem.label}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAddSemester}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add semester</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSemesters(createInitialSemesters())}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset example</span>
                </button>
              </div>
            </div>
          )}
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
