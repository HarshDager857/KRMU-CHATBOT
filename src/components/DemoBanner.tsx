import { AlertTriangle } from 'lucide-react';
import { UI_TRANSLATIONS, type UiCopy } from '../i18n/translations';

interface DemoBannerProps {
  detail?: string;
  uiCopy?: UiCopy;
}

export function DemoBanner({
  detail,
  uiCopy = UI_TRANSLATIONS['en-IN'],
}: DemoBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950 shadow-2xs dark:border-amber-700/70 dark:bg-amber-950/55 dark:text-amber-100"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        <span>{uiCopy.platform.demoBanner.title}</span>
      </div>
      {detail && (
        <span className="text-[11px] font-normal text-amber-900 dark:text-amber-200">
          {detail}
        </span>
      )}
    </div>
  );
}
