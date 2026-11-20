import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Compass,
  Database,
  Download,
  FileSpreadsheet,
  GraduationCap,
  HelpCircle,
  Presentation,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { getQuestionBankSummary } from '../assessment/questions';
import { GOOGLE_SHEET_WEBHOOK_URL } from '../config/helpdeskConfig';
import { getKnowledgeHealthSummary } from '../knowledge/entries';
import type {
  EscalationRecord,
  EscalationStatus,
  UnansweredQuestionEntry,
} from '../types/chat';
import {
  PLATFORM_ROLES,
  type AnalyticsCounts,
  type PlatformRole,
  type StaffAssessmentInsights,
  type UserAccountRecord,
} from '../types/platform';
import type { CsvRosterRowInput, RosterEntryDoc } from '../types/student';
import type { TopicMetric } from '../utils/analytics';
import type { DailyStatsDocument } from '../utils/dailyStatsSanitizer';
import type { PdfKnowledgeHealthSummary } from '../utils/pdfCitations';
import {
  ensureDemoRosterAndRecordsSeeded,
  listAllUsersForAdmin,
  listRosterForStaff,
  parseStudentRosterCsv,
  updateUserRoleByAdmin,
  uploadRosterCsvBatchToFirestore,
} from '../utils/platformFirebase';

interface StaffPanelProps {
  isOpen: boolean;
  onClose: () => void;
  escalations: EscalationRecord[];
  onUpdateStatus: (id: string, status: EscalationStatus) => void;
  onRequestDeleteEscalation: (id: string) => void;
  onRequestClearAllEscalations: () => void;
  totalChats: number;
  thumbsUpCount: number;
  thumbsDownCount: number;
  topTopics: TopicMetric[];
  unansweredQuestions: UnansweredQuestionEntry[];
  pdfHealth?: PdfKnowledgeHealthSummary | null;
  analyticsCounts?: AnalyticsCounts | null;
  dailyStats?: DailyStatsDocument[];
  assessmentInsights?: StaffAssessmentInsights | null;
  currentUserRole?: PlatformRole | null;
  onOpenDemoScript?: () => void;
}

