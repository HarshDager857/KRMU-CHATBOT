import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Copy,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  IndianRupee,
  KeyRound,
  Laptop,
  Layers,
  LayoutDashboard,
  MapPin,
  Phone,
  PhoneCall,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { HELPLINE_NUMBER, VOICE_AGENT_NUMBER } from '../config/helpdeskConfig';
import type { TranslatedTopic, UiCopy } from '../i18n/translations';
import type { JourneyMode } from '../types/chat';
import { VoiceCallCard } from './VoiceCallCard';

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectTopic: (question: string) => void;
  onOpenExploreProgrammes: () => void;
  onOpenProgrammeFinder: () => void;
  onOpenCourseEnrollment: () => void;
  onOpenStudentDashboard: () => void;
  onOpenEligibilityChecker: () => void;
  onOpenAdmissionResolver: () => void;
  onOpenChecklistTracker: () => void;
  onOpenDocumentCheck: () => void;
  onOpenNewStudentOnboarding: () => void;
  onOpenUniversitySetup: () => void;
  onOpenAcademicLife: () => void;
  onOpenSgpaCalculator: () => void;
  onOpenTimetableExplainer: () => void;
  onOpenTerminologyTranslator: () => void;
  onOpenFirstDayGuide: () => void;
  onOpenCampusGuide: () => void;
  onStartCounsellor: () => void;
  onStartWebCall: () => void;
  webCallActive: boolean;
  bolnaCallEnabled: boolean;
  hasSelectedCourse: boolean;
  isPortalUnlocked: boolean;
  onOpenStudentLogin: () => void;
  journeyMode: JourneyMode;
  uiCopy: UiCopy;
  disabled?: boolean;
}

type AccordionGroupId = 'start' | 'admission' | 'new_student' | 'support';

const TOPIC_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  admissions: Compass,
  courses: BookOpen,
  fees: IndianRupee,
  eligibility: GraduationCap,
  scholarships: Award,
  hostel: Building2,
  placements: Briefcase,
  contact: Phone,
  // Admission mode quick topics
  'find-programme': Search,
  'eligibility-checker': GraduationCap,
  'admission-process': Compass,
  documents: FileText,
  'fees-scholarships': IndianRupee,
  'confused-admission': HelpCircle,
  // New student mode quick topics
  'onboarding-checklist': CheckSquareIcon,
  'university-systems': Laptop,
  'academic-life': BookOpen,
  'first-day': Sun,
  'campus-guide': Building2,
  'terminology-translator': Sparkles,
};

function CheckSquareIcon({ className }: { className?: string }) {
  return <ClipboardCheck className={className} />;
}

interface SidebarItemRowProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  isNewStudent?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

function SidebarItemRow({
  icon: Icon,
  title,
  subtitle,
  isNewStudent = false,
  onClick,
  disabled = false,
}: SidebarItemRowProps) {
  const hoverAccent = isNewStudent
    ? 'group-hover:text-teal-700 dark:group-hover:text-teal-300'
    : 'group-hover:text-krmu-navy dark:group-hover:text-amber-300';
  const focusRing = isNewStudent
    ? 'focus-visible:outline-teal-500'
    : 'focus-visible:outline-krmu-gold';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      title={subtitle}
      className={`group flex w-full min-h-[44px] items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100/90 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 dark:hover:bg-slate-800/80 ${focusRing}`}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon className={`h-4 w-4 shrink-0 text-slate-500 transition-colors dark:text-slate-400 ${hoverAccent}`} />
        <span className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
          {title}
        </span>
      </span>
      <ChevronRight
        className={`h-3.5 w-3.5 shrink-0 text-slate-400 opacity-70 transition-transform group-hover:translate-x-0.5 ${hoverAccent}`}
      />
    </button>
  );
}

