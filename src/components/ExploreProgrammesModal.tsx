import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  IndianRupee,
  Layers,
  MessageSquarePlus,
  PhoneCall,
  X,
} from 'lucide-react';
import {
  OFFICIAL_FEE_PAGE_URL,
  type DegreeLevel,
  type KrmuSchool,
} from '../config/helpdeskConfig';
import type { UiCopy } from '../i18n/translations';
import type { VoiceLang } from '../types/chat';
import {
  getDegreeLevelsForSchool,
  getExploreSchools,
  getProgrammesForSchoolAndLevel,
  getSpecialisationsForProgramme,
  type ExploreProgrammeDetail,
} from '../utils/programmeCatalog';

interface ExploreProgrammesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskKavya: (question: string) => void;
  onRequestCallback: (area: string, specialisation: string, displayTitle: string) => void;
  onSelectCourseForEnrollment?: (programmeTitle: string) => void;
  uiCopy: UiCopy;
  lang: VoiceLang;
}

type DrillStep = 'school' | 'level' | 'programme' | 'specialisation' | 'detail' | 'phd';

const DEGREE_LEVEL_SHORT_LABEL: Record<DegreeLevel, string> = {
  UG: 'UG',
  PG: 'PG',
  Integrated: 'INT',
  PhD: 'PhD',
  Diploma: 'DIP',
};

const DEGREE_LEVEL_DESCRIPTIONS: Record<DegreeLevel, { en: string; hi: string }> = {
  UG: { en: 'Undergraduate Bachelor’s programmes', hi: 'स्नातक (Bachelor) प्रोग्राम' },
  PG: { en: 'Postgraduate Master’s programmes', hi: 'स्नातकोत्तर (Master) प्रोग्राम' },
  Integrated: { en: 'Integrated programmes', hi: 'इंटीग्रेटेड प्रोग्राम' },
  PhD: { en: 'Doctoral & Research programmes', hi: 'डॉक्टोरल / पीएचडी प्रोग्राम' },
  Diploma: { en: 'Diploma programmes', hi: 'डिप्लोमा प्रोग्राम' },
};

const PHD_TOP_LEVEL_LABEL = 'Doctoral (PhD) programmes, all schools';

