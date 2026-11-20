import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import type { CommunityTopicId } from '../types/community';

export const FEED_TOPIC_ORDER: CommunityTopicId[] = [
  'academics',
  'campus-life',
  'careers',
  'placements',
  'tech',
  'well-being',
];

const DEMO_RELATIVE_OFFSET_HOURS: Record<string, number> = {
  demo_post_1: 96, // 4 days ago
  demo_post_2: 48, // 2 days ago
  demo_post_3: 24, // 1 day ago
  demo_post_4: 5, // 5 hours ago
  demo_comment_1: 72, // 3 days ago
  demo_comment_2: 24, // 1 day ago
};

export function resolveCommunityItemDateIso(
  id: string,
  createdAtIso: string,
  isDemo?: boolean,
): string {
  if (!isDemo) return createdAtIso;
  if (!createdAtIso || createdAtIso.startsWith('2025-08-')) {
    const offsetHours = DEMO_RELATIVE_OFFSET_HOURS[id] ?? 48;
    return new Date(Date.now() - offsetHours * 60 * 60 * 1000).toISOString();
  }
  return createdAtIso;
}

export function formatRelativeTime(iso: string): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return iso.slice(0, 10);

  const diffSeconds = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return diffMinutes === 1 ? '1 minute ago' : `${diffMinutes} minutes ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return diffHours === 1 ? '1 hour ago' : `${diffHours} hours ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return diffDays === 1 ? '1 day ago' : `${diffDays} days ago`;
  }

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) {
    return diffWeeks === 1 ? '1 week ago' : `${diffWeeks} weeks ago`;
  }

  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function ExpandablePostBody({ body }: { body: string }) {
  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const bodyRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el || expanded) return;

    const measure = () => {
      if (!bodyRef.current || expanded) return;
      setIsClamped(bodyRef.current.scrollHeight > bodyRef.current.clientHeight + 2);
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [body, expanded]);

  return (
    <div className="mt-2">
      <p
        ref={bodyRef}
        className={`whitespace-pre-line text-base leading-relaxed text-slate-700 dark:text-slate-300 ${
          expanded ? '' : 'line-clamp-3'
        }`}
      >
        {body}
      </p>
      {(isClamped || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs font-semibold text-krmu-navy hover:underline dark:text-krmu-gold"
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}

export interface CardActionMenuItem {
  id: string;
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger' | 'positive';
}

export function CardActionMenu({
  label,
  items,
}: {
  label: string;
  items: CardActionMenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-48 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
              className={`flex min-h-[36px] w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                item.tone === 'danger'
                  ? 'text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50'
                  : item.tone === 'positive'
                    ? 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FeedSkeletonList() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading posts">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-3.5 w-36 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-2.5 w-52 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
            </div>
            <div className="h-5 w-20 rounded-md bg-slate-100 dark:bg-slate-800" />
          </div>
          <div className="mt-4 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-2.5 space-y-2">
            <div className="h-3.5 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-11/12 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3.5 w-2/3 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
          <div className="mt-4 flex gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="h-7 w-14 rounded-lg bg-slate-100 dark:bg-slate-800" />
            <div className="h-7 w-16 rounded-lg bg-slate-100 dark:bg-slate-800" />
            <div className="h-7 w-16 rounded-lg bg-slate-100 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DirectoryGridSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading items"
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-2.5 w-24 rounded bg-slate-100 dark:bg-slate-800/70" />
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
          <div className="mt-4 h-8 w-24 rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}
