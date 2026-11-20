import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Calculator,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardList,
  Columns3,
  Compass,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  KeyRound,
  Laptop,
  MailCheck,
  MessageSquarePlus,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  Volume2,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  HELPLINE_NUMBER,
  SOURCE_LAST_VERIFIED,
  SOURCE_MAP,
} from '../config/helpdeskConfig';
import { ELIGIBILITY_SUBJECT_OPTIONS } from '../data/eligibilityRules';
import type { TranslatedTopic, UiCopy } from '../i18n/translations';
import type {
  ChatMessage,
  CounsellorStepKey,
  EscalationRecord,
  FeedbackVote,
  JourneyMode,
} from '../types/chat';
import { MarkdownContent } from '../utils/markdown';
import { extractFeeCardsFromReply } from '../utils/programmeCatalog';
import { splitLongAnswer } from '../utils/splitLongAnswer';
import { EscalationCard } from './EscalationCard';
import { KavyaAvatar } from './KrmuLogo';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { RichFeeCards } from './RichFeeCard';

interface MessageBubbleProps {
  message: ChatMessage;
  userPrompt?: string;
  isLatest: boolean;
  isBusy: boolean;
  speechSynthesisSupported: boolean;
  isSpeakingThis: boolean;
  currentJourneyMode: JourneyMode;
  uiCopy: UiCopy;
  onFeedback: (messageId: string, vote: FeedbackVote) => void;
  onRetry: (prompt: string) => void;
  onQuickReply: (text: string) => void;
  onToggleSpeak: (messageId: string, text: string) => void;
  onEscalationSuccess: (messageId: string, record: EscalationRecord) => void;
  onOpenEligibilityChecker?: (
    tab?: 'checker' | 'compare',
    preselectIds?: string[],
  ) => void;
  onRequestCallbackFromCounsellor?: (querySeed: string) => void;
  onOpenAdmissionResolver?: () => void;
  onOpenChecklistTracker?: () => void;
  onOpenDocumentCheck?: () => void;
  onOpenNewStudentOnboarding?: () => void;
  onOpenUniversitySetup?: () => void;
  onOpenAcademicLife?: () => void;
  onOpenSgpaCalculator?: () => void;
  onOpenTimetableExplainer?: () => void;
  onOpenTerminologyTranslator?: () => void;
  onOpenFirstDayGuide?: () => void;
  onOpenCampusGuide?: () => void;
  showResendRollNumberChip?: boolean;
  isPortalUnlocked?: boolean;
  onVerifyRollNumberFromCard?: (code: string) => Promise<void>;
  onOpenUnlockModalFromCard?: () => void;
  onResendRollNumberFromCard?: () => Promise<void>;
  resendCardBusy?: boolean;
  resendCardCooldownSeconds?: number;
  resendCardStatusNote?: string | null;
}