const STATUS_OPTIONS: EscalationStatus[] = ['Pending', 'Contacted', 'Resolved'];

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function StaffPanel({
  isOpen,
  onClose,
  escalations,
  onUpdateStatus,
  onRequestDeleteEscalation,
  onRequestClearAllEscalations,
  totalChats,
  thumbsUpCount,
  thumbsDownCount,
  topTopics,
  unansweredQuestions,
  pdfHealth,
  analyticsCounts,
  dailyStats = [],
  assessmentInsights,
  currentUserRole,
  onOpenDemoScript,
}: StaffPanelProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'question_bank'>('overview');
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionPoolFilter, setQuestionPoolFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | EscalationStatus>('All');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [adminUsers, setAdminUsers] = useState<UserAccountRecord[]>([]);
  const [adminUsersError, setAdminUsersError] = useState<string | null>(null);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  // Staff Student Roster CSV upload state
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterEntries, setRosterEntries] = useState<RosterEntryDoc[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRosterRowInput[]>([]);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [rosterUploading, setRosterUploading] = useState(false);
  const [rosterStatus, setRosterStatus] = useState<string | null>(null);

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

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    setRosterLoading(true);
    listRosterForStaff()
      .then((list) => {
        if (active) setRosterEntries(list);
      })
      .catch(() => {
        // Non-fatal if rules not yet deployed
      })
      .finally(() => {
        if (active) setRosterLoading(false);
      });

    if (currentUserRole !== 'admin') {
      return () => {
        active = false;
      };
    }

    listAllUsersForAdmin()
      .then((list) => {
        if (active) {
          setAdminUsers(list);
          setAdminUsersError(null);
        }
      })
      .catch(() => {
        if (active) setAdminUsersError('Unable to load Firestore users list.');
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentUserRole]);

  const handleRosterFileSelected = async (file: File | null) => {
    if (!file) return;
    setRosterStatus(null);
    const text = await file.text();
    const parsed = parseStudentRosterCsv(text);
    setCsvRows(parsed.rows);
    setCsvErrors(parsed.errors);
    setRosterOpen(true);
  };

  const handleUploadRosterCsv = async () => {
    if (csvRows.length === 0 || rosterUploading) return;
    setRosterUploading(true);
    setRosterStatus(null);
    try {
      const res = await uploadRosterCsvBatchToFirestore(csvRows);
      const updated = await listRosterForStaff();
      setRosterEntries(updated);
      setCsvRows([]);
      setCsvErrors([]);
      setRosterStatus(
        `Uploaded ${res.uploadedCount} student(s) (${res.firestoreSynced ? 'Firestore synced' : 'server roster synced'}). Students can now verify via Student Login.`,
      );
    } catch (err) {
      setRosterStatus(
        err instanceof Error ? err.message : 'Unable to upload CSV roster.',
      );
    } finally {
      setRosterUploading(false);
    }
  };

  const handleSeedDemoStudents = async () => {
    if (rosterUploading) return;
    setRosterUploading(true);
    setRosterStatus(null);
    try {
      const res = await ensureDemoRosterAndRecordsSeeded();
      const updated = await listRosterForStaff();
      setRosterEntries(updated);
      setRosterStatus(
        res.firestoreAvailable
          ? `Demo students DEMO-001 to DEMO-003 verified (${res.seededCount} newly seeded).`
          : 'Demo students DEMO-001 to DEMO-003 active in server demo mode (Firestore rules pending deploy).',
      );
    } finally {
      setRosterUploading(false);
    }
  };

  const handleDownloadSampleRosterCsv = () => {
    const sample = [
      'roll number,name,programme,batch',
      '2026BTECH001,Aarav Sharma,B.Tech CSE (AI & ML),2026-2030',
      '2026BBA014,Diya Verma,BBA Honours,2026-2030',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'krmu-student-roster-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAdminRoleChange = async (targetUid: string, nextRole: PlatformRole) => {
    setUpdatingRoleUid(targetUid);
    try {
      await updateUserRoleByAdmin(targetUid, nextRole);
      setAdminUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, role: nextRole } : u)),
      );
    } catch {
      setAdminUsersError('Could not update role in Firestore.');
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return escalations.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.programme.toLowerCase().includes(q) ||
        item.query.toLowerCase().includes(q) ||
        (item.situation ? item.situation.toLowerCase().includes(q) : false) ||
        (item.category ? item.category.toLowerCase().includes(q) : false)
      );
    });
  }, [escalations, search, statusFilter]);

  const knowledgeHealth = useMemo(() => getKnowledgeHealthSummary(), []);
  const questionBankSummary = useMemo(() => getQuestionBankSummary(), []);
  const filteredQuestionItems = useMemo(() => {
    const q = questionSearch.trim().toLowerCase();
    return questionBankSummary.items.filter((item) => {
      if (questionPoolFilter !== 'All' && item.pool !== questionPoolFilter) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.previewText.toLowerCase().includes(q)
      );
    });
  }, [questionBankSummary.items, questionPoolFilter, questionSearch]);
  const topKnowledgeGaps = useMemo(
    () => unansweredQuestions.slice(0, 10),
    [unansweredQuestions],
  );

  if (!isOpen) return null;

  const isSheetConnected = GOOGLE_SHEET_WEBHOOK_URL.trim().length > 0;
  const totalVotes = thumbsUpCount + thumbsDownCount;
  const positivePercent =
    totalVotes > 0 ? Math.round((thumbsUpCount / totalVotes) * 100) : null;
  const maxTopicCount = topTopics.length > 0 ? topTopics[0].count : 1;

  const handleExportCsv = () => {
    if (escalations.length === 0) return;
    const escapeCell = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
    const headers = ['ID', 'Name', 'Phone', 'Email', 'Programme', 'Category', 'Situation', 'Query', 'Time', 'Status'];
    const rows = escalations.map((e) =>
      [
        e.id,
        e.name,
        e.phone,
        e.email,
        e.programme,
        e.category || '',
        e.situation || '',
        e.query,
        e.createdAt,
        e.status,
      ]
        .map(escapeCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krmu-escalations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Admissions Staff Dashboard"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Panel Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                Admissions Staff Dashboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Helpdesk analytics & callback escalations
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentUserRole === 'admin' && onOpenDemoScript && (
              <button
                type="button"
                onClick={onOpenDemoScript}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-950/50 dark:text-emerald-200"
              >
                <Presentation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Demo script</span>
              </button>
            )}
            {!isSheetConnected && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Google Sheet not connected</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={escalations.length === 0}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-45 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear all requests</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={escalations.length === 0}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close staff view"
              className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Staff View Switcher */}
        <div
          role="tablist"
          aria-label="Staff dashboard sections"
          className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2 sm:px-6 dark:border-slate-800 dark:bg-slate-950/50"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'overview'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Overview &amp; Escalations</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'question_bank'}
            onClick={() => setActiveTab('question_bank')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'question_bank'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Question bank</span>
            <span className="rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
              {questionBankSummary.totalQuestions}
            </span>
            {questionBankSummary.lowCategories.length > 0 && (
              <AlertTriangle
                className="h-3.5 w-3.5 text-amber-500"
                aria-label="Category below minimum count warning"
              />
            )}
          </button>
        </div>

        {activeTab === 'question_bank' ? (
          <div
            role="tabpanel"
            aria-label="Question bank review"
            className="flex-1 overflow-y-auto chat-scroll space-y-5 bg-slate-50/70 p-4 sm:p-6 dark:bg-slate-950/40"
          >
            {/* Minimum Category Threshold Warning / Health Banner */}
            {questionBankSummary.lowCategories.length > 0 ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="font-bold">
                    Warning: {questionBankSummary.lowCategories.length} category(ies) have fewer than{' '}
                    {questionBankSummary.minCategoryThreshold} questions
                  </p>
                  <p className="mt-0.5 text-[11px]">
                    Categories below threshold:{' '}
                    {questionBankSummary.lowCategories
                      .map((c) => `${c.category} (${c.count})`)
                      .join(', ')}
                    . Add items before counsellor sign-off.
                  </p>
                </div>
              </div>
            ) : (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    All categories meet the minimum threshold of{' '}
                    <strong>{questionBankSummary.minCategoryThreshold} questions</strong> per category.
                  </span>
                </div>
                <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-900 dark:bg-slate-900 dark:text-emerald-300">
                  Total: {questionBankSummary.totalQuestions} items
                </span>
              </div>
            )}

            {/* Pool & Category Breakdown Cards */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {questionBankSummary.pools.map((pool) => (
                <div
                  key={pool.pool}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                    <h3 className="font-display text-xs font-bold uppercase tracking-wide text-krmu-navy dark:text-krmu-gold">
                      {pool.pool}
                    </h3>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 tabular-nums dark:bg-slate-800 dark:text-slate-100">
                      {pool.totalCount}
                    </span>
                  </div>

                  <ul className="space-y-2.5">
                    {pool.categories.map((cat) => (
                      <li
                        key={cat.category}
                        className={`rounded-lg border p-2.5 text-xs ${
                          cat.belowMinimum
                            ? 'border-amber-300 bg-amber-50/70 dark:border-amber-700/70 dark:bg-amber-950/30'
                            : 'border-slate-200/80 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {cat.category}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                              cat.belowMinimum
                                ? 'bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100'
                                : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200'
                            }`}
                          >
                            {cat.count} {cat.belowMinimum ? '(<8 warning)' : 'OK'}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                          Easy: {cat.difficulties.easy} · Medium: {cat.difficulties.medium} · Hard:{' '}
                          {cat.difficulties.hard}
                        </p>
                        <p className="mt-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                          Status:{' '}
                          {Object.entries(cat.statuses)
                            .map(([st, n]) => `${st} (${n})`)
                            .join(', ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Client-Safe Question Bank Metadata Table */}
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
                <div>
                  <h3 className="font-display text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                    Question Bank Metadata ({filteredQuestionItems.length}/{questionBankSummary.totalQuestions})
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Answer keys and option mappings remain server-side only and are hidden from this view.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={questionSearch}
                      onChange={(e) => setQuestionSearch(e.target.value)}
                      placeholder="Filter ID, category, prompt..."
                      className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <select
                    aria-label="Filter question pool"
                    value={questionPoolFilter}
                    onChange={(e) => setQuestionPoolFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <option value="All">All pools</option>
                    {questionBankSummary.pools.map((p) => (
                      <option key={p.pool} value={p.pool}>
                        {p.pool}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="max-h-96 overflow-auto chat-scroll">
                <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                      <th className="px-4 py-2.5">ID</th>
                      <th className="px-4 py-2.5">Pool</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Difficulty</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Prompt Preview</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {filteredQuestionItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-krmu-navy whitespace-nowrap dark:text-krmu-gold">
                          {item.id}
                        </td>
                        <td className="px-4 py-2.5 text-[11px] text-slate-600 whitespace-nowrap dark:text-slate-300">
                          {item.pool}
                        </td>
                        <td className="px-4 py-2.5 text-[11px] font-medium text-slate-800 whitespace-nowrap dark:text-slate-200">
                          {item.category}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {item.difficulty}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                            {item.status}
                          </span>
                        </td>
                        <td className="max-w-xs truncate px-4 py-2.5 text-[11px] text-slate-600 dark:text-slate-300" title={item.previewText}>
                          {item.previewText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Analytics Summary + Top 5 Topics */}
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-6 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* 3 KPI Metrics */}
            <div className="grid grid-cols-3 gap-3 lg:col-span-7">
              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total Chats
                </p>
                <p className="mt-1 font-display text-xl font-bold text-krmu-navy tabular-nums dark:text-white">
                  {totalChats}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Escalations
                </p>
                <p className="mt-1 font-display text-xl font-bold text-krmu-navy tabular-nums dark:text-white">
                  {escalations.length}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Thumbs Up / Down
                </p>
                <p className="mt-1 font-display text-lg sm:text-xl font-bold text-krmu-navy tabular-nums dark:text-white">
                  {positivePercent !== null ? `${positivePercent}%` : '—'}
                </p>
                <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {thumbsUpCount} up / {thumbsDownCount} down
                </p>
              </div>
            </div>

            {/* Top 5 Topics */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="mb-2 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                Top 5 Topics
              </p>
              {topTopics.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Topics will appear as students ask questions.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {topTopics.map((item) => (
                    <div key={item.topic} className="space-y-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {item.topic}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-krmu-gold"
                          style={{ width: `${Math.round((item.count / maxTopicCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Knowledge health & Knowledge gaps */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Knowledge health */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2.5 flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <Database className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                  <span>Knowledge health</span>
                </p>
                <span className="font-mono text-[11px] font-semibold text-krmu-navy tabular-nums dark:text-white">
                  {knowledgeHealth.totalEntries} entries
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-2 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                  <p className="text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                    Official
                  </p>
                  <p className="font-display text-base font-bold text-emerald-900 tabular-nums dark:text-emerald-200">
                    {knowledgeHealth.byStatus.official}
                  </p>
                </div>

                <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-2 dark:border-amber-800/50 dark:bg-amber-950/30">
                  <p className="text-[10px] font-medium text-amber-800 dark:text-amber-300">
                    Reported
                  </p>
                  <p className="font-display text-base font-bold text-amber-900 tabular-nums dark:text-amber-200">
                    {knowledgeHealth.byStatus.reported}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    Unavailable
                  </p>
                  <p className="font-display text-base font-bold text-slate-800 tabular-nums dark:text-slate-100">
                    {knowledgeHealth.byStatus.unavailable}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                <span className="text-slate-600 dark:text-slate-300">
                  Past reviewBy:{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {knowledgeHealth.pastReviewByCount}
                  </strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Without source URL:{' '}
                  <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {knowledgeHealth.withoutSourceCount}
                  </strong>
                </span>
              </div>

              {pdfHealth && (
                <div className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-300">
                      Official PDFs:{' '}
                      <strong className="font-mono tabular-nums text-slate-900 dark:text-white">
                        {pdfHealth.indexedCount}/{pdfHealth.totalDocuments} indexed
                      </strong>{' '}
                      <span className="text-slate-400 dark:text-slate-500">
                        ({pdfHealth.totalChunks} chunks)
                      </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pdfHealth.olderYearCount > 0 && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          {pdfHealth.olderYearCount} older year
                        </span>
                      )}
                      {pdfHealth.unreadableCount > 0 && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                          {pdfHealth.unreadableCount} unreadable
                        </span>
                      )}
                    </div>
                  </div>

                  {pdfHealth.documents.some(
                    (doc) => doc.status === 'unreadable' || doc.status === 'missing',
                  ) && (
                    <ul className="max-h-20 space-y-1 overflow-y-auto pr-1 chat-scroll">
                      {pdfHealth.documents
                        .filter((doc) => doc.status === 'unreadable' || doc.status === 'missing')
                        .map((doc) => (
                          <li
                            key={doc.file}
                            className="flex items-center justify-between gap-2 rounded bg-rose-50/70 px-2 py-1 text-[11px] text-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
                            title={doc.unreadableReason || doc.file}
                          >
                            <span className="truncate font-medium">{doc.file}</span>
                            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-rose-800 dark:bg-rose-900/60 dark:text-rose-200">
                              {doc.status === 'unreadable' ? 'unreadable' : 'missing'}
                            </span>
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Knowledge gaps (top 10 unanswered questions) */}
            <div className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <HelpCircle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Knowledge gaps (Top 10 unanswered)</span>
                </p>
              </div>
              {topKnowledgeGaps.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No unanswered questions recorded yet.
                </p>
              ) : (
                <ol className="max-h-32 space-y-1 overflow-y-auto pr-1 text-xs chat-scroll">
                  {topKnowledgeGaps.map((gap, index) => (
                    <li
                      key={`${gap.query}-${index}`}
                      className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1 odd:bg-slate-50/80 dark:odd:bg-slate-800/40"
                    >
                      <span className="truncate text-slate-700 dark:text-slate-200" title={gap.query}>
                        <span className="mr-1.5 font-mono text-[10px] text-slate-400 tabular-nums">
                          {index + 1}.
                        </span>
                        {gap.query}
                      </span>
                      <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 tabular-nums dark:bg-amber-950/50 dark:text-amber-300">
                        {gap.count}×
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          {/* Firestore Privacy-Safe Platform Analytics */}
          {analyticsCounts && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <BarChart3 className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                  <span>Platform Analytics (Firestore · No PII)</span>
                </p>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {analyticsCounts.totalEvents} total events
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {[
                  { label: 'Modules opened', value: analyticsCounts.moduleOpened },
                  { label: 'Assess. started', value: analyticsCounts.assessmentStarted },
                  { label: 'Assess. done', value: analyticsCounts.assessmentCompleted },
                  { label: 'Escalations', value: analyticsCounts.escalationCreated },
                  { label: 'Thumbs up', value: analyticsCounts.thumbsUp },
                  { label: 'Thumbs down', value: analyticsCounts.thumbsDown },
                  { label: 'Unanswered', value: analyticsCounts.answerNotAvailable },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {stat.label}
                    </p>
                    <p className="font-display text-sm font-bold text-krmu-navy tabular-nums dark:text-white">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {dailyStats.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <BarChart3 className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                  <span>Daily Stats (Firestore stats_daily · Zero PII)</span>
                </p>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Last {dailyStats.length} day(s)
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="py-1.5 pr-3 font-semibold">Date</th>
                      <th className="py-1.5 px-2 font-semibold">Chats</th>
                      <th className="py-1.5 px-2 font-semibold">Messages</th>
                      <th className="py-1.5 px-2 font-semibold">Escalations</th>
                      <th className="py-1.5 px-2 font-semibold">Eligibility</th>
                      <th className="py-1.5 px-2 font-semibold">Assessments</th>
                      <th className="py-1.5 pl-2 font-semibold">Community Posts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {dailyStats.slice(0, 7).map((day) => (
                      <tr key={day.date} className="tabular-nums">
                        <td className="py-1.5 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {day.date}
                        </td>
                        <td className="py-1.5 px-2">{day.totals.chat_started ?? 0}</td>
                        <td className="py-1.5 px-2">{day.totals.message_sent ?? 0}</td>
                        <td className="py-1.5 px-2">{day.totals.escalation_created ?? 0}</td>
                        <td className="py-1.5 px-2">{day.totals.eligibility_check_run ?? 0}</td>
                        <td className="py-1.5 px-2">{day.totals.assessment_completed ?? 0}</td>
                        <td className="py-1.5 pl-2">{day.totals.community_posts ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Assessment insights (Consented summaries only) */}
          {assessmentInsights && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <Compass className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                  <span>Assessment insights (Quick &amp; Detailed · Privacy-safe)</span>
                </p>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Counters contain zero PII · Shared summaries reflect consented reports only
                </span>
              </div>

              {/* Overall counters + Quick -> Detailed continuation rate */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/50">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Consented reports
                  </p>
                  <p className="font-display text-lg font-bold text-krmu-navy tabular-nums dark:text-white">
                    {assessmentInsights.consentedCount}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-800/50">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    Overall completion rate
                  </p>
                  <p className="font-display text-lg font-bold text-krmu-navy tabular-nums dark:text-white">
                    {assessmentInsights.completionRatePercent !== null
                      ? `${assessmentInsights.completionRatePercent}%`
                      : '—'}
                  </p>
                  <p className="font-mono text-[10px] text-slate-500 tabular-nums dark:text-slate-400">
                    {assessmentInsights.completedCount}/{assessmentInsights.startedCount} started
                  </p>
                </div>

                <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 px-2.5 py-2 dark:border-amber-800/50 dark:bg-amber-950/30">
                  <p className="text-[10px] font-medium text-amber-900 dark:text-amber-200">
                    Quick → Detailed continuation
                  </p>
                  <p className="font-display text-lg font-bold text-krmu-navy tabular-nums dark:text-amber-100">
                    {assessmentInsights.quickToDetailedSharePercent !== null
                      ? `${assessmentInsights.quickToDetailedSharePercent}%`
                      : '—'}
                  </p>
                  <p className="font-mono text-[10px] text-amber-800/90 tabular-nums dark:text-amber-300">
                    {assessmentInsights.quickToDetailedUpgradeCount} continued from Quick
                  </p>
                </div>
              </div>

              {/* Quick vs Detailed side-by-side funnel & timing */}
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {(
                  [
                    {
                      key: 'quick' as const,
                      title: 'Quick Assessment (Indicative)',
                      subtitle: '15 questions · ~5 min',
                      metrics: assessmentInsights.byType.quick,
                    },
                    {
                      key: 'detailed' as const,
                      title: 'Detailed Assessment (Full Report)',
                      subtitle: '51 questions · ~20–25 min',
                      metrics: assessmentInsights.byType.detailed,
                    },
                  ] as const
                ).map(({ key, title, subtitle, metrics }) => {
                  const avgSec = metrics.avgDurationSeconds;
                  const formattedAvgTime =
                    avgSec === null
                      ? '—'
                      : avgSec >= 60
                        ? `${Math.floor(avgSec / 60)}m ${avgSec % 60}s`
                        : `${avgSec}s`;
                  return (
                    <div
                      key={key}
                      className="rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-[11px] font-semibold text-krmu-navy dark:text-white">
                          {title}
                        </p>
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                          {subtitle}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        <div className="rounded bg-white px-2 py-1.5 dark:bg-slate-900">
                          <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
                            Starts
                          </p>
                          <p className="font-mono text-xs font-bold text-slate-800 tabular-nums dark:text-white">
                            {metrics.startedCount}
                          </p>
                        </div>
                        <div className="rounded bg-white px-2 py-1.5 dark:bg-slate-900">
                          <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
                            Completions
                          </p>
                          <p className="font-mono text-xs font-bold text-slate-800 tabular-nums dark:text-white">
                            {metrics.completedCount}
                          </p>
                        </div>
                        <div className="rounded bg-white px-2 py-1.5 dark:bg-slate-900">
                          <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
                            Completion
                          </p>
                          <p className="font-mono text-xs font-bold text-slate-800 tabular-nums dark:text-white">
                            {metrics.completionRatePercent !== null
                              ? `${metrics.completionRatePercent}%`
                              : '—'}
                          </p>
                        </div>
                        <div className="rounded bg-white px-2 py-1.5 dark:bg-slate-900">
                          <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400">
                            Avg. time
                          </p>
                          <p className="font-mono text-xs font-bold text-slate-800 tabular-nums dark:text-white">
                            {formattedAvgTime}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded border border-slate-200/70 bg-white p-2 dark:border-slate-700/70 dark:bg-slate-900">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Drop-off by stage
                          </p>
                          {metrics.dropOffByStage.length === 0 ? (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              No drop-offs recorded yet.
                            </p>
                          ) : (
                            <ul className="space-y-0.5 text-[10px]">
                              {metrics.dropOffByStage.map((d) => (
                                <li
                                  key={d.stage}
                                  className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200"
                                >
                                  <span className="truncate capitalize">
                                    {d.stage.replace(/_/g, ' ')}
                                  </span>
                                  <span className="font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                                    {d.count}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="rounded border border-slate-200/70 bg-white p-2 dark:border-slate-700/70 dark:bg-slate-900">
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Top recommended
                          </p>
                          {metrics.mostRecommendedProgrammes.length === 0 ? (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              No recommendations recorded yet.
                            </p>
                          ) : (
                            <div className="space-y-1">
                              {metrics.mostRecommendedProgrammes.slice(0, 4).map((prog) => {
                                const maxCount =
                                  metrics.mostRecommendedProgrammes[0]?.count || 1;
                                return (
                                  <div key={prog.programmeId} className="space-y-0.5">
                                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                                      <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                                        {prog.programmeName}
                                      </span>
                                      <span className="shrink-0 font-mono text-slate-500 tabular-nums dark:text-slate-400">
                                        {prog.count}
                                      </span>
                                    </div>
                                    <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                                      <div
                                        className="h-full rounded-full bg-krmu-navy dark:bg-krmu-gold"
                                        style={{
                                          width: `${Math.round((prog.count / maxCount) * 100)}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Recent consented summaries */}
              <div className="mt-3 rounded-lg border border-slate-200/80 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Recent consented summaries (Admissions sharing opted in)
                </p>
                {assessmentInsights.recentConsentedSummaries.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    No shared assessment summaries yet.
                  </p>
                ) : (
                  <ul className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2 chat-scroll">
                    {assessmentInsights.recentConsentedSummaries.map((item) => (
                      <li
                        key={item.id}
                        className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {item.firstName} ({item.level})
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                                item.assessmentType === 'quick'
                                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                                  : 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                              }`}
                            >
                              {item.statusLabel}
                            </span>
                            {item.hasQuickAlso && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                Quick in history
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            {item.interestTrack}
                          </span>
                        </div>
                        {item.topProgrammeNames.length > 0 && (
                          <p className="mt-0.5 truncate text-[10px] text-slate-600 dark:text-slate-300">
                            Top: {item.topProgrammeNames.join(', ')}
                          </p>
                        )}
                        {(item.scholarshipNeed || item.hostelNeed) && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.scholarshipNeed && (
                              <span className="rounded bg-amber-50 px-1 py-0.5 text-[9px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                Scholarship info
                              </span>
                            )}
                            {item.hostelNeed && (
                              <span className="rounded bg-sky-50 px-1 py-0.5 text-[9px] font-semibold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                                Hostel info
                              </span>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Admin-only User Roles Manager */}
          {currentUserRole === 'admin' && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 uppercase tracking-wide dark:text-slate-300">
                  <Users className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" />
                  <span>Admin · Firestore User Roles ({adminUsers.length})</span>
                </p>
                {adminUsersError && (
                  <span className="text-[11px] text-rose-600 dark:text-rose-400">
                    {adminUsersError}
                  </span>
                )}
              </div>
              {adminUsers.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No signed-in users recorded yet.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto chat-scroll divide-y divide-slate-100 dark:divide-slate-800">
                  {adminUsers.map((u) => (
                    <div
                      key={u.uid}
                      className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {u.displayName}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {u.email}
                        </span>
                      </div>
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role}
                        disabled={updatingRoleUid === u.uid}
                        onChange={(e) =>
                          void handleAdminRoleChange(u.uid, e.target.value as PlatformRole)
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {PLATFORM_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Staff Student Roster CSV Upload */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-krmu-navy dark:text-krmu-gold" />
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Student Roster Upload (CSV: roll or admission number, name, programme, batch) ·{' '}
                  <span className="font-mono text-krmu-navy dark:text-krmu-gold">
                    {rosterLoading ? 'Loading...' : `${rosterEntries.length} records`}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSampleRosterCsv}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-krmu-navy/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <FileSpreadsheet className="h-3 w-3" />
                  <span>Sample CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSeedDemoStudents()}
                  disabled={rosterUploading}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  <span>Seed DEMO-001..003</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRosterOpen((prev) => !prev)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
                >
                  {rosterOpen ? 'Hide Roster Manager' : 'Upload / View Roster'}
                </button>
              </div>
            </div>

            {rosterStatus && (
              <p
                role="status"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{rosterStatus}</span>
              </p>
            )}

            {rosterOpen && (
              <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-krmu-navy/40 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-navy dark:border-slate-600 dark:bg-slate-800 dark:text-krmu-gold">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Select Student Roster CSV</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleRosterFileSelected(file);
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {csvRows.length > 0 && (
                    <button
                      type="button"
                      disabled={rosterUploading}
                      onClick={() => void handleUploadRosterCsv()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {rosterUploading
                          ? 'Uploading...'
                          : `Upload ${csvRows.length} Valid Row(s)`}
                      </span>
                    </button>
                  )}
                </div>

                {csvErrors.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
                    {csvErrors.slice(0, 5).map((err, i) => (
                      <p key={i}>{err}</p>
                    ))}
                  </div>
                )}

                {csvRows.length > 0 && (
                  <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-[11px] chat-scroll dark:border-slate-700 dark:bg-slate-800/50">
                    <p className="mb-1 font-semibold text-slate-700 dark:text-slate-200">
                      CSV Preview ({csvRows.length} rows ready):
                    </p>
                    {csvRows.slice(0, 10).map((r) => (
                      <div key={r.rollNumber} className="flex flex-wrap gap-2 py-0.5">
                        <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                          {r.rollNumber}
                        </span>
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {r.name}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {r.programme} · {r.batch}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {rosterEntries.length > 0 && (
                  <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] chat-scroll dark:divide-slate-800 dark:border-slate-700">
                    {rosterEntries.map((item) => (
                      <div
                        key={item.rollNumber}
                        className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                      >
                        <div>
                          <span className="font-mono font-bold text-krmu-navy dark:text-krmu-gold">
                            {item.rollNumber}
                          </span>
                          <span className="ml-2 font-medium text-slate-800 dark:text-slate-100">
                            {item.name}
                          </span>
                          <span className="ml-2 text-slate-500 dark:text-slate-400">
                            {item.programme} ({item.batch})
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {item.isDemo
                            ? 'Demo account'
                            : item.linkedUid
                              ? `Linked (${item.linkedEmail || 'verified'})`
                              : 'Unclaimed'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, programme, or query..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['All', ...STATUS_OPTIONS] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab
                    ? 'bg-white text-krmu-navy shadow-2xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Google Sheet full record note */}
        <div className="border-b border-slate-200/80 bg-slate-50/80 px-4 py-2 text-xs text-slate-600 sm:px-6 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
          The full record of all requests is in the KRMU Escalations Google Sheet.
        </div>

        {/* Table Content */}
        <div className="flex-1 overflow-auto chat-scroll">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <p className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                {escalations.length === 0
                  ? 'No escalation requests yet'
                  : 'No matching escalations found'}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                {escalations.length === 0
                  ? 'When a student asks to speak with a human or submits an unconfirmed query via the escalation form, their request will appear here.'
                  : 'Try clearing your search term or switching the status filter.'}
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Query</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3 text-right">Status</th>
                  <th className="px-3 py-3 text-right">
                    <span className="sr-only">Delete</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.programme}
                        {item.email ? ` · ${item.email}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-slate-700 tabular-nums whitespace-nowrap dark:text-slate-300">
                      {item.phone}
                    </td>
                    <td className="max-w-xs px-4 py-3 align-top text-slate-700 dark:text-slate-300">
                      {(item.category || item.situation) && (
                        <div className="mb-1 flex flex-wrap items-center gap-1">
                          {item.category && (
                            <span className="rounded bg-krmu-gold-soft px-1.5 py-0.5 text-[10px] font-semibold text-krmu-navy dark:bg-amber-500/20 dark:text-amber-300">
                              {item.category}
                            </span>
                          )}
                          {item.situation && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {item.situation}
                            </span>
                          )}
                        </div>
                      )}
                      <p className="line-clamp-3 leading-relaxed">{item.query}</p>
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap dark:text-slate-400">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <select
                        aria-label={`Status for ${item.name}`}
                        value={item.status}
                        onChange={(e) =>
                          onUpdateStatus(item.id, e.target.value as EscalationStatus)
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium focus:outline-none ${
                          item.status === 'Resolved'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : item.status === 'Contacted'
                              ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                              : 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteEscalation(item.id)}
                        aria-label={`Delete request from ${item.name}`}
                        title="Delete request"
                        className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
          </>
        )}
      </div>

      {/* Confirmation dialog for Clear all requests */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="clear-escalations-title"
          aria-describedby="clear-escalations-desc"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertTriangle className="h-4 w-4" />
              </span>
              <div>
                <h3
                  id="clear-escalations-title"
                  className="font-display text-sm font-semibold text-slate-900 dark:text-white"
                >
                  Clear all requests
                </h3>
                <p
                  id="clear-escalations-desc"
                  className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
                >
                  This will delete all escalation requests visible here from Firestore. Continue?
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  onRequestClearAllEscalations();
                }}
                className="min-h-[38px] rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
