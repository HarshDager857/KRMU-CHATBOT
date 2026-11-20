import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Bell,
  Check,
  ChevronDown,
  Download,
  Home,
  Lock,
  LogOut,
  Menu,
  Moon,
  MoreVertical,
  Plus,
  Presentation,
  Share2,
  ShieldCheck,
  Sun,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import type { UiCopy } from '../i18n/translations';
import type { JourneyMode, VoiceLang } from '../types/chat';
import type { CommunitySubView } from '../types/community';
import type {
  PlatformView,
  TrustPageId,
  UserAccountRecord,
} from '../types/platform';
import { KrmuLogo } from './KrmuLogo';

interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNewChat: () => void;
  onDownloadChat: () => void;
  onOpenMobileMenu: () => void;
  hasMessages: boolean;
  journeyMode: JourneyMode;
  onSwitchJourneyMode: (targetMode?: JourneyMode) => void;
  uiCopy: UiCopy;
  voiceLang: VoiceLang;
  onChangeVoiceLang: (lang: VoiceLang) => void;
  platformView: PlatformView;
  onReturnToHub: () => void;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  userAccount: UserAccountRecord | null;
  onRequestSignIn: () => void;
  onSignOut: () => void;
  onOpenTrustPage: (page: TrustPageId) => void;
  onOpenStaffDashboard: () => void;
  isAdmin?: boolean;
  onOpenDemoScript?: () => void;
  unreadNotifCount?: number;
  unreadNotifBadge?: string | null;
  onOpenCommunitySubView?: (subView: Exclude<CommunitySubView, null>) => void;
  modulesVisible?: boolean;
  onOpenStudentLogin?: () => void;
}

