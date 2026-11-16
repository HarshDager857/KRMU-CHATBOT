import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_PORTAL_URL } from '../data/admissionChecklistTracker';
import {
  DOCUMENT_CHECK_SLOTS,
  type DocumentCheckApiResponse,
  type DocumentCheckStatus,
  type DocumentSlotId,
  type DocumentVisibleFields,
} from '../utils/documentConsistency';

interface DocumentCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskAdmissions?: (querySeed: string) => void;
}

interface SelectedUploadFile {
  slotId: DocumentSlotId;
  fileName: string;
  sizeBytes: number;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  dataBase64: string;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);

const VISIBLE_FIELD_LABELS: Array<{ key: keyof DocumentVisibleFields; label: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'dateOfBirth', label: 'Date of birth' },
  { key: 'rollNumber', label: 'Roll number' },
  { key: 'boardOrIssuingAuthority', label: 'Board / issuing authority' },
  { key: 'marksOrPercentage', label: 'Marks / percentage' },
  { key: 'date', label: 'Date' },
  { key: 'signatureOrStamp', label: 'Signature / stamp' },
];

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

function getStatusBadgeClasses(status: DocumentCheckStatus): string {
  switch (status) {
    case 'Uploaded':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300';
    case 'Unreadable':
      return 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300';
    case 'Pending verification':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300';
    case 'Missing':
    default:
      return 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
}

function StatusIcon({ status }: { status: DocumentCheckStatus }) {
  switch (status) {
    case 'Uploaded':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case 'Unreadable':
      return <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />;
    case 'Pending verification':
      return <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
    case 'Missing':
    default:
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />;
  }
}

export function DocumentCheckModal({
  isOpen,
  onClose,
  onAskAdmissions,
}: DocumentCheckModalProps) {
  const consentId = useId();
  const [consentChecked, setConsentChecked] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<
    Partial<Record<DocumentSlotId, SelectedUploadFile>>
  >({});
  const [fileInputError, setFileInputError] = useState<string | null>(null);
  const [failedSlotId, setFailedSlotId] = useState<DocumentSlotId | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<DocumentCheckApiResponse | null>(null);

  const fileInputRefs = useRef<Partial<Record<DocumentSlotId, HTMLInputElement | null>>>({});
  const abortControllerRef = useRef<AbortController | null>(null);

  // Ensure no file data remains in browser memory when modal closes or unmounts
  useEffect(() => {
    if (!isOpen) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setConsentChecked(false);
      setSelectedFiles({});
      setFileInputError(null);
      setFailedSlotId(null);
      setApiError(null);
      setIsChecking(false);
      setResult(null);
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isChecking) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isChecking, onClose]);

  const uploadedCount = useMemo(
    () => Object.values(selectedFiles).filter(Boolean).length,
    [selectedFiles],
  );

  const summaryCounts = useMemo(() => {
    if (!result) return null;
    const counts: Record<DocumentCheckStatus, number> = {
      Uploaded: 0,
      Missing: 0,
      Unreadable: 0,
      'Pending verification': 0,
    };
    for (const item of result.findings) {
      counts[item.status] += 1;
    }
    return counts;
  }, [result]);

  if (!isOpen) return null;

  const handleFileChange = async (
    slotId: DocumentSlotId,
    slotLabel: string,
    file: File | undefined,
  ) => {
    setFileInputError(null);
    setFailedSlotId(null);
    setApiError(null);

    if (!file) return;

    const mimeType = inferAllowedMimeType(file);
    if (!mimeType) {
      setFileInputError(
        `Unsupported file for "${slotLabel}". Please choose a JPG, PNG, or PDF file.`,
      );
      setFailedSlotId(slotId);
      if (fileInputRefs.current[slotId]) {
        fileInputRefs.current[slotId]!.value = '';
      }
      return;
    }

    if (file.size === 0) {
      setFileInputError(`The file selected for "${slotLabel}" appears to be empty.`);
      setFailedSlotId(slotId);
      if (fileInputRefs.current[slotId]) {
        fileInputRefs.current[slotId]!.value = '';
      }
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setFileInputError(
        `"${slotLabel}" (${formatBytes(file.size)}) exceeds the 5 MB per-file limit. Please upload a smaller JPG, PNG, or PDF.`,
      );
      setFailedSlotId(slotId);
      if (fileInputRefs.current[slotId]) {
        fileInputRefs.current[slotId]!.value = '';
      }
      return;
    }

    try {
      const dataBase64 = await readFileAsBase64(file);
      setSelectedFiles((prev) => ({
        ...prev,
        [slotId]: {
          slotId,
          fileName: file.name,
          sizeBytes: file.size,
          mimeType,
          dataBase64,
        },
      }));
    } catch (err) {
      setFileInputError(
        err instanceof Error ? err.message : `Could not read "${slotLabel}". Please try again.`,
      );
      setFailedSlotId(slotId);
    }
  };

  const handleRemoveFile = (slotId: DocumentSlotId) => {
    setSelectedFiles((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    if (fileInputRefs.current[slotId]) {
      fileInputRefs.current[slotId]!.value = '';
    }
    setFileInputError(null);
    setApiError(null);
  };

  const handleRunCheck = async () => {
    if (!consentChecked) {
      setApiError('Please tick the consent checkbox above before checking your documents.');
      return;
    }
    const filesToSend = Object.values(selectedFiles).filter(
      (f): f is SelectedUploadFile => Boolean(f),
    );
    if (filesToSend.length === 0) {
      setApiError('Please upload at least one document before running the check.');
      return;
    }

    setApiError(null);
    setFileInputError(null);
    setIsChecking(true);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/document-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: true,
          visitorId: getOrCreateSessionVisitorId(),
          files: filesToSend.map((f) => ({
            slotId: f.slotId,
            mimeType: f.mimeType,
            dataBase64: f.dataBase64,
          })),
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => null)) as
        | (DocumentCheckApiResponse & { error?: string })
        | null;

      if (!response.ok || !payload || !Array.isArray(payload.findings)) {
        throw new Error(
          payload?.error ||
            'Unable to complete the preliminary document check right now. Please tap Retry.',
        );
      }

      setResult(payload);
      // Drop uploaded base64 strings from client memory immediately after check completes
      setSelectedFiles({});
      for (const slot of DOCUMENT_CHECK_SLOTS) {
        if (fileInputRefs.current[slot.id]) {
          fileInputRefs.current[slot.id]!.value = '';
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setApiError(
        err instanceof Error
          ? err.message
          : 'Something went wrong during the preliminary check. Please tap Retry.',
      );
    } finally {
      setIsChecking(false);
      abortControllerRef.current = null;
    }
  };

  const handleStartOver = () => {
    setResult(null);
    setApiError(null);
    setFileInputError(null);
    setSelectedFiles({});
    for (const slot of DOCUMENT_CHECK_SLOTS) {
      if (fileInputRefs.current[slot.id]) {
        fileInputRefs.current[slot.id]!.value = '';
      }
    }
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
      aria-labelledby="document-check-modal-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <FileCheck2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="document-check-modal-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                AI Document Check (preliminary)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preliminary helper only — checks readability and visible details, never official
                verification.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close AI Document Check"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-5">
          {!result ? (
            <>
              {/* Demo Warning & Masking Privacy Tip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                    <div>
                      <p className="font-semibold">Demo notice</p>
                      <p className="mt-0.5 leading-snug">
                        Use dummy or masked documents for testing.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-krmu-navy/20 bg-krmu-gold-soft/50 px-3.5 py-2.5 text-xs text-krmu-navy dark:border-amber-500/30 dark:bg-slate-800 dark:text-amber-200">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                    <div>
                      <p className="font-semibold">Privacy tip</p>
                      <p className="mt-0.5 leading-snug">
                        Mask your ID number except the last 4 digits.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mandatory One-Time Consent Checkbox */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-800/70">
                <label
                  htmlFor={consentId}
                  className="flex cursor-pointer items-start gap-3 text-xs sm:text-[13px] text-slate-800 dark:text-slate-100"
                >
                  <input
                    id={consentId}
                    type="checkbox"
                    checked={consentChecked}
                    disabled={isChecking}
                    onChange={(e) => {
                      setConsentChecked(e.target.checked);
                      if (e.target.checked) setApiError(null);
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-krmu-navy focus:ring-krmu-gold"
                  />
                  <span className="font-medium leading-relaxed">
                    I agree that these files are sent to an AI service for a one-time preliminary
                    check. Kavya does not store them.
                  </span>
                </label>
                {!consentChecked && (
                  <p className="mt-2 pl-7 text-[11px] text-slate-500 dark:text-slate-400">
                    Please tick the consent box above to unlock the document upload slots below.
                  </p>
                )}
              </div>

              {/* Inline File Validation or API Error */}
              {(fileInputError || apiError) && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="leading-relaxed">{fileInputError || apiError}</p>
                    </div>
                    {fileInputError && failedSlotId && consentChecked && !isChecking ? (
                      <button
                        type="button"
                        onClick={() => {
                          const targetSlot = failedSlotId;
                          setFileInputError(null);
                          setFailedSlotId(null);
                          fileInputRefs.current[targetSlot]?.click();
                        }}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    ) : apiError && uploadedCount > 0 && consentChecked && !isChecking ? (
                      <button
                        type="button"
                        onClick={() => void handleRunCheck()}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-700 dark:bg-slate-900 dark:text-rose-200"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    ) : null}
                  </div>
                </div>
              )}

              {/* 7 Document Upload Slots */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                    Documents (JPG, PNG, PDF · max 5 MB each)
                  </h3>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {uploadedCount} of {DOCUMENT_CHECK_SLOTS.length} selected
                  </span>
                </div>

                <div className="space-y-2.5">
                  {DOCUMENT_CHECK_SLOTS.map((slot) => {
                    const selected = selectedFiles[slot.id];
                    const uploadDisabled = !consentChecked || isChecking;
                    return (
                      <div
                        key={slot.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                            <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                              {slot.label}
                            </p>
                          </div>
                          {selected ? (
                            <p className="mt-0.5 pl-6 text-[11px] font-medium text-emerald-700 truncate dark:text-emerald-300">
                              Selected: {selected.fileName} ({formatBytes(selected.sizeBytes)})
                            </p>
                          ) : (
                            <p className="mt-0.5 pl-6 text-[11px] text-slate-500 dark:text-slate-400">
                              {slot.helperText}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                          <input
                            ref={(el) => {
                              fileInputRefs.current[slot.id] = el;
                            }}
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                            disabled={uploadDisabled}
                            aria-label={`Upload ${slot.label}`}
                            onChange={(e) => {
                              const picked = e.target.files?.[0];
                              void handleFileChange(slot.id, slot.label, picked);
                            }}
                            className="sr-only"
                          />
                          <button
                            type="button"
                            disabled={uploadDisabled}
                            onClick={() => fileInputRefs.current[slot.id]?.click()}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-krmu-navy/25 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200 dark:hover:border-krmu-gold"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            <span>{selected ? 'Replace' : 'Choose file'}</span>
                          </button>

                          {selected && (
                            <button
                              type="button"
                              disabled={isChecking}
                              onClick={() => handleRemoveFile(slot.id)}
                              aria-label={`Remove ${slot.label}`}
                              title="Remove file"
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* RESULT SCREEN */
            <div className="space-y-5">
              {/* Top Mandatory Disclaimer Banner */}
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-[13px] text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <p className="font-semibold leading-snug">
                    Preliminary automated check. Official verification is done only by authorised
                    university staff.
                  </p>
                </div>
              </div>

              {/* Checklist Summary Counts */}
              {summaryCounts && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      'Uploaded',
                      'Missing',
                      'Unreadable',
                      'Pending verification',
                    ] as DocumentCheckStatus[]
                  ).map((status) => (
                    <div
                      key={status}
                      className="rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        <StatusIcon status={status} />
                        <span className="truncate">{status}</span>
                      </div>
                      <p className="mt-1 font-display text-lg font-bold text-krmu-navy tabular-nums dark:text-white">
                        {summaryCounts[status]}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Cross-Document Name & Date Comparison */}
              <section
                aria-label="Cross-document consistency review"
                className={`rounded-xl border px-4 py-3 text-xs ${
                  result.consistencyFlags.length > 0
                    ? 'border-amber-300 bg-amber-50/85 text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {result.consistencyFlags.length > 0 ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-krmu-navy dark:text-amber-300" />
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <h3 className="font-display text-xs sm:text-[13px] font-semibold">
                      Name &amp; date of birth consistency check
                    </h3>

                    {result.consistencyFlags.length > 0 ? (
                      <div className="space-y-2.5">
                        {result.consistencyFlags.map((flag) => (
                          <div
                            key={flag.field}
                            className="rounded-lg border border-amber-300/80 bg-white/80 p-2.5 dark:border-amber-700/50 dark:bg-slate-900/70"
                          >
                            <p className="font-semibold text-amber-900 dark:text-amber-200">
                              {flag.field === 'name' ? 'Name comparison' : 'Date of birth comparison'}
                              : {flag.message}
                            </p>
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                              {flag.details.map((d) => (
                                <li key={`${flag.field}-${d.slotId}`}>
                                  <span className="font-medium">{d.slotLabel}:</span> {d.value}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : result.namesComparedCount >= 2 || result.dobsComparedCount >= 2 ? (
                      <p className="leading-relaxed">
                        Visible names ({result.namesComparedCount} docs) and dates of birth (
                        {result.dobsComparedCount} docs) looked consistent in this preliminary scan.
                        University staff will still verify all originals officially.
                      </p>
                    ) : (
                      <p className="leading-relaxed">
                        At least two readable documents with visible names or dates of birth are
                        needed to compare details across documents.
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Checklist Overview */}
              <section aria-label="Document checklist status">
                <h3 className="mb-2 font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                  Document checklist status
                </h3>
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/70">
                  {result.findings.map((finding) => (
                    <div
                      key={finding.slotId}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                          {finding.slotLabel}
                        </p>
                        {finding.uploaded && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Detected type: {finding.documentType}
                          </p>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                          finding.status,
                        )}`}
                      >
                        <StatusIcon status={finding.status} />
                        <span>{finding.status}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Per-Document Findings */}
              <section aria-label="Per-document findings" className="space-y-3">
                <h3 className="font-display text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                  Per-document findings
                </h3>

                {result.findings
                  .filter((f) => f.uploaded)
                  .map((finding) => (
                    <div
                      key={`detail-${finding.slotId}`}
                      className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/70"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                            {finding.slotLabel}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Best guess type:{' '}
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {finding.documentType}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                            finding.status,
                          )}`}
                        >
                          <StatusIcon status={finding.status} />
                          <span>{finding.status}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] dark:bg-slate-800/70">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Readability: </span>
                          <span
                            className={`font-semibold ${
                              finding.isReadable
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {finding.isReadable ? 'Readable' : 'Unreadable'}
                          </span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {' '}
                            ({finding.readabilityReason})
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Visible name: </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {finding.extractedName}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Visible DOB: </span>
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {finding.extractedDob}
                          </span>
                        </div>
                      </div>

                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Visible fields
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                          {VISIBLE_FIELD_LABELS.map(({ key, label }) => {
                            const val = finding.visibleFields[key];
                            const isPresent = val === 'present';
                            return (
                              <div
                                key={`${finding.slotId}-${key}`}
                                className="flex items-center justify-between gap-1.5 rounded-md border border-slate-200 px-2 py-1 dark:border-slate-700"
                              >
                                <span className="text-slate-600 truncate dark:text-slate-300">
                                  {label}
                                </span>
                                <span
                                  className={`shrink-0 font-semibold ${
                                    isPresent
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }`}
                                >
                                  {val}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed dark:text-slate-300">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Notes:{' '}
                        </span>
                        {finding.notes}
                      </p>
                    </div>
                  ))}
              </section>

              {/* Next Steps */}
              <section className="rounded-xl border border-krmu-navy/15 bg-krmu-gold-soft/45 p-4 text-xs text-slate-700 space-y-2 dark:border-amber-500/25 dark:bg-slate-800/80 dark:text-slate-200">
                <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
                  Recommended next steps
                </h3>
                <ul className="list-disc pl-4 space-y-1">
                  {summaryCounts && summaryCounts.Unreadable > 0 && (
                    <li>
                      Re-scan or re-photograph any document marked <strong>Unreadable</strong> in
                      bright light without cropped edges before submitting on the portal.
                    </li>
                  )}
                  {summaryCounts && summaryCounts.Missing > 0 && (
                    <li>
                      Keep clear scans ready for any <strong>Missing</strong> items applicable to
                      your admission level.
                    </li>
                  )}
                  {result.consistencyFlags.length > 0 && (
                    <li>
                      Ask the KRMU admissions office to review the flagged spelling or date
                      differences before final document verification.
                    </li>
                  )}
                  <li>
                    Upload your documents on the official admissions portal and keep originals ready
                    for physical verification by university staff.
                  </li>
                </ul>

                <div className="pt-2 flex flex-wrap gap-2">
                  <a
                    href={OFFICIAL_PORTAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                  >
                    <span>Upload on official portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  {onAskAdmissions && (
                    <button
                      type="button"
                      onClick={() => {
                        handleCloseModal();
                        onAskAdmissions(
                          'Preliminary document check follow-up: I need help reviewing my admission documents.',
                        );
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-krmu-navy/25 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold hover:bg-krmu-gold-soft/50 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200"
                    >
                      <span>Contact admissions team</span>
                    </button>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          {!result ? (
            <>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Files stay in memory only for this check and are never saved.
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
                  disabled={!consentChecked || uploadedCount === 0 || isChecking}
                  onClick={() => void handleRunCheck()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:cursor-not-allowed disabled:opacity-50 dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
                >
                  {isChecking ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Checking {uploadedCount} file(s)...</span>
                    </>
                  ) : (
                    <>
                      <FileCheck2 className="h-3.5 w-3.5" />
                      <span>Run preliminary check</span>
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-krmu-navy hover:border-krmu-gold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Check another set</span>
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
