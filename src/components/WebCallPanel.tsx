import { Headphones, Loader2, Mic, MicOff, PhoneOff, Volume2, X } from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import { KavyaAvatar } from './KrmuLogo';
import { VoiceStateIndicator, type VoiceVisualState } from './VoiceStateIndicator';

export type WebCallUiState =
  | 'idle'
  | 'connecting'
  | 'thinking'
  | 'listening'
  | 'speaking'
  | 'ended';

interface WebCallPanelProps {
  isOpen: boolean;
  uiState: WebCallUiState;
  durationSeconds: number;
  isMuted: boolean;
  errorMessage: string | null;
  volumeLevel: number;
  sessionCallsLastMinute: number;
  uiCopy: UiCopy;
  onStartAgain: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onClose: () => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WebCallPanel({
  isOpen,
  uiState,
  durationSeconds,
  isMuted,
  errorMessage,
  volumeLevel,
  sessionCallsLastMinute,
  uiCopy,
  onStartAgain,
  onEndCall,
  onToggleMute,
  onClose,
}: WebCallPanelProps) {
  if (!isOpen) return null;

  const isLive =
    uiState === 'connecting' ||
    uiState === 'thinking' ||
    uiState === 'listening' ||
    uiState === 'speaking';

  const voiceVisualState: VoiceVisualState =
    uiState === 'speaking'
      ? 'speaking'
      : uiState === 'listening'
        ? 'listening'
        : uiState === 'connecting' || uiState === 'thinking'
          ? 'thinking'
          : 'idle';

  const statusLabel =
    uiState === 'connecting'
      ? uiCopy.webCall.connecting
      : uiState === 'thinking'
        ? uiCopy.voiceStates.thinking
        : uiState === 'speaking'
          ? uiCopy.webCall.speaking
          : uiState === 'listening'
            ? uiCopy.webCall.listening
            : uiCopy.webCall.ended;

  const statusBadgeClass =
    uiState === 'connecting' || uiState === 'thinking'
      ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700/60'
      : uiState === 'speaking'
        ? 'bg-krmu-gold/25 text-krmu-navy border-krmu-gold/50 dark:bg-krmu-gold/20 dark:text-amber-200 dark:border-amber-500/40'
        : uiState === 'listening'
          ? 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700/60'
          : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const outerScale =
    uiState === 'speaking' ? 1 + Math.min(0.28, volumeLevel * 0.45) : 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={uiCopy.webCall.talkToKavya}
    >
      <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <KavyaAvatar size="sm" />
            <span className="font-display text-sm font-semibold text-krmu-navy truncate dark:text-white">
              Kavya
            </span>
            <span className="inline-flex items-center rounded-md bg-krmu-gold/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-krmu-navy uppercase dark:bg-krmu-gold/25 dark:text-amber-300">
              AI
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}
            >
              {isLive && (
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    uiState === 'connecting' || uiState === 'thinking'
                      ? 'bg-amber-500 animate-pulse'
                      : uiState === 'speaking'
                        ? 'bg-krmu-gold animate-pulse'
                        : 'bg-emerald-500 animate-pulse'
                  }`}
                />
              )}
              {statusLabel}
            </span>

            {!isLive && (
              <button
                type="button"
                onClick={onClose}
                aria-label={uiCopy.webCall.close}
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Central Pulsing Voice Orb & Timer */}
        <div className="my-5 flex flex-col items-center justify-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            {isLive && (
              <>
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full opacity-25 animate-ping ${
                    uiState === 'speaking'
                      ? 'bg-krmu-gold'
                      : uiState === 'listening'
                        ? 'bg-emerald-500'
                        : 'bg-amber-500'
                  }`}
                />
                <span
                  aria-hidden="true"
                  style={{ transform: `scale(${outerScale})` }}
                  className={`absolute inset-2 rounded-full transition-transform duration-150 ${
                    uiState === 'speaking'
                      ? 'bg-krmu-gold/25'
                      : uiState === 'listening'
                        ? 'bg-emerald-500/20'
                        : 'bg-amber-500/20'
                  }`}
                />
              </>
            )}

            <div
              className={`relative z-10 flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-colors ${
                uiState === 'speaking'
                  ? 'bg-krmu-gold text-slate-950'
                  : uiState === 'listening'
                    ? 'bg-krmu-navy text-krmu-gold ring-4 ring-emerald-500/30 dark:bg-krmu-navy-light'
                    : uiState === 'connecting' || uiState === 'thinking'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {uiState === 'speaking' ? (
                <Volume2 className="h-8 w-8 animate-pulse" />
              ) : uiState === 'connecting' || uiState === 'thinking' ? (
                <Loader2 className="h-8 w-8 animate-spin" />
              ) : isMuted ? (
                <MicOff className="h-8 w-8 text-rose-400" />
              ) : (
                <Mic className="h-8 w-8" />
              )}
            </div>
          </div>

          {/* Call Timer */}
          <p
            aria-label="Call duration"
            className="mt-4 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white"
          >
            {formatDuration(durationSeconds)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
            {statusLabel}
          </p>
        </div>

        {/* 4-state Voice Indicator (Listening, Thinking, Speaking, Idle) */}
        <div className="mb-4">
          <VoiceStateIndicator activeState={voiceVisualState} uiCopy={uiCopy} />
        </div>

        {/* Friendly Error Notice */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-center text-xs font-medium text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5">
          {isLive ? (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={isMuted}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold ${
                  isMuted
                    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isMuted ? (
                  <>
                    <MicOff className="h-4 w-4" />
                    <span>{uiCopy.webCall.unmute}</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    <span>{uiCopy.webCall.mute}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onEndCall}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
              >
                <PhoneOff className="h-4 w-4" />
                <span>{uiCopy.webCall.endCall}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onStartAgain}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-krmu-navy px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-krmu-navy-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
              >
                <Mic className="h-4 w-4" />
                <span>{uiCopy.webCall.callAgain}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {uiCopy.webCall.close}
              </button>
            </>
          )}
        </div>

        {/* Headphone tip, session call count (last 1m) & Voice AI disclaimer */}
        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
          <p className="inline-flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <Headphones className="h-3.5 w-3.5 text-krmu-gold" />
            <span>{uiCopy.webCall.headphoneTip}</span>
          </p>
          <p className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
            {uiCopy.webCall.sessionCallsLastMinLabel} {sessionCallsLastMinute}
          </p>
          <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
            {uiCopy.webCall.footerNote}
          </p>
        </div>
      </div>
    </div>
  );
}
