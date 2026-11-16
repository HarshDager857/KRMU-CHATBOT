import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Columns3,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Loader2,
  MessageSquarePlus,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { PROGRAMME_OPTIONS } from '../config/helpdeskConfig';
import {
  CAREER_ASPIRATION_OPTIONS,
  FAVOURITE_SUBJECT_OPTIONS,
  LONG_TERM_GOAL_OPTIONS,
  PREFERRED_INDUSTRY_OPTIONS,
  ROUTE_PREFERENCE_OPTIONS,
  STRENGTH_OPTIONS,
  type CareerAspirationId,
  type FavouriteSubjectId,
  type LongTermGoalId,
  type PreferredIndustryId,
  type RoutePreferenceId,
  type StrengthId,
} from '../data/matchmakerTags';
import type { UiCopy } from '../i18n/translations';
import type { StudentProfile, VoiceLang } from '../types/chat';
import {
  CAREER_DIRECTION_DISCLAIMER,
  MATCHMAKER_SUGGESTION_DISCLAIMER,
  scoreMatchmakerProgrammes,
  type GroundedMatchmakerResponse,
  type MatchmakerAnswers,
} from '../utils/courseMatchmaker';
import type { EligibilityOutcome } from '../utils/eligibilityEngine';
import type { BudgetTier, StreamOption } from '../utils/programmeCatalog';
import { trackDailyStat } from '../utils/dailyStatsClient';
import { MultiSelectDropdown } from './MultiSelectDropdown';

interface ProgrammeFinderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskMore: (question: string) => void;
  onOpenEligibilityChecker?: (tab: 'checker' | 'compare', preselectIds: string[]) => void;
  onRequestCallback?: (area: string, specialisation: string, displayTitle: string) => void;
  studentProfile?: StudentProfile;
  uiCopy: UiCopy;
  lang: VoiceLang;
}

const STREAM_OPTIONS: Array<{ id: StreamOption; en: string; hi: string }> = [
  { id: 'pcm', en: 'Class 12 Science (PCM)', hi: 'कक्षा 12 विज्ञान (PCM)' },
  { id: 'pcb', en: 'Class 12 Science (PCB)', hi: 'कक्षा 12 विज्ञान (PCB)' },
  { id: 'commerce', en: 'Class 12 Commerce', hi: 'कक्षा 12 वाणिज्य (Commerce)' },
  { id: 'arts', en: 'Class 12 Arts / Humanities', hi: 'कक्षा 12 कला / मानविकी' },
  { id: 'graduate', en: 'Graduate (PG / LLB / B.Ed)', hi: 'स्नातक (PG / LLB / B.Ed)' },
];

const BUDGET_OPTIONS: Array<{ id: BudgetTier | 'any'; en: string; hi: string }> = [
  { id: 'any', en: 'Flexible / Show all fees', hi: 'लचीला / सभी फीस दिखाएं' },
  { id: 'under_150', en: 'Up to ₹1.50 lakh / yr', hi: '₹1.50 लाख प्रति वर्ष तक' },
  { id: '150_to_220', en: '₹1.50 – ₹2.20 lakh / yr', hi: '₹1.50 – ₹2.20 लाख / वर्ष' },
  { id: '220_to_300', en: '₹2.20 – ₹3.00 lakh / yr', hi: '₹2.20 – ₹3.00 लाख / वर्ष' },
  { id: 'above_300', en: 'Above ₹3.00 lakh / yr', hi: '₹3.00 लाख / वर्ष से अधिक' },
];

function inferInitialStream(profile?: StudentProfile): StreamOption {
  if (!profile) return 'commerce';
  if (profile.graduationQualification && profile.graduationQualification !== 'none') {
    return 'graduate';
  }
  if (profile.class12Stream === 'pcm') return 'pcm';
  if (profile.class12Stream === 'pcb') return 'pcb';
  if (profile.class12Stream === 'commerce') return 'commerce';
  if (profile.class12Stream === 'arts') return 'arts';
  return 'commerce';
}