export function Header({
  darkMode,
  onToggleDarkMode,
  onNewChat,
  onDownloadChat,
  onOpenMobileMenu,
  hasMessages,
  journeyMode,
  onSwitchJourneyMode,
  uiCopy,
  voiceLang,
  onChangeVoiceLang,
  platformView,
  onReturnToHub,
  signedInUser,
  userAccount,
  onRequestSignIn,
  onSignOut,
  onOpenTrustPage,
  onOpenStaffDashboard,
  isAdmin = false,
  onOpenDemoScript,
  unreadNotifCount = 0,
  unreadNotifBadge = null,
  onOpenCommunitySubView,
  modulesVisible = false,
  onOpenStudentLogin,
}: HeaderProps) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const accountContainerRef = useRef<HTMLDivElement | null>(null);
  const accountSheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setOverflowOpen(false);
    setAccountOpen(false);
  }, [platformView]);

  useEffect(() => {
    if (!overflowOpen && !accountOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuContainerRef.current && !menuContainerRef.current.contains(target)) {
        setOverflowOpen(false);
      }
      if (
        accountContainerRef.current &&
        !accountContainerRef.current.contains(target) &&
        (!accountSheetRef.current || !accountSheetRef.current.contains(target))
      ) {
        setAccountOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOverflowOpen(false);
        setAccountOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [overflowOpen, accountOpen]);

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareTitle = inHelpdesk ? uiCopy.brandTitle : uiCopy.platform.header.platformTitle;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, url: shareUrl });
        setOverflowOpen(false);
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      setTimeout(() => {
        setShareCopied(false);
        setOverflowOpen(false);
      }, 900);
    } catch {
      setOverflowOpen(false);
    }
  };

  const inHelpdesk = platformView === 'helpdesk';
  const isStaffOrAdmin =
    isAdmin ||
    userAccount?.role === 'staff' ||
    userAccount?.role === 'moderator' ||
    userAccount?.role === 'admin';
  const hCopy = uiCopy.platform.header;

  const isNewStudent = journeyMode === 'new_student';
  const modeChipClasses = isNewStudent
    ? 'border-teal-300/80 bg-teal-50/80 text-teal-900 dark:border-teal-600/50 dark:bg-teal-950/50 dark:text-teal-200'
    : 'border-amber-300/80 bg-amber-50/75 text-krmu-navy dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200';
  const headerBorderClass = inHelpdesk
    ? isNewStudent
      ? 'border-b-2 border-b-teal-500/70 dark:border-b-teal-500/50'
      : 'border-b-2 border-b-amber-400/75 dark:border-b-amber-500/45'
    : 'border-b border-slate-200/80 dark:border-slate-800/80';

  return (
    <header className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md transition-colors dark:bg-slate-900/95 ${headerBorderClass}`}>
      <div className="flex min-h-14 sm:min-h-16 items-center justify-between gap-2 px-4 py-1.5 sm:px-6 lg:px-8">
        {/* Left: Mobile drawer trigger + Logo + Name */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          {inHelpdesk && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={uiCopy.openTopicsMenu}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-krmu-navy md:hidden dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToHub}
            title={hCopy.hubTitleAttr}
            className="flex min-w-0 items-center gap-2 sm:gap-3 rounded-lg py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-krmu-gold"
          >
            <KrmuLogo className="h-7 w-7 sm:h-9 sm:w-9 shrink-0" />
            <h1 className="font-display text-[13px] sm:text-base font-semibold leading-tight tracking-tight text-krmu-navy sm:whitespace-nowrap dark:text-white">
              {inHelpdesk ? uiCopy.brandTitle : hCopy.platformTitle}
            </h1>
          </button>
        </div>

        {/* Right: Mode chip (desktop), Language selector (desktop), Account menu, Theme toggle, Overflow three-dot menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {inHelpdesk && (
            <div className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs transition-colors ${modeChipClasses}`}>
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  isNewStudent ? 'bg-teal-500' : 'bg-krmu-gold'
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold">
                {isNewStudent
                  ? uiCopy.journey.newStudentModeLabel
                  : uiCopy.journey.admissionModeLabel}
              </span>
              <button
                type="button"
                onClick={() => onSwitchJourneyMode()}
                title={
                  isNewStudent
                    ? uiCopy.journey.admissionModeLabel
                    : uiCopy.journey.newStudentModeLabel
                }
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-slate-200/90 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                <span>{uiCopy.journey.switchLabel}</span>
              </button>
            </div>
          )}

          {/* Language Selector (Desktop inline) */}
          <div
            role="group"
            aria-label={uiCopy.platform.languageToggleLabel}
            className="hidden sm:inline-flex items-center rounded-xl border border-slate-200/80 bg-slate-50 p-0.5 text-xs font-medium dark:border-slate-700/80 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeVoiceLang('en-IN')}
              aria-pressed={voiceLang === 'en-IN'}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 transition-colors ${
                voiceLang === 'en-IN'
                  ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {uiCopy.platform.languageShortEn}
            </button>
            <button
              type="button"
              onClick={() => onChangeVoiceLang('hi-IN')}
              aria-pressed={voiceLang === 'hi-IN'}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 transition-colors ${
                voiceLang === 'hi-IN'
                  ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {uiCopy.platform.languageShortHi}
            </button>
          </div>

          {/* Account Menu (Mobile icon-only 44px, Desktop pill) */}
          <div className="relative" ref={accountContainerRef}>
            {signedInUser ? (
              <button
                type="button"
                onClick={() => {
                  setOverflowOpen(false);
                  setAccountOpen((o) => !o);
                }}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label={signedInUser.displayName}
                title={signedInUser.displayName}
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/70 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100/70 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <UserCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {signedInUser.displayName}
                </span>
                {modulesVisible && platformView === 'campus_community' && unreadNotifCount > 0 && unreadNotifBadge && (
                  <span
                    aria-label={`${unreadNotifBadge} unread notifications`}
                    className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums"
                  >
                    {unreadNotifBadge}
                  </span>
                )}
                <ChevronDown className="hidden sm:inline h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestSignIn}
                aria-label={hCopy.signIn}
                title={hCopy.signIn}
                className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-krmu-navy transition-colors hover:border-krmu-gold dark:border-slate-700 dark:bg-slate-800 dark:text-krmu-gold"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{hCopy.signIn}</span>
              </button>
            )}

            {accountOpen && signedInUser && (() => {
              const accountMenuContent = (
                <>
                  <div className="border-b border-slate-100 px-3 py-2 text-xs dark:border-slate-800">
                    <p className="font-semibold text-slate-900 truncate dark:text-white">
                      {signedInUser.email}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {hCopy.roleLabel}:{' '}
                      <span className="font-mono font-semibold uppercase text-krmu-navy dark:text-krmu-gold">
                        {userAccount?.role || 'applicant'}
                      </span>
                    </p>
                  </div>

                  {modulesVisible && platformView === 'campus_community' && onOpenCommunitySubView && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenCommunitySubView('profile');
                        }}
                        className="mt-1 flex w-full min-h-[44px] sm:min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <UserCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{uiCopy.platform.campusCommunity.tabs.profile}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenCommunitySubView('notifications');
                        }}
                        className={`mt-0.5 flex w-full min-h-[44px] sm:min-h-[40px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                          unreadNotifCount > 0
                            ? 'bg-amber-50 font-bold text-krmu-navy hover:bg-amber-100/80 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25'
                            : 'font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Bell className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{uiCopy.platform.campusCommunity.tabs.notifications}</span>
                        </span>
                        {unreadNotifCount > 0 && unreadNotifBadge && (
                          <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                            {unreadNotifBadge}
                          </span>
                        )}
                      </button>
                    </>
                  )}

                  {onOpenStudentLogin && !modulesVisible && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenStudentLogin();
                      }}
                      className="mt-1 flex w-full min-h-[38px] items-center rounded-lg px-3 py-1.5 text-left text-[11px] font-medium text-slate-600 underline underline-offset-2 hover:bg-slate-100 hover:text-krmu-navy dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-krmu-gold"
                    >
                      <span>I have my roll or admission number</span>
                    </button>
                  )}

                  {isStaffOrAdmin && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenStaffDashboard();
                      }}
                      className="mt-1 flex w-full min-h-[44px] sm:min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-krmu-navy hover:bg-slate-100 dark:text-krmu-gold dark:hover:bg-slate-800"
                    >
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{hCopy.openStaffDashboard}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenTrustPage('privacy');
                    }}
                    className="mt-0.5 flex w-full min-h-[44px] sm:min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{hCopy.privacyAndDelete}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setAccountOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full min-h-[44px] sm:min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{hCopy.signOut}</span>
                  </button>
                </>
              );

              return (
                <>
                  {/* Desktop dropdown */}
                  <div
                    role="menu"
                    className="hidden sm:block absolute right-0 mt-2 w-60 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
                  >
                    {accountMenuContent}
                  </div>

                  {/* Mobile bottom sheet (portaled to body so header backdrop-blur never traps fixed positioning) */}
                  {typeof document !== 'undefined' &&
                    createPortal(
                      <div className="sm:hidden">
                        <div
                          className="fixed inset-0 z-40 bg-slate-950/45"
                          aria-hidden="true"
                          onClick={() => setAccountOpen(false)}
                        />
                        <div
                          ref={accountSheetRef}
                          role="menu"
                          aria-label={signedInUser.displayName}
                          className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl border-t border-slate-200 bg-white p-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl dark:border-slate-700 dark:bg-slate-900"
                        >
                          <div
                            className="mx-auto mb-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700"
                            aria-hidden="true"
                          />
                          {accountMenuContent}
                        </div>
                      </div>,
                      document.body,
                    )}
                </>
              );
            })()}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? uiCopy.lightMode : uiCopy.darkMode}
            aria-label={darkMode ? uiCopy.lightMode : uiCopy.darkMode}
            className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-krmu-navy shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Single Overflow (Three-Dot) Menu — visible on both desktop and mobile */}
          <div className="relative" ref={menuContainerRef}>
            <button
              type="button"
              onClick={() => {
                setAccountOpen(false);
                setOverflowOpen((open) => !open);
              }}
              aria-label={uiCopy.moreOptions}
              aria-expanded={overflowOpen}
              aria-haspopup="menu"
              title={uiCopy.moreOptions}
              className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-krmu-navy dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {overflowOpen && (
              <div
                role="menu"
                aria-label={uiCopy.moreOptions}
                className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
              >
                {inHelpdesk && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
                        onNewChat();
                      }}
                      className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>{uiCopy.newChat}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      disabled={!hasMessages}
                      onClick={() => {
                        setOverflowOpen(false);
                        onDownloadChat();
                      }}
                      className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 disabled:pointer-events-none dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Download className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>{uiCopy.downloadChat}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleShare()}
                  className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {shareCopied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-700 dark:text-emerald-300">Link copied</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      <span>Share</span>
                    </>
                  )}
                </button>

                {platformView !== 'hub' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onReturnToHub();
                    }}
                    className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Home className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <span>{hCopy.platformHub}</span>
                  </button>
                )}

                {isAdmin && onOpenDemoScript && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenDemoScript();
                    }}
                    className="flex w-full min-h-[44px] sm:min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                  >
                    <Presentation className="h-4 w-4" aria-hidden="true" />
                    <span>{hCopy.demoScript}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile secondary bar (< sm): Mode chip + Language selector with >= 44px tap targets and 16px side padding */}
      <div className="flex sm:hidden items-center justify-between gap-2 border-t border-slate-100/90 px-4 py-1.5 dark:border-slate-800/70">
        {inHelpdesk ? (
          <button
            type="button"
            onClick={() => onSwitchJourneyMode()}
            className={`inline-flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${modeChipClasses}`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                isNewStudent ? 'bg-teal-500' : 'bg-krmu-gold'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {isNewStudent
                ? uiCopy.journey.newStudentModeLabel
                : uiCopy.journey.admissionModeLabel}
            </span>
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </button>
        ) : (
          <span />
        )}

        <div
          role="group"
          aria-label={uiCopy.platform.languageToggleLabel}
          className="inline-flex shrink-0 items-center rounded-xl border border-slate-200/80 bg-slate-50 p-0.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
        >
          <button
            type="button"
            onClick={() => onChangeVoiceLang('en-IN')}
            aria-pressed={voiceLang === 'en-IN'}
            className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 transition-colors ${
              voiceLang === 'en-IN'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {uiCopy.platform.languageShortEn}
          </button>
          <button
            type="button"
            onClick={() => onChangeVoiceLang('hi-IN')}
            aria-pressed={voiceLang === 'hi-IN'}
            className={`min-h-[44px] min-w-[44px] rounded-lg px-2.5 transition-colors ${
              voiceLang === 'hi-IN'
                ? 'bg-krmu-navy text-white dark:bg-krmu-gold dark:text-slate-950'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {uiCopy.platform.languageShortHi}
          </button>
        </div>
      </div>
    </header>
  );
}
