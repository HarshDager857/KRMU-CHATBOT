import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  Github,
  GraduationCap,
  LayoutDashboard,
  Lock,
  MessageSquareText,
  Phone,
  PlayCircle,
  Presentation,
  Scale,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { HELPLINE_NUMBER } from '../config/helpdeskConfig';
import type { UiCopy } from '../i18n/translations';
import type {
  EnrollmentStatusSummary,
  PlatformView,
  TrustPageId,
  UserAccountRecord,
} from '../types/platform';
import type { StudentLinkDoc } from '../types/student';
import type { TourHighlightModule } from './GuidedTourModal';
import { KrmuLogo } from './KrmuLogo';

const GITHUB_REPO_URL = 'https://github.com/HarshDager857/KRMU-Helpdeskcode';

interface PlatformHubScreenProps {
  onOpenModule: (module: Exclude<PlatformView, 'hub'>) => void;
  onOpenTrustPage: (page: TrustPageId) => void;
  onRequestSignIn: () => void;
  onOpenStaffPortal: () => void;
  onReplayTour: () => void;
  highlightedModule?: TourHighlightModule | null;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  userAccount: UserAccountRecord | null;
  studentLink: StudentLinkDoc | null;
  enrollmentStatus: EnrollmentStatusSummary | null;
  hasPrivilegedAccess: boolean;
  uiCopy: UiCopy;
  isAdmin?: boolean;
  onOpenDemoScript?: () => void;
  authError?: string | null;
  onDismissAuthError?: () => void;
}

