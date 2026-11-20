import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Lock,
  MessageSquareText,
  Receipt,
  ShieldCheck,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { ACADEMIC_LIFE_SECTIONS } from '../data/academicLifeContent';
import { DEMO_STUDENT_RECORDS, REAL_SYSTEMS_NOTE } from '../data/demoStudents';
import { NEW_STUDENT_OFFICIAL_LINKS } from '../data/newStudentOnboarding';
import type { UiCopy } from '../i18n/translations';
import type {
  ChatMessage,
  EscalationRecord,
  FeedbackVote,
  VoiceLang,
} from '../types/chat';
import type {
  ServiceTicketType,
  StudentDashboardTab,
  StudentLinkDoc,
  StudentRecordDoc,
  StudentServiceTicketDoc,
} from '../types/student';
import {
  PROGRAMME_CATALOG,
  type ProgrammeCatalogItem,
} from '../utils/programmeCatalog';
import { ChatInput } from './ChatInput';
import { DemoBanner } from './DemoBanner';
import { MessageBubble } from './MessageBubble';

const DEMO_PREVIEW_ROLLS = ['DEMO-001', 'DEMO-002', 'DEMO-003'] as const;

interface StudentDashboardViewProps {
  signedInUser: { uid: string; email: string; displayName: string } | null;
  studentLink: StudentLinkDoc | null;
  studentRecord: StudentRecordDoc | null;
  recordLoading: boolean;
  serviceTickets: StudentServiceTicketDoc[];
  ticketsLoading: boolean;
  isPrivilegedPreview?: boolean;
  onOpenStudentLogin: () => void;
  onUnlinkStudent: () => Promise<void>;
  onChangeCourse: (params: {
    course: ProgrammeCatalogItem;
    issueNewRollNumber: boolean;
  }) => Promise<{ rollNumberChanged: boolean; maskedEmail?: string }>;
  onBackToHub: () => void;
  onCreateServiceTicket: (params: {
    type: ServiceTicketType;
    category: string;
    subject: string;
    description: string;
  }) => Promise<StudentServiceTicketDoc>;
  // Embedded Kavya New Student Mode assistant props
  messages: ChatMessage[];
  isStreaming: boolean;
  speakingMessageId: string | null;
  voiceLang: VoiceLang;
  autoSpeak: boolean;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
  uiCopy: UiCopy;
  onSendNewStudentMessage: (
    text: string,
    options?: { isRetry?: boolean; isFreeText?: boolean },
  ) => void;
  onChangeVoiceLang: (lang: VoiceLang) => void;
  onToggleAutoSpeak: () => void;
  onToggleSpeak: (messageId: string, text: string) => void;
  onStopSpeaking: () => void;
  onFeedback: (messageId: string, vote: FeedbackVote) => void;
  onEscalationSuccess: (messageId: string, record: EscalationRecord) => void;
  onOpenFullHelpdeskNewStudent: () => void;
}

const TAB_IDS: StudentDashboardTab[] = [
  'profile',
  'attendance',
  'timetable',
  'courses',
  'results',
  'fees',
  'notices',
  'services',
  'kavya',
];

const CERTIFICATE_CATEGORIES = [
  'Bonafide Student Certificate',
  'Character / Conduct Certificate',
  'Fee Payment Statement Copy',
  'Transfer / Migration Support',
  'Provisional Marksheet Copy',
];

