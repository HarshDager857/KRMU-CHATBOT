import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ExternalLink,
  LayoutDashboard,
  Lock,
  MessageSquare,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { NEW_STUDENT_OFFICIAL_LINKS } from '../data/newStudentOnboarding';
import { DemoBanner } from './DemoBanner';

interface DemoModulesViewProps {
  mode: 'student_dashboard' | 'campus_community';
  onBackToHub: () => void;
  onOpenHelpdeskNewStudent: () => void;
}

const SAMPLE_TIMETABLE_ROWS = [
  {
    slot: '09:30 – 10:25',
    course: 'SAMPLE-101 · Foundations of Computing',
    room: 'Demo Room · Confirm on ERP',
  },
  {
    slot: '10:35 – 11:30',
    course: 'SAMPLE-104 · Communication Skills',
    room: 'Demo Room · Confirm on ERP',
  },
  {
    slot: '11:40 – 12:35',
    course: 'SAMPLE-108 · Applied Mathematics Lab',
    room: 'Demo Lab · Confirm on ERP',
  },
];

const SAMPLE_COMMUNITY_POSTS = [
  {
    id: 'demo-post-1',
    author: 'Demo Peer Mentor · SOET',
    title: 'Sample Club Notice: Coding & Robotics Orientation',
    body: 'Illustrative placeholder showing how moderated student club announcements will look during the closed campus pilot.',
    tag: 'Closed Pilot Sample',
  },
  {
    id: 'demo-post-2',
    author: 'Demo Student Welfare Note',
    title: 'Sample Q&A: How to prepare for mid-semester practicals',
    body: 'Illustrative placeholder post. Real student threads are disabled until university moderation policies are approved.',
    tag: 'Closed Pilot Sample',
  },
];

export function DemoModulesView({
  mode,
  onBackToHub,
  onOpenHelpdeskNewStudent,
}: DemoModulesViewProps) {
  const isDashboard = mode === 'student_dashboard';

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 sm:px-6 sm:py-8 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-krmu-navy/40 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Platform Hub</span>
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
            {isDashboard ? 'Demo Module' : 'Demo · Closed Pilot'}
          </span>
        </div>

        {/* Persistent Demo Banner */}
        <DemoBanner
          detail={
            isDashboard
              ? 'Use the official KRMU ERP and LMS links below for your actual academic records.'
              : 'Posting and messaging are disabled in this read-only closed pilot preview.'
          }
        />

        {isDashboard ? (
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-krmu-navy dark:bg-slate-800 dark:text-krmu-gold">
                    <LayoutDashboard className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-krmu-navy dark:text-white">
                      Student Dashboard (Demo Preview)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Illustrative layout for future student ERP integration. All cards below show sample figures only.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    Sample Programme
                  </p>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                    Demo Student · Semester I
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                    DEMO DATA placeholder
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    Official Attendance Target
                  </p>
                  <p className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                    75% minimum required
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Per KRMU Examination Handbook (check ERP for live %)
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                  <p className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    Next Live Action
                  </p>
                  <button
                    type="button"
                    onClick={onOpenHelpdeskNewStudent}
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
                  >
                    <span>Open New Student Mode &amp; Onboarding</span>
                  </button>
                </div>
              </div>

              {/* Sample Timetable */}
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    <CalendarDays className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                    <span>Sample Day Schedule (Demo Placeholder)</span>
                  </h3>
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Not real timetable data
                  </span>
                </div>
                <div className="space-y-2">
                  {SAMPLE_TIMETABLE_ROWS.map((row) => (
                    <div
                      key={row.slot}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60"
                    >
                      <span className="font-mono font-semibold text-krmu-navy dark:text-krmu-gold">
                        {row.slot}
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {row.course}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.room}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Official Real Portals */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  Official KRMU Live Portals
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  <a
                    href={NEW_STUDENT_OFFICIAL_LINKS.erp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-krmu-gold"
                  >
                    <span>Student ERP</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={NEW_STUDENT_OFFICIAL_LINKS.lms}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-krmu-gold"
                  >
                    <span>KRMU LMS</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={NEW_STUDENT_OFFICIAL_LINKS.academicCalendar}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-krmu-gold"
                  >
                    <span>Academic Calendar</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={NEW_STUDENT_OFFICIAL_LINKS.library}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-900 dark:text-krmu-gold"
                  >
                    <span>Library Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-krmu-navy dark:bg-slate-800 dark:text-krmu-gold">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-krmu-navy dark:text-white">
                    Campus Community (Demo · Closed Pilot)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Read-only prototype preview of moderated student discussions and club notices.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Lock className="h-3 w-3" />
                Closed Pilot
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-krmu-gold" />
              <p className="leading-relaxed">
                Public posting, direct messages, and user-generated feeds are turned off until the university assigns student moderators (role <span className="font-mono font-semibold">moderator</span> / <span className="font-mono font-semibold">staff</span>) and approves community guidelines.
              </p>
            </div>

            <div className="space-y-3">
              {SAMPLE_COMMUNITY_POSTS.map((post) => (
                <article
                  key={post.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                      <MessageSquare className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                      {post.author}
                    </span>
                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {post.tag}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {post.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {post.body}
                  </p>
                </article>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <BookOpen className="h-3.5 w-3.5" />
                Looking for official student clubs &amp; welfare contacts right now?
              </span>
              <button
                type="button"
                onClick={onOpenHelpdeskNewStudent}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <span>Open New Student Helpdesk</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
