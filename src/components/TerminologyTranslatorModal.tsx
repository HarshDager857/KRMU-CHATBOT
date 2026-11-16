import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Search, Sparkles, X } from 'lucide-react';
import {
  UNIVERSITY_TERMINOLOGY_GLOSSARY,
  type TerminologySourceLabel,
} from '../data/terminologyGlossary';

interface TerminologyTranslatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAskInChat?: (question: string) => void;
}

type SourceFilter = 'all' | TerminologySourceLabel;

export function TerminologyTranslatorModal({
  isOpen,
  onClose,
  onAskInChat,
}: TerminologyTranslatorModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return UNIVERSITY_TERMINOLOGY_GLOSSARY.filter((entry) => {
      if (sourceFilter !== 'all' && entry.sourceLabel !== sourceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        (entry.shortTitle && entry.shortTitle.toLowerCase().includes(q)) ||
        entry.aliases.some((a) => a.toLowerCase().includes(q)) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.krmuExample.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, sourceFilter]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terminology-translator-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="terminology-translator-title"
                className="font-display text-base sm:text-lg font-semibold text-krmu-navy dark:text-white"
              >
                University Terminology Translator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simple definitions and KRMU examples, clearly tagged by whether they come from
                retrieved official KRMU documents.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close University Terminology Translator"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search terms (e.g., CGPA, ERP, CBCS, backlog, SWAYAM, ABC)..."
              aria-label="Search university terms"
              className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-krmu-gold focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by source status">
              <button
                type="button"
                onClick={() => setSourceFilter('all')}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  sourceFilter === 'all'
                    ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                All ({UNIVERSITY_TERMINOLOGY_GLOSSARY.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('Official KRMU definition')}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  sourceFilter === 'Official KRMU definition'
                    ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Official KRMU definition
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('General explanation, confirm in the handbook')}
                className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  sourceFilter === 'General explanation, confirm in the handbook'
                    ? 'border-amber-700 bg-amber-700 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                General explanation
              </button>
            </div>

            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              Showing {filteredEntries.length} of {UNIVERSITY_TERMINOLOGY_GLOSSARY.length}
            </span>
          </div>
        </div>

        {/* Glossary List */}
        <div className="flex-1 overflow-y-auto chat-scroll p-5 space-y-3">
          {filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              No matching terms found for &ldquo;{searchQuery}&rdquo;. Try clearing the search box or
              switching the filter above.
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const isOfficial = entry.sourceLabel === 'Official KRMU definition';
              return (
                <article
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 dark:border-slate-800 dark:bg-slate-900/70"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white">
                        {entry.term}
                      </h3>
                      {entry.shortTitle && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.shortTitle}
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        isOfficial
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/45 dark:text-emerald-300'
                          : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/45 dark:text-amber-200'
                      }`}
                    >
                      {entry.sourceLabel}
                    </span>
                  </div>

                  <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed dark:text-slate-200">
                    {entry.definition}
                  </p>

                  <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <span className="font-semibold text-krmu-navy dark:text-amber-300">
                      KRMU example:{' '}
                    </span>
                    {entry.krmuExample}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{entry.sourceCitation}</span>

                    {onAskInChat && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onAskInChat(`What is ${entry.term}?`);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-krmu-navy hover:underline dark:text-amber-300"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>Ask in chat</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
