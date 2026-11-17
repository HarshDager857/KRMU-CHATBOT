import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Send, Volume2, VolumeX } from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import type { JourneyMode, VoiceLang } from '../types/chat';
import {
  VoiceStateIcon,
  VoiceStateIndicator,
  type VoiceVisualState,
} from './VoiceStateIndicator';

interface ChatInputProps {
  onSend: (text: string) => void;
  isBusy: boolean;
  isSpeakingReply: boolean;
  onStopSpeaking: () => void;
  voiceLang: VoiceLang;
  onChangeVoiceLang: (lang: VoiceLang) => void;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
  journeyMode: JourneyMode;
  uiCopy: UiCopy;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function ChatInput({
  onSend,
  isBusy,
  isSpeakingReply,
  onStopSpeaking,
  voiceLang,
  onChangeVoiceLang,
  autoSpeak,
  onToggleAutoSpeak,
  speechRecognitionSupported,
  speechSynthesisSupported,
  journeyMode,
  uiCopy,
}: ChatInputProps) {
  const [text, setText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [inputNotice, setInputNotice] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const modePlaceholder =
    journeyMode === 'new_student'
      ? uiCopy.journey.newStudentInputPlaceholder
      : uiCopy.journey.admissionInputPlaceholder;

  // Auto-resize textarea from 48px minimum up to 4 lines (~112px) with no scrollbar arrows below 4 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = '48px';
    const maxHeight = 112;
    const nextHeight = Math.max(48, Math.min(el.scrollHeight, maxHeight));
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [text]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const submitMessage = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setInputNotice(uiCopy.emptyInputNotice);
      return;
    }
    if (isBusy) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setInputNotice('');
    onSend(trimmed);
    setText('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitMessage();
    }
  };

  const toggleMicrophone = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    setInputNotice('');
    try {
      const recognition = new Ctor();
      recognition.lang = voiceLang;
      recognition.interimResults = true;
      recognition.continuous = false;

      const baseText = text.trim();

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const combined = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
        setText(combined);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setInputNotice('Microphone access was blocked. Please allow mic permission in your browser.');
        } else if (event.error !== 'aborted') {
          setInputNotice('Could not capture voice cleanly. Please try speaking again.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setInputNotice('Voice input could not start in this browser.');
    }
  };

  const voiceVisualState: VoiceVisualState = isListening
    ? 'listening'
    : isSpeakingReply
      ? 'speaking'
      : isBusy
        ? 'thinking'
        : 'idle';

  const micButtonClass =
    voiceVisualState === 'listening'
      ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/25'
      : voiceVisualState === 'thinking'
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
        : voiceVisualState === 'speaking'
          ? 'bg-krmu-gold/25 text-krmu-navy dark:text-amber-300'
          : 'text-slate-600 hover:bg-slate-200/70 hover:text-krmu-navy dark:text-slate-300 dark:hover:bg-slate-700';

  const isNewStudent = journeyMode === 'new_student';
  const inputBoxFocusClass = isNewStudent
    ? 'focus-within:border-teal-600/70 focus-within:ring-teal-500/15 dark:focus-within:border-teal-400'
    : 'focus-within:border-krmu-navy/60 focus-within:ring-krmu-navy/10 dark:focus-within:border-krmu-gold';

  return (
    <div className="shrink-0 border-t border-slate-200/75 bg-white/95 backdrop-blur-md px-4 pt-3 pb-3 sm:px-10 sm:pt-3.5 sm:pb-4 lg:px-16 dark:border-slate-800/80 dark:bg-slate-900/95">
      <div className="mx-auto max-w-[760px]">
        {(speechRecognitionSupported || speechSynthesisSupported) &&
          (isListening || isSpeakingReply) && (
            <div className="mb-2.5">
              <VoiceStateIndicator
                activeState={voiceVisualState}
                uiCopy={uiCopy}
                compact
                onStopSpeaking={isSpeakingReply ? onStopSpeaking : undefined}
              />
            </div>
          )}

        {inputNotice && (
          <p
            role="status"
            className="mb-2 text-xs font-medium text-amber-700 dark:text-amber-300"
          >
            {inputNotice}
          </p>
        )}

        <div className={`flex flex-col sm:flex-row sm:items-end gap-1.5 sm:gap-2 rounded-2xl border border-slate-200/85 bg-slate-50/75 p-2 shadow-2xs transition-colors focus-within:bg-white focus-within:ring-2 dark:border-slate-700/80 dark:bg-slate-800/75 dark:focus-within:bg-slate-800 ${inputBoxFocusClass}`}>
          {/* Desktop EN/HI language toggle + Mic button */}
          <div className="hidden sm:flex items-center gap-1.5 pb-0.5 pl-0.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onChangeVoiceLang(voiceLang === 'en-IN' ? 'hi-IN' : 'en-IN')
              }
              title={`Language: ${
                voiceLang === 'en-IN' ? 'English (EN)' : 'Hindi (HI)'
              }. Click to switch.`}
              aria-label={`Switch language, current ${
                voiceLang === 'en-IN' ? 'English' : 'Hindi'
              }`}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200/85 bg-white px-2.5 text-[11px] font-mono font-semibold text-slate-700 transition-colors hover:border-krmu-gold hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {voiceLang === 'en-IN' ? 'EN' : 'HI'}
            </button>

