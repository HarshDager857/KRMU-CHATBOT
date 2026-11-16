import { CircleDot, Loader2, Mic, Square, Volume2 } from 'lucide-react';
import type { UiCopy } from '../i18n/translations';

export type VoiceVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

const ALL_STATES: VoiceVisualState[] = ['listening', 'thinking', 'speaking', 'idle'];

interface VoiceStateMeta {
  labelKey: keyof UiCopy['voiceStates'];
  activeClasses: string;
  dotClasses: string;
}

const STATE_META: Record<VoiceVisualState, VoiceStateMeta> = {
  listening: {
    labelKey: 'listening',
    activeClasses:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-200',
    dotClasses: 'bg-emerald-500 animate-ping',
  },
  thinking: {
    labelKey: 'thinking',
    activeClasses:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200',
    dotClasses: 'bg-amber-500 animate-pulse',
  },
  speaking: {
    labelKey: 'speaking',
    activeClasses:
      'border-krmu-gold/60 bg-krmu-gold/20 text-krmu-navy dark:border-amber-500/50 dark:bg-krmu-gold/20 dark:text-amber-200',
    dotClasses: 'bg-krmu-gold animate-pulse',
  },
  idle: {
    labelKey: 'idle',
    activeClasses:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
    dotClasses: 'bg-slate-400',
  },
};

export function VoiceStateIcon({
  state,
  className = 'h-3.5 w-3.5',
}: {
  state: VoiceVisualState;
  className?: string;
}) {
  switch (state) {
    case 'listening':
      return <Mic className={`${className} animate-pulse`} />;
    case 'thinking':
      return <Loader2 className={`${className} animate-spin`} />;
    case 'speaking':
      return <Volume2 className={`${className} animate-pulse`} />;
    case 'idle':
    default:
      return <CircleDot className={className} />;
  }
}

function SpeakingBars({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
      <span className="w-0.5 h-1.5 rounded-full bg-current animate-bounce [animation-delay:-0.2s]" />
      <span className="w-0.5 h-3 rounded-full bg-current animate-bounce [animation-delay:-0.1s]" />
      <span className="w-0.5 h-2 rounded-full bg-current animate-bounce" />
    </span>
  );
}

/**
 * Displays the 4 voice states (Listening, Thinking, Speaking, Idle) with each
 * state's own label, icon, and animation, plus optional Stop button when speaking.
 */
export function VoiceStateIndicator({
  activeState,
  uiCopy,
  compact = false,
  onStopSpeaking,
}: {
  activeState: VoiceVisualState;
  uiCopy: UiCopy;
  compact?: boolean;
  onStopSpeaking?: () => void;
}) {
  if (compact) {
    return (
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_STATES.map((state) => {
            const isActive = activeState === state;
            const meta = STATE_META[state];
            return (
              <span
                key={state}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                  isActive
                    ? `${meta.activeClasses} shadow-2xs`
                    : 'border-transparent bg-transparent text-slate-400 opacity-70 dark:text-slate-500'
                }`}
              >
                <VoiceStateIcon state={state} className="h-3 w-3 shrink-0" />
                <span>{uiCopy.voiceStates[meta.labelKey]}</span>
                {isActive && state === 'speaking' && <SpeakingBars active />}
                {isActive && state === 'listening' && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {activeState === 'speaking' && onStopSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>{uiCopy.stop}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className="grid grid-cols-4 gap-1.5"
      role="status"
      aria-live="polite"
      aria-label={`Voice state: ${uiCopy.voiceStates[STATE_META[activeState].labelKey]}`}
    >
      {ALL_STATES.map((state) => {
        const isActive = activeState === state;
        const meta = STATE_META[state];
        return (
          <div
            key={state}
            className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 text-[11px] font-medium transition-all ${
              isActive
                ? `${meta.activeClasses} shadow-2xs`
                : 'border-slate-200/80 bg-slate-50/70 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-500'
            }`}
          >
            <VoiceStateIcon state={state} className="h-3 w-3 shrink-0" />
            <span className="truncate">{uiCopy.voiceStates[meta.labelKey]}</span>
            {isActive && state === 'speaking' && <SpeakingBars active />}
          </div>
        );
      })}
    </div>
  );
}