function getEligibilityBadgeClass(outcome: EligibilityOutcome): string {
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

function EligibilityOutcomeIcon({ outcome }: { outcome: EligibilityOutcome }) {
  switch (outcome) {
    case 'Eligible':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case 'Potentially eligible, additional verification required':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
    case 'Not eligible under the published criteria':
      return <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />;
    case 'More information required':
      return <HelpCircle className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />;
  }
}

export function ProgrammeFinderModal({
  isOpen,
  onClose,
  onAskMore,
  onOpenEligibilityChecker,
  onRequestCallback,
  studentProfile,
  uiCopy,
  lang,
}: ProgrammeFinderModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [stream, setStream] = useState<StreamOption>(() => inferInitialStream(studentProfile));
  const [preferredArea, setPreferredArea] = useState<string>('');
  const [preferredSpec, setPreferredSpec] = useState<string>('');
  const [routePreference, setRoutePreference] = useState<RoutePreferenceId>('any');
  const [budget, setBudget] = useState<BudgetTier | 'any'>(
    studentProfile?.budget ?? 'any',
  );
  const [class12PercentInput, setClass12PercentInput] = useState<string>(() =>
    typeof studentProfile?.class12Percent === 'number'
      ? String(studentProfile.class12Percent)
      : '',
  );
  const [favouriteSubjects, setFavouriteSubjects] = useState<FavouriteSubjectId[]>([
    'accountancy_business',
    'economics_finance',
  ]);
  const [strengths, setStrengths] = useState<StrengthId[]>(['analytical']);
  const [preferredIndustries, setPreferredIndustries] = useState<PreferredIndustryId[]>([
    'analytics_consulting',
  ]);
  const [careerAspirations, setCareerAspirations] = useState<CareerAspirationId[]>([
    'business_data_analyst',
  ]);
  const [longTermGoals, setLongTermGoals] = useState<LongTermGoalId[]>(['industry_job']);

  const [groundedDetails, setGroundedDetails] = useState<GroundedMatchmakerResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const selectedAreaOption = useMemo(
    () => PROGRAMME_OPTIONS.find((opt) => opt.area === preferredArea),
    [preferredArea],
  );
  const areaSpecialisations = selectedAreaOption?.specialisations ?? [];

  // Sync saved profile hints when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (studentProfile?.class12Stream) {
      setStream(inferInitialStream(studentProfile));
    }
    if (typeof studentProfile?.class12Percent === 'number') {
      setClass12PercentInput(String(studentProfile.class12Percent));
    }
    if (studentProfile?.budget) {
      setBudget(studentProfile.budget);
    }
  }, [isOpen, studentProfile]);

  const parsedClass12Percent = useMemo(() => {
    const trimmed = class12PercentInput.trim();
    if (!trimmed) return null;
    const val = Number.parseFloat(trimmed);
    if (!Number.isFinite(val)) return null;
    return Math.max(0, Math.min(100, val));
  }, [class12PercentInput]);

  const answers: MatchmakerAnswers = useMemo(
    () => ({
      stream,
      routePreference,
      favouriteSubjects,
      strengths,
      preferredIndustries,
      careerAspirations,
      longTermGoals,
      budget,
      class12Percent: parsedClass12Percent,
    }),
    [
      budget,
      careerAspirations,
      favouriteSubjects,
      longTermGoals,
      parsedClass12Percent,
      preferredIndustries,
      routePreference,
      stream,
      strengths,
    ],
  );

  const recommendations = useMemo(
    () => (step === 4 ? scoreMatchmakerProgrammes(answers, studentProfile, lang) : []),
    [answers, lang, step, studentProfile],
  );

  const top3RuleIds = useMemo(
    () =>
      Array.from(
        new Set(recommendations.map((rec) => rec.programme.eligibilityRuleId)),
      ),
    [recommendations],
  );

  const trackedMatchmakerKeyRef = useRef<string>('');
  useEffect(() => {
    if (!isOpen || step !== 4) {
      trackedMatchmakerKeyRef.current = '';
      return;
    }
    if (recommendations.length === 0) return;
    const key = `${stream}:${recommendations.map((r) => r.programme.id).join(',')}`;
    if (key === trackedMatchmakerKeyRef.current) return;
    trackedMatchmakerKeyRef.current = key;
    trackDailyStat('matchmaker_completed', { mode: stream });
  }, [isOpen, recommendations, step, stream]);

  // Retrieve grounded PDF curriculum & KB notes when results are shown
  useEffect(() => {
    if (!isOpen || step !== 4 || recommendations.length === 0) return;

    let cancelled = false;
    setLoadingDetails(true);

    fetch('/api/matchmaker-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        programmes: recommendations.map((rec) => ({
          id: rec.programme.id,
          name: rec.programme.name,
          area: rec.programme.area,
          specialisation: rec.programme.specialisation,
          school: rec.programme.school,
          pdfQuery: rec.programme.pdfQuery,
          officialPageUrl: rec.programme.officialPageUrl,
          academicSupportNote: rec.programme.academicSupportNote,
        })),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GroundedMatchmakerResponse | null) => {
        if (!cancelled && data) {
          setGroundedDetails(data);
        }
      })
      .catch(() => {
        if (!cancelled) setGroundedDetails(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, recommendations, step]);

  if (!isOpen) return null;

  const isHi = lang === 'hi-IN';

  const handleReset = () => {
    setStep(1);
    setStream(inferInitialStream(studentProfile));
    setPreferredArea('');
    setPreferredSpec('');
    setRoutePreference('any');
    setBudget(studentProfile?.budget ?? 'any');
    setFavouriteSubjects(['accountancy_business', 'economics_finance']);
    setStrengths(['analytical']);
    setPreferredIndustries(['analytics_consulting']);
    setCareerAspirations(['business_data_analyst']);
    setLongTermGoals(['industry_job']);
    setGroundedDetails(null);
  };

  const handleAreaSelect = (nextArea: string) => {
    setPreferredArea(nextArea);
    setPreferredSpec('');
    const lower = nextArea.toLowerCase();
    if (lower.includes('b.tech') || lower.includes('computer') || lower.includes('engineering')) {
      setFavouriteSubjects(['cs_coding', 'maths_stats', 'physics_chemistry']);
      setPreferredIndustries(['tech_ai', 'analytics_consulting']);
      setCareerAspirations(['software_ai_engineer']);
    } else if (lower.includes('management') || lower.includes('commerce') || lower.includes('bba') || lower.includes('mba')) {
      setFavouriteSubjects(['accountancy_business', 'economics_finance']);
      setPreferredIndustries(['analytics_consulting', 'finance_banking']);
      setCareerAspirations(['business_data_analyst', 'management_leader']);
    } else if (lower.includes('law')) {
      setFavouriteSubjects(['law_social', 'media_writing']);
      setPreferredIndustries(['law_policy']);
      setCareerAspirations(['legal_professional']);
    } else if (lower.includes('design') || lower.includes('architecture') || lower.includes('journalism')) {
      setFavouriteSubjects(['design_arts', 'media_writing']);
      setPreferredIndustries(['design_ux', 'marketing_media']);
      setCareerAspirations(['designer_architect']);
    } else if (lower.includes('pharmacy') || lower.includes('medical') || lower.includes('allied') || lower.includes('physiotherapy')) {
      setFavouriteSubjects(['biology_health', 'physics_chemistry']);
      setPreferredIndustries(['healthcare_pharma']);
      setCareerAspirations(['healthcare_specialist']);
    }
  };

  const handleStreamSelect = (nextStream: StreamOption) => {
    setStream(nextStream);
    // Provide helpful default subject hints matching the chosen stream when switching
    if (nextStream === 'pcm') {
      setFavouriteSubjects(['physics_chemistry', 'maths_stats', 'cs_coding']);
      setPreferredIndustries(['tech_ai', 'analytics_consulting']);
      setCareerAspirations(['software_ai_engineer']);
    } else if (nextStream === 'pcb') {
      setFavouriteSubjects(['biology_health', 'physics_chemistry']);
      setPreferredIndustries(['healthcare_pharma']);
      setCareerAspirations(['healthcare_specialist']);
    } else if (nextStream === 'commerce') {
      setFavouriteSubjects(['accountancy_business', 'economics_finance']);
      setPreferredIndustries(['analytics_consulting', 'finance_banking']);
      setCareerAspirations(['business_data_analyst']);
    } else if (nextStream === 'arts') {
      setFavouriteSubjects(['media_writing', 'law_social', 'psychology']);
      setPreferredIndustries(['law_policy', 'marketing_media', 'design_ux']);
      setCareerAspirations(['legal_professional', 'designer_architect']);
    } else if (nextStream === 'graduate') {
      setFavouriteSubjects(['accountancy_business', 'cs_coding']);
      setPreferredIndustries(['analytics_consulting', 'tech_ai']);
      setCareerAspirations(['management_leader', 'software_ai_engineer']);
    }
  };

  const handleAskKavya = (programmeName: string) => {
    const prompt = isHi
      ? `${programmeName} के बारे में विस्तार से बताएं: विषय, पात्रता मानदंड, फीस, आवेदन चरण और छात्रवृत्ति विकल्प।`
      : `Tell me more about ${programmeName}, including curriculum subjects, eligibility, 2026-27 fees, and official application steps.`;
    onAskMore(prompt);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2.5 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="programme-finder-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="programme-finder-title"
                className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white"
              >
                {uiCopy.finder.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {uiCopy.finder.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={uiCopy.finder.close}
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-6">
          {step <= 3 && (
            <div className="mb-5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>
                {uiCopy.finder.stepOf} {step} / 3
              </span>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className={`h-1.5 w-8 rounded-full transition-colors ${
                      dot <= step
                        ? 'bg-krmu-navy dark:bg-krmu-gold'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Step 1: Stream, Optional Programme Area/Specialisation, Route (3-year vs 4-year), Optional Class 12 %, Budget */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="mm-stream"
                  className="block font-display text-sm font-semibold text-slate-900 dark:text-white"
                >
                  {isHi
                    ? '1. आपकी कक्षा 12 की स्ट्रीम या वर्तमान योग्यता क्या है?'
                    : '1. What is your Class 12 stream or current qualification?'}
                </label>
                <select
                  id="mm-stream"
                  value={stream}
                  onChange={(e) => handleStreamSelect(e.target.value as StreamOption)}
                  className="mt-2 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {STREAM_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {isHi ? opt.hi : opt.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="mm-programme-area"
                    className="block font-display text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {isHi ? 'प्रोग्राम क्षेत्र (वैकल्पिक)' : 'Programme area (optional)'}
                  </label>
                  <select
                    id="mm-programme-area"
                    value={preferredArea}
                    onChange={(e) => handleAreaSelect(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">{isHi ? 'कोई भी / मुझे चुनने में मदद करें' : 'Any / Help me decide'}</option>
                    {PROGRAMME_OPTIONS.map((opt) => (
                      <option key={opt.area} value={opt.area}>
                        {opt.area}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mm-programme-spec"
                    className="block font-display text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {isHi ? 'विशेषज्ञता (वैकल्पिक)' : 'Specialisation (optional)'}
                  </label>
                  <select
                    id="mm-programme-spec"
                    value={preferredSpec}
                    disabled={!preferredArea || areaSpecialisations.length === 0}
                    onChange={(e) => setPreferredSpec(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">
                      {!preferredArea
                        ? isHi
                          ? 'पहले प्रोग्राम क्षेत्र चुनें'
                          : 'Select a programme area first'
                        : areaSpecialisations.length === 0
                          ? isHi
                            ? 'सभी सामान्य विकल्प'
                            : 'General / No separate specialisation'
                          : isHi
                            ? 'कोई भी विशेषज्ञता'
                            : 'Any specialisation'}
                    </option>
                    {areaSpecialisations.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {isHi
                    ? '2. क्या आप 3-वर्षीय या 4-वर्षीय डिग्री मार्ग पसंद करते हैं?'
                    : '2. Do you prefer a 3-year or 4-year degree route?'}
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ROUTE_PREFERENCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRoutePreference(opt.id)}
                      className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                        routePreference === opt.id
                          ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {isHi ? opt.hi : opt.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {stream !== 'graduate' && (
                  <div>
                    <label
                      htmlFor="mm-class12-pct"
                      className="block font-display text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {isHi
                        ? 'कक्षा 12 प्रतिशत (वैकल्पिक — पात्रता जांच के लिए)'
                        : 'Class 12 Percentage (optional — checks live eligibility)'}
                    </label>
                    <input
                      id="mm-class12-pct"
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      placeholder="e.g. 68"
                      value={class12PercentInput}
                      onChange={(e) => setClass12PercentInput(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                )}

                <div className={stream === 'graduate' ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="mm-budget"
                    className="block font-display text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {isHi ? 'वार्षिक ट्यूशन बजट (वैकल्पिक)' : 'Annual Tuition Budget (optional)'}
                  </label>
                  <select
                    id="mm-budget"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value as BudgetTier | 'any')}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {BUDGET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {isHi ? opt.hi : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Favourite Subjects & Strengths */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <MultiSelectDropdown
                  id="mm-favourite-subjects"
                  label={
                    isHi
                      ? '3. आपके पसंदीदा विषय (Favourite Subjects) कौन-से हैं?'
                      : '3. Which are your favourite subjects? (Select one or more)'
                  }
                  placeholder={isHi ? 'विषय चुनें...' : 'Select favourite subjects...'}
                  options={FAVOURITE_SUBJECT_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: isHi ? opt.hi : opt.en,
                  }))}
                  selectedIds={favouriteSubjects}
                  onChange={(nextIds) => setFavouriteSubjects(nextIds as FavouriteSubjectId[])}
                />
              </div>

              <div>
                <MultiSelectDropdown
                  id="mm-strengths"
                  label={
                    isHi
                      ? '4. आपकी मुख्य क्षमताएं (Strengths) क्या हैं?'
                      : '4. What are your core strengths?'
                  }
                  placeholder={isHi ? 'क्षमताएं चुनें...' : 'Select core strengths...'}
                  options={STRENGTH_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: isHi ? opt.hi : opt.en,
                  }))}
                  selectedIds={strengths}
                  onChange={(nextIds) => setStrengths(nextIds as StrengthId[])}
                />
              </div>
            </div>
          )}

          {/* Step 3: Preferred Industries, Career Aspirations & Long-Term Goals */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <MultiSelectDropdown
                  id="mm-industries"
                  label={
                    isHi
                      ? '5. पसंदीदा उद्योग / कार्य क्षेत्र (Preferred Industries)'
                      : '5. Which industries interest you most?'
                  }
                  placeholder={isHi ? 'उद्योग क्षेत्र चुनें...' : 'Select preferred industries...'}
                  options={PREFERRED_INDUSTRY_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: isHi ? opt.hi : opt.en,
                  }))}
                  selectedIds={preferredIndustries}
                  onChange={(nextIds) =>
                    setPreferredIndustries(nextIds as PreferredIndustryId[])
                  }
                />
              </div>

              <div>
                <MultiSelectDropdown
                  id="mm-aspirations"
                  label={
                    isHi
                      ? '6. आपकी करियर आकांक्षाएं (Career Aspirations)'
                      : '6. What are your career aspirations?'
                  }
                  placeholder={isHi ? 'करियर लक्ष्य चुनें...' : 'Select career aspirations...'}
                  options={CAREER_ASPIRATION_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: isHi ? opt.hi : opt.en,
                  }))}
                  selectedIds={careerAspirations}
                  onChange={(nextIds) =>
                    setCareerAspirations(nextIds as CareerAspirationId[])
                  }
                />
              </div>

              <div>
                <MultiSelectDropdown
                  id="mm-long-term-goals"
                  label={
                    isHi
                      ? '7. आपके दीर्घकालिक लक्ष्य (Long-term Goals)'
                      : '7. What are your long-term goals?'
                  }
                  placeholder={isHi ? 'दीर्घकालिक लक्ष्य चुनें...' : 'Select long-term goals...'}
                  options={LONG_TERM_GOAL_OPTIONS.map((opt) => ({
                    id: opt.id,
                    label: isHi ? opt.hi : opt.en,
                  }))}
                  selectedIds={longTermGoals}
                  onChange={(nextIds) => setLongTermGoals(nextIds as LongTermGoalId[])}
                />
              </div>
            </div>
          )}

          {/* Step 4: Top 3 Transparent Recommendations */}
          {step === 4 && (
            <div className="space-y-4">
              {/* Single Suggestion Disclaimer */}
              <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                <span>
                  {MATCHMAKER_SUGGESTION_DISCLAIMER} {CAREER_DIRECTION_DISCLAIMER}
                </span>
              </div>

              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                  {uiCopy.finder.matchesTitle} (Top 3)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ranked transparently from your selected stream, route, subjects, strengths, industries, aspirations, and long-term goals.
                </p>
              </div>

              <div className="space-y-4">
                {recommendations.map((rec, index) => {
                  const prog = rec.programme;
                  const elig = rec.eligibilityResult;
                  const grounded = groundedDetails?.byProgrammeId[prog.id];
                  const supportNote =
                    grounded?.academicSupportNote || prog.academicSupportNote;

                  return (
                    <div
                      key={prog.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                    >
                      {/* Title + Fee Header */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-md bg-krmu-navy px-2 py-0.5 text-[11px] font-bold text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                              #{index + 1} Match
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {prog.school} • {prog.degreeLevel}
                            </span>
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Tag Score: {rec.score}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                            {prog.name}
                          </h4>
                        </div>

                        <div className="text-right">
                          <div className="font-mono text-xs sm:text-sm font-semibold text-krmu-navy tabular-nums dark:text-amber-300">
                            {prog.feePerYearDisplay}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            2026-27 • Confirm with admissions • {prog.duration}
                          </div>
                        </div>
                      </div>

                      {/* Why this may match */}
                      <div className="mt-3 rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 px-3 py-2 text-xs text-slate-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-slate-100">
                        <span className="font-semibold text-krmu-navy dark:text-amber-300">
                          Why this may match:{' '}
                        </span>
                        <span>{rec.whyItMatches}</span>
                      </div>

                      {/* Verified Academic Support Note (e.g. EY) */}
                      {supportNote && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-2 text-xs text-blue-950 dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-blue-200">
                          <Award className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-300" />
                          <span>
                            <strong className="font-semibold">Academic support: </strong>
                            {supportNote}
                          </span>
                        </div>
                      )}

                      {/* Subjects Studied & Skills (Strictly grounded in PDF chunks or KB) */}
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                            <BookOpen className="h-3.5 w-3.5 text-krmu-navy dark:text-amber-300" />
                            <span>Subjects studied &amp; skills (Curriculum)</span>
                          </span>
                          {loadingDetails && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Checking prospectus...</span>
                            </span>
                          )}
                        </div>

                        {grounded?.curriculumFound && grounded.subjectsAndSkills.length > 0 ? (
                          <div className="mt-2 space-y-1.5">
                            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                              {grounded.subjectsAndSkills.map((line, i) => (
                                <li key={i} className="flex items-start gap-2">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-krmu-gold" />
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ul>
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-medium text-krmu-navy dark:text-amber-300">
                                <FileText className="h-3 w-3" />
                                <span>
                                  {grounded.sourceTitle}, page {grounded.sourcePage}
                                </span>
                              </span>
                              {grounded.isOlderAcademicYear && grounded.academicYear && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                                  {grounded.academicYear} document — confirm latest syllabus
                                </span>
                              )}
                              <a
                                href={grounded.officialUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 underline decoration-slate-400 underline-offset-2 hover:text-krmu-navy dark:hover:text-amber-300"
                              >
                                <span>Official page</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          </div>
                        ) : !loadingDetails ? (
                          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <a
                              href={grounded?.officialUrl || prog.officialPageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 dark:text-amber-300"
                            >
                              <span>See the official programme page</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        ) : null}
                      </div>

                      {/* Possible Career Directions */}
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/70">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                          <Briefcase className="h-3.5 w-3.5 text-krmu-navy dark:text-amber-300" />
                          <span>Possible career directions</span>
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {prog.careerDirections.map((dir) => (
                            <span
                              key={dir}
                              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              {dir}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Eligibility Status from Eligibility Checker */}
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                            <GraduationCap className="h-3.5 w-3.5 text-krmu-navy dark:text-amber-300" />
                            <span>Eligibility status</span>
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${getEligibilityBadgeClass(elig.outcome)}`}
                          >
                            <EligibilityOutcomeIcon outcome={elig.outcome} />
                            <span>{elig.outcome}</span>
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
                          <strong className="font-medium">Published criteria: </strong>
                          {elig.keyRequirement}
                          {elig.acceptedExamsDisplay &&
                          !elig.acceptedExamsDisplay.startsWith('No entrance') &&
                          !elig.acceptedExamsDisplay.startsWith('Confirm')
                            ? ` • Accepted exams: ${elig.acceptedExamsDisplay}`
                            : ''}
                        </p>
                        {elig.reasons[0] && (
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                            {elig.reasons.slice(0, 2).join(' ')}
                          </p>
                        )}
                      </div>

                      {/* 4 Required Action Buttons */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        {onOpenEligibilityChecker && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenEligibilityChecker('checker', [prog.eligibilityRuleId]);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                          >
                            <GraduationCap className="h-3.5 w-3.5" />
                            <span>Check eligibility</span>
                          </button>
                        )}

                        {onOpenEligibilityChecker && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenEligibilityChecker('compare', top3RuleIds);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-krmu-gold-soft/70 px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:bg-krmu-gold-soft dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                          >
                            <Columns3 className="h-3.5 w-3.5" />
                            <span>Compare</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleAskKavya(prog.name)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-krmu-gold hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <MessageSquarePlus className="h-3.5 w-3.5" />
                          <span>Ask Kavya</span>
                        </button>

                        {onRequestCallback && (
                          <button
                            type="button"
                            onClick={() => {
                              onRequestCallback(prog.area, prog.specialisation, prog.name);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                            <span>Request a callback</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Official Application Steps */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-semibold text-krmu-navy dark:text-white">
                    <Compass className="h-4 w-4 text-krmu-navy dark:text-amber-300" />
                    <span>Official KRMU Application Steps</span>
                  </h4>
                  <a
                    href={groundedDetails?.applicationPortalUrl || 'https://admissions.krmangalam.edu.in'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 dark:text-amber-300"
                  >
                    <span>admissions.krmangalam.edu.in</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <ol className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    groundedDetails?.applicationSteps ?? [
                      {
                        stepNumber: 1,
                        title: 'Register & Apply Online',
                        detail: 'Apply at admissions.krmangalam.edu.in.',
                      },
                      {
                        stepNumber: 2,
                        title: 'Application Fee',
                        detail: 'Pay ₹1,000 (non-refundable).',
                      },
                      {
                        stepNumber: 3,
                        title: 'Entrance Score or KREE',
                        detail: 'Submit an accepted national entrance score or appear for KREE.',
                      },
                      {
                        stepNumber: 4,
                        title: 'Interaction & Seat Confirmation',
                        detail: 'Attend faculty interaction, receive offer letter, and confirm seat.',
                      },
                    ]
                  ).map((st) => (
                    <li
                      key={st.stepNumber}
                      className="rounded-xl border border-slate-200/80 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    >
                      <span className="font-semibold text-krmu-navy dark:text-amber-300">
                        {st.stepNumber}. {st.title}:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">{st.detail}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          {step <= 3 ? (
            <>
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {uiCopy.finder.back}
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s + 1) as 2 | 3)}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-medium text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  {uiCopy.finder.next}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-medium text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  {uiCopy.finder.showMatches}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {uiCopy.finder.startOver}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] sm:min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-medium text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                {uiCopy.finder.close}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