            {speechRecognitionSupported && (
              <button
                type="button"
                onClick={toggleMicrophone}
                disabled={isBusy}
                aria-label={isListening ? 'Stop voice recording' : 'Start voice input'}
                aria-pressed={isListening}
                title={
                  isListening
                    ? `${uiCopy.voiceStates.listening}... tap to stop`
                    : `${uiCopy.voiceStates[voiceVisualState]} — Speak in ${voiceLang === 'en-IN' ? 'English' : 'Hindi'}`
                }
                className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold disabled:opacity-50 ${micButtonClass}`}
              >
                <VoiceStateIcon state={voiceVisualState} className="h-4 w-4" />
              </button>
            )}
          </div>

          <label htmlFor="krmu-chat-input" className="sr-only">
            {modePlaceholder}
          </label>
          <textarea
            id="krmu-chat-input"
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (inputNotice) setInputNotice('');
            }}
            onKeyDown={handleKeyDown}
            placeholder={isListening ? uiCopy.listeningPlaceholder : modePlaceholder}
            className="min-h-[44px] max-h-[112px] w-full sm:flex-1 resize-none bg-transparent px-2.5 py-2 text-base leading-[1.6] text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-white dark:placeholder:text-slate-400"
          />

          {/* Bottom control row on mobile (< sm), right-side controls on sm+ */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 px-1 pb-0.5 sm:px-0 sm:pr-0.5 shrink-0">
            <div className="flex items-center gap-1.5 sm:hidden">
              <button
                type="button"
                onClick={() =>
                  onChangeVoiceLang(voiceLang === 'en-IN' ? 'hi-IN' : 'en-IN')
                }
                aria-label={`Switch language, current ${
                  voiceLang === 'en-IN' ? 'English' : 'Hindi'
                }`}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-mono font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {voiceLang === 'en-IN' ? 'EN' : 'HI'}
              </button>
              {speechRecognitionSupported && (
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  disabled={isBusy}
                  aria-label={isListening ? 'Stop voice recording' : 'Start voice input'}
                  aria-pressed={isListening}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors disabled:opacity-50 ${micButtonClass}`}
                >
                  <VoiceStateIcon state={voiceVisualState} className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {speechSynthesisSupported && (
                <button
                  type="button"
                  onClick={onToggleAutoSpeak}
                  aria-label={autoSpeak ? 'Mute voice replies' : 'Auto-read replies aloud'}
                  aria-pressed={autoSpeak}
                  title={autoSpeak ? 'Auto-read replies: On' : 'Auto-read replies: Off'}
                  className={`inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold ${
                    autoSpeak
                      ? 'bg-krmu-gold/20 text-krmu-navy dark:text-amber-300'
                      : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                  }`}
                >
                  {autoSpeak ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={submitMessage}
                disabled={isBusy}
                aria-label="Send message"
                title="Send (Enter)"
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-xl bg-krmu-navy text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold dark:bg-krmu-gold dark:text-slate-950 dark:hover:bg-krmu-gold-hover"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <p
          title={`${uiCopy.disclaimer} ${uiCopy.lastUpdatedNote}`}
          className="mt-2 text-center text-[11px] sm:text-xs leading-snug text-slate-500 dark:text-slate-400"
        >
          {uiCopy.disclaimer}
        </p>
      </div>
    </div>
  );
}
