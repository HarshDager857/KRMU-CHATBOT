import { useEffect, useState } from 'react';
import { CheckCircle2, Info, ShieldAlert, ShieldCheck, UserCheck, X } from 'lucide-react';
import { HELPLINE_NUMBER } from '../config/helpdeskConfig';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';
import {
  CONSENT_VERSION,
  type AgeAttestation,
  type TrustPageId,
} from '../types/platform';

export type GatePurpose = 'signup' | 'assessment';

interface AgeConsentModalProps {
  isOpen: boolean;
  purpose: GatePurpose;
  onClose: () => void;
  onConfirm: (result: {
    ageAttestation: AgeAttestation;
    consentAccepted: true;
    version: string;
  }) => void;
  onUseHelpdeskWithoutSaving: () => void;
  onOpenTrustPage: (page: TrustPageId) => void;
  uiCopy?: UiCopy;
}

export function AgeConsentModal({
  isOpen,
  purpose,
  onClose,
  onConfirm,
  onUseHelpdeskWithoutSaving,
  onOpenTrustPage,
  uiCopy = UI_TRANSLATIONS['en-IN'],
}: AgeConsentModalProps) {
  const [ageAttestation, setAgeAttestation] = useState<AgeAttestation | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);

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

  const copy = uiCopy.platform.ageConsent;
  const isSignup = purpose === 'signup';
  const under18BlockedForAccount = isSignup && ageAttestation === 'under_18_with_guardian';
  const canProceed =
    ageAttestation !== null && !under18BlockedForAccount && consentChecked;

  const handleContinue = () => {
    if (!canProceed || !ageAttestation) return;
    onConfirm({
      ageAttestation,
      consentAccepted: true,
      version: CONSENT_VERSION,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="age-consent-modal-title"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto chat-scroll rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-800">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <UserCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="age-consent-modal-title"
                className="font-display text-base font-semibold text-krmu-navy dark:text-white"
              >
                {isSignup ? copy.signupTitle : copy.assessmentTitle}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {copy.versionPrefix} {CONSENT_VERSION} · {copy.draftSuffix}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4 sm:p-5">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              {copy.step1Label}
            </p>
            <div className="space-y-2.5">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  ageAttestation === '18_or_older'
                    ? 'border-krmu-navy bg-slate-50 dark:border-krmu-gold dark:bg-slate-800/80'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="krmu-age-gate"
                  value="18_or_older"
                  checked={ageAttestation === '18_or_older'}
                  onChange={() => setAgeAttestation('18_or_older')}
                  className="mt-0.5 h-4 w-4 accent-krmu-navy dark:accent-krmu-gold"
                />
                <span className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                  <strong className="block font-semibold">{copy.age18Label}</strong>
                  <span className="text-slate-600 dark:text-slate-300">
                    {isSignup ? copy.age18SignupDesc : copy.age18AssessmentDesc}
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                  ageAttestation === 'under_18_with_guardian'
                    ? 'border-amber-500 bg-amber-50/70 dark:border-amber-500/70 dark:bg-amber-950/35'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="krmu-age-gate"
                  value="under_18_with_guardian"
                  checked={ageAttestation === 'under_18_with_guardian'}
                  onChange={() => setAgeAttestation('under_18_with_guardian')}
                  className="mt-0.5 h-4 w-4 accent-amber-600"
                />
                <span className="text-xs leading-relaxed text-slate-800 dark:text-slate-100">
                  <strong className="block font-semibold">{copy.ageUnder18Label}</strong>
                  <span className="text-slate-600 dark:text-slate-300">
                    {isSignup ? copy.ageUnder18SignupDesc : copy.ageUnder18AssessmentDesc}
                  </span>
                </span>
              </label>
            </div>
          </div>

          {under18BlockedForAccount ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-100 space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">{copy.under18BlockedTitle}</p>
                  <p className="leading-relaxed text-amber-900 dark:text-amber-200">
                    {copy.under18BlockedBodyPrefix}{' '}
                    <span className="font-mono font-semibold">{HELPLINE_NUMBER}</span>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onUseHelpdeskWithoutSaving}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-krmu-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                {copy.useHelpdeskWithoutSaving}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 space-y-1.5">
                <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                  <Info className="h-3.5 w-3.5 text-krmu-navy dark:text-krmu-gold" aria-hidden="true" />
                  <span>{copy.whatHappensTitle}</span>
                </p>
                <p className="leading-relaxed">
                  {isSignup ? copy.signupDetail : copy.assessmentDetail}
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenTrustPage('privacy')}
                    className="font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
                  >
                    {copy.readPrivacy}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTrustPage('terms')}
                    className="font-semibold text-krmu-navy underline underline-offset-2 dark:text-krmu-gold"
                  >
                    {copy.readTerms}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-krmu-navy dark:border-slate-600 dark:accent-krmu-gold"
                />
                <span>
                  {copy.consentPrefix} <strong>{copy.consentDocName}</strong>{' '}
                  {copy.consentMiddle}{' '}
                  {isSignup ? copy.consentForSignup : copy.consentForAssessment}.{' '}
                  {copy.consentSuffix} <span className="font-mono">{CONSENT_VERSION}</span>.
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copy.cancel}
          </button>
          {!under18BlockedForAccount && (
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleContinue}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-45 disabled:pointer-events-none dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              {isSignup ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.agreeSignup}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{copy.agreeAssessment}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