function pickRelatedTopics(
  topics: TranslatedTopic[],
  contextText: string,
  count = 3,
): TranslatedTopic[] {
  const lower = contextText.toLowerCase();
  const keywordMap: Record<string, string[]> = {
    admissions: ['apply', 'admission', 'date', 'deadline', 'kree', 'seat', 'document', 'प्रवेश'],
    courses: ['course', 'programme', 'b.tech', 'bba', 'bca', 'mba', 'law', 'branch', 'कोर्स'],
    fees: ['fee', 'cost', 'refund', 'instalment', 'loan', 'tuition', 'hostel fee', 'फीस', 'शुल्क'],
    eligibility: ['eligible', 'eligibility', 'marks', 'percent', 'stream', 'cut-off', 'पात्रता'],
    scholarships: ['scholarship', 'waiver', 'merit', 'discount', 'shero', 'छात्रवृत्ति'],
    hostel: ['hostel', 'room', 'mess', 'food', 'accommodation', 'हॉस्टल'],
    placements: ['placement', 'job', 'package', 'company', 'internship', 'प्लेसमेंट'],
    contact: ['contact', 'address', 'phone', 'visit', 'campus', 'transport', 'bus', 'संपर्क'],
  };

  const scored = topics.map((topic) => {
    const keys = keywordMap[topic.id] || [];
    let score = 0;
    for (const k of keys) {
      if (lower.includes(k)) score += 1;
    }
    return { topic, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((item) => item.topic);
}

export function MessageBubble({
  message,
  userPrompt = '',
  isLatest,
  isBusy,
  speechSynthesisSupported,
  isSpeakingThis,
  currentJourneyMode,
  uiCopy,
  onFeedback,
  onRetry,
  onQuickReply,
  onToggleSpeak,
  onEscalationSuccess,
  onOpenEligibilityChecker,
  onRequestCallbackFromCounsellor,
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
  showResendRollNumberChip = false,
  isPortalUnlocked = false,
  onVerifyRollNumberFromCard,
  onOpenUnlockModalFromCard,
  onResendRollNumberFromCard,
  resendCardBusy = false,
  resendCardCooldownSeconds = 0,
  resendCardStatusNote = null,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [sourcesExpanded, setSourcesExpanded] = useState(false);
  const [browseTopicsOpen, setBrowseTopicsOpen] = useState(false);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);
  const [showEscalationForm, setShowEscalationForm] = useState(false);
  const [pickedSubjects, setPickedSubjects] = useState<string[]>([]);
  const [selectedCounsellorOption, setSelectedCounsellorOption] = useState<string>('');
  const [cardRollInput, setCardRollInput] = useState('');
  const [cardVerifyBusy, setCardVerifyBusy] = useState(false);
  const [cardVerifyError, setCardVerifyError] = useState<string | null>(null);
  const [cardVerifySuccess, setCardVerifySuccess] = useState(false);

  const browseTopicsRef = useRef<HTMLDivElement | null>(null);
  const moreOptionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedCounsellorOption('');
    setBrowseTopicsOpen(false);
    setMoreOptionsOpen(false);
  }, [message.id, message.counsellorStep]);

  useEffect(() => {
    if (!browseTopicsOpen && !moreOptionsOpen) return;
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (browseTopicsOpen && browseTopicsRef.current && !browseTopicsRef.current.contains(target)) {
        setBrowseTopicsOpen(false);
      }
      if (moreOptionsOpen && moreOptionsRef.current && !moreOptionsRef.current.contains(target)) {
        setMoreOptionsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBrowseTopicsOpen(false);
        setMoreOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [browseTopicsOpen, moreOptionsOpen]);

  const isUser = message.role === 'user';
  const showTypingDots = !isUser && message.isStreaming && !message.displayText;

  const feeCards = useMemo(() => {
    if (isUser || message.isWelcome || message.isStreaming || message.isError || !message.displayText) {
      return [];
    }
    return extractFeeCardsFromReply(
      message.displayText,
      userPrompt || message.escalationQuerySeed || '',
    );
  }, [
    isUser,
    message.displayText,
    message.escalationQuerySeed,
    message.isError,
    message.isStreaming,
    message.isWelcome,
    userPrompt,
  ]);

  const longAnswer = useMemo(() => {
    if (isUser || message.isWelcome || message.isStreaming || message.isError || !message.displayText) {
      return { isLong: false, summary: message.displayText, details: '' };
    }
    return splitLongAnswer(message.displayText);
  }, [isUser, message.displayText, message.isError, message.isStreaming, message.isWelcome]);

  const relatedTopics = useMemo(() => {
    if (!message.needsEscalation) return [];
    const context = `${userPrompt} ${message.escalationQuerySeed || ''} ${message.displayText}`;
    return pickRelatedTopics(uiCopy.topics, context, 3);
  }, [
    message.displayText,
    message.escalationQuerySeed,
    message.needsEscalation,
    uiCopy.topics,
    userPrompt,
  ]);

  const handleCopy = async () => {
    if (!message.displayText) return;
    try {
      await navigator.clipboard.writeText(message.displayText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="flex justify-end"
      >
        <div className="max-w-[88%] sm:max-w-[720px]">
          <div className="rounded-2xl rounded-br-sm bg-krmu-navy px-4 py-4 sm:px-5 sm:py-5 text-white shadow-2xs dark:bg-krmu-navy-light">
            <MarkdownContent content={message.displayText} isUser />
          </div>
          <div className="mt-1.5 flex justify-end pr-1">
            <span className="font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
              {message.timestamp}
            </span>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start gap-3 sm:gap-3.5"
    >
      <div className="mt-0.5 shrink-0">
        <KavyaAvatar size="sm" />
      </div>

      <div className="min-w-0 flex-1 max-w-[calc(100%-2.75rem)] sm:max-w-[720px]">
        <div className="mb-1.5 flex items-center gap-2 pl-0.5">
          <span className="font-display text-xs font-semibold text-krmu-navy dark:text-slate-100">
            Kavya
          </span>
          <span className="rounded bg-krmu-navy/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-krmu-navy dark:bg-amber-400/15 dark:text-amber-300">
            AI
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
            {message.timestamp}
          </span>
        </div>

        <div className="rounded-2xl rounded-tl-sm border border-slate-200/75 bg-white px-4 py-4 sm:px-5 sm:py-5 shadow-2xs dark:border-slate-800/80 dark:bg-slate-900">
          {showTypingDots ? (
            <div className="flex items-center gap-1.5 py-1.5" aria-label="Kavya is typing">
              <span className="h-2 w-2 rounded-full bg-krmu-gold animate-bounce [animation-delay:-0.24s]" />
              <span className="h-2 w-2 rounded-full bg-krmu-gold animate-bounce [animation-delay:-0.12s]" />
              <span className="h-2 w-2 rounded-full bg-krmu-gold animate-bounce" />
            </div>
          ) : message.isError ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 text-base leading-[1.7] text-rose-700 dark:text-rose-300">
                <AlertCircle className="mt-1.5 h-4 w-4 shrink-0" />
                <p>{message.displayText}</p>
              </div>
              {message.retryPrompt && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onRetry(message.retryPrompt!)}
                  className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {uiCopy.retry}
                </button>
              )}
            </div>
          ) : (
            <>
              {longAnswer.isLong ? (
                <div>
                  <MarkdownContent content={longAnswer.summary} />

                  {detailsExpanded && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <MarkdownContent content={longAnswer.details} />
                      {feeCards.length > 0 && <RichFeeCards cards={feeCards} uiCopy={uiCopy} />}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setDetailsExpanded((prev) => !prev)}
                    aria-expanded={detailsExpanded}
                    className="mt-2.5 inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:border-krmu-gold"
                  >
                    {detailsExpanded ? (
                      <>
                        <ChevronUp className="h-3.5 w-3.5" />
                        <span>{uiCopy.hideDetails}</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3.5 w-3.5" />
                        <span>{uiCopy.showDetails}</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <>
                  <MarkdownContent content={message.displayText} />
                  {feeCards.length > 0 && <RichFeeCards cards={feeCards} uiCopy={uiCopy} />}
                </>
              )}

              {/* Compact single-line source credibility bar (expands on click) */}
              {!message.isWelcome &&
                !message.isStreaming &&
                !message.isError &&
                message.displayText &&
                (Boolean(message.sourceTopic) ||
                  Boolean(message.hasExpiredEntries) ||
                  !message.needsEscalation ||
                  (message.pdfCitations && message.pdfCitations.length > 0)) && (() => {
                  const topic =
                    message.sourceTopic ?? (!message.needsEscalation ? 'general' : undefined);
                  const sourceEntry = topic ? SOURCE_MAP[topic] : undefined;
                  const pdfCitations = message.pdfCitations ?? [];
                  const hasPdfCitations = pdfCitations.length > 0;
                  const hasOlderPdf = pdfCitations.some((cite) => cite.isOlderAcademicYear);
                  const olderPdfYears = Array.from(
                    new Set(
                      pdfCitations
                        .filter((cite) => cite.isOlderAcademicYear && cite.academicYear)
                        .map((cite) => cite.academicYear),
                    ),
                  );
                  const allCitedPdfsUnofficial =
                    hasPdfCitations && pdfCitations.every((cite) => !cite.isOfficial);
                  const isOutdated =
                    Boolean(message.hasExpiredEntries) ||
                    /may be outdated/i.test(message.displayText);
                  const lastVerified =
                    message.lastVerified || sourceEntry?.lastVerified || SOURCE_LAST_VERIFIED;
                  const isVolatileTopic =
                    topic === 'fees' ||
                    topic === 'scholarships' ||
                    topic === 'placements' ||
                    /\b(fee|fees|tuition|date|dates|deadline|schedule|scholarship|scholarships|waiver|placement|placements|package|lpa)\b/i.test(
                      `${userPrompt} ${message.displayText}`,
                    );

                  const statusLabel = sourceEntry
                    ? allCitedPdfsUnofficial && sourceEntry.status === 'official'
                      ? null
                      : sourceEntry.status === 'official'
                        ? 'Official'
                        : sourceEntry.status === 'reported'
                          ? 'Reported, confirm'
                          : 'Not available'
                    : null;

                  return (
                    <div className="mt-4 border-t border-slate-100/90 pt-2.5 dark:border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => setSourcesExpanded((prev) => !prev)}
                        aria-expanded={sourcesExpanded}
                        className="flex min-h-[44px] sm:min-h-[34px] w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-left text-xs text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          {sourceEntry?.status === 'official' && !allCitedPdfsUnofficial ? (
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : sourceEntry?.status === 'reported' || isOutdated || hasOlderPdf ? (
                            <Info className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                          )}

                          <span className="min-w-0 truncate font-medium text-slate-600 dark:text-slate-300">
                            {sourceEntry?.label || 'Document sources'}
                          </span>

                          {statusLabel && (
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                                sourceEntry?.status === 'official'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : sourceEntry?.status === 'reported'
                                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {statusLabel}
                            </span>
                          )}

                          {hasPdfCitations && (
                            <span className="shrink-0 font-mono text-[10px] text-slate-400 dark:text-slate-500">
                              · {pdfCitations.length} PDF{pdfCitations.length === 1 ? '' : 's'}
                            </span>
                          )}

                          {(hasOlderPdf || isOutdated) && (
                            <span className="shrink-0 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                              · Confirm
                            </span>
                          )}
                        </span>

                        {sourcesExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        )}
                      </button>

                      {sourcesExpanded && (
                        <div className="mt-2 space-y-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                          {sourceEntry && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                              {sourceEntry.status !== 'unavailable' && sourceEntry.url && (
                                <a
                                  href={sourceEntry.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 transition-colors hover:text-krmu-navy-light dark:text-amber-300 dark:decoration-amber-300/40 dark:hover:text-amber-200"
                                >
                                  <span>{sourceEntry.url.replace(/^https?:\/\//, '')}</span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              )}

                              {lastVerified && (
                                <span className="font-mono text-[10px] text-slate-400 tabular-nums dark:text-slate-500">
                                  Last verified: {lastVerified}
                                </span>
                              )}
                            </div>
                          )}

                          {hasPdfCitations && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {pdfCitations.map((cite) => (
                                <span
                                  key={`${cite.file}-${cite.page}`}
                                  className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                >
                                  <FileText className="h-3 w-3 shrink-0 text-krmu-navy dark:text-amber-300" />
                                  <span className="font-medium">
                                    {cite.title}, page {cite.page}
                                  </span>
                                  {cite.isOfficial && cite.officialUrl ? (
                                    <a
                                      href={cite.officialUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-0.5 font-medium text-krmu-navy underline decoration-krmu-navy/40 underline-offset-2 hover:text-krmu-navy-light dark:text-amber-300 dark:decoration-amber-300/40 dark:hover:text-amber-200"
                                    >
                                      <span>Official link</span>
                                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                      No official URL
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}

                          {hasOlderPdf && (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>
                                  Older academic year (
                                  {olderPdfYears.length > 0 ? olderPdfYears.join(', ') : 'past session'}
                                  ; current is {message.currentAcademicYear || '2026-27'}). Please confirm
                                  with admissions.
                                </span>
                              </span>
                            </div>
                          )}

                          {isOutdated && (
                            <div>
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/80 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>This may be outdated; please confirm with admissions</span>
                              </span>
                            </div>
                          )}

                          {!isOutdated && !hasOlderPdf && isVolatileTopic && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Information may change. Confirm with admissions.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {message.needsEscalation && !message.isStreaming && (
                message.escalationSubmitted ||
                message.forceShowEscalationForm ||
                showEscalationForm ? (
                  <EscalationCard
                    messageId={message.id}
                    initialQuery={message.escalationQuerySeed || ''}
                    initialProgrammeArea={message.escalationProgrammeArea}
                    initialSpecialisation={message.escalationSpecialisation}
                    initialSituation={message.escalationSituation}
                    initialCategory={message.escalationCategory}
                    submitted={message.escalationSubmitted}
                    onSubmitSuccess={onEscalationSuccess}
                    uiCopy={uiCopy}
                  />
                ) : (
                  <div className="mt-3 rounded-xl border border-krmu-gold/40 bg-krmu-gold-soft/45 p-3.5 sm:p-4 dark:border-amber-500/30 dark:bg-slate-800/70">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
                        <HelpCircle className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                          {uiCopy.notAvailable.heading}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {uiCopy.notAvailable.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={() => setShowEscalationForm(true)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                      >
                        <MessageSquarePlus className="h-4 w-4 shrink-0" />
                        <span>{uiCopy.notAvailable.askAdmissions}</span>
                      </button>

                      <a
                        href={`tel:${HELPLINE_NUMBER.replace(/\s+/g, '')}`}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:border-slate-600 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span>{uiCopy.notAvailable.callHelpline}</span>
                        <span className="font-mono tabular-nums">({HELPLINE_NUMBER})</span>
                      </a>
                    </div>

                    {relatedTopics.length > 0 && (
                      <div className="mt-3 border-t border-krmu-gold/25 pt-2.5 dark:border-slate-700">
                        <p className="mb-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {uiCopy.notAvailable.relatedTopics}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {relatedTopics.map((topic) => (
                            <button
                              key={topic.id}
                              type="button"
                              disabled={isBusy}
                              onClick={() => onQuickReply(topic.question)}
                              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-krmu-gold hover:text-krmu-navy disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-amber-400"
                            >
                              {topic.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              )}
            </>
          )}
        </div>

        {/* Message utility toolbar (hidden on welcome or while streaming or error) */}
        {!message.isWelcome && !message.isStreaming && !message.isError && message.displayText && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-0.5">
            <button
              type="button"
              onClick={() =>
                onFeedback(message.id, message.feedback === 'up' ? null : 'up')
              }
              aria-label="Helpful answer"
              aria-pressed={message.feedback === 'up'}
              title="Helpful"
              className={`inline-flex min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg px-2 text-xs transition-colors ${
                message.feedback === 'up'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                onFeedback(message.id, message.feedback === 'down' ? null : 'down')
              }
              aria-label="Not helpful"
              aria-pressed={message.feedback === 'down'}
              title="Needs improvement"
              className={`inline-flex min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg px-2 text-xs transition-colors ${
                message.feedback === 'down'
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleCopy}
              aria-label={uiCopy.copy}
              title={uiCopy.copy}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">{uiCopy.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{uiCopy.copy}</span>
                </>
              )}
            </button>

            {speechSynthesisSupported && (
              <button
                type="button"
                onClick={() => onToggleSpeak(message.id, message.displayText)}
                aria-label={isSpeakingThis ? `${uiCopy.voiceStates.speaking} — ${uiCopy.stop}` : uiCopy.listen}
                title={isSpeakingThis ? uiCopy.stop : uiCopy.listen}
                className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                  isSpeakingThis
                    ? 'border border-krmu-gold/50 bg-krmu-gold/20 text-krmu-navy dark:border-amber-500/40 dark:text-amber-200'
                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {isSpeakingThis ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 animate-pulse" />
                    <span>{uiCopy.voiceStates.speaking}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      <Square className="h-2.5 w-2.5 fill-current" />
                      {uiCopy.stop}
                    </span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{uiCopy.listen}</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Welcome starter chips (max 3) + single Browse topics dropdown */}
        {message.isWelcome && isLatest && (() => {
          const base =
            message.followUps && message.followUps.length > 0
              ? message.followUps
              : uiCopy.welcomeChips;
          const allChips =
            showResendRollNumberChip && !base.includes('Resend roll or admission number')
              ? [...base, 'Resend roll or admission number']
              : base;
          const starterChips = allChips.slice(0, 3);
          const extraChips = allChips.slice(3);
          const quickTopics =
            currentJourneyMode === 'new_student' ? uiCopy.newStudentTopics : uiCopy.topics;

          const journeyTools =
            currentJourneyMode === 'admission'
              ? [
                  onOpenChecklistTracker && {
                    id: 'checklist',
                    label: 'Admission checklist and tracker',
                    icon: ClipboardCheck,
                    onClick: onOpenChecklistTracker,
                  },
                  onOpenDocumentCheck && {
                    id: 'doc-check',
                    label: 'AI Document Check (preliminary)',
                    icon: FileCheck2,
                    onClick: onOpenDocumentCheck,
                  },
                  onOpenAdmissionResolver && {
                    id: 'resolver',
                    label: "I'm confused about my admission. Help me figure things out.",
                    icon: HelpCircle,
                    onClick: onOpenAdmissionResolver,
                  },
                ].filter((item): item is NonNullable<typeof item> => Boolean(item))
              : currentJourneyMode === 'new_student'
                ? [
                    onOpenNewStudentOnboarding && {
                      id: 'onboarding',
                      label: 'Onboarding checklist',
                      icon: ClipboardList,
                      onClick: onOpenNewStudentOnboarding,
                    },
                    onOpenUniversitySetup && {
                      id: 'setup',
                      label: 'University Setup Assistant',
                      icon: Laptop,
                      onClick: onOpenUniversitySetup,
                    },
                    onOpenAcademicLife && {
                      id: 'academic',
                      label: 'Academic life explainer',
                      icon: BookOpen,
                      onClick: onOpenAcademicLife,
                    },
                    onOpenSgpaCalculator && {
                      id: 'sgpa',
                      label: 'SGPA & CGPA calculator',
                      icon: Calculator,
                      onClick: onOpenSgpaCalculator,
                    },
                    onOpenTimetableExplainer && {
                      id: 'timetable',
                      label: 'Timetable explainer',
                      icon: CalendarClock,
                      onClick: onOpenTimetableExplainer,
                    },
                    onOpenTerminologyTranslator && {
                      id: 'terminology',
                      label: 'Terminology translator',
                      icon: Sparkles,
                      onClick: onOpenTerminologyTranslator,
                    },
                    onOpenFirstDayGuide && {
                      id: 'first-day',
                      label: 'First day at KRMU',
                      icon: Sun,
                      onClick: onOpenFirstDayGuide,
                    },
                    onOpenCampusGuide && {
                      id: 'campus',
                      label: 'Campus guide',
                      icon: Compass,
                      onClick: onOpenCampusGuide,
                    },
                  ].filter((item): item is NonNullable<typeof item> => Boolean(item))
                : [];

          return (
            <div className="relative mt-3.5 flex flex-wrap items-center gap-2.5" aria-label="Quick start questions">
              {starterChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onQuickReply(chip)}
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-krmu-navy/15 bg-white px-4 py-2 text-xs sm:text-[13px] font-medium text-krmu-navy shadow-2xs transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-50 dark:border-slate-700/80 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-krmu-gold"
                >
                  {chip}
                </button>
              ))}

              <div ref={browseTopicsRef} className="sm:relative">
                <button
                  type="button"
                  disabled={isBusy}
                  aria-haspopup="menu"
                  aria-expanded={browseTopicsOpen}
                  onClick={() => setBrowseTopicsOpen((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 py-2 text-xs sm:text-[13px] font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                >
                  <span>Browse topics</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${browseTopicsOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {browseTopicsOpen && (
                  <div
                    role="menu"
                    aria-label="Browse topics"
                    className="absolute left-0 right-0 sm:right-auto z-40 mt-2 max-h-80 sm:w-72 overflow-y-auto chat-scroll rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  >
                    {extraChips.length > 0 && (
                      <div className="mb-1 border-b border-slate-100 pb-1 dark:border-slate-800">
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          More starters
                        </p>
                        {extraChips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setBrowseTopicsOpen(false);
                              onQuickReply(chip);
                            }}
                            className="flex min-h-[44px] sm:min-h-[38px] w-full items-center rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className={journeyTools.length > 0 ? 'mb-1 border-b border-slate-100 pb-1 dark:border-slate-800' : ''}>
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {uiCopy.quickTopics}
                      </p>
                      {quickTopics.map((topic) => (
                        <button
                          key={topic.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setBrowseTopicsOpen(false);
                            onQuickReply(topic.question);
                          }}
                          className="flex min-h-[44px] sm:min-h-[38px] w-full items-center rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {topic.label}
                        </button>
                      ))}
                    </div>

                    {journeyTools.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Tools
                        </p>
                        {journeyTools.map((tool) => {
                          const Icon = tool.icon;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setBrowseTopicsOpen(false);
                                tool.onClick();
                              }}
                              className="flex min-h-[44px] sm:min-h-[38px] w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-krmu-navy hover:bg-krmu-gold-soft/50 dark:text-amber-200 dark:hover:bg-slate-800"
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span>{tool.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Interactive multi-select subjects picker during Admission Counsellor step */}
        {!message.isWelcome &&
          isLatest &&
          !message.isStreaming &&
          !message.isError &&
          message.counsellorStep === 'subjects' && (
            <div className="mt-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-2xs dark:border-slate-700 dark:bg-slate-800/90 space-y-3">
              <MultiSelectDropdown
                id={`counsellor-subjects-${message.id}`}
                label="Class 12 Subjects"
                placeholder="Select your Class 12 subjects..."
                options={ELIGIBILITY_SUBJECT_OPTIONS.map((subj) => ({
                  id: subj.id,
                  label: subj.label,
                }))}
                selectedIds={pickedSubjects}
                onChange={setPickedSubjects}
                disabled={isBusy}
              />

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  disabled={isBusy || pickedSubjects.length === 0}
                  onClick={() => {
                    const labels = ELIGIBILITY_SUBJECT_OPTIONS.filter((opt) =>
                      pickedSubjects.includes(opt.id),
                    ).map((opt) => opt.label);
                    onQuickReply(labels.join(', '));
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-45 dark:bg-krmu-gold dark:text-slate-950"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Confirm subjects</span>
                </button>

                {message.followUps && message.followUps.length > 0 && (
                  <select
                    aria-label="Quick subject preset"
                    disabled={isBusy}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) onQuickReply(e.target.value);
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-krmu-navy focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="">Or pick a quick preset...</option>
                    {message.followUps.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

        {/* Dropdown for Counsellor options (5+ options, plus budget, hostel, and goal choices) */}
        {!message.isWelcome &&
          isLatest &&
          !message.isStreaming &&
          !message.isError &&
          (() => {
            const step = message.counsellorStep as CounsellorStepKey | 'summary' | undefined;
            const followUps = message.followUps ?? [];
            const usesDropdown =
              followUps.length > 0 &&
              (step === 'class12Percent' ||
                step === 'stream' ||
                step === 'interests' ||
                step === 'budget' ||
                step === 'hostelNeeded' ||
                (step === 'preferredCourse' && followUps.length >= 5));

            if (!usesDropdown) return null;

            return (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  aria-label="Choose an option"
                  disabled={isBusy}
                  value={selectedCounsellorOption}
                  onChange={(e) => setSelectedCounsellorOption(e.target.value)}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 shadow-2xs focus:border-krmu-navy focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Choose an option...</option>
                  {followUps.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isBusy || !selectedCounsellorOption}
                  onClick={() => {
                    if (selectedCounsellorOption) {
                      onQuickReply(selectedCounsellorOption);
                    }
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-45 dark:bg-krmu-gold dark:text-slate-950"
                >
                  Continue
                </button>
              </div>
            );
          })()}

        {/* Admission Counsellor Summary Next Actions */}
        {!message.isWelcome &&
          !message.isStreaming &&
          !message.isError &&
          message.counsellorStep === 'summary' && (
            <div className="mt-3 flex flex-wrap gap-2.5" aria-label="Next actions">
              <button
                type="button"
                onClick={() =>
                  onOpenEligibilityChecker?.('checker', message.counsellorPreselectIds)
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Check eligibility</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenEligibilityChecker?.('compare', message.counsellorPreselectIds)
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-krmu-gold-soft/70 px-3.5 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:bg-krmu-gold-soft dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span>Compare</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onRequestCallbackFromCounsellor?.(
                    message.escalationQuerySeed || 'Admission counsellor callback request',
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>Request a callback</span>
              </button>
            </div>
          )}

        {/* Enrollment Follow-up Card after Course Selection & Demo Fee */}
        {!message.isStreaming && !message.isError && message.enrollmentFollowUpCard && (
          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/85 p-4 text-xs text-emerald-950 shadow-2xs dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-100 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="space-y-0.5">
                  <p className="font-display text-sm font-bold">
                    Your roll or admission number has been sent to{' '}
                    {message.enrollmentFollowUpCard.maskedEmail}. Enter it to unlock student services.
                  </p>
                  <p className="text-[11px] opacity-90">
                    Selected course: <strong>{message.enrollmentFollowUpCard.programmeName}</strong>
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200">
                Demo fee. No real payment.
              </span>
            </div>

            {isPortalUnlocked || cardVerifySuccess ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-white/80 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-700/60 dark:bg-slate-900/70 dark:text-emerald-200">
                <Unlock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Unlocked · Student services for admitted students are now available.</span>
              </div>
            ) : (
              <>
                {onVerifyRollNumberFromCard && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = cardRollInput.replace(/\D/g, '').trim();
                      if (!/^\d{6,12}$/.test(clean) || cardVerifyBusy) {
                        setCardVerifyError(
                          'Enter the numeric roll or admission number sent to your email (digits only).',
                        );
                        return;
                      }
                      setCardVerifyBusy(true);
                      setCardVerifyError(null);
                      void onVerifyRollNumberFromCard(clean)
                        .then(() => {
                          setCardVerifySuccess(true);
                          setCardRollInput('');
                        })
                        .catch((err: unknown) => {
                          setCardVerifyError(
                            err instanceof Error
                              ? err.message
                              : 'Could not verify this roll or admission number.',
                          );
                        })
                        .finally(() => setCardVerifyBusy(false));
                    }}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <label htmlFor={`card-roll-input-${message.id}`} className="sr-only">
                      Roll or admission number
                    </label>
                    <div className="relative flex min-w-[190px] flex-1 items-center">
                      <KeyRound
                        className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id={`card-roll-input-${message.id}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={12}
                        value={cardRollInput}
                        onChange={(e) => {
                          setCardRollInput(e.target.value.replace(/\D/g, ''));
                          if (cardVerifyError) setCardVerifyError(null);
                        }}
                        placeholder="Enter roll or admission number"
                        className="min-h-[42px] w-full rounded-xl border border-emerald-300 bg-white pl-8 pr-3 font-mono text-sm font-semibold text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none dark:border-emerald-700/70 dark:bg-slate-900 dark:text-white dark:focus:border-krmu-gold"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={cardVerifyBusy || cardRollInput.replace(/\D/g, '').length < 6}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                    >
                      <span>{cardVerifyBusy ? 'Verifying...' : 'Verify'}</span>
                    </button>
                  </form>
                )}

                {cardVerifyError && (
                  <p role="alert" className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                    {cardVerifyError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {onResendRollNumberFromCard && (
                    <button
                      type="button"
                      disabled={resendCardBusy || resendCardCooldownSeconds > 0}
                      onClick={() => void onResendRollNumberFromCard()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-55 dark:border-emerald-700/70 dark:bg-slate-900 dark:text-emerald-200"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${resendCardBusy ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>
                        {resendCardBusy
                          ? 'Sending...'
                          : resendCardCooldownSeconds > 0
                            ? `Resend code (${resendCardCooldownSeconds}s)`
                            : 'Resend code'}
                      </span>
                    </button>
                  )}

                  {onOpenUnlockModalFromCard && (
                    <button
                      type="button"
                      onClick={onOpenUnlockModalFromCard}
                      className="text-[11px] font-medium text-emerald-900 underline underline-offset-2 hover:text-krmu-navy dark:text-emerald-200 dark:hover:text-krmu-gold"
                    >
                      I have my roll or admission number
                    </button>
                  )}
                </div>
              </>
            )}

            <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80">
              Didn&apos;t get it? Check spam, or use Resend code.
            </p>
            {resendCardStatusNote && (
              <p className="text-[11px] font-semibold text-krmu-navy dark:text-amber-200">
                {resendCardStatusNote}
              </p>
            )}
          </div>
        )}

        {/* Contextual follow-up chips (max 3) + More options dropdown */}
        {!message.isWelcome &&
          isLatest &&
          !message.isStreaming &&
          !message.isError &&
          (() => {
            const step = message.counsellorStep as CounsellorStepKey | 'summary' | undefined;
            const followUps = message.followUps ?? [];
            const handledByCounsellorControl =
              step === 'subjects' ||
              (followUps.length > 0 &&
                (step === 'class12Percent' ||
                  step === 'stream' ||
                  step === 'interests' ||
                  step === 'budget' ||
                  step === 'hostelNeeded' ||
                  (step === 'preferredCourse' && followUps.length >= 5)));

            if (handledByCounsellorControl) return null;

            const chips =
              showResendRollNumberChip && !followUps.includes('Resend roll or admission number')
                ? [...followUps, 'Resend roll or admission number']
                : followUps;
            if (chips.length === 0) return null;

            const visibleChips = chips.slice(0, 3);
            const overflowChips = chips.slice(3);

            return (
              <div className="relative mt-3 flex flex-wrap items-center gap-2.5" aria-label="Suggested follow-ups">
                {visibleChips.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={isBusy}
                    onClick={() => onQuickReply(question)}
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs sm:text-[13px] font-medium text-slate-700 shadow-2xs transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/60 hover:text-krmu-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:text-white"
                  >
                    {question}
                  </button>
                ))}

                {overflowChips.length > 0 && (
                  <div ref={moreOptionsRef} className="sm:relative">
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-haspopup="menu"
                      aria-expanded={moreOptionsOpen}
                      onClick={() => setMoreOptionsOpen((prev) => !prev)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-3.5 py-2 text-xs sm:text-[13px] font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                    >
                      <span>More options</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${moreOptionsOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {moreOptionsOpen && (
                      <div
                        role="menu"
                        aria-label="More follow-up options"
                        className="absolute left-0 right-0 sm:right-auto z-40 mt-2 max-h-64 sm:w-64 overflow-y-auto chat-scroll rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                      >
                        {overflowChips.map((question) => (
                          <button
                            key={question}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoreOptionsOpen(false);
                              onQuickReply(question);
                            }}
                            className="flex min-h-[44px] sm:min-h-[38px] w-full items-center rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {question}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
      </div>
    </motion.div>
  );
}
