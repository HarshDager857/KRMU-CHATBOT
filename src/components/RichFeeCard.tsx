import { IndianRupee } from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import type { ProgrammeCatalogItem } from '../utils/programmeCatalog';

interface RichFeeCardsProps {
  cards: ProgrammeCatalogItem[];
  uiCopy: UiCopy;
}

export function RichFeeCards({ cards, uiCopy }: RichFeeCardsProps) {
  if (cards.length === 0) return null;

  return (
    <div className="mt-3 space-y-2.5" aria-label="Programme fee summary">
      {cards.map((card) => (
        <div
          key={card.id}
          className="rounded-xl border border-krmu-gold/35 bg-slate-50/90 p-3.5 dark:border-amber-500/30 dark:bg-slate-800/70"
        >
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="font-display text-xs sm:text-[13px] font-semibold text-krmu-navy dark:text-white">
                {card.name}
              </h4>

              <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    {uiCopy.feeCard.duration}
                  </dt>
                  <dd className="text-xs font-medium text-slate-800 dark:text-slate-100">
                    {card.duration}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    {uiCopy.feeCard.feePerYear}
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-krmu-navy tabular-nums dark:text-amber-300">
                    {card.feePerYearDisplay}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                    {uiCopy.feeCard.approxTotal}
                  </dt>
                  <dd className="font-mono text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                    {card.approxTotalDisplay}
                  </dd>
                </div>
              </dl>

              <p className="mt-2.5 border-t border-slate-200/80 pt-2 text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:text-slate-300">
                {uiCopy.feeCard.note}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
