import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface MultiSelectOption {
  id: string;
  label: string;
}

interface MultiSelectDropdownProps {
  id?: string;
  label?: string;
  placeholder?: string;
  options: MultiSelectOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  disabled?: boolean;
  maxPreviewCount?: number;
  showSelectAllClear?: boolean;
}

export function MultiSelectDropdown({
  id,
  label,
  placeholder = 'Select options...',
  options,
  selectedIds,
  onChange,
  disabled = false,
  maxPreviewCount = 2,
  showSelectAllClear = false,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toggleItem = (optionId: string) => {
    if (selectedIds.includes(optionId)) {
      onChange(selectedIds.filter((item) => item !== optionId));
    } else {
      onChange([...selectedIds, optionId]);
    }
  };

  const selectedLabels = options
    .filter((opt) => selectedIds.includes(opt.id))
    .map((opt) => opt.label);

  const summaryText =
    selectedLabels.length === 0
      ? placeholder
      : selectedLabels.length <= maxPreviewCount
        ? selectedLabels.join(', ')
        : `${selectedLabels.slice(0, maxPreviewCount).join(', ')} (+${selectedLabels.length - maxPreviewCount})`;

  return (
    <div ref={containerRef} className="relative">
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          {label}
        </label>
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm text-slate-900 transition-colors hover:border-krmu-navy/40 focus:border-krmu-navy focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-krmu-gold"
      >
        <span
          className={`min-w-0 truncate ${
            selectedLabels.length === 0
              ? 'text-slate-400 dark:text-slate-500'
              : 'font-medium text-slate-800 dark:text-slate-100'
          }`}
        >
          {summaryText}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 right-0 z-40 mt-1.5 max-h-64 overflow-y-auto chat-scroll rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {showSelectAllClear && options.length > 0 && (
            <div className="mb-1 flex items-center justify-between gap-2 border-b border-slate-100 px-2 pb-1.5 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onChange(options.map((o) => o.id))}
                className="min-h-[34px] rounded-lg px-2 py-1 text-xs font-semibold text-krmu-navy hover:bg-slate-100 dark:text-amber-300 dark:hover:bg-slate-800"
              >
                Select all ({options.length})
              </button>
              <button
                type="button"
                onClick={() => onChange([])}
                className="min-h-[34px] rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear
              </button>
            </div>
          )}

          {options.map((opt) => {
            const active = selectedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => toggleItem(opt.id)}
                className={`flex min-h-[44px] sm:min-h-[38px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs sm:text-sm transition-colors ${
                  active
                    ? 'bg-krmu-navy/8 font-medium text-krmu-navy dark:bg-amber-500/15 dark:text-amber-200'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                    active
                      ? 'border-krmu-navy bg-krmu-navy text-white dark:border-krmu-gold dark:bg-krmu-gold dark:text-slate-950'
                      : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                  }`}
                  aria-hidden="true"
                >
                  {active && <Check className="h-3 w-3 stroke-[2.5]" />}
                </span>
                <span className="min-w-0 flex-1 break-words">{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
