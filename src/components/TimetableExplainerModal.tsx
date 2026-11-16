import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { TimetableExplainResponse } from '../types/timetable';

interface TimetableExplainerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SelectedTimetableFile {
  fileName: string;
  sizeBytes: number;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  dataBase64: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function inferAllowedMimeType(
  file: File,
): 'image/jpeg' | 'image/png' | 'application/pdf' | null {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/jpg') return 'image/jpeg';
  if (ALLOWED_MIME_TYPES.has(mime)) {
    return mime as 'image/jpeg' | 'image/png' | 'application/pdf';
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.pdf')) return 'application/pdf';
  return null;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not read the selected file.'));
        return;
      }
      resolve(res.slice(commaIdx + 1));
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the selected file from your device.'));
    };
    reader.readAsDataURL(file);
  });
}

function getOrCreateSessionVisitorId(): string {
  if (typeof window === 'undefined') return 'browser';
  try {
    const existing = window.sessionStorage.getItem('krmu_doc_check_visitor');
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('krmu_doc_check_visitor', generated);
    return generated;
  } catch {
    return 'browser';
  }
}

export function TimetableExplainerModal({
  isOpen,
  onClose,
}: TimetableExplainerModalProps) {
  const consentId = useId();
  const [consentChecked, setConsentChecked] = useState(false);
  const [selectedFile, setSelectedFile] = useState<SelectedTimetableFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<TimetableExplainResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Clear file bytes & state on close/unmount (in-memory only)
  useEffect(() => {
    if (!isOpen) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setConsentChecked(false);
      setSelectedFile(null);
      setFileError(null);
      setApiError(null);
      setIsAnalyzing(false);
      setResult(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAnalyzing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isAnalyzing, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (file: File | undefined) => {
    setFileError(null);
    setApiError(null);

    if (!file) return;

    const mimeType = inferAllowedMimeType(file);
    if (!mimeType) {
      setFileError('Unsupported file format. Please choose a JPG, PNG, or PDF timetable.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size === 0) {
      setFileError('The selected file appears to be empty.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setFileError(
        `File (${formatBytes(file.size)}) exceeds the 5 MB limit. Please choose a smaller JPG, PNG, or PDF.`,
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    try {
      const dataBase64 = await readFileAsBase64(file);
      setSelectedFile({
        fileName: file.name,
        sizeBytes: file.size,
        mimeType,
        dataBase64,
      });
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : 'Could not read the timetable file. Please try again.',
      );
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setFileError(null);
    setApiError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExplainTimetable = async () => {
    if (!consentChecked) {
      setApiError('Please tick the consent checkbox before uploading your timetable.');
      return;
    }
    if (!selectedFile) {
      setApiError('Please choose a timetable image (JPG/PNG) or PDF first.');
      return;
    }

    setApiError(null);
    setFileError(null);
    setIsAnalyzing(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/timetable-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: true,
          visitorId: getOrCreateSessionVisitorId(),
          mimeType: selectedFile.mimeType,
          dataBase64: selectedFile.dataBase64,
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (TimetableExplainResponse & { error?: string })
        | null;

      if (!response.ok || !payload || typeof payload.summary !== 'string') {
        throw new Error(
          payload?.error ||
            'Unable to explain the timetable right now. Please tap Retry.',
        );
      }

      setResult(payload);
      // Drop uploaded file base64 from memory right after completion
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setApiError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while reading the timetable. Please tap Retry.',
      );
    } finally {
      setIsAnalyzing(false);
      abortControllerRef.current = null;
    }
  };

  const handleStartOver = () => {
    setResult(null);
    setApiError(null);
    setFileError(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCloseModal = () => {
    abortControllerRef.current?.abort();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timetable-explainer-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="timetable-explainer-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                Timetable Explainer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload your timetable (JPG, PNG, or PDF up to 5 MB) to break down timings,
                abbreviations, free periods, and daily schedule.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close Timetable Explainer"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {!result ? (
            <>
              {/* Privacy & In-Memory Notice */}
              <div className="rounded-xl border border-krmu-navy/20 bg-krmu-gold-soft/45 px-4 py-3 text-xs text-krmu-navy dark:border-amber-500/30 dark:bg-slate-800 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p className="leading-snug">
                    Processed in memory only for this check. No file or extracted text is stored
                    after explanation finishes. Unclear or blurry sections will be flagged as not
                    legible.
                  </p>
                </div>
              </div>

              {/* Mandatory Consent Checkbox */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
                <label
                  htmlFor={consentId}
                  className="flex cursor-pointer items-start gap-3 text-xs sm:text-[13px] text-slate-800 dark:text-slate-100"
                >
                  <input
                    id={consentId}
                    type="checkbox"
                    checked={consentChecked}
                    disabled={isAnalyzing}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (e.target.checked) setApiError(null);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-krmu-navy focus:ring-krmu-gold"
                  />
                  <span className="font-medium leading-relaxed">
                    I agree that this file is sent to an AI service for a one-time preliminary
                    check. Kavya does not store it.
                  </span>
                </label>
                {!consentChecked && (
                  <p className="mt-2 pl-7 text-[11px] text-slate-500 dark:text-slate-400">
                    Please tick the consent box above to unlock timetable upload.
                  </p>
                )}
              </div>

              {/* Error Banner with Retry */}
              {(fileError || apiError) && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="leading-relaxed">{fileError || apiError}</p>
                    </div>
                    {fileError && consentChecked && !isAnalyzing ? (
                      <button
                        type="button"
                        onClick={() => {
                          setFileError(null);
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    ) : apiError && selectedFile && consentChecked && !isAnalyzing ? (
                      <button
                        type="button"
                        onClick={() => void handleExplainTimetable()}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Upload Slot */}
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                  disabled={!consentChecked || isAnalyzing}
                  aria-label="Upload timetable JPG, PNG, or PDF"
                  onChange={(e) => void handleFileChange(e.target.files?.[0])}
                  className="sr-only"
                />

                {selectedFile ? (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-5 w-5 shrink-0 text-krmu-navy dark:text-amber-300" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate dark:text-slate-100">
                          {selectedFile.fileName}
                        </p>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                          Ready ({formatBytes(selectedFile.sizeBytes)})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!consentChecked || isAnalyzing}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        disabled={isAnalyzing}
                        onClick={handleClearFile}
                        aria-label="Remove timetable file"
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Upload a clear photo, screenshot, or PDF of your semester/section timetable
                      (max 5 MB).
                    </p>
                    <button
                      type="button"
                      disabled={!consentChecked || isAnalyzing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-krmu-navy/25 bg-white px-4 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Choose timetable file</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* RESULT SCREEN */
            <div className="space-y-5">
              {/* Readability Banner */}
              <div
                className={`rounded-xl border px-4 py-3 text-xs ${
                  result.isReadable
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200'
                    : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {result.isReadable ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  )}
                  <div className="space-y-0.5">
                    <p className="font-semibold">
                      {result.isReadable
                        ? 'Timetable readable'
                        : 'Parts of this timetable were not legible'}
                    </p>
                    <p className="leading-snug">{result.readabilityNote}</p>
                  </div>
                </div>
              </div>

              {/* Illegible Items Warning */}
              {result.illegibleItems.length > 0 && (
                <section className="rounded-xl border border-rose-200 bg-rose-50/75 p-4 text-xs text-rose-900 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-200">
                  <h3 className="font-display text-xs font-semibold uppercase tracking-wide">
                    Not legible / unclear sections
                  </h3>
                  <ul className="mt-1.5 list-disc pl-4 space-y-1">
                    {result.illegibleItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Summary & Class Timings Overview */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                  <h3 className="font-display text-xs font-semibold text-krmu-navy dark:text-white">
                    Summary
                  </h3>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                    {result.summary}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
                  <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold text-krmu-navy dark:text-white">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Class timings overview</span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed dark:text-slate-200">
                    {result.classTimingsOverview}
                  </p>
                </div>
              </section>

              {/* Daily Schedule */}
              <section className="space-y-2.5">
                <h3 className="font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                  Daily schedule
                </h3>
                {result.dailySchedule.length > 0 ? (
                  <div className="space-y-3">
                    {result.dailySchedule.map((dayBlock, idx) => (
                      <div
                        key={`${dayBlock.day}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900/70"
                      >
                        <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-krmu-navy dark:border-slate-800 dark:bg-slate-800/80 dark:text-amber-300">
                          {dayBlock.day}
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {dayBlock.sessions.map((s, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-3.5 py-2.5 text-xs"
                            >
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                                  {s.timeSlot}
                                </span>
                                <span
                                  className={`font-semibold ${
                                    s.isFreePeriod
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-800 dark:text-slate-100'
                                  }`}
                                >
                                  {s.subject}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                                {s.details}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    No clear day-by-day rows could be read from this upload. Try uploading a sharper
                    or zoomed-in image or PDF.
                  </p>
                )}
              </section>

              {/* Subject Abbreviations & Free Periods */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                  <h3 className="font-display text-xs font-semibold text-krmu-navy dark:text-white mb-2">
                    Subject abbreviations
                  </h3>
                  {result.subjectAbbreviations.length > 0 ? (
                    <ul className="space-y-1.5 text-xs">
                      {result.subjectAbbreviations.map((abbr, idx) => (
                        <li
                          key={idx}
                          className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1 last:border-b-0 last:pb-0 dark:border-slate-800"
                        >
                          <span className="font-mono font-semibold text-krmu-navy dark:text-amber-300">
                            {abbr.code}
                          </span>
                          <span className="text-right text-slate-600 dark:text-slate-300">
                            {abbr.meaning}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      No abbreviation legend was visible in this upload.
                    </p>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
                  <h3 className="font-display text-xs font-semibold text-krmu-navy dark:text-white mb-2">
                    Free periods &amp; breaks
                  </h3>
                  {result.freePeriods.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                      {result.freePeriods.map((fp, idx) => (
                        <li key={idx}>{fp}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      No clear free periods or break slots were detected.
                    </p>
                  )}
                </section>
              </div>

              {result.notes && (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <strong className="text-slate-700 dark:text-slate-200">Notes: </strong>
                  {result.notes}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          {!result ? (
            <>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Files stay in memory only and are deleted immediately after explanation.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!consentChecked || !selectedFile || isAnalyzing}
                  onClick={() => void handleExplainTimetable()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light disabled:cursor-not-allowed disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Explaining timetable...</span>
                    </>
                  ) : (
                    <>
                      <CalendarClock className="h-3.5 w-3.5" />
                      <span>Explain timetable</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleStartOver}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Explain another timetable</span>
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="inline-flex min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                Done
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