function SidebarContent({
  onSelectTopic,
  onOpenExploreProgrammes,
  onOpenProgrammeFinder,
  onOpenCourseEnrollment,
  onOpenStudentDashboard,
  onOpenEligibilityChecker,
  onOpenAdmissionResolver,
  onOpenChecklistTracker,
  onOpenDocumentCheck,
  onOpenNewStudentOnboarding,
  onOpenUniversitySetup,
  onOpenAcademicLife,
  onOpenSgpaCalculator,
  onOpenTimetableExplainer,
  onOpenTerminologyTranslator,
  onOpenFirstDayGuide,
  onOpenCampusGuide,
  onStartCounsellor,
  onStartWebCall,
  webCallActive,
  onCloseMobile,
  bolnaCallEnabled,
  hasSelectedCourse,
  isPortalUnlocked,
  onOpenStudentLogin,
  journeyMode,
  uiCopy,
  disabled,
}: SidebarProps) {
  const isNewStudent = journeyMode === 'new_student';
  const [copiedVoiceNumber, setCopiedVoiceNumber] = useState(false);
  const [openGroup, setOpenGroup] = useState<AccordionGroupId | null>(
    isNewStudent ? 'new_student' : 'admission',
  );

  useEffect(() => {
    setOpenGroup(isNewStudent ? 'new_student' : 'admission');
  }, [isNewStudent]);

  const activeTopics = isNewStudent ? uiCopy.newStudentTopics : uiCopy.admissionTopics;

  const toggleGroup = (id: AccordionGroupId) => {
    setOpenGroup((curr) => (curr === id ? null : id));
  };

  const handleTopicClick = (topic: TranslatedTopic) => {
    if (topic.id === 'find-programme') {
      onCloseMobile();
      onOpenProgrammeFinder();
      return;
    }
    if (topic.id === 'eligibility-checker') {
      onCloseMobile();
      onOpenEligibilityChecker();
      return;
    }
    if (topic.id === 'confused-admission') {
      onCloseMobile();
      onOpenAdmissionResolver();
      return;
    }
    onSelectTopic(topic.question);
    onCloseMobile();
  };

  const handleCopyVoiceNumber = async () => {
    try {
      await navigator.clipboard.writeText(VOICE_AGENT_NUMBER);
      setCopiedVoiceNumber(true);
      setTimeout(() => setCopiedVoiceNumber(false), 2000);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const activeAccordionBorder = isNewStudent
    ? 'border-teal-300/75 bg-teal-50/35 dark:border-teal-700/50 dark:bg-teal-950/20'
    : 'border-amber-300/75 bg-amber-50/35 dark:border-amber-500/35 dark:bg-amber-500/5';
  const inactiveAccordionBorder = 'border-slate-200/60 dark:border-slate-800/80';

  return (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900">
      <div className="flex-1 overflow-y-auto chat-scroll p-4 space-y-3">
        {/* Mobile Drawer Close Header */}
        <div className="flex items-center justify-between md:hidden pb-1">
          <span
            className={`font-display text-xs font-semibold uppercase tracking-wide ${
              isNewStudent
                ? 'text-teal-700 dark:text-teal-300'
                : 'text-krmu-navy dark:text-amber-300'
            }`}
          >
            {isNewStudent
              ? uiCopy.journey.newStudentModeLabel
              : uiCopy.journey.admissionModeLabel}
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close topics menu"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode-Specific Pinned Top Actions */}
        {isNewStudent ? (
          <div className="space-y-2">
            <button
              type="button"
              title="Personalised 10-step onboarding tracker"
              onClick={() => {
                onCloseMobile();
                onOpenNewStudentOnboarding();
              }}
              className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-xl border border-teal-300/80 bg-teal-50/80 px-3.5 py-2.5 text-left text-teal-950 transition-colors hover:border-teal-500 hover:bg-teal-100/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:border-teal-700/60 dark:bg-teal-950/50 dark:text-teal-200 dark:hover:bg-teal-900/50"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <ClipboardList className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-300" />
                <span className="font-display text-sm font-semibold leading-snug">
                  Onboarding checklist
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
            </button>

            {isPortalUnlocked ? (
              <button
                type="button"
                title="View your student record, courses & requests"
                onClick={() => {
                  onCloseMobile();
                  onOpenStudentDashboard();
                }}
                className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-xl bg-teal-600 px-3.5 py-2.5 text-left text-white transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <LayoutDashboard className="h-4 w-4 shrink-0" />
                  <span className="font-display text-sm font-semibold leading-snug">
                    Open Student Dashboard
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
              </button>
            ) : (
              <button
                type="button"
                title="Enter your roll or admission number to unlock student services"
                onClick={() => {
                  onCloseMobile();
                  onOpenStudentLogin();
                }}
                className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-xl bg-teal-600 px-3.5 py-2.5 text-left text-white transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <KeyRound className="h-4 w-4 shrink-0" />
                  <span className="font-display text-sm font-semibold leading-snug">
                    Enter your roll or admission number
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              title={uiCopy.exploreProgrammesSub}
              onClick={() => {
                onCloseMobile();
                onOpenExploreProgrammes();
              }}
              className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-xl border border-amber-300/80 bg-krmu-gold-soft/75 px-3.5 py-2.5 text-left text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Layers className="h-4 w-4 shrink-0" />
                <span className="font-display text-sm font-semibold leading-snug">
                  {uiCopy.exploreProgrammes}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
            </button>

            <button
              type="button"
              title={uiCopy.findMyProgrammeSub}
              onClick={() => {
                onCloseMobile();
                onOpenProgrammeFinder();
              }}
              className="flex w-full min-h-[46px] items-center justify-between gap-2.5 rounded-xl bg-krmu-navy px-3.5 py-2.5 text-left text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Sparkles className="h-4 w-4 shrink-0 text-krmu-gold dark:text-slate-950" />
                <span className="font-display text-sm font-semibold leading-snug">
                  {uiCopy.findMyProgramme}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-80" />
            </button>
          </div>
        )}

        {/* Mode-Filtered Accordions — strictly one open at a time */}
        <div className="space-y-1.5 border-t border-slate-200/70 pt-3 dark:border-slate-800/80">
          {/* 1. Start here (both modes) */}
          <div
            className={`rounded-xl border transition-colors ${
              openGroup === 'start' ? activeAccordionBorder : inactiveAccordionBorder
            }`}
          >
            <button
              type="button"
              onClick={() => toggleGroup('start')}
              aria-expanded={openGroup === 'start'}
              className="flex w-full min-h-[44px] items-center justify-between px-3.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 transition-colors hover:text-krmu-navy dark:text-slate-300 dark:hover:text-white"
            >
              <span>Start here</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openGroup === 'start' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroup === 'start' && (
              <nav aria-label="Start here" className="space-y-0.5 px-1.5 pb-2">
                {!isNewStudent && !hasSelectedCourse && (
                  <SidebarItemRow
                    icon={CreditCard}
                    title="Select Course & Pay Fee"
                    subtitle="Simulated ₹0 · Email numeric code"
                    isNewStudent={false}
                    onClick={() => {
                      onCloseMobile();
                      onOpenCourseEnrollment();
                    }}
                  />
                )}
                {activeTopics.map((topic) => (
                  <SidebarItemRow
                    key={topic.id}
                    icon={TOPIC_ICONS[topic.id] ?? Compass}
                    title={topic.label}
                    subtitle={topic.subtitle}
                    isNewStudent={isNewStudent}
                    disabled={disabled}
                    onClick={() => handleTopicClick(topic)}
                  />
                ))}
              </nav>
            )}
          </div>

          {/* 2. Admission tools (Admission Mode ONLY) */}
          {!isNewStudent && (
            <div
              className={`rounded-xl border transition-colors ${
                openGroup === 'admission' ? activeAccordionBorder : inactiveAccordionBorder
              }`}
            >
              <button
                type="button"
                onClick={() => toggleGroup('admission')}
                aria-expanded={openGroup === 'admission'}
                className="flex w-full min-h-[44px] items-center justify-between px-3.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 transition-colors hover:text-krmu-navy dark:text-slate-300 dark:hover:text-white"
              >
                <span>Admission tools</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    openGroup === 'admission' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openGroup === 'admission' && (
                <nav aria-label="Admission tools" className="space-y-0.5 px-1.5 pb-2">
                  <SidebarItemRow
                    icon={Compass}
                    title="Admission Counsellor"
                    subtitle="7-step guided flow"
                    disabled={disabled}
                    onClick={() => {
                      onCloseMobile();
                      onStartCounsellor();
                    }}
                  />
                  <SidebarItemRow
                    icon={GraduationCap}
                    title="Smart Eligibility Checker"
                    subtitle="Check & compare eligibility across programmes"
                    onClick={() => {
                      onCloseMobile();
                      onOpenEligibilityChecker();
                    }}
                  />
                  <SidebarItemRow
                    icon={ClipboardCheck}
                    title="Admission checklist & tracker"
                    subtitle="Documents & self-tracker"
                    onClick={() => {
                      onCloseMobile();
                      onOpenChecklistTracker();
                    }}
                  />
                  <SidebarItemRow
                    icon={FileCheck2}
                    title="AI Document Check (preliminary)"
                    subtitle="Preliminary readability helper"
                    onClick={() => {
                      onCloseMobile();
                      onOpenDocumentCheck();
                    }}
                  />
                  <SidebarItemRow
                    icon={HelpCircle}
                    title="Confused about admission?"
                    subtitle="I'm confused about my admission. Help me figure things out."
                    onClick={() => {
                      onCloseMobile();
                      onOpenAdmissionResolver();
                    }}
                  />
                </nav>
              )}
            </div>
          )}

          {/* 3. New student (New Student Mode ONLY) */}
          {isNewStudent && (
            <div
              className={`rounded-xl border transition-colors ${
                openGroup === 'new_student' ? activeAccordionBorder : inactiveAccordionBorder
              }`}
            >
              <button
                type="button"
                onClick={() => toggleGroup('new_student')}
                aria-expanded={openGroup === 'new_student'}
                className="flex w-full min-h-[44px] items-center justify-between px-3.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 transition-colors hover:text-teal-800 dark:text-slate-300 dark:hover:text-teal-200"
              >
                <span>New student</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    openGroup === 'new_student' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openGroup === 'new_student' && (
                <nav aria-label="New student" className="space-y-0.5 px-1.5 pb-2">
                  <SidebarItemRow
                    icon={ClipboardList}
                    title="Onboarding checklist"
                    subtitle="Personalised 10-step tracker"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenNewStudentOnboarding();
                    }}
                  />
                  <SidebarItemRow
                    icon={Laptop}
                    title="University Setup Assistant"
                    subtitle="ERP, LMS, email, ID & library"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenUniversitySetup();
                    }}
                  />
                  <SidebarItemRow
                    icon={BookOpen}
                    title="Academic life"
                    subtitle="Credits, exams & NEP"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenAcademicLife();
                    }}
                  />
                  <SidebarItemRow
                    icon={Calculator}
                    title="SGPA / CGPA"
                    subtitle="Grade point calculator"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenSgpaCalculator();
                    }}
                  />
                  <SidebarItemRow
                    icon={CalendarClock}
                    title="Timetable explainer"
                    subtitle="Upload JPG, PNG or PDF (in-memory)"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenTimetableExplainer();
                    }}
                  />
                  <SidebarItemRow
                    icon={Sparkles}
                    title="Terminology translator"
                    subtitle="Search 15 campus & exam terms"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenTerminologyTranslator();
                    }}
                  />
                  <SidebarItemRow
                    icon={Sun}
                    title="First day"
                    subtitle="5-step walkthrough"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenFirstDayGuide();
                    }}
                  />
                  <SidebarItemRow
                    icon={Compass}
                    title="Campus guide"
                    subtitle="Map & tour"
                    isNewStudent
                    onClick={() => {
                      onCloseMobile();
                      onOpenCampusGuide();
                    }}
                  />
                </nav>
              )}
            </div>
          )}

          {/* 4. Support and more (both modes) */}
          <div
            className={`rounded-xl border transition-colors ${
              openGroup === 'support' ? activeAccordionBorder : inactiveAccordionBorder
            }`}
          >
            <button
              type="button"
              onClick={() => toggleGroup('support')}
              aria-expanded={openGroup === 'support'}
              className="flex w-full min-h-[44px] items-center justify-between px-3.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 transition-colors hover:text-krmu-navy dark:text-slate-300 dark:hover:text-white"
            >
              <span>Support and more</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform ${
                  openGroup === 'support' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openGroup === 'support' && (
              <div className="space-y-2 px-1.5 pb-2.5">
                <nav aria-label="Support and more topics" className="space-y-0.5">
                  {uiCopy.topics.map((topic) => (
                    <SidebarItemRow
                      key={topic.id}
                      icon={TOPIC_ICONS[topic.id] ?? Compass}
                      title={topic.label}
                      subtitle={topic.subtitle}
                      isNewStudent={isNewStudent}
                      disabled={disabled}
                      onClick={() => handleTopicClick(topic)}
                    />
                  ))}
                </nav>

                {bolnaCallEnabled && (
                  <div className="px-1.5 pt-1">
                    <VoiceCallCard
                      uiCopy={uiCopy}
                      webCallActive={webCallActive}
                      onStartWebCall={() => {
                        onCloseMobile();
                        onStartWebCall();
                      }}
                    />
                  </div>
                )}

                {VOICE_AGENT_NUMBER.trim() && (
                  <div className="mx-1.5 rounded-xl border border-krmu-gold/30 bg-krmu-gold-soft/50 p-3 dark:border-amber-500/25 dark:bg-slate-800/70">
                    <div className="flex items-center gap-2">
                      <PhoneCall className="h-4 w-4 text-krmu-navy dark:text-krmu-gold shrink-0" />
                      <span className="font-mono text-xs font-medium text-slate-700 tabular-nums dark:text-amber-300">
                        {VOICE_AGENT_NUMBER}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <a
                        href={`tel:${VOICE_AGENT_NUMBER.replace(/\s+/g, '')}`}
                        className="flex-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-xs font-medium text-white dark:bg-krmu-gold dark:text-slate-950"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        {uiCopy.callVoiceAssistant}
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyVoiceNumber}
                        aria-label="Copy voice assistant number"
                        title="Copy voice assistant number"
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        {copiedVoiceNumber ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Campus Reference Footer */}
      <div className="border-t border-slate-200/70 px-4 py-3 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <div className="flex items-start gap-2" title={uiCopy.campusAddress}>
          <MapPin
            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
              isNewStudent ? 'text-teal-600 dark:text-teal-400' : 'text-krmu-gold'
            }`}
          />
          <p className="leading-snug">{uiCopy.campusAddress}</p>
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
          <span>{uiCopy.admissionsHelpline}</span>
          <a
            href={`tel:${HELPLINE_NUMBER.replace(/\s+/g, '')}`}
            className="font-medium text-krmu-navy hover:underline dark:text-amber-300"
          >
            {HELPLINE_NUMBER}
          </a>
        </div>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <>
      {/* Desktop persistent left sidebar */}
      <aside className="hidden w-64 lg:w-72 shrink-0 border-r border-slate-200/80 md:block dark:border-slate-800/80">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile slide-out drawer */}
      {props.isOpenMobile && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={props.uiCopy.quickTopics}
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={props.onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[85vw] shadow-2xl">
            <SidebarContent {...props} />
          </div>
        </div>
      )}
    </>
  );
}
