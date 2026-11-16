import { useState, type FormEvent } from 'react';
import { CheckCircle2, Phone, Send, UserCheck } from 'lucide-react';
import {
  GOOGLE_SHEET_WEBHOOK_URL,
  HELPLINE_NUMBER,
  PROGRAMME_OPTIONS,
} from '../config/helpdeskConfig';
import { auth } from '../firebase';
import type { UiCopy } from '../i18n/translations';
import type { EscalationRecord } from '../types/chat';
import { logAnalyticsEvent } from '../utils/platformFirebase';

interface EscalationCardProps {
  messageId: string;
  initialQuery: string;
  initialProgrammeArea?: string;
  initialSpecialisation?: string;
  initialSituation?: string;
  initialCategory?: string;
  submitted?: boolean;
  onSubmitSuccess: (messageId: string, record: EscalationRecord) => void;
  uiCopy: UiCopy;
}

const ESCALATION_CATEGORY_OPTIONS = [
  'General',
  'Payment',
  'Application Status',
  'Documents',
  'Offer Letter',
  'Refunds',
  'Programme Selection',
  'IT Support / Portal Login',
  'Campus Location',
];

export function EscalationCard({
  messageId,
  initialQuery,
  initialProgrammeArea,
  initialSpecialisation,
  initialSituation,
  initialCategory,
  submitted = false,
  onSubmitSuccess,
  uiCopy,
}: EscalationCardProps) {
  const defaultArea =
    (initialProgrammeArea &&
      PROGRAMME_OPTIONS.some((opt) => opt.area === initialProgrammeArea) &&
      initialProgrammeArea) ||
    PROGRAMME_OPTIONS[0]?.area ||
    'Other / General Enquiry';
  const defaultAreaSpecs =
    PROGRAMME_OPTIONS.find((opt) => opt.area === defaultArea)?.specialisations ?? [];
  const defaultSpec =
    initialSpecialisation && defaultAreaSpecs.includes(initialSpecialisation)
      ? initialSpecialisation
      : '';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [programmeArea, setProgrammeArea] = useState(defaultArea);
  const [specialisation, setSpecialisation] = useState(defaultSpec);
  const [category, setCategory] = useState(initialCategory || '');
  const [situation, setSituation] = useState(initialSituation || '');
  const [query, setQuery] = useState(initialQuery);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedAreaOption = PROGRAMME_OPTIONS.find((opt) => opt.area === programmeArea);
  const availableSpecialisations = selectedAreaOption?.specialisations ?? [];
  const hasSpecialisations = availableSpecialisations.length > 0;

  if (submitted) {
    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/60 dark:bg-emerald-950/30">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="space-y-1.5 text-sm">
            <p className="font-display font-semibold text-emerald-900 dark:text-emerald-200">
              {uiCopy.escalation.successTitle}
            </p>
            <p className="text-xs text-emerald-800/90 dark:text-emerald-300/90">
              {uiCopy.escalation.successSubtitle}{' '}
              <a
                href={`tel:${HELPLINE_NUMBER.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 font-mono font-semibold underline underline-offset-2 tabular-nums"
              >
                <Phone className="h-3 w-3" />
                {HELPLINE_NUMBER}
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedQuery = query.trim();

    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }

    const normalizedPhone = trimmedPhone.replace(/[\s-]/g, '');
    const indianMobileMatch = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(normalizedPhone);
    if (!indianMobileMatch) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6–9).');
      return;
    }
    const validIndianPhone = indianMobileMatch[1];

    if (!trimmedQuery) {
      setError('Please briefly describe your query.');
      return;
    }
    if (!consent) {
      setError('Please agree to be contacted by KRMU admissions about your query.');
      return;
    }

    const combinedProgramme =
      hasSpecialisations && specialisation.trim()
        ? `${programmeArea} - ${specialisation.trim()}`
        : programmeArea;

    setSubmitting(true);
    try {
      const trimmedEmail = email.trim();
      const trimmedSituation = situation.trim();
      const trimmedCategory = category.trim();
      const webhookUrl = GOOGLE_SHEET_WEBHOOK_URL.trim();
      let webhookSent = false;

      const payload = {
        name: trimmedName,
        phone: validIndianPhone,
        email: trimmedEmail,
        programme: combinedProgramme,
        query: trimmedQuery,
        ...(trimmedSituation ? { situation: trimmedSituation } : {}),
        ...(trimmedCategory ? { category: trimmedCategory } : {}),
      };

      if (webhookUrl) {
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
          });
          // With mode: 'no-cors', the response is opaque; treat as successful if fetch does not throw.
          console.log('Sheet webhook sent');
          webhookSent = true;
        } catch (webhookErr) {
          console.error('Sheet webhook error:', webhookErr);
        }
      }

      let idToken: string | null = null;
      if (auth.currentUser) {
        try {
          idToken = await auth.currentUser.getIdToken();
        } catch {
          idToken = null;
        }
      }

      const response = await fetch('/api/escalations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          name: trimmedName,
          phone: validIndianPhone,
          email: trimmedEmail,
          programme: combinedProgramme,
          query: trimmedQuery,
          ...(trimmedSituation ? { situation: trimmedSituation } : {}),
          ...(trimmedCategory ? { category: trimmedCategory } : {}),
          webhookSent,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not submit your request.');
      }

      void logAnalyticsEvent('escalation_created', {
        module: 'admission_helpdesk',
        label: trimmedCategory || 'General',
      });

      onSubmitSuccess(messageId, data.escalation as EscalationRecord);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit right now. Please call our helpline directly.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-krmu-gold/35 bg-slate-50/75 p-4 sm:p-5 dark:border-amber-500/30 dark:bg-slate-900/80">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
          <UserCheck className="h-4 w-4" />
        </span>
        <div>
          <h3 className="font-display text-sm font-semibold text-krmu-navy dark:text-white">
            {uiCopy.escalation.title}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {uiCopy.escalation.subtitle}{' '}
            <span className="font-mono font-medium tabular-nums">{HELPLINE_NUMBER}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`esc-name-${messageId}`}
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {uiCopy.escalation.fullName} <span className="text-rose-600">*</span>
            </label>
            <input
              id={`esc-name-${messageId}`}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
            />
          </div>

          <div>
            <label
              htmlFor={`esc-phone-${messageId}`}
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {uiCopy.escalation.phone} <span className="text-rose-600">*</span>
            </label>
            <input
              id={`esc-phone-${messageId}`}
              type="tel"
              inputMode="numeric"
              maxLength={14}
              required
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (error) setError('');
              }}
              placeholder="10-digit mobile (e.g. 9876543210)"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm sm:text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`esc-email-${messageId}`}
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {uiCopy.escalation.emailOptional}
          </label>
          <input
            id={`esc-email-${messageId}`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
          />
        </div>

        <div
          className={`grid grid-cols-1 gap-3 ${
            hasSpecialisations ? 'sm:grid-cols-2' : ''
          }`}
        >
          <div>
            <label
              htmlFor={`esc-programme-area-${messageId}`}
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {uiCopy.escalation.programmeArea}
            </label>
            <select
              id={`esc-programme-area-${messageId}`}
              value={programmeArea}
              onChange={(e) => {
                setProgrammeArea(e.target.value);
                setSpecialisation('');
              }}
              className="min-h-[44px] w-full cursor-pointer overflow-y-auto rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs leading-snug text-slate-900 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
            >
              {PROGRAMME_OPTIONS.map((group) => (
                <option key={group.area} value={group.area}>
                  {group.area}
                </option>
              ))}
            </select>
          </div>

          {hasSpecialisations && (
            <div>
              <label
                htmlFor={`esc-specialisation-${messageId}`}
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {uiCopy.escalation.specialisationOptional}
              </label>
              <select
                id={`esc-specialisation-${messageId}`}
                value={specialisation}
                onChange={(e) => setSpecialisation(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer overflow-y-auto rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs leading-snug text-slate-900 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
              >
                <option value="">{uiCopy.escalation.notSureGeneral}</option>
                {availableSpecialisations.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(initialCategory || initialSituation) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`esc-category-${messageId}`}
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id={`esc-category-${messageId}`}
                value={category || 'General'}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs text-slate-900 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
              >
                {ESCALATION_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`esc-situation-${messageId}`}
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Situation
              </label>
              <input
                id={`esc-situation-${messageId}`}
                type="text"
                value={situation}
                onChange={(e) => setSituation(e.target.value)}
                placeholder="Identified admission situation"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
              />
            </div>
          </div>
        )}

        {category === 'Payment' && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            Safety note: Never enter card details, CVV, UPI PIN, OTP, or portal passwords here. Share only your contact details and general payment issue.
          </p>
        )}

        <div>
          <label
            htmlFor={`esc-query-${messageId}`}
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {uiCopy.escalation.query} <span className="text-rose-600">*</span>
          </label>
          <textarea
            id={`esc-query-${messageId}`}
            rows={2}
            required
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Briefly tell us what you need help with..."
            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
          />
        </div>

        <label
          htmlFor={`esc-consent-${messageId}`}
          className="flex cursor-pointer items-start gap-2 pt-0.5 text-xs leading-snug text-slate-700 dark:text-slate-200"
        >
          <input
            id={`esc-consent-${messageId}`}
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (error) setError('');
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-krmu-navy focus:ring-krmu-gold dark:border-slate-600 dark:accent-krmu-gold"
          />
          <span>{uiCopy.escalation.consent}</span>
        </label>

        {error && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {uiCopy.escalation.helplineLabel}{' '}
            <strong className="font-mono tabular-nums">{HELPLINE_NUMBER}</strong>
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? uiCopy.escalation.submitting : uiCopy.escalation.submit}
          </button>
        </div>
      </form>
    </div>
  );
}
