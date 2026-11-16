import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Columns3,
  ExternalLink,
  FileText,
  HelpCircle,
  MessageSquarePlus,
  Phone,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { HELPLINE_NUMBER } from '../config/helpdeskConfig';
import {
  DOCUMENT_CHECKLIST_ITEMS,
  RESOLVER_FLOWS,
  formatStructuredSituation,
  getResolverFlowById,
  type ResolverFollowUpChoice,
  type ResolverSituationId,
} from '../data/resolverFlows';
import { trackDailyStat } from '../utils/dailyStatsClient';

export interface ResolverEscalationPayload {
  situation: string;
  category: string;
  querySeed: string;
}

interface AdmissionResolverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEscalate: (payload: ResolverEscalationPayload) => void;
  onOpenMatchmaker: () => void;
  onOpenCompare: () => void;
}

const CHECKLIST_STORAGE_KEY = 'krmu_document_checklist_v1';

function loadCheckedDocuments(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, boolean>;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

export function AdmissionResolverModal({
  isOpen,
  onClose,
  onEscalate,
  onOpenMatchmaker,
  onOpenCompare,
}: AdmissionResolverModalProps) {
  const [selectedSituationId, setSelectedSituationId] =
    useState<ResolverSituationId | null>(null);
  const [selectedFollowUp, setSelectedFollowUp] =
    useState<ResolverFollowUpChoice | null>(null);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>(() =>
    loadCheckedDocuments(),
  );
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedSituationId(null);
    setSelectedFollowUp(null);
    setChecklistOpen(false);
    setHelpfulVote(null);
  }, [isOpen]);

  const activeFlow = useMemo(
    () => (selectedSituationId ? getResolverFlowById(selectedSituationId) : undefined),
    [selectedSituationId],
  );

  const structuredSituation = useMemo(() => {
    if (!activeFlow) return '';
    return formatStructuredSituation(activeFlow, selectedFollowUp);
  }, [activeFlow, selectedFollowUp]);

  const visibleChecklistItems = useMemo(() => {
    if (!selectedFollowUp) return DOCUMENT_CHECKLIST_ITEMS;
    if (selectedFollowUp.id === 'ug') {
      return DOCUMENT_CHECKLIST_ITEMS.filter((item) => item.applicableTo !== 'pg');
    }
    return DOCUMENT_CHECKLIST_ITEMS;
  }, [selectedFollowUp]);

  const checklistTrackerLoggedRef = useRef(false);

  if (!isOpen) return null;

  const stepIndex: 1 | 2 | 3 = !activeFlow
    ? 1
    : !selectedFollowUp
      ? 2
      : 3;

  const toggleDocCheck = (docId: string) => {
    setCheckedDocs((prev) => {
      if (!checklistTrackerLoggedRef.current && Object.values(prev).every((v) => !v)) {
        checklistTrackerLoggedRef.current = true;
        trackDailyStat('checklist_tracker_created', {
          trackerType: 'resolver_checklist',
        });
      }
      const next = { ...prev, [docId]: !prev[docId] };
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const triggerEscalation = () => {
    if (!activeFlow) return;
    trackDailyStat('resolver_escalated', {
      situation: activeFlow.id,
      category: activeFlow.escalationCategory,
    });
    const situation = formatStructuredSituation(activeFlow, selectedFollowUp);
    const querySeed = `${activeFlow.escalationQueryTemplate} [Situation: ${situation}]`;
    onClose();
    onEscalate({
      situation,
      category: activeFlow.escalationCategory,
      querySeed,
    });
  };

  const handleBack = () => {
    if (stepIndex === 3) {
      setSelectedFollowUp(null);
      setChecklistOpen(false);
      setHelpfulVote(null);
    } else if (stepIndex === 2) {
      setSelectedSituationId(null);
      setSelectedFollowUp(null);
    }
  };

  const handleReset = () => {
    setSelectedSituationId(null);
    setSelectedFollowUp(null);
    setChecklistOpen(false);
    setHelpfulVote(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admission-resolver-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <HelpCircle className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="admission-resolver-title"
                className="font-display text-base font-semibold text-krmu-navy dark:text-white"
              >
                Admission Help Guide
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Answer a quick question at a time to get clear, safe next steps
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close admission help guide"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs dark:border-slate-800/80 dark:bg-slate-950/40">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            {stepIndex < 3 ? `Question ${stepIndex} of 2` : 'Recommended Next Steps'}
          </span>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((step) => (
              <span
                key={step}
                className={`h-1.5 rounded-full transition-all ${
                  step <= stepIndex
                    ? 'w-7 bg-krmu-navy dark:bg-krmu-gold'
                    : 'w-4 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5">
          {stepIndex === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  What are you stuck on with your KRMU admission?
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Tap the option that best matches your situation.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {RESOLVER_FLOWS.map((flow) => (
                  <button
                    key={flow.id}
                    type="button"
                    onClick={() => {
                      setSelectedSituationId(flow.id);
                      setSelectedFollowUp(null);
                      trackDailyStat('resolver_situation_chosen', {
                        situation: flow.id,
                      });
                    }}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-xs sm:text-sm font-medium text-slate-800 shadow-2xs transition-all hover:border-krmu-navy hover:bg-krmu-gold-soft/50 hover:text-krmu-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-krmu-gold dark:hover:bg-slate-800/80"
                  >
                    {flow.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {stepIndex === 2 && activeFlow && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-krmu-navy/15 bg-krmu-gold-soft/60 px-2.5 py-1 text-[11px] font-semibold text-krmu-navy dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                <span>Selected: {activeFlow.label}</span>
              </div>

              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  {activeFlow.clarifyingQuestion}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Choose one option to see tailored steps.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {activeFlow.clarifyingChoices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => setSelectedFollowUp(choice)}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-xs sm:text-sm font-medium text-slate-800 shadow-2xs transition-all hover:border-krmu-navy hover:bg-krmu-gold-soft/50 hover:text-krmu-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-krmu-gold dark:hover:bg-slate-800/80"
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {stepIndex === 3 && activeFlow && (
            <div className="space-y-4">
              {/* Situation Summary Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-krmu-navy/20 bg-krmu-gold-soft/70 px-2.5 py-1 text-xs font-semibold text-krmu-navy dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                  <span>{structuredSituation}</span>
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  Category: {activeFlow.escalationCategory}
                </span>
              </div>

              {/* Safety / Status Notice */}
              {activeFlow.noticeBanner && (
                <div
                  role="status"
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs leading-relaxed ${
                    activeFlow.noticeTone === 'rose'
                      ? 'border-rose-200 bg-rose-50/90 text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200'
                      : activeFlow.noticeTone === 'blue'
                        ? 'border-sky-200 bg-sky-50/80 text-sky-900 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200'
                        : 'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200'
                  }`}
                >
                  {activeFlow.noticeTone === 'rose' ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <p className="font-medium">{activeFlow.noticeBanner}</p>
                </div>
              )}

              {/* Numbered Actionable Steps */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <h3 className="mb-2.5 font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                  Actionable Steps
                </h3>
                <ol className="space-y-2.5">
                  {activeFlow.steps.map((step, index) => (
                    <li key={index} className="flex items-start gap-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-800 dark:text-slate-100">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-krmu-navy font-mono text-[11px] font-semibold text-white dark:bg-krmu-gold dark:text-slate-950">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Typical Documents List & Interactive Document Checklist */}
              {activeFlow.typicalDocuments && activeFlow.typicalDocuments.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 font-display text-xs font-semibold text-krmu-navy uppercase tracking-wide dark:text-amber-300">
                      <FileText className="h-3.5 w-3.5" />
                      <span>Typical Documents Required</span>
                    </h4>
                    {activeFlow.offerDocumentChecklist && (
                      <button
                        type="button"
                        onClick={() => setChecklistOpen((prev) => !prev)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-krmu-navy px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>
                          {checklistOpen ? 'Hide Document Checklist' : 'Open Document Checklist'}
                        </span>
                      </button>
                    )}
                  </div>

                  {!checklistOpen ? (
                    <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {activeFlow.typicalDocuments.map((doc) => (
                        <li
                          key={doc}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Interactive Document Checklist (saved locally in your browser):
                      </p>
                      <div className="space-y-1.5">
                        {visibleChecklistItems.map((item) => {
                          const checked = Boolean(checkedDocs[item.id]);
                          return (
                            <label
                              key={item.id}
                              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs transition-colors hover:border-krmu-gold dark:border-slate-700/80 dark:bg-slate-800/60"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDocCheck(item.id)}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-krmu-navy dark:border-slate-600 dark:accent-krmu-gold"
                              />
                              <div className="min-w-0">
                                <span
                                  className={`font-medium ${
                                    checked
                                      ? 'line-through text-slate-400 dark:text-slate-500'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {item.label}
                                </span>
                                {item.note && (
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.note}
                                  </p>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activeFlow.confirmWithAdmissionsNote && (
                    <p className="mt-2.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      {activeFlow.confirmWithAdmissionsNote}
                    </p>
                  )}
                </div>
              )}

              {/* Compare View & Matchmaker CTAs (Programme confusion flow) */}
              {activeFlow.offerCompareAndMatchmaker && (
                <div className="rounded-xl border border-krmu-navy/20 bg-krmu-gold-soft/45 p-3.5 dark:border-amber-500/30 dark:bg-amber-950/20">
                  <p className="mb-2.5 text-xs font-semibold text-krmu-navy dark:text-amber-200">
                    Explore interactive programme tools:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCompare();
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                    >
                      <Columns3 className="h-3.5 w-3.5" />
                      <span>Open Compare view</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenMatchmaker();
                      }}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/60 dark:border-amber-500/35 dark:bg-slate-800 dark:text-amber-200"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Open Matchmaker</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Direct Escalation & Helpline Actions */}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={triggerEscalation}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  <MessageSquarePlus className="h-4 w-4 shrink-0" />
                  <span>{activeFlow.escalationButtonLabel}</span>
                </button>

                <a
                  href={`tel:${HELPLINE_NUMBER.replace(/\s+/g, '')}`}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>Helpline:</span>
                  <span className="font-mono tabular-nums">{HELPLINE_NUMBER}</span>
                </a>
              </div>

              {/* Official Source Label & Last Verified */}
              {activeFlow.sourceLabel && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>Source:</span>
                    {activeFlow.sourceUrl ? (
                      <a
                        href={activeFlow.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-krmu-navy underline decoration-krmu-gold/70 underline-offset-2 hover:text-krmu-navy-light dark:text-amber-300"
                      >
                        <span>{activeFlow.sourceLabel}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {activeFlow.sourceLabel}
                      </span>
                    )}
                  </div>
                  {activeFlow.lastVerified && (
                    <span className="font-mono tabular-nums">
                      Last verified: {activeFlow.lastVerified}
                    </span>
                  )}
                </div>
              )}

              {/* End of Resolution: "Did this help?" */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                {helpfulVote === 'yes' ? (
                  <div className="flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Check className="h-4 w-4 shrink-0" />
                      Glad that helped! You can close this guide or ask Kavya anytime.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Did this help?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHelpfulVote('yes');
                          trackDailyStat('resolver_resolved', {
                            situation: activeFlow.id,
                          });
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        <span>Yes</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHelpfulVote('no');
                          triggerEscalation();
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        <span>No</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          {stepIndex > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Guided KRMU Admission Resolver
            </span>
          )}

          <div className="flex items-center gap-2">
            {stepIndex > 1 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Start over</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
