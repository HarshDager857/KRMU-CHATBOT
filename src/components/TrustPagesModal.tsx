import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  FileText,
  Scale,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { HELPLINE_NUMBER } from '../config/helpdeskConfig';
import { COMMUNITY_GUIDELINES_SECTIONS } from '../data/communityPilot';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';
import type { TrustPageId } from '../types/platform';

interface TrustPagesModalProps {
  isOpen: boolean;
  initialTab: TrustPageId;
  onClose: () => void;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  onDeleteMyData: () => Promise<void>;
  modulesVisible?: boolean;
  uiCopy?: UiCopy;
}

const TRUST_TAB_ORDER: TrustPageId[] = [
  'about',
  'privacy',
  'terms',
  'community_guidelines',
];

export function TrustPagesModal({
  isOpen,
  initialTab,
  onClose,
  signedInUser,
  onDeleteMyData,
  modulesVisible = false,
  uiCopy = UI_TRANSLATIONS['en-IN'],
}: TrustPagesModalProps) {
  const safeInitialTab: TrustPageId =
    !modulesVisible && initialTab === 'community_guidelines' ? 'about' : initialTab;
  const [activeTab, setActiveTab] = useState<TrustPageId>(safeInitialTab);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const trustCopy = uiCopy.platform.trust;
  const visibleTabs = modulesVisible
    ? TRUST_TAB_ORDER
    : TRUST_TAB_ORDER.filter((tab) => tab !== 'community_guidelines');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(safeInitialTab);
      setConfirmDeleteOpen(false);
      setDeleteError(null);
    }
  }, [isOpen, safeInitialTab]);

  useEffect(() => {
    if (!modulesVisible && activeTab === 'community_guidelines') {
      setActiveTab('about');
    }
  }, [activeTab, modulesVisible]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const idx = Math.max(0, visibleTabs.indexOf(activeTab));
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveTab(visibleTabs[(idx + 1) % visibleTabs.length]);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveTab(visibleTabs[(idx - 1 + visibleTabs.length) % visibleTabs.length]);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteMyData();
      setConfirmDeleteOpen(false);
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete account data right now.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trust-pages-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="trust-pages-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                {trustCopy.modalTitle}
              </h2>
              <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200">
                {trustCopy.draftBadge}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {trustCopy.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={trustCopy.closeLabel}
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label={trustCopy.modalTitle}
          onKeyDown={handleTabKeyDown}
          className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5 sm:px-5 dark:border-slate-800 dark:bg-slate-950/40"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'about'}
            onClick={() => setActiveTab('about')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'about'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{trustCopy.tabs.about}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'privacy'}
            onClick={() => setActiveTab('privacy')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'privacy'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{trustCopy.tabs.privacy}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'terms'}
            onClick={() => setActiveTab('terms')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'terms'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{trustCopy.tabs.terms}</span>
          </button>
          {modulesVisible && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'community_guidelines'}
              onClick={() => setActiveTab('community_guidelines')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'community_guidelines'
                  ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                  : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{trustCopy.tabs.community_guidelines}</span>
            </button>
          )}
        </div>

        {/* Content */}
        <div
          role="tabpanel"
          className="flex-1 overflow-y-auto chat-scroll p-4 sm:p-5 space-y-5 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
        >
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-[11px] font-medium text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
            {trustCopy.draftBanner}
          </div>

          {activeTab === 'about' && (
            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  What this platform is
                </h3>
                <p>
                  {modulesVisible
                    ? 'KRMU Campus Platform brings together Kavya (the K.R. Mangalam University Admissions & New Student Helpdesk) alongside an early Career-Fit Assessment and preview layouts for future campus modules.'
                    : 'KRMU Campus Platform brings together Kavya (the K.R. Mangalam University Admissions & New Student Helpdesk) alongside the Career-Fit Assessment for prospective and newly admitted students.'}
                </p>
              </section>

              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  Roadmap &amp; Module Status
                </h3>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 dark:border-emerald-800/50 dark:bg-emerald-950/25">
                  <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Phase 1 · Live Modules
                  </p>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1">
                    <li>
                      <strong>Admission Helpdesk (Admission Mode &amp; New Student Mode):</strong> Grounded Q&amp;A over KRMU handbooks and verified knowledge entries, Smart Eligibility Checker, Programme Matchmaker, Admission Situation Resolver, Checklist &amp; Tracker, Preliminary AI Document Check, Onboarding Checklist, University Setup Assistant, Academic Life &amp; SGPA Calculator, Timetable Explainer, Terminology Translator, First Day Guide, Campus Guide, and Staff Escalations backed by Firestore + Google Sheet webhook.
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 dark:border-sky-800/50 dark:bg-sky-950/25">
                  <p className="font-semibold text-sky-900 dark:text-sky-200">
                    Phase 2 · Beta Modules
                  </p>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1">
                    <li>
                      <strong>Career-Fit Assessment (Beta):</strong> Offers a <strong>Quick Assessment</strong> (~5 minutes, 15 questions; fast, indicative results with an upgrade path) and a <strong>Detailed Assessment</strong> (~20–25 minutes, 51 shuffled questions across aptitude, work-style, interests, and preferences; full report and charts), grounded in KRMU&apos;s verified programme catalogue. Guidance tool, not a clinical or official test.
                    </li>
                    <li>
                      <strong>Optional Google Sign-In Sync (18+):</strong> Syncs profile, checklist progress, and assessment results to Firestore for signed-in adult users while preserving guest browser-only localStorage.
                    </li>
                  </ul>
                </div>

                {modulesVisible && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 dark:border-amber-800/50 dark:bg-amber-950/25">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Phase 3 · Demo-Grade Verification &amp; Pilot Modules
                    </p>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1">
                      <li>
                        <strong>Course Selection, Demo Fee &amp; Roll or Admission Number Unlock (Demo-grade verification):</strong> Prototype enrollment &amp; client-side salted roll or admission number code flow stored in Firestore and emailed via your signed-in Gmail permission—strictly for demonstration, not live university payment or ERP provisioning.
                      </li>
                      <li>
                        <strong>Student Dashboard (Demo):</strong> Sample UI preview only (not connected to live ERP attendance/timetables yet).
                      </li>
                      <li>
                        <strong>Campus Community (Pilot):</strong> 18+ verified peer community pilot with text &amp; safe links, per-section privacy, reporting, blocking, and moderation controls.
                      </li>
                    </ul>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  1. What data is collected
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Guest browsing:</strong> Chat history, academic profile hints, admission checklist status, and onboarding steps are stored only in your browser&apos;s localStorage and are never uploaded to your account unless you sign in or submit an escalation form.
                  </li>
                  <li>
                    <strong>Signed-in accounts (Google Sign-In, 18+ only):</strong> Name, verified Google email, assigned platform role, age attestation, consent record (purpose, timestamp, version), and—when used—your student profile, admission/onboarding trackers, and assessment results stored in Google Cloud Firestore.
                  </li>
                  <li>
                    <strong>Escalation / callback requests:</strong> Name, phone number, optional email, programme of interest, and your query—saved in Firestore (readable only by you if signed in and verified KRMU staff/admins) and forwarded to the admissions Google Sheet webhook.
                  </li>
                  <li>
                    <strong>Preliminary AI Document Check:</strong> Files are processed strictly in memory during the check, never stored on disk, never logged, and never sent to Google Sheets.
                  </li>
                  <li>
                    <strong>Privacy-safe analytics:</strong> Non-personal counts (`module_opened`, `assessment_started`, `assessment_completed`, `escalation_created`, `thumbs_up`, `thumbs_down`, `answer_not_available`) containing zero personal identifiers.
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  2. Why data is used &amp; Age safeguard
                </h3>
                <p>
                  Data is used solely to answer university enquiries, connect applicants with admissions counsellors, let adult users keep track of their checklist across devices, and understand aggregated knowledge gaps. Users under 18 cannot create accounts in this prototype and are advised to use the helpdesk without saving cloud data.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  3. Retention &amp; Deletion on Request
                </h3>
                <p>
                  Callback escalation records are retained as needed for admissions follow-up and reviewed periodically by university staff. Signed-in users can immediately delete their account record, profile, trackers, assessments, consents, and own escalations from Firestore and browser storage using the button below.
                </p>

                {signedInUser && (
                  <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-800/60 dark:bg-rose-950/35">
                    {!confirmDeleteOpen ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Signed in as <strong>{signedInUser.email}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete my data</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-semibold text-rose-900 dark:text-rose-200">
                          Permanently delete your Firestore records and clear local data?
                        </p>
                        {deleteError && (
                          <p className="text-rose-700 dark:text-rose-300">{deleteError}</p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => void handleConfirmDelete()}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            {deleting ? 'Deleting...' : 'Yes, delete everything & sign out'}
                          </button>
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() => setConfirmDeleteOpen(false)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  4. Contact
                </h3>
                <p>
                  K.R. Mangalam University Admissions &amp; Helpdesk · Sohna Road, Gurugram, Haryana 122103 · Helpline:{' '}
                  <strong className="font-mono">{HELPLINE_NUMBER}</strong>
                </p>
              </section>
            </div>
          )}

          {activeTab === 'terms' && (
            <div className="space-y-4">
              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  1. Informational Guidance Only
                </h3>
                <p>
                  Responses from Kavya, eligibility matches, fee estimates, and Career-Fit Assessment pathways are for informational guidance only. They do not constitute a formal offer of admission, scholarship guarantee, or seat reservation. Always confirm final fees, dates, and rules with the KRMU Admissions Office or official portal (`admissions.krmangalam.edu.in`).
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  2. Preliminary Document Check &amp; Personal Trackers
                </h3>
                <p>
                  The AI Document Check performs a preliminary readability/field inspection and does not verify document authenticity or replace university verification. Similarly, your admission checklist and tracker reflect your own notes, not your live university application status.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  {modulesVisible ? '3. Demo Modules' : '3. Prototype Scope'}
                </h3>
                <p>
                  {modulesVisible ? (
                    <>
                      Modules labeled <strong>Demo</strong> or <strong>Closed Pilot</strong> display
                      synthetic sample data solely to illustrate future campus features. Do not rely
                      on sample figures shown inside demo screens.
                    </>
                  ) : (
                    'Course selection and demo fee previews inside Admission Helpdesk are simulated for demonstration only with zero real payment. Do not treat demo confirmations as official university ERP records.'
                  )}
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  4. Acceptable Use &amp; Account Safety
                </h3>
                <p>
                  Never enter portal passwords, OTPs, bank PINs, or unmasked identity numbers in chat or forms. Misuse, automated scraping, or attempts to access other users&apos; records are prohibited.
                </p>
              </section>
            </div>
          )}

          {modulesVisible && activeTab === 'community_guidelines' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  {trustCopy.communityGuidelinesTitle}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {trustCopy.communityGuidelinesSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {COMMUNITY_GUIDELINES_SECTIONS.map((sec) => (
                  <div
                    key={sec.title}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {sec.title}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                      {sec.summary}
                    </p>
                  </div>
                ))}
              </div>

              <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11px] font-medium text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                {trustCopy.communityGuidelinesFooterNote}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
