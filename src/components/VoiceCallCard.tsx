import { useEffect, useId, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Mic, PhoneCall } from 'lucide-react';
import { GOOGLE_SHEET_WEBHOOK_URL } from '../config/helpdeskConfig';
import type { UiCopy } from '../i18n/translations';

interface VoiceCallCardProps {
  uiCopy: UiCopy;
  onStartWebCall?: () => void;
  webCallActive?: boolean;
}

const VISITOR_ID_STORAGE_KEY = 'krmu_helpdesk_visitor_id_v1';

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v-${Date.now()}`;
  }
}

export function VoiceCallCard({
  uiCopy,
  onStartWebCall,
  webCallActive = false,
}: VoiceCallCardProps) {
  const uid = useId();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<'idle' | 'requesting' | 'queued'>('idle');
  const [queuedPhone, setQueuedPhone] = useState('');
  const [error, setError] = useState('');
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldownSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || trimmedName.length < 2) {
      setError('Please enter your name.');
      return;
    }

    const normalizedPhone = trimmedPhone.replace(/[\s-]/g, '');
    const indianMobileMatch = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(normalizedPhone);
    if (!indianMobileMatch) {
      setError('Please enter a valid 10-digit Indian mobile number (starting with 6–9).');
      return;
    }
    const validIndianPhone = indianMobileMatch[1];

    if (!consent) {
      setError("Please agree to receive a call from KRMU's AI assistant.");
      return;
    }

    if (cooldownSeconds > 0) {
      setError(`Please wait ${cooldownSeconds} seconds before requesting another call.`);
      return;
    }

    setStatus('requesting');
    try {
      const response = await fetch('/api/request-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          phone: validIndianPhone,
          consent: true,
          visitorId: getOrCreateVisitorId(),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        execution_id?: string | null;
        phone?: string;
        error?: string;
        retryAfterSeconds?: number;
      };

      if (!response.ok || !data.ok) {
        if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setCooldownSeconds(data.retryAfterSeconds);
        }
        throw new Error(data.error || 'Could not place the call right now. Please try again.');
      }

      // Log each successful callback request to the Google Sheet webhook
      const webhookUrl = GOOGLE_SHEET_WEBHOOK_URL.trim();
      if (webhookUrl) {
        const sheetPayload = {
          name: trimmedName,
          phone: validIndianPhone,
          email: '',
          programme: 'Voice Callback (Kavya AI)',
          query: 'Voice callback requested',
        };
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(sheetPayload),
          });
          console.log('Sheet webhook sent');
        } catch (webhookErr) {
          console.error('Sheet webhook error:', webhookErr);
        }
      }

      setQueuedPhone(data.phone || `+91${validIndianPhone}`);
      setCooldownSeconds(30);
      setStatus('queued');
    } catch (err) {
      setStatus('idle');
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to request a call right now. Please try again.',
      );
    }
  };

  if (status === 'queued') {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/30">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-display text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              {uiCopy.voiceCall.callOnItsWay}
            </p>
            <p className="text-[11px] leading-snug text-emerald-800/90 dark:text-emerald-300/90">
              {uiCopy.voiceCall.callOnItsWayDetail}{' '}
              <span className="font-mono font-semibold tabular-nums">{queuedPhone}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                setStatus('idle');
                setError('');
              }}
              className="mt-1 inline-block text-[11px] font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950 dark:text-emerald-300 dark:hover:text-emerald-100"
            >
              {uiCopy.voiceCall.requestAnother}
              {cooldownSeconds > 0 ? ` (${cooldownSeconds}s)` : ''}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-krmu-gold/35 bg-krmu-gold-soft/55 p-3.5 dark:border-amber-500/25 dark:bg-slate-800/75">
      <p className="font-display text-xs font-semibold tracking-wide text-krmu-navy uppercase dark:text-amber-300">
        {uiCopy.voiceCall.preferVoiceHeading}
      </p>

      {onStartWebCall && (
        <div className="mt-2.5 border-b border-krmu-gold/25 pb-3 dark:border-amber-500/20">
          <button
            type="button"
            disabled={webCallActive}
            onClick={onStartWebCall}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-krmu-navy px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-60 disabled:cursor-not-allowed dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
          >
            <Mic className="h-4 w-4 shrink-0 text-krmu-gold dark:text-slate-950" />
            <span>{uiCopy.webCall.talkToKavyaBrowser}</span>
          </button>
        </div>
      )}

      <div className="mt-3 flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-krmu-navy/10 text-krmu-navy dark:bg-slate-900 dark:text-krmu-gold">
          <PhoneCall className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xs font-semibold leading-snug text-krmu-navy dark:text-white">
            {uiCopy.voiceCall.getACallHeading}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
            {uiCopy.voiceCall.subtitle}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-2.5" noValidate>
        <div>
          <label
            htmlFor={`${uid}-voice-call-name`}
            className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-200"
          >
            {uiCopy.voiceCall.nameLabel}
          </label>
          <input
            id={`${uid}-voice-call-name`}
            type="text"
            required
            disabled={status === 'requesting'}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder={uiCopy.voiceCall.namePlaceholder}
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-krmu-gold"
          />
        </div>

        <div>
          <label
            htmlFor={`${uid}-voice-call-phone`}
            className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-200"
          >
            {uiCopy.voiceCall.phoneLabel}
          </label>
          <input
            id={`${uid}-voice-call-phone`}
            type="tel"
            inputMode="numeric"
            maxLength={14}
            required
            disabled={status === 'requesting'}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (error) setError('');
            }}
            placeholder={uiCopy.voiceCall.phonePlaceholder}
            className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-krmu-navy focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-krmu-gold"
          />
        </div>

        <label
          htmlFor={`${uid}-voice-call-consent`}
          className="flex cursor-pointer items-start gap-2 text-[11px] leading-snug text-slate-700 dark:text-slate-200"
        >
          <input
            id={`${uid}-voice-call-consent`}
            type="checkbox"
            checked={consent}
            disabled={status === 'requesting'}
            onChange={(e) => {
              setConsent(e.target.checked);
              if (error) setError('');
            }}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-krmu-navy focus:ring-krmu-gold dark:border-slate-600 dark:accent-krmu-gold"
          />
          <span>{uiCopy.voiceCall.consent}</span>
        </label>

        {error && (
          <p role="alert" className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={status === 'requesting' || cooldownSeconds > 0}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
        >
          {status === 'requesting' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{uiCopy.voiceCall.requesting}</span>
            </>
          ) : cooldownSeconds > 0 ? (
            <>
              <PhoneCall className="h-3.5 w-3.5" />
              <span>
                {uiCopy.voiceCall.callMe} ({cooldownSeconds}s)
              </span>
            </>
          ) : (
            <>
              <PhoneCall className="h-3.5 w-3.5" />
              <span>{uiCopy.voiceCall.callMe}</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