export function PlatformHubScreen({
  onOpenModule,
  onOpenTrustPage,
  onRequestSignIn,
  onOpenStaffPortal,
  onReplayTour,
  highlightedModule,
  signedInUser,
  userAccount,
  studentLink,
  enrollmentStatus,
  hasPrivilegedAccess,
  uiCopy,
  isAdmin = false,
  onOpenDemoScript,
  authError,
  onDismissAuthError,
}: PlatformHubScreenProps) {
  const hubCopy = uiCopy.platform.hub;
  const footerCopy = uiCopy.platform.footer;
  const headerCopy = uiCopy.platform.header;
  const telHref = `tel:${HELPLINE_NUMBER.replace(/\s+/g, '')}`;
  const isPortalUnlocked = Boolean(
    signedInUser && (studentLink || enrollmentStatus?.portalUnlocked),
  );
  const hasCourseAndFeeDone = Boolean(
    signedInUser && (enrollmentStatus?.codeIssued || isPortalUnlocked),
  );
  const unlockedRoll =
    studentLink?.rollNumber || enrollmentStatus?.enrolledRollNumber || '';
  const modulesOpen = hasPrivilegedAccess || isPortalUnlocked;

  return (
    <div className="min-h-full bg-slate-50 px-3 py-5 sm:px-6 sm:py-10 dark:bg-slate-950">
      <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
        {/* Hero Header */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 sm:gap-4 min-w-0">
              <KrmuLogo className="h-11 w-11 sm:h-12 sm:w-12 shrink-0" />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-krmu-navy/20 bg-krmu-gold-soft/75 px-2 py-0.5 text-[11px] font-semibold text-krmu-navy dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                    {hubCopy.heroBadge}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {hubCopy.previewBadge}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-krmu-navy dark:text-white">
                  {hubCopy.title}
                </h2>
                <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {hubCopy.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-stretch sm:items-end gap-2">
              <div className="flex flex-wrap items-center sm:justify-end gap-2">
                {signedInUser ? (
                  <div className="w-full sm:w-auto rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs dark:border-emerald-800/60 dark:bg-emerald-950/35">
                    <p className="font-semibold text-emerald-950 dark:text-emerald-200 truncate">
                      {hubCopy.signedInAs} {userAccount?.displayName || signedInUser.displayName}
                    </p>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                      {headerCopy.roleLabel}:{' '}
                      <span className="font-mono font-semibold uppercase">
                        {userAccount?.role || 'applicant'}
                      </span>{' '}
                      · {hubCopy.roleSyncActive}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{headerCopy.signInWithGoogle}</span>
                  </button>
                )}
              </div>

              {hasPrivilegedAccess && (
                <span className="inline-flex items-center gap-1.5 self-start sm:self-end rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Admin access: all modules open</span>
                </span>
              )}
            </div>
          </div>

          {/* Compact unlock status line */}
          {!hasPrivilegedAccess && (
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              {!signedInUser ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Sign in with Google to unlock Student Dashboard and Campus Community.
                  </p>
                  {authError && (
                    <div
                      role="alert"
                      className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="break-all">{authError}</span>
                      </div>
                      {onDismissAuthError && (
                        <button
                          type="button"
                          onClick={onDismissAuthError}
                          aria-label="Dismiss sign-in error"
                          className="rounded p-0.5 text-rose-700 hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-900/60"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <ol className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium">
                  <li className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>1 Signed in with Google (done)</span>
                  </li>
                  <li
                    className={`inline-flex items-center gap-1.5 ${
                      hasCourseAndFeeDone
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {hasCourseAndFeeDone && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      2 Choose your course and complete the demo fee
                      {hasCourseAndFeeDone ? ' (done)' : ''}
                    </span>
                  </li>
                  <li
                    className={`inline-flex items-center gap-1.5 ${
                      isPortalUnlocked
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {isPortalUnlocked && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      3 Enter your roll number{isPortalUnlocked ? ' (done)' : ''}
                    </span>
                  </li>
                </ol>
              )}
            </div>
          )}
        </section>

        {/* Four Platform Module Cards */}
        <section aria-label={hubCopy.modulesAriaLabel}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Module 1: Admission Helpdesk (Live) */}
            <button
              type="button"
              onClick={() => onOpenModule('helpdesk')}
              className={`group flex flex-col justify-between rounded-2xl border-2 bg-white p-5 sm:p-6 text-left shadow-xs transition-all hover:border-krmu-navy hover:shadow-md dark:bg-slate-900 dark:hover:border-krmu-gold ${
                highlightedModule === 'helpdesk'
                  ? 'border-krmu-gold ring-4 ring-krmu-gold/30 shadow-lg'
                  : 'border-krmu-navy/25 dark:border-amber-500/30'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                    <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    {hubCopy.modules.helpdesk.badge}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-krmu-navy dark:text-white">
                    {hubCopy.modules.helpdesk.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {hubCopy.modules.helpdesk.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-krmu-navy dark:border-slate-800 dark:text-krmu-gold">
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{hubCopy.modules.helpdesk.footer}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </button>

            {/* Module 2: Career-Fit Assessment (Always Open) */}
            <button
              type="button"
              onClick={() => onOpenModule('assessment')}
              className={`group flex flex-col justify-between rounded-2xl border-2 bg-white p-5 sm:p-6 text-left shadow-xs transition-all hover:border-krmu-navy hover:shadow-md dark:bg-slate-900 dark:hover:border-krmu-gold ${
                highlightedModule === 'assessment'
                  ? 'border-krmu-gold ring-4 ring-krmu-gold/30 shadow-lg'
                  : 'border-krmu-navy/20 dark:border-amber-500/25'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-krmu-gold-soft text-krmu-navy dark:bg-amber-500/20 dark:text-amber-300">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    {hubCopy.modules.assessment.badge}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-krmu-navy dark:text-white">
                    {hubCopy.modules.assessment.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {hubCopy.modules.assessment.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-krmu-navy dark:border-slate-800 dark:text-krmu-gold">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{hubCopy.modules.assessment.footer}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </button>

            {/* Module 3: Student Dashboard (Locked -> Unlocked with numeric code) */}
            <button
              type="button"
              onClick={() => onOpenModule('student_dashboard')}
              className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 sm:p-6 text-left shadow-xs transition-all hover:border-amber-500/70 hover:shadow-md dark:bg-slate-900 dark:hover:border-amber-500/60 ${
                highlightedModule === 'student_dashboard'
                  ? 'border-krmu-gold ring-4 ring-krmu-gold/30 shadow-lg'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {modulesOpen ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {hasPrivilegedAccess ? 'Admin Preview' : headerCopy.studentPrefix}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {hubCopy.modules.student_dashboard.badge}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-krmu-navy dark:text-white">
                    {hubCopy.modules.student_dashboard.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {hubCopy.modules.student_dashboard.description}
                  </p>
                </div>
              </div>

              <div className={`mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-semibold dark:border-slate-800 ${modulesOpen ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}`}>
                <span>
                  {hasPrivilegedAccess
                    ? 'Open module (demo preview)'
                    : isPortalUnlocked && unlockedRoll
                      ? `${hubCopy.modules.student_dashboard.footerOpenPrefix} ${unlockedRoll}`
                      : hubCopy.modules.student_dashboard.footerDefault}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </button>

            {/* Module 4: Campus Community (Locked -> Unlocked with numeric code) */}
            <button
              type="button"
              onClick={() => onOpenModule('campus_community')}
              className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 sm:p-6 text-left shadow-xs transition-all hover:border-amber-500/70 hover:shadow-md dark:bg-slate-900 dark:hover:border-amber-500/60 ${
                highlightedModule === 'campus_community'
                  ? 'border-krmu-gold ring-4 ring-krmu-gold/30 shadow-lg'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {modulesOpen ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {hasPrivilegedAccess ? 'Open' : headerCopy.studentPrefix}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      {hubCopy.modules.campus_community.badge}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-krmu-navy dark:text-white">
                    {hubCopy.modules.campus_community.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {hubCopy.modules.campus_community.description}
                  </p>
                </div>
              </div>

              <div className={`mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs font-semibold dark:border-slate-800 ${modulesOpen ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}`}>
                <span>
                  {hasPrivilegedAccess
                    ? 'Open module'
                    : isPortalUnlocked && unlockedRoll
                      ? `${hubCopy.modules.campus_community.footerVerifiedPrefix} ${unlockedRoll} · ${hubCopy.modules.campus_community.footerVerifiedSuffix}`
                      : hubCopy.modules.campus_community.footerDefault}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </div>
            </button>
          </div>
        </section>

        {/* Governance, Trust Pages & Platform Footer */}
        <footer className="rounded-2xl border border-slate-200 bg-white px-4 py-4 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3">
            <nav
              aria-label="Platform links and policies"
              className="flex flex-wrap items-center gap-2 text-xs"
            >
              <button
                type="button"
                onClick={() => onOpenTrustPage('about')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{footerCopy.aboutRoadmap}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTrustPage('privacy')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{footerCopy.privacy}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTrustPage('terms')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{footerCopy.terms}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTrustPage('community_guidelines')}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{footerCopy.communityGuidelines}</span>
              </button>
              <a
                href={telHref}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {footerCopy.helplineLabel}:{' '}
                  <strong className="font-mono">{HELPLINE_NUMBER}</strong>
                </span>
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Github className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{footerCopy.github}</span>
              </a>
            </nav>

            <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                {footerCopy.draftNotice}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onReplayTour}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-krmu-gold-soft/70 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-navy dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
                >
                  <PlayCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{footerCopy.replayTour}</span>
                </button>

                {isAdmin && onOpenDemoScript && (
                  <button
                    type="button"
                    onClick={onOpenDemoScript}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:border-emerald-500 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200"
                  >
                    <Presentation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{footerCopy.demoScript}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenStaffPortal}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{footerCopy.staffDashboard}</span>
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
