import { useState } from 'react';

const KRMU_LOGO_SRC = '/assets/krmu-logo.jpg';

/**
 * Official K.R. Mangalam University emblem inside a crisp white circular badge.
 */
export function KrmuLogo({ className = 'w-9 h-9' }: { className?: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <div
        className={`${className} shrink-0 rounded-full bg-krmu-navy text-krmu-gold font-display text-xs font-bold flex items-center justify-center ring-1 ring-krmu-gold/50`}
        aria-hidden="true"
      >
        KR
      </div>
    );
  }

  return (
    <div
      className={`${className} shrink-0 rounded-full bg-white p-1 sm:p-1.5 flex items-center justify-center overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700`}
    >
      <img
        src={KRMU_LOGO_SRC}
        alt="K.R. Mangalam University logo"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

/**
 * Kavya assistant avatar using the official KRMU logo inside a padded white circle.
 */
export function KavyaAvatar({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClasses = size === 'sm' ? 'w-9 h-9' : 'w-10 h-10';

  if (imgFailed) {
    return (
      <div
        className={`${sizeClasses} shrink-0 rounded-full bg-gradient-to-br from-krmu-navy to-krmu-navy-light text-white font-display text-xs font-semibold flex items-center justify-center ring-2 ring-krmu-gold/50`}
        aria-hidden="true"
      >
        K
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} shrink-0 rounded-full bg-white p-1.5 flex items-center justify-center overflow-hidden ring-2 ring-krmu-gold/50 dark:ring-krmu-gold/60`}
    >
      <img
        src={KRMU_LOGO_SRC}
        alt="Kavya, KRMU Helpdesk Assistant"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}