export function ExploreProgrammesModal({
  isOpen,
  onClose,
  onAskKavya,
  onRequestCallback,
  onSelectCourseForEnrollment,
  uiCopy,
  lang,
}: ExploreProgrammesModalProps) {
  const schools = useMemo(() => getExploreSchools(), []);

  const [step, setStep] = useState<DrillStep>('school');
  const [selectedSchool, setSelectedSchool] = useState<KrmuSchool | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<DegreeLevel | null>(null);
  const [selectedProgramme, setSelectedProgramme] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<ExploreProgrammeDetail | null>(null);
  const [skippedSpecList, setSkippedSpecList] = useState(false);

  const degreeLevels = useMemo(
    () => (selectedSchool ? getDegreeLevelsForSchool(selectedSchool) : []),
    [selectedSchool],
  );

  const programmes = useMemo(
    () =>
      selectedSchool && selectedLevel
        ? getProgrammesForSchoolAndLevel(selectedSchool, selectedLevel)
        : [],
    [selectedLevel, selectedSchool],
  );

  const specialisations = useMemo(
    () =>
      selectedSchool && selectedLevel && selectedProgramme
        ? getSpecialisationsForProgramme(selectedSchool, selectedLevel, selectedProgramme)
        : [],
    [selectedLevel, selectedProgramme, selectedSchool],
  );

  if (!isOpen) return null;

  const isHi = lang === 'hi-IN';

  const resetToSchools = () => {
    setSelectedSchool(null);
    setSelectedLevel(null);
    setSelectedProgramme(null);
    setSelectedDetail(null);
    setSkippedSpecList(false);
    setStep('school');
  };

  const handleClose = () => {
    onClose();
  };

  const handleBack = () => {
    if (step === 'phd') {
      resetToSchools();
      return;
    }
    if (step === 'detail') {
      if (skippedSpecList) {
        setSelectedDetail(null);
        setSelectedProgramme(null);
        setSkippedSpecList(false);
        setStep('programme');
      } else {
        setSelectedDetail(null);
        setStep('specialisation');
      }
      return;
    }
    if (step === 'specialisation') {
      setSelectedProgramme(null);
      setStep('programme');
      return;
    }
    if (step === 'programme') {
      setSelectedLevel(null);
      setStep('level');
      return;
    }
    if (step === 'level') {
      setSelectedSchool(null);
      setStep('school');
    }
  };

  const handleSelectSchool = (school: KrmuSchool) => {
    setSelectedSchool(school);
    setSelectedLevel(null);
    setSelectedProgramme(null);
    setSelectedDetail(null);
    setSkippedSpecList(false);
    setStep('level');
  };

  const handleSelectPhdTopLevel = () => {
    setSelectedSchool(null);
    setSelectedLevel(null);
    setSelectedProgramme(null);
    setSelectedDetail(null);
    setSkippedSpecList(false);
    setStep('phd');
  };

  const handleSelectLevel = (level: DegreeLevel) => {
    setSelectedLevel(level);
    setSelectedProgramme(null);
    setSelectedDetail(null);
    setSkippedSpecList(false);
    setStep('programme');
  };

  const handleSelectProgramme = (programmeName: string, items: ExploreProgrammeDetail[]) => {
    setSelectedProgramme(programmeName);
    if (items.length === 1) {
      setSelectedDetail(items[0]);
      setSkippedSpecList(true);
      setStep('detail');
    } else {
      setSelectedDetail(null);
      setSkippedSpecList(false);
      setStep('specialisation');
    }
  };

  const handleSelectSpecialisation = (detail: ExploreProgrammeDetail) => {
    setSelectedDetail(detail);
    setSkippedSpecList(false);
    setStep('detail');
  };

  const handleAskKavyaClick = (detail: ExploreProgrammeDetail) => {
    const question = isHi
      ? `${detail.displayTitle} (${detail.school}) के बारे में फीस, अवधि, पात्रता और प्रवेश प्रक्रिया बताएं।`
      : `Tell me about ${detail.displayTitle} under ${detail.school}: duration, eligibility, 2026-27 fee, and admission process.`;
    onAskKavya(question);
    handleClose();
  };

  const handleRequestCallbackClick = (detail: ExploreProgrammeDetail) => {
    onRequestCallback(
      detail.escalationArea,
      detail.escalationSpecialisation,
      detail.displayTitle,
    );
    handleClose();
  };

  const handleAskKavyaPhd = () => {
    const question = isHi
      ? 'KRMU में PhD प्रवेश प्रक्रिया, पात्रता, शोध क्षेत्र और फीस के बारे में बताएं।'
      : 'Tell me about PhD admissions at KRMU: eligibility, entrance test, interview, research areas, and fees.';
    onAskKavya(question);
    handleClose();
  };

  const handleCallbackPhd = () => {
    onRequestCallback('PhD / Research', 'PhD', PHD_TOP_LEVEL_LABEL);
    handleClose();
  };

  const handleAskKavyaEmptySchool = (school: KrmuSchool) => {
    const question = isHi
      ? `KRMU में ${school} के अंतर्गत कौन-कौन से कोर्स और फीस विकल्प उपलब्ध हैं?`
      : `What programmes and fee details are available under ${school} at KRMU?`;
    onAskKavya(question);
    handleClose();
  };

  const handleCallbackEmptySchool = (school: KrmuSchool) => {
    onRequestCallback('Other / General Enquiry', '', school);
    handleClose();
  };

  const stepHeading = (() => {
    switch (step) {
      case 'school':
        return uiCopy.explore.chooseSchool;
      case 'level':
        return uiCopy.explore.chooseLevel;
      case 'programme':
        return uiCopy.explore.chooseProgramme;
      case 'specialisation':
        return uiCopy.explore.chooseSpecialisation;
      case 'phd':
        return PHD_TOP_LEVEL_LABEL;
      case 'detail':
        return selectedDetail?.displayTitle ?? uiCopy.explore.title;
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-0 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="explore-programmes-title"
    >
      <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-slate-200 dark:bg-slate-900 dark:sm:border-slate-800">
        {/* Top Navigation Header (with Back button on both mobile & desktop) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-3 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2">
            {step !== 'school' ? (
              <button
                type="button"
                onClick={handleBack}
                aria-label={uiCopy.explore.back}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/60 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{uiCopy.explore.back}</span>
              </button>
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                <BookOpen className="h-4 w-4" />
              </span>
            )}

            <div className="min-w-0">
              <h2
                id="explore-programmes-title"
                className="font-display text-sm sm:text-base font-semibold leading-snug text-krmu-navy dark:text-white"
              >
                {uiCopy.explore.title}
              </h2>
              <p className="text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400">
                {uiCopy.explore.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label={uiCopy.explore.close}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Breadcrumb Trail */}
        <div className="shrink-0 border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500 sm:px-5 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={resetToSchools}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                step === 'school'
                  ? 'bg-krmu-navy/10 text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300'
                  : 'hover:text-krmu-navy dark:hover:text-white'
              }`}
            >
              {uiCopy.explore.stepSchool}
            </button>

            {step === 'phd' && (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                <span className="rounded bg-krmu-navy/10 px-1.5 py-0.5 font-medium text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300">
                  {PHD_TOP_LEVEL_LABEL}
                </span>
              </>
            )}

            {selectedSchool && (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLevel(null);
                    setSelectedProgramme(null);
                    setSelectedDetail(null);
                    setSkippedSpecList(false);
                    setStep('level');
                  }}
                  className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                    step === 'level'
                      ? 'bg-krmu-navy/10 text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300'
                      : 'hover:text-krmu-navy dark:hover:text-white'
                  }`}
                >
                  {selectedSchool}
                </button>
              </>
            )}

            {selectedLevel && (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProgramme(null);
                    setSelectedDetail(null);
                    setSkippedSpecList(false);
                    setStep('programme');
                  }}
                  className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                    step === 'programme'
                      ? 'bg-krmu-navy/10 text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300'
                      : 'hover:text-krmu-navy dark:hover:text-white'
                  }`}
                >
                  {selectedLevel}
                </button>
              </>
            )}

            {selectedProgramme && (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                <button
                  type="button"
                  onClick={() => {
                    if (!skippedSpecList && specialisations.length > 1) {
                      setSelectedDetail(null);
                      setStep('specialisation');
                    }
                  }}
                  className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                    step === 'specialisation' || (step === 'detail' && skippedSpecList)
                      ? 'bg-krmu-navy/10 text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300'
                      : 'hover:text-krmu-navy dark:hover:text-white'
                  }`}
                >
                  {selectedProgramme}
                </button>
              </>
            )}

            {selectedDetail && !skippedSpecList && (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
                <span className="rounded bg-krmu-navy/10 px-1.5 py-0.5 font-medium text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300">
                  {selectedDetail.specialisationName}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-6 space-y-5">
          {/* Linked School -> Degree Level Dropdowns */}
          {(step === 'school' || step === 'level' || step === 'programme' || step === 'phd') && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <label
                  htmlFor="explore-school-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {uiCopy.explore.stepSchool}
                </label>
                <select
                  id="explore-school-select"
                  value={step === 'phd' ? '__PHD__' : selectedSchool ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      resetToSchools();
                    } else if (val === '__PHD__') {
                      handleSelectPhdTopLevel();
                    } else {
                      handleSelectSchool(val as KrmuSchool);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="">{uiCopy.explore.chooseSchool}</option>
                  {schools.map((item) => (
                    <option key={item.school} value={item.school}>
                      {item.school} ({item.programmeCount}{' '}
                      {item.programmeCount === 1
                        ? uiCopy.explore.programmeLabel
                        : uiCopy.explore.programmesPlural}
                      )
                    </option>
                  ))}
                  <option value="__PHD__">{PHD_TOP_LEVEL_LABEL}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="explore-level-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  {uiCopy.explore.chooseLevel}
                </label>
                <select
                  id="explore-level-select"
                  value={selectedLevel ?? ''}
                  disabled={!selectedSchool || step === 'phd' || degreeLevels.length === 0}
                  onChange={(e) => {
                    const val = e.target.value as DegreeLevel | '';
                    if (!val) {
                      setSelectedLevel(null);
                      setSelectedProgramme(null);
                      setSelectedDetail(null);
                      setStep('level');
                    } else {
                      handleSelectLevel(val);
                    }
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="">
                    {!selectedSchool || step === 'phd'
                      ? isHi
                        ? 'पहले स्कूल चुनें'
                        : 'Select a school first'
                      : degreeLevels.length === 0
                        ? isHi
                          ? 'कोई लेवल उपलब्ध नहीं'
                          : 'No degree levels listed'
                        : uiCopy.explore.chooseLevel}
                  </option>
                  {degreeLevels.map((lvl) => (
                    <option key={lvl.level} value={lvl.level}>
                      {DEGREE_LEVEL_SHORT_LABEL[lvl.level]} —{' '}
                      {isHi
                        ? DEGREE_LEVEL_DESCRIPTIONS[lvl.level].hi
                        : DEGREE_LEVEL_DESCRIPTIONS[lvl.level].en}{' '}
                      ({lvl.programmeCount})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {step !== 'detail' && step !== 'phd' && step !== 'school' && step !== 'level' && (
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              {stepHeading}
            </h3>
          )}

          {/* STEP 1 prompt */}
          {step === 'school' && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center text-xs sm:text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
              {isHi
                ? 'उपलब्ध प्रोग्राम देखने के लिए ऊपर से स्कूल और डिग्री लेवल चुनें।'
                : 'Select a school and degree level above to view programmes, fees, and eligibility.'}
            </div>
          )}

          {/* STEP: Top-level Doctoral (PhD) card */}
          {step === 'phd' && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-11 shrink-0 items-center justify-center rounded-md bg-krmu-navy font-mono text-[11px] font-bold tracking-tight text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                  {DEGREE_LEVEL_SHORT_LABEL.PhD}
                </span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  All schools
                </span>
              </div>

              <h3 className="mt-3 font-display text-base sm:text-lg font-bold text-krmu-navy dark:text-white">
                {PHD_TOP_LEVEL_LABEL}
              </h3>

              <div className="mt-3 rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 text-sm leading-relaxed text-slate-800 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200">
                PhD admissions are through an entrance test and an interview. Eligibility: a
                master&apos;s degree from a recognised university with at least 55 percent marks.
                Fee and available research areas: confirm with admissions
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleAskKavyaPhd}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  <span>{uiCopy.explore.askKavya}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCallbackPhd}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-krmu-gold/60 bg-krmu-gold-soft/75 px-3.5 py-2.5 text-xs font-semibold text-krmu-navy transition-colors hover:bg-krmu-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>{uiCopy.explore.requestCallback}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Degree level prompt or empty school state */}
          {step === 'level' && (
            degreeLevels.length === 0 && selectedSchool ? (
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/75 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
                <h4 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                  {selectedSchool}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                  Programmes for this school are being added. Please ask Kavya or request a
                  callback
                </p>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => handleAskKavyaEmptySchool(selectedSchool)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                  >
                    <MessageSquarePlus className="h-4 w-4 shrink-0" />
                    <span>{uiCopy.explore.askKavya}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCallbackEmptySchool(selectedSchool)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-krmu-gold/60 bg-krmu-gold-soft/75 px-3.5 py-2.5 text-xs font-semibold text-krmu-navy transition-colors hover:bg-krmu-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                  >
                    <PhoneCall className="h-4 w-4 shrink-0" />
                    <span>{uiCopy.explore.requestCallback}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-6 text-center text-xs sm:text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                {isHi
                  ? `${selectedSchool} के लिए ऊपर से डिग्री लेवल चुनें।`
                  : `Select a degree level above for ${selectedSchool}.`}
              </div>
            )
          )}

          {/* STEP 3: Programme */}
          {step === 'programme' && (
            <div className="space-y-2.5">
              {programmes.map((prog) => (
                <button
                  key={prog.programmeName}
                  type="button"
                  onClick={() => handleSelectProgramme(prog.programmeName, prog.items)}
                  className="group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-krmu-gold"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-krmu-navy transition-colors group-hover:bg-krmu-navy group-hover:text-krmu-gold dark:bg-slate-700 dark:text-amber-300">
                      <GraduationCap className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {prog.programmeName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {prog.items.length === 1
                          ? prog.items[0].feePerYearDisplay
                          : `${prog.items.length} ${uiCopy.explore.specialisationsPlural}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-krmu-navy dark:group-hover:text-amber-300" />
                </button>
              ))}
            </div>
          )}

          {/* STEP 4: Specialisation */}
          {step === 'specialisation' && (
            <div className="space-y-2.5">
              {specialisations.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => handleSelectSpecialisation(spec)}
                  className="group flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-krmu-gold"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-krmu-navy transition-colors group-hover:bg-krmu-navy group-hover:text-krmu-gold dark:bg-slate-700 dark:text-amber-300">
                      <Layers className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {spec.specialisationName}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {spec.feePerYearDisplay}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-krmu-navy dark:group-hover:text-amber-300" />
                </button>
              ))}
            </div>
          )}

          {/* DETAIL CARD */}
          {step === 'detail' && selectedDetail && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/75 p-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex h-6 w-10 shrink-0 items-center justify-center rounded-md bg-krmu-navy font-mono text-[11px] font-bold tracking-tight text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                  {DEGREE_LEVEL_SHORT_LABEL[selectedDetail.degreeLevel]}
                </span>
                <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {selectedDetail.school}
                </span>
              </div>

              <h3 className="mt-3 font-display text-base sm:text-lg font-bold text-krmu-navy dark:text-white">
                {selectedDetail.displayTitle}
              </h3>

              <dl className="mt-4 space-y-3 rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 dark:border-slate-700/80 dark:bg-slate-900/90">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                  <div className="min-w-0 flex-1">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {uiCopy.explore.durationLabel}
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {selectedDetail.duration}
                    </dd>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-start gap-2.5">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                    <div className="min-w-0 flex-1">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {uiCopy.explore.eligibilityLabel}
                      </dt>
                      <dd className="mt-0.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {selectedDetail.eligibility}
                      </dd>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-start gap-2.5">
                    <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                    <div className="min-w-0 flex-1">
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {uiCopy.explore.feeLabel}
                      </dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold text-krmu-navy tabular-nums dark:text-amber-300">
                        {selectedDetail.feePerYearDisplay}
                      </dd>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {uiCopy.explore.feeNote}
                      </p>
                    </div>
                  </div>
                </div>
              </dl>

              {/* Action buttons */}
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {onSelectCourseForEnrollment && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectCourseForEnrollment(selectedDetail.displayTitle);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <CreditCard className="h-4 w-4 shrink-0" />
                    <span>
                      {isHi
                        ? 'कोर्स चुनें और डेमो फीस (₹0) से अनलॉक कोड पाएं'
                        : 'Select Course & Demo Fee (₹0) to Unlock Portal'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleAskKavyaClick(selectedDetail)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  <span>{uiCopy.explore.askKavya}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRequestCallbackClick(selectedDetail)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-krmu-gold/60 bg-krmu-gold-soft/75 px-3.5 py-2.5 text-xs font-semibold text-krmu-navy transition-colors hover:bg-krmu-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>{uiCopy.explore.requestCallback}</span>
                </button>

                <a
                  href={OFFICIAL_FEE_PAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-krmu-navy hover:text-krmu-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-white"
                >
                  <span>{uiCopy.explore.officialFeePage}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
