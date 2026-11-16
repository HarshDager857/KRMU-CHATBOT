import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';

interface StaffPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlock: (token: string) => void;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
}

export function StaffPinModal({
  isOpen,
  onClose,
  onUnlock,
  title = 'Staff Access',
  subtitle = 'Enter Staff PIN to continue',
  submitLabel = 'Unlock',
}: StaffPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError('');
      setVerifying(false);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (verifying) return;

    const trimmed = pin.trim();
    if (!trimmed) {
      setError('Please enter the Staff PIN.');
      inputRef.current?.focus();
      return;
    }

    setVerifying(true);
    setError('');

    try {
      const response = await fetch('/api/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: trimmed }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        token?: string;
        error?: string;
      };

      if (!response.ok || !data?.ok) {
        setError(data?.error || 'Incorrect PIN. Please try again.');
        if (response.status === 401) {
          setPin('');
        }
        window.setTimeout(() => inputRef.current?.focus(), 10);
        return;
      }

      onUnlock(data.token || '');
    } catch {
      setError('Unable to verify PIN right now. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-pin-title"
    >
      <div className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="staff-pin-title"
                className="font-display text-sm font-semibold text-krmu-navy dark:text-white"
              >
                {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={verifying}
            aria-label="Close PIN prompt"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
          <div>
            <label htmlFor="krmu-staff-pin" className="sr-only">
              Staff PIN
            </label>
            <input
              ref={inputRef}
              id="krmu-staff-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={32}
              disabled={verifying}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-slate-900 placeholder:tracking-[0.4em] placeholder:text-slate-400 focus:border-krmu-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-krmu-navy/15 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:border-krmu-gold"
            />
          </div>

          {error && (
            <p role="alert" className="text-center text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={verifying}
              className="flex-1 min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={verifying}
              className="flex-1 min-h-[40px] rounded-xl bg-krmu-navy px-3 py-2 text-xs font-medium text-white hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
            >
              {verifying ? 'Verifying…' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
