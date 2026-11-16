import { AlertTriangle, Lock, LogOut, ShieldCheck, X } from 'lucide-react';
import type { UserAccountRecord } from '../types/platform';

interface StaffAuthGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  signedInUser: { uid: string; email: string; displayName: string } | null;
  userAccount: UserAccountRecord | null;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignInForStaff: () => void;
  onSignOut: () => void;
  onEnterStaffDashboard: () => void;
}

export function StaffAuthGateModal({
  isOpen,
  onClose,
  signedInUser,
  userAccount,
  authLoading,
  authError,
  onGoogleSignInForStaff,
  onSignOut,
  onEnterStaffDashboard,
}: StaffAuthGateModalProps) {
  if (!isOpen) return null;

  const isStaffOrAdmin =
    userAccount?.role === 'staff' || userAccount?.role === 'admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-auth-gate-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-krmu-navy text-krmu-gold dark:bg-krmu-gold dark:text-slate-950">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="staff-auth-gate-title"
                className="font-display text-sm sm:text-base font-semibold text-krmu-navy dark:text-white"
              >
                Staff &amp; Admin Access
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Requires Google Sign-In + Firestore <span className="font-mono">staff</span> or <span className="font-mono">admin</span> role
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close staff access modal"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {!signedInUser ? (
            <>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Sign in with your authorised Google account. Access is verified against the <span className="font-mono font-semibold">users</span> collection in Firestore and enforced by security rules — roles cannot be changed by the client.
              </p>

              {authError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {authError}
                </p>
              )}

              <button
                type="button"
                disabled={authLoading}
                onClick={onGoogleSignInForStaff}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-krmu-navy-light disabled:opacity-60 dark:bg-krmu-gold dark:text-slate-950"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            </>
          ) : isStaffOrAdmin ? (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                <p className="font-semibold">Verified Staff Access</p>
                <p className="mt-0.5">
                  Signed in as <strong>{signedInUser.email}</strong> · Role:{' '}
                  <span className="font-mono font-bold uppercase">{userAccount?.role}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onEnterStaffDashboard}
                className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-krmu-navy px-4 py-2 text-xs font-semibold text-white hover:bg-krmu-navy-light dark:bg-krmu-gold dark:text-slate-950"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Open Admissions Staff Dashboard</span>
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200 space-y-1.5">
                <p className="inline-flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Staff or Admin Role Required</span>
                </p>
                <p className="leading-relaxed">
                  You are signed in as <strong>{signedInUser.email}</strong> with role{' '}
                  <span className="font-mono font-semibold uppercase">
                    {userAccount?.role || 'applicant'}
                  </span>
                  . Only accounts promoted to <span className="font-mono font-semibold">staff</span> or{' '}
                  <span className="font-mono font-semibold">admin</span> by an administrator in Firestore can open the Staff Dashboard or read escalations.
                </p>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out and switch Google account</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