const GRIEVANCE_CATEGORIES = [
  'Attendance / Class Record Query',
  'Examination / Result Query',
  'Fee / Scholarship Accounting',
  'Hostel / Campus Transport',
  'ERP / LMS / ID Card Support',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function StudentDashboardView({
  signedInUser,
  studentLink,
  studentRecord: linkedStudentRecord,
  recordLoading,
  serviceTickets,
  ticketsLoading,
  isPrivilegedPreview = false,
  onOpenStudentLogin,
  onUnlinkStudent,
  onChangeCourse,
  onBackToHub,
  onCreateServiceTicket,
  messages,
  isStreaming,
  speakingMessageId,
  voiceLang,
  autoSpeak,
  speechRecognitionSupported,
  speechSynthesisSupported,
  uiCopy,
  onSendNewStudentMessage,
  onChangeVoiceLang,
  onToggleAutoSpeak,
  onToggleSpeak,
  onStopSpeaking,
  onFeedback,
  onEscalationSuccess,
  onOpenFullHelpdeskNewStudent,
}: StudentDashboardViewProps) {
  const sCopy = uiCopy.platform.studentDashboard;
  const localizedTabs = useMemo(
    () =>
      TAB_IDS.map((id) => ({
        id,
        label: sCopy.tabs[id],
      })),
    [sCopy.tabs],
  );
  const [selectedDemoRoll, setSelectedDemoRoll] = useState<(typeof DEMO_PREVIEW_ROLLS)[number]>('DEMO-001');
  const activeRollNumber = isPrivilegedPreview
    ? selectedDemoRoll
    : signedInUser && studentLink
      ? studentLink.rollNumber
      : null;
  const studentRecord: StudentRecordDoc | null = isPrivilegedPreview
    ? (DEMO_STUDENT_RECORDS[selectedDemoRoll] as StudentRecordDoc) ?? null
    : signedInUser && studentLink
      ? linkedStudentRecord
      : null;
  const visibleServiceTickets = isPrivilegedPreview ? [] : serviceTickets;

  const [activeTab, setActiveTab] = useState<StudentDashboardTab>('profile');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');
  const [timetableMode, setTimetableMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState<string>('Monday');

  // Change course dropdown + confirmation inside Student Dashboard
  const [courseFilterText, setCourseFilterText] = useState('');
  const [selectedCourseIdDraft, setSelectedCourseIdDraft] = useState<string>(
    PROGRAMME_CATALOG[0]?.id ?? '',
  );
  const [courseConfirmOpen, setCourseConfirmOpen] = useState(false);
  const [issueNewRollDraft, setIssueNewRollDraft] = useState(false);
  const [courseSaving, setCourseSaving] = useState(false);
  const [courseFeedback, setCourseFeedback] = useState<string | null>(null);
  const [courseError, setCourseError] = useState<string | null>(null);

  // Services form state
  const [serviceFormType, setServiceFormType] = useState<ServiceTicketType>('certificate');
  const [serviceCategory, setServiceCategory] = useState<string>(CERTIFICATE_CATEGORIES[0]);
  const [serviceSubject, setServiceSubject] = useState('');
  const [serviceDescription, setServiceDescription] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [latestCreatedTicket, setLatestCreatedTicket] =
    useState<StudentServiceTicketDoc | null>(null);

  const kavyaEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!studentRecord?.programme) return;
    const matched = PROGRAMME_CATALOG.find(
      (p) => p.name.toLowerCase() === studentRecord.programme.trim().toLowerCase(),
    );
    if (matched) {
      setSelectedCourseIdDraft(matched.id);
    }
  }, [studentRecord?.programme]);

  const filteredCourseCatalog = useMemo(() => {
    const q = courseFilterText.trim().toLowerCase();
    if (!q) return PROGRAMME_CATALOG;
    return PROGRAMME_CATALOG.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.school.toLowerCase().includes(q) ||
        p.degreeLevel.toLowerCase().includes(q),
    );
  }, [courseFilterText]);

  const draftCourseObj = useMemo(
    () => PROGRAMME_CATALOG.find((p) => p.id === selectedCourseIdDraft) ?? null,
    [selectedCourseIdDraft],
  );

  const handleConfirmCourseChange = async () => {
    if (!draftCourseObj || courseSaving || isPrivilegedPreview) return;
    setCourseSaving(true);
    setCourseFeedback(null);
    setCourseError(null);
    try {
      const res = await onChangeCourse({
        course: draftCourseObj,
        issueNewRollNumber: issueNewRollDraft,
      });
      setCourseConfirmOpen(false);
      setIssueNewRollDraft(false);
      if (res.rollNumberChanged) {
        setCourseFeedback(
          `Course changed to ${draftCourseObj.name}. A new roll or admission number was emailed to ${res.maskedEmail || 'your inbox'}.`,
        );
      } else {
        setCourseFeedback(
          `Course updated to ${draftCourseObj.name}. Your roll or admission number stays the same.`,
        );
      }
    } catch (err) {
      setCourseError(
        err instanceof Error ? err.message : 'Unable to update course selection right now.',
      );
    } finally {
      setCourseSaving(false);
    }
  };

  useEffect(() => {
    if (studentRecord?.monthlyAttendance.length && !selectedMonthKey) {
      setSelectedMonthKey(studentRecord.monthlyAttendance[0].monthKey);
    }
  }, [studentRecord, selectedMonthKey]);

  useEffect(() => {
    if (studentRecord?.timetable.length) {
      const exists = studentRecord.timetable.some((d) => d.day === selectedDay);
      if (!exists) {
        setSelectedDay(studentRecord.timetable[0].day);
      }
    }
  }, [studentRecord, selectedDay]);

  useEffect(() => {
    setServiceCategory(
      serviceFormType === 'certificate'
        ? CERTIFICATE_CATEGORIES[0]
        : GRIEVANCE_CATEGORIES[0],
    );
    setTicketError(null);
  }, [serviceFormType]);

  useEffect(() => {
    if (activeTab === 'kavya') {
      kavyaEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeTab, messages]);

  const shortageSubjects = useMemo(
    () =>
      (studentRecord?.attendanceSummary ?? []).filter((sub) => sub.percentage < 75),
    [studentRecord],
  );

  const overallAttendance = useMemo(() => {
    const subs = studentRecord?.attendanceSummary ?? [];
    const total = subs.reduce((acc, s) => acc + s.total, 0);
    const attended = subs.reduce((acc, s) => acc + s.attended, 0);
    const pct = total > 0 ? Math.round((attended / total) * 100) : 100;
    return { attended, total, pct };
  }, [studentRecord]);

  const activeMonthRecord = useMemo(() => {
    const months = studentRecord?.monthlyAttendance ?? [];
    return months.find((m) => m.monthKey === selectedMonthKey) ?? months[0] ?? null;
  }, [studentRecord, selectedMonthKey]);

  const activeDaySchedule = useMemo(() => {
    const days = studentRecord?.timetable ?? [];
    return days.find((d) => d.day === selectedDay) ?? days[0] ?? null;
  }, [studentRecord, selectedDay]);

  const totalCredits = useMemo(
    () => (studentRecord?.courses ?? []).reduce((sum, c) => sum + c.credits, 0),
    [studentRecord],
  );

  const sampleSgpa = useMemo(() => {
    const rows = studentRecord?.results ?? [];
    const totalCred = rows.reduce((s, r) => s + r.credits, 0);
    if (totalCred === 0) return null;
    const weighted = rows.reduce((s, r) => s + r.credits * r.gradePoints, 0);
    return (weighted / totalCred).toFixed(2);
  }, [studentRecord]);

  const handleSubmitTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (ticketSubmitting) return;
    if (!serviceSubject.trim() || !serviceDescription.trim()) {
      setTicketError('Please enter both a subject and brief details.');
      return;
    }

    setTicketSubmitting(true);
    setTicketError(null);
    try {
      const created = await onCreateServiceTicket({
        type: serviceFormType,
        category: serviceCategory,
        subject: serviceSubject.trim(),
        description: serviceDescription.trim(),
      });
      setLatestCreatedTicket(created);
      setServiceSubject('');
      setServiceDescription('');
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : 'Unable to submit service request right now.',
      );
    } finally {
      setTicketSubmitting(false);
    }
  };

  // Real Systems Links card reused across views
  const RealSystemsBanner = () => (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start gap-2.5">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-krmu-gold" aria-hidden="true" />
        <p className="leading-relaxed text-slate-600 dark:text-slate-300">
          <strong className="text-slate-900 dark:text-white">
            {sCopy.officialSystemsLabel}
          </strong>{' '}
          {sCopy.realSystemsNote || REAL_SYSTEMS_NOTE}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <a
          href={NEW_STUDENT_OFFICIAL_LINKS.erp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
        >
          <span>{sCopy.openErp}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
        <a
          href={NEW_STUDENT_OFFICIAL_LINKS.lms}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
        >
          <span>{sCopy.openLms}</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="min-h-full bg-slate-50 px-3 py-5 sm:px-6 sm:py-8 dark:bg-slate-950">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Top Navigation & Student Identity Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{sCopy.backToHub}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {isPrivilegedPreview ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin preview, demo data · {selectedDemoRoll}</span>
              </span>
            ) : signedInUser && studentLink ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {sCopy.verifiedPrefix} {studentLink.rollNumber}
                </span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenStudentLogin}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                <span>Unlock Student Dashboard</span>
              </button>
            )}
          </div>
        </div>

        {/* Admin / Staff / Moderator Demo Preview Banner + Selector (never shows real data) */}
        {isPrivilegedPreview && (
          <div
            role="region"
            aria-label="Admin preview demo student selector"
            className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-2xs sm:flex-row sm:items-center sm:justify-between dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
              <div>
                <p className="font-bold">Admin preview, demo data</p>
                <p className="text-[11px] opacity-90">
                  Viewing sample demo profiles only. Real student records and tickets are never
                  shown in this preview.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="admin-demo-student-select"
                className="text-[11px] font-semibold whitespace-nowrap"
              >
                Demo student:
              </label>
              <select
                id="admin-demo-student-select"
                value={selectedDemoRoll}
                onChange={(e) =>
                  setSelectedDemoRoll(e.target.value as (typeof DEMO_PREVIEW_ROLLS)[number])
                }
                className="min-h-[44px] sm:min-h-[38px] rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-amber-700 dark:bg-slate-900 dark:text-white"
              >
                {DEMO_PREVIEW_ROLLS.map((roll) => {
                  const rec = DEMO_STUDENT_RECORDS[roll];
                  return (
                    <option key={roll} value={roll}>
                      {roll} — {rec?.name || roll} ({rec?.programme || 'Demo'})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        {/* Locked screen if Google sign-in + numeric roll code unlock is incomplete */}
        {!activeRollNumber ? (
          <div className="space-y-4">
            <RealSystemsBanner />

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                    <Lock className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-bold text-krmu-navy dark:text-white">
                      {sCopy.portalTitle} (Locked)
                    </h2>
                    <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Sign in with Google, choose your course &amp; complete the demo fee
                      step in Admission Helpdesk to receive your roll or admission number via Gmail, then
                      enter it to unlock student services.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenStudentLogin}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-krmu-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Unlock Student Dashboard</span>
                </button>
              </div>
            </section>
          </div>
        ) : !isPrivilegedPreview && studentLink && recordLoading ? (
          <div className="space-y-4">
            <DemoBanner uiCopy={uiCopy} detail="Loading verified student dashboard..." />
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              Loading your verified student record for{' '}
              <span className="font-mono font-semibold">{activeRollNumber}</span>...
            </div>
          </div>
        ) : !studentRecord ? (
          <div className="space-y-4">
            <DemoBanner uiCopy={uiCopy} detail="Student record unavailable." />
            <RealSystemsBanner />
            <div className="rounded-2xl border border-rose-200 bg-white p-6 text-xs dark:border-rose-900/50 dark:bg-slate-900 space-y-3">
              <p className="font-semibold text-rose-800 dark:text-rose-300">
                Could not load a record for {activeRollNumber}.
              </p>
              <button
                type="button"
                onClick={onOpenStudentLogin}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white dark:bg-krmu-gold dark:text-slate-950"
              >
                <span>{sCopy.studentLogin}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Dashboard Tabs Bar */}
            <nav
              aria-label="Student dashboard sections"
              className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
            >
              {localizedTabs.map((tab) => {
                const active = activeTab === tab.id;
                const badgeCount =
                  tab.id === 'attendance' && shortageSubjects.length > 0
                    ? shortageSubjects.length
                    : tab.id === 'services' && visibleServiceTickets.length > 0
                      ? visibleServiceTickets.length
                      : 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-krmu-navy dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {badgeCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                          active
                            ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                            : tab.id === 'attendance'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Persistent DEMO DATA Banner inside EVERY tab view */}
            <DemoBanner
              uiCopy={uiCopy}
              detail={`${localizedTabs.find((t) => t.id === activeTab)?.label} · ${sCopy.officialSystemsLabel}`}
            />

            {/* Tab 1: Profile */}
            {activeTab === 'profile' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div
                        aria-label="Student photo placeholder"
                        className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-krmu-navy/30 bg-krmu-gold-soft/45 text-krmu-navy dark:border-krmu-gold/50 dark:bg-amber-500/15 dark:text-krmu-gold"
                      >
                        <span className="font-display text-xl font-bold">
                          {getInitials(studentRecord.name)}
                        </span>
                        <span className="text-[9px] font-semibold uppercase tracking-wide opacity-75">
                          Photo
                        </span>
                      </div>

                      <div>
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                          {studentRecord.rollNumber}
                        </span>
                        <h2 className="mt-1 font-display text-xl font-bold text-krmu-navy dark:text-white">
                          {studentRecord.name}
                        </h2>
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {studentRecord.programme} · {studentRecord.semester}
                        </p>
                      </div>
                    </div>

                    {!isPrivilegedPreview && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void onUnlinkStudent()}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          Lock Portal / Unlink Roll or Admission Number
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Student Name
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                        {studentRecord.name}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Roll or Admission Number
                      </p>
                      <p className="mt-1 font-mono text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                        {studentRecord.rollNumber}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Selected Course / Programme
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                        {studentRecord.programme}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Batch
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
                        {studentRecord.batch}
                      </p>
                    </div>
                  </div>

                  {/* Change Course inside Student Dashboard (dropdown with confirmation) */}
                  {!isPrivilegedPreview && (
                    <div className="mt-5 rounded-xl border border-krmu-navy/20 bg-slate-50/90 p-4 dark:border-slate-700 dark:bg-slate-800/50 space-y-3">
                      <div>
                        <h3 className="font-display text-sm font-bold text-krmu-navy dark:text-white flex items-center gap-1.5">
                          <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                          <span>Change course</span>
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Choose a different KRMU programme. Your roll or admission number{' '}
                          <strong className="font-mono">{studentRecord.rollNumber}</strong>{' '}
                          stays the same unless you choose to get a new one.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <input
                          type="text"
                          value={courseFilterText}
                          onChange={(e) => setCourseFilterText(e.target.value)}
                          placeholder="Filter courses (e.g. B.Tech, MBA, Law)..."
                          className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <select
                          aria-label="Change course"
                          value={selectedCourseIdDraft}
                          onChange={(e) => {
                            setSelectedCourseIdDraft(e.target.value);
                            setCourseConfirmOpen(false);
                            setCourseFeedback(null);
                            setCourseError(null);
                          }}
                          className="min-h-[44px] sm:min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-krmu-navy focus:outline-none sm:col-span-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        >
                          {filteredCourseCatalog.map((prog) => (
                            <option key={prog.id} value={prog.id}>
                              {prog.name} ({prog.degreeLevel} · {prog.feePerYearDisplay})
                            </option>
                          ))}
                        </select>
                      </div>

                      {!courseConfirmOpen ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px]">
                            {courseFeedback && (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                {courseFeedback}
                              </span>
                            )}
                            {courseError && (
                              <span className="font-semibold text-rose-700 dark:text-rose-300">
                                {courseError}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!draftCourseObj || courseSaving}
                            onClick={() => {
                              setCourseFeedback(null);
                              setCourseError(null);
                              setCourseConfirmOpen(true);
                            }}
                            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                          >
                            <GraduationCap className="h-3.5 w-3.5" />
                            <span>Change course</span>
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100 space-y-2.5">
                          <p className="font-semibold">
                            Confirm changing course to{' '}
                            <strong>{draftCourseObj?.name}</strong>?
                          </p>
                          <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                            <input
                              type="checkbox"
                              checked={issueNewRollDraft}
                              onChange={(e) => setIssueNewRollDraft(e.target.checked)}
                              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-krmu-navy dark:accent-krmu-gold"
                            />
                            <span>
                              Get a new roll or admission number (we will email the new code and require
                              re-verification; leave unchecked to keep{' '}
                              <strong className="font-mono">{studentRecord.rollNumber}</strong>)
                            </span>
                          </label>
                          {courseError && (
                            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                              {courseError}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={courseSaving}
                              onClick={() => {
                                setCourseConfirmOpen(false);
                                setIssueNewRollDraft(false);
                              }}
                              className="min-h-[44px] sm:min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={courseSaving}
                              onClick={() => void handleConfirmCourseChange()}
                              className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-lg bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{courseSaving ? 'Updating...' : 'Confirm change'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!isPrivilegedPreview && signedInUser && studentLink && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-950 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        <span>
                          Linked Google account: <strong>{signedInUser.email}</strong>
                        </span>
                      </span>
                      <span className="text-[11px] opacity-85">
                        Only your signed-in account can read this student record.
                      </span>
                    </div>
                  )}
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 2: Attendance */}
            {activeTab === 'attendance' && (
              <div className="space-y-4">
                {/* 75% Exam Eligibility Alert */}
                {shortageSubjects.length > 0 ? (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/45 dark:text-rose-100"
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                      <div className="space-y-1">
                        <h3 className="font-display text-sm font-bold">
                          Attendance Shortage Alert (Under 75%)
                        </h3>
                        <p className="leading-relaxed">
                          {shortageSubjects.length} subject(s) are currently below{' '}
                          <strong>75%</strong>, which is KRMU&apos;s published minimum attendance
                          required to appear for examinations:{' '}
                          <strong>
                            {shortageSubjects
                              .map((s) => `${s.courseCode} (${s.percentage}%)`)
                              .join(', ')}
                          </strong>
                          .
                        </p>
                        <a
                          href={NEW_STUDENT_OFFICIAL_LINKS.examination}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold underline text-rose-900 dark:text-rose-200"
                        >
                          <span>Read official KRMU Examination Attendance Rule</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        All subjects are at or above KRMU&apos;s published <strong>75%</strong>{' '}
                        minimum attendance required to appear for examinations.
                      </span>
                    </div>
                  </div>
                )}

                {/* Subject-wise Percentages */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                        Subject-Wise Attendance
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Minimum 75% required to appear for examinations (confirm live figures on ERP)
                      </p>
                    </div>
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-bold text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold">
                      Overall: {overallAttendance.pct}% ({overallAttendance.attended}/{overallAttendance.total})
                    </span>
                  </div>

                  <div className="space-y-3">
                    {studentRecord.attendanceSummary.map((item) => {
                      const isShort = item.percentage < 75;
                      return (
                        <div
                          key={item.courseCode}
                          className={`rounded-xl border p-3.5 ${
                            isShort
                              ? 'border-rose-200 bg-rose-50/50 dark:border-rose-800/60 dark:bg-rose-950/25'
                              : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/35'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                                {item.courseCode}
                              </span>
                              <span className="ml-2 font-semibold text-slate-900 dark:text-white">
                                {item.courseTitle}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                {item.attended}/{item.total} classes
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                                  isShort
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-200'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                }`}
                              >
                                {item.percentage}%
                              </span>
                              {isShort && (
                                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                  Shortage (&lt;75%)
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className={`h-full rounded-full transition-all ${
                                isShort ? 'bg-rose-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, item.percentage))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Monthly View */}
                {activeMonthRecord && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                          Monthly Attendance View
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Attended {activeMonthRecord.attendedClasses} of{' '}
                          {activeMonthRecord.totalClasses} working days (
                          {activeMonthRecord.totalClasses > 0
                            ? Math.round(
                                (activeMonthRecord.attendedClasses /
                                  activeMonthRecord.totalClasses) *
                                  100,
                              )
                            : 100}
                          %)
                        </p>
                      </div>

                      <select
                        aria-label="Select attendance month"
                        value={activeMonthRecord.monthKey}
                        onChange={(e) => setSelectedMonthKey(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {studentRecord.monthlyAttendance.map((m) => (
                          <option key={m.monthKey} value={m.monthKey}>
                            {m.monthLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 md:grid-cols-10">
                      {activeMonthRecord.days.map((d) => (
                        <div
                          key={d.day}
                          title={d.note || `${d.weekday} Day ${d.day}`}
                          className={`rounded-lg border p-2 text-center text-[11px] ${
                            d.status === 'P'
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/35 dark:text-emerald-200'
                              : d.status === 'A'
                                ? 'border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200'
                                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400'
                          }`}
                        >
                          <div className="font-mono font-bold">{d.day}</div>
                          <div className="text-[10px] opacity-75">{d.weekday}</div>
                          <div className="mt-0.5 font-mono text-[10px] font-bold">
                            {d.status === 'P' ? 'Present' : d.status === 'A' ? 'Absent' : 'Off'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 3: Timetable (Daily & Weekly) */}
            {activeTab === 'timetable' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                        <CalendarDays className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Class Timetable ({timetableMode === 'daily' ? 'Daily' : 'Weekly'} View)</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Verify room numbers and batch swaps on official KRMU ERP.
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setTimetableMode('daily')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                          timetableMode === 'daily'
                            ? 'bg-white text-krmu-navy shadow-2xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Daily View
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimetableMode('weekly')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                          timetableMode === 'weekly'
                            ? 'bg-white text-krmu-navy shadow-2xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Weekly View
                      </button>
                    </div>
                  </div>

                  {timetableMode === 'daily' ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {studentRecord.timetable.map((dayObj) => (
                          <button
                            key={dayObj.day}
                            type="button"
                            onClick={() => setSelectedDay(dayObj.day)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                              activeDaySchedule?.day === dayObj.day
                                ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {dayObj.day}
                          </button>
                        ))}
                      </div>

                      {activeDaySchedule && activeDaySchedule.sessions.length > 0 ? (
                        <div className="space-y-2.5">
                          {activeDaySchedule.sessions.map((s, idx) => (
                            <div
                              key={`${s.courseCode}-${idx}`}
                              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-800/45"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                                    {s.slot}
                                  </span>
                                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                                    {s.type}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {s.courseCode} · {s.courseTitle}
                                </p>
                              </div>
                              <div className="text-[11px] text-slate-600 sm:text-right dark:text-slate-300">
                                <p className="font-medium">{s.room}</p>
                                <p>{s.faculty}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No sample classes listed for this day.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {studentRecord.timetable.map((dayObj) => (
                        <div
                          key={dayObj.day}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-700 dark:bg-slate-800/35"
                        >
                          <h4 className="mb-2 border-b border-slate-200 pb-1.5 font-display text-xs font-bold uppercase tracking-wide text-krmu-navy dark:border-slate-700 dark:text-krmu-gold">
                            {dayObj.day}
                          </h4>
                          <div className="space-y-2">
                            {dayObj.sessions.map((s, idx) => (
                              <div
                                key={`${dayObj.day}-${idx}`}
                                className="rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] font-bold text-krmu-navy dark:text-krmu-gold">
                                    {s.slot}
                                  </span>
                                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                    {s.type}
                                  </span>
                                </div>
                                <p className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">
                                  {s.courseCode} · {s.courseTitle}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {s.room} · {s.faculty}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 4: Courses (Change course, Syllabus Link, Credits, Faculty) */}
            {activeTab === 'courses' && (
              <div className="space-y-4">
                {!isPrivilegedPreview && (
                  <section className="rounded-2xl border border-krmu-navy/20 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                          <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                          <span>Change course</span>
                        </h3>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Current Course: <strong>{studentRecord.programme}</strong> · Roll or Admission
                          Number: <strong className="font-mono">{studentRecord.rollNumber}</strong>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        aria-label="Switch course in Courses tab"
                        value={selectedCourseIdDraft}
                        onChange={(e) => {
                          setSelectedCourseIdDraft(e.target.value);
                          setCourseConfirmOpen(false);
                          setCourseFeedback(null);
                          setCourseError(null);
                        }}
                        className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        {PROGRAMME_CATALOG.map((prog) => (
                          <option key={prog.id} value={prog.id}>
                            {prog.name} ({prog.degreeLevel} · {prog.feePerYearDisplay})
                          </option>
                        ))}
                      </select>
                      {!courseConfirmOpen && (
                        <button
                          type="button"
                          disabled={!draftCourseObj || courseSaving}
                          onClick={() => {
                            setCourseFeedback(null);
                            setCourseError(null);
                            setCourseConfirmOpen(true);
                          }}
                          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                        >
                          <GraduationCap className="h-3.5 w-3.5" />
                          <span>Change course</span>
                        </button>
                      )}
                    </div>

                    {courseConfirmOpen && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-100 space-y-2.5">
                        <p className="font-semibold">
                          Confirm changing course to <strong>{draftCourseObj?.name}</strong>?
                        </p>
                        <label className="flex cursor-pointer items-start gap-2 text-[11px]">
                          <input
                            type="checkbox"
                            checked={issueNewRollDraft}
                            onChange={(e) => setIssueNewRollDraft(e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 rounded accent-krmu-navy dark:accent-krmu-gold"
                          />
                          <span>
                            Get a new roll or admission number (otherwise you keep{' '}
                            <strong className="font-mono">{studentRecord.rollNumber}</strong>)
                          </span>
                        </label>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={courseSaving}
                            onClick={() => {
                              setCourseConfirmOpen(false);
                              setIssueNewRollDraft(false);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={courseSaving}
                            onClick={() => void handleConfirmCourseChange()}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-krmu-navy px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{courseSaving ? 'Updating...' : 'Confirm change'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {(courseFeedback || courseError) && (
                      <p
                        className={`text-[11px] font-semibold ${
                          courseError
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {courseError || courseFeedback}
                      </p>
                    )}
                  </section>
                )}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                        <BookOpen className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Registered Courses ({studentRecord.semester})</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Syllabi, lecture slides, and assignment deadlines live on KRMU LMS.
                      </p>
                    </div>
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-bold text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold">
                      Total Credits: {totalCredits}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {studentRecord.courses.map((course) => (
                      <div
                        key={course.courseCode}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-krmu-navy dark:text-krmu-gold">
                              {course.courseCode}
                            </span>
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                              {course.credits} Credits · {course.category}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                            {course.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            Faculty: <strong>{course.faculty}</strong>
                          </p>
                        </div>

                        <div className="mt-3 border-t border-slate-200/80 pt-2.5 dark:border-slate-700">
                          <a
                            href={course.syllabusUrl || NEW_STUDENT_OFFICIAL_LINKS.lms}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-krmu-navy hover:underline dark:text-krmu-gold"
                          >
                            <span>Open Course Syllabus on LMS</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 5: Results & Exams */}
            {activeTab === 'results' && (
              <div className="space-y-4">
                {/* Upcoming Exam Dates */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                      <ClipboardList className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                      <span>Sample Exam Dates</span>
                    </h3>
                    <a
                      href={NEW_STUDENT_OFFICIAL_LINKS.examination}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-krmu-navy hover:underline dark:text-krmu-gold"
                    >
                      <span>Official Examination Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  {studentRecord.examSchedule.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Check the KRMU Examination Portal and ERP for published date sheets.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <th className="py-2 pr-3">Course</th>
                            <th className="py-2 px-3">Type</th>
                            <th className="py-2 px-3">Date &amp; Time</th>
                            <th className="py-2 pl-3">Venue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {studentRecord.examSchedule.map((ex) => (
                            <tr key={`${ex.courseCode}-${ex.date}`}>
                              <td className="py-2.5 pr-3">
                                <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                                  {ex.courseCode}
                                </span>
                                <span className="ml-1.5 font-medium text-slate-800 dark:text-slate-100">
                                  {ex.courseTitle}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                {ex.examType}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-200">
                                {ex.date} · {ex.time}
                              </td>
                              <td className="py-2.5 pl-3 text-slate-500 dark:text-slate-400">
                                {ex.venue}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Sample Results */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                      <Award className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                      <span>Sample Semester Results</span>
                    </h3>
                    {sampleSgpa && (
                      <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-xs font-bold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                        Sample SGPA: {sampleSgpa}
                      </span>
                    )}
                  </div>

                  {studentRecord.results.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Official semester grades and marksheets are published on KRMU ERP.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                            <th className="py-2 pr-3">Semester</th>
                            <th className="py-2 px-3">Course</th>
                            <th className="py-2 px-3">Credits</th>
                            <th className="py-2 px-3">Grade</th>
                            <th className="py-2 pl-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {studentRecord.results.map((r) => (
                            <tr key={r.courseCode}>
                              <td className="py-2.5 pr-3 text-slate-500 dark:text-slate-400">
                                {r.semester}
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                                  {r.courseCode}
                                </span>
                                <span className="ml-1.5 font-medium text-slate-800 dark:text-slate-100">
                                  {r.courseTitle}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono">{r.credits}</td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                {r.grade} ({r.gradePoints})
                              </td>
                              <td className="py-2.5 pl-3 text-right">
                                <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                                  {r.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 6: Fees (Schedule, Dues, Receipts, Official Payment Procedure) */}
            {activeTab === 'fees' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                        <CreditCard className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Fee Schedule, Dues &amp; Receipts</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Academic Year {studentRecord.fees.academicYear} · Sample demo figures only
                      </p>
                    </div>

                    <a
                      href={NEW_STUDENT_OFFICIAL_LINKS.paymentProcedure}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <span>Official Payment Procedure</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/45">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Sample Annual Total
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                        {formatInr(studentRecord.fees.totalAnnualFeeInr)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                      <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                        Sample Paid
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-emerald-900 dark:text-emerald-200">
                        {formatInr(studentRecord.fees.paidInr)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/50 dark:bg-amber-950/30">
                      <p className="text-[11px] text-amber-800 dark:text-amber-300">
                        Sample Pending Due ({studentRecord.fees.dueDate})
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-amber-950 dark:text-amber-200">
                        {formatInr(studentRecord.fees.pendingDueInr)}
                      </p>
                    </div>
                  </div>

                  {/* Schedule */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      Sample Payment Schedule
                    </h4>
                    {studentRecord.fees.schedule.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Check live fee schedule inside KRMU ERP.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {studentRecord.fees.schedule.map((row) => (
                          <div
                            key={row.installment}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/40"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {row.installment}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Due date: {row.dueDate}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {formatInr(row.amountInr)}
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  row.status === 'Paid'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                                    : 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                                }`}
                              >
                                {row.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Receipts */}
                  <div className="space-y-2">
                    <h4 className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Sample Payment Receipts</span>
                    </h4>
                    {studentRecord.fees.receipts.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Download official fee receipts from your KRMU ERP login.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {studentRecord.fees.receipts.map((rcpt) => (
                          <div
                            key={rcpt.receiptNo}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                          >
                            <div>
                              <p className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                                {rcpt.receiptNo}
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                {rcpt.particulars} · {rcpt.date} · {rcpt.mode}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                              {formatInr(rcpt.amountInr)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 7: Notices & Events (Reuses academicLifeContent & official links) */}
            {activeTab === 'notices' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                  <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                    <Bell className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                    <span>Campus Notices &amp; Events</span>
                  </h3>

                  <div className="space-y-2.5">
                    {studentRecord.notices.map((notice) => (
                      <article
                        key={notice.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded bg-krmu-gold-soft px-2 py-0.5 text-[10px] font-bold uppercase text-krmu-navy dark:bg-amber-500/20 dark:text-amber-300">
                            {notice.category}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {notice.date}
                          </span>
                        </div>
                        <h4 className="mt-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                          {notice.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {notice.summary}
                        </p>
                        {notice.officialUrl && (
                          <a
                            href={notice.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-krmu-navy hover:underline dark:text-krmu-gold"
                          >
                            <span>Open Official Page</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </article>
                    ))}
                  </div>
                </section>

                {/* Reused Published KRMU Academic Policies (from academicLifeContent.ts) */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                      Published KRMU Academic Rules &amp; Calendars
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sourced from verified KRMU handbooks and examination pages.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {ACADEMIC_LIFE_SECTIONS.slice(0, 4).map((sec) => (
                      <div
                        key={sec.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/35"
                      >
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {sec.title}
                        </p>
                        <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                          {sec.summary}
                        </p>
                        {sec.officialUrl && (
                          <a
                            href={sec.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-krmu-navy hover:underline dark:text-krmu-gold"
                          >
                            <span>{sec.officialLinkLabel || 'Official Reference'}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 8: Services (Certificate Request & Grievance Ticket) */}
            {activeTab === 'services' && (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="inline-flex items-center gap-2 font-display text-sm font-bold text-krmu-navy dark:text-white">
                        <FileCheck2 className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                        <span>Student Services &amp; Support Tickets</span>
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Create a Certificate Request or Grievance ticket with a tracked reference number.
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setServiceFormType('certificate')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          serviceFormType === 'certificate'
                            ? 'bg-white text-krmu-navy shadow-2xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Certificate Request
                      </button>
                      <button
                        type="button"
                        onClick={() => setServiceFormType('grievance')}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                          serviceFormType === 'grievance'
                            ? 'bg-white text-krmu-navy shadow-2xs dark:bg-slate-700 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Grievance Form
                      </button>
                    </div>
                  </div>

                  {latestCreatedTicket && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100"
                    >
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <p className="font-semibold">
                            Ticket Created — Reference{' '}
                            <span className="font-mono font-bold">
                              {latestCreatedTicket.referenceNumber}
                            </span>{' '}
                            · Status: <strong>{latestCreatedTicket.status}</strong>
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-90">
                            {latestCreatedTicket.category}: {latestCreatedTicket.subject}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  <form onSubmit={(e) => void handleSubmitTicket(e)} className="space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="service-category"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {serviceFormType === 'certificate'
                            ? 'Certificate Type'
                            : 'Grievance Category'}
                        </label>
                        <select
                          id="service-category"
                          value={serviceCategory}
                          onChange={(e) => setServiceCategory(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          {(serviceFormType === 'certificate'
                            ? CERTIFICATE_CATEGORIES
                            : GRIEVANCE_CATEGORIES
                          ).map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="service-subject"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Subject
                        </label>
                        <input
                          id="service-subject"
                          type="text"
                          maxLength={160}
                          value={serviceSubject}
                          onChange={(e) => setServiceSubject(e.target.value)}
                          placeholder={
                            serviceFormType === 'certificate'
                              ? 'e.g. Bonafide certificate for education loan'
                              : 'e.g. Lab attendance update clarification'
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="service-description"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Details (never enter any ERP password or OTP)
                      </label>
                      <textarea
                        id="service-description"
                        rows={3}
                        maxLength={1200}
                        value={serviceDescription}
                        onChange={(e) => setServiceDescription(e.target.value)}
                        placeholder="Describe your request concisely..."
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>

                    {ticketError && (
                      <p
                        role="alert"
                        className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                      >
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{ticketError}</span>
                      </p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={ticketSubmitting || isPrivilegedPreview}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950"
                      >
                        <span>
                          {isPrivilegedPreview
                            ? 'Disabled in Admin Demo Preview'
                            : ticketSubmitting
                              ? 'Submitting Ticket...'
                              : serviceFormType === 'certificate'
                                ? 'Submit Certificate Request'
                                : 'Submit Grievance Ticket'}
                        </span>
                      </button>
                    </div>
                  </form>
                </section>

                {/* Ticket History */}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                  <h4 className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                    {isPrivilegedPreview
                      ? 'Demo Service Tickets (0 — Real tickets hidden in preview)'
                      : `My Submitted Tickets (${visibleServiceTickets.length})`}
                  </h4>
                  {!isPrivilegedPreview && ticketsLoading ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Loading your service tickets...
                    </p>
                  ) : visibleServiceTickets.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isPrivilegedPreview
                        ? 'Real student tickets are never displayed in Admin preview.'
                        : 'No certificate requests or grievances submitted yet.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {visibleServiceTickets.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800/40"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                                {t.referenceNumber}
                              </span>
                              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                                {t.type}
                              </span>
                              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                {t.category}
                              </span>
                            </div>
                            <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-900 dark:bg-sky-950/60 dark:text-sky-200">
                              {t.status}
                            </span>
                          </div>
                          <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                            {t.subject}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                            {t.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <RealSystemsBanner />
              </div>
            )}

            {/* Tab 9: Kavya (New Student Mode) */}
            {activeTab === 'kavya' && (
              <div className="space-y-4">
                <section className="flex h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <MessageSquareText className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                      <div>
                        <h3 className="font-display text-sm font-bold text-krmu-navy dark:text-white">
                          Kavya
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Same KRMU Helpdesk assistant for student support
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenFullHelpdeskNewStudent}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      <span>Open Full Helpdesk</span>
                    </button>
                  </div>

                  {/* Quick New Student prompts */}
                  <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/30">
                    {uiCopy.journey.admittedQuickChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={isStreaming}
                        onClick={() => onSendNewStudentMessage(chip)}
                        className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-krmu-navy hover:border-krmu-gold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {/* Messages area */}
                  <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 chat-scroll space-y-4">
                    {messages.map((msg, idx) => {
                      let precedingUserPrompt = '';
                      if (msg.role === 'model' && idx > 0) {
                        for (let i = idx - 1; i >= 0; i -= 1) {
                          if (messages[i].role === 'user') {
                            precedingUserPrompt = messages[i].displayText;
                            break;
                          }
                        }
                      }
                      return (
                        <MessageBubble
                          key={msg.id}
                          message={msg}
                          userPrompt={precedingUserPrompt}
                          isLatest={idx === messages.length - 1}
                          isBusy={isStreaming}
                          speechSynthesisSupported={speechSynthesisSupported}
                          isSpeakingThis={speakingMessageId === msg.id}
                          currentJourneyMode="new_student"
                          uiCopy={uiCopy}
                          onFeedback={onFeedback}
                          onRetry={(prompt) =>
                            onSendNewStudentMessage(prompt, { isRetry: true })
                          }
                          onQuickReply={(text) => onSendNewStudentMessage(text)}
                          onToggleSpeak={onToggleSpeak}
                          onEscalationSuccess={onEscalationSuccess}
                        />
                      );
                    })}
                    <div ref={kavyaEndRef} />
                  </div>

                  <ChatInput
                    onSend={(text) =>
                      onSendNewStudentMessage(text, { isFreeText: true })
                    }
                    isBusy={isStreaming}
                    isSpeakingReply={speakingMessageId !== null}
                    onStopSpeaking={onStopSpeaking}
                    voiceLang={voiceLang}
                    onChangeVoiceLang={onChangeVoiceLang}
                    autoSpeak={autoSpeak}
                    onToggleAutoSpeak={onToggleAutoSpeak}
                    speechRecognitionSupported={speechRecognitionSupported}
                    speechSynthesisSupported={speechSynthesisSupported}
                    journeyMode="new_student"
                    uiCopy={uiCopy}
                  />
                </section>
                <RealSystemsBanner />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
