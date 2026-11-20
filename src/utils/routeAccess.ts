import type { PlatformView } from '../types/platform';

export type GatedModuleTarget = 'student_dashboard' | 'campus_community';

const STUDENT_DASHBOARD_SLUGS = new Set([
  'student-dashboard',
  'student_dashboard',
  'studentdashboard',
  'dashboard',
  'student-portal',
  'student_portal',
]);

const CAMPUS_COMMUNITY_SLUGS = new Set([
  'campus-community',
  'campus_community',
  'campuscommunity',
  'community',
]);

function normalizeRouteToken(raw: string | null | undefined): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

function matchGatedSlug(token: string): GatedModuleTarget | null {
  if (!token) return null;
  if (STUDENT_DASHBOARD_SLUGS.has(token)) return 'student_dashboard';
  if (CAMPUS_COMMUNITY_SLUGS.has(token)) return 'campus_community';
  return null;
}

export function extractRequestedGatedModule(input: {
  pathname?: string;
  search?: string;
  hash?: string;
}): GatedModuleTarget | null {
  const pathSegments = (input.pathname || '')
    .split('/')
    .map((s) => normalizeRouteToken(s))
    .filter(Boolean);

  for (const seg of pathSegments) {
    const matched = matchGatedSlug(seg);
    if (matched) return matched;
  }

  const hashToken = normalizeRouteToken(input.hash);
  if (hashToken) {
    const firstHashPart = hashToken.split(/[/?&]/)[0] || hashToken;
    const matched = matchGatedSlug(firstHashPart);
    if (matched) return matched;
  }

  const searchParams = new URLSearchParams(input.search || '');
  for (const paramName of ['view', 'module', 'page', 'tab']) {
    const val = normalizeRouteToken(searchParams.get(paramName));
    const matched = matchGatedSlug(val);
    if (matched) return matched;
  }

  return null;
}

export interface DirectRouteResolution {
  requestedTarget: GatedModuleTarget | null;
  resolvedView: PlatformView | 'not_found' | null;
  shouldRedirectHome: boolean;
  shouldShowNotFound: boolean;
}

/**
 * Resolves direct navigation attempts (/student-dashboard, /campus-community,
 * ?view=, ?module=, ?page=, or #student_dashboard / #campus_community).
 *
 * Rules:
 * - Signed-out users trying to reach either hidden module redirect cleanly to home ('hub').
 * - Signed-in users without verified student/staff/mod/admin access render 'not_found'.
 * - Verified students, staff, moderators, and admins open the requested module.
 */
export function resolveDirectPlatformRoute(input: {
  pathname?: string;
  search?: string;
  hash?: string;
  isSignedIn: boolean;
  isVerifiedOrPrivileged: boolean;
}): DirectRouteResolution {
  const requestedTarget = extractRequestedGatedModule(input);
  if (!requestedTarget) {
    return {
      requestedTarget: null,
      resolvedView: null,
      shouldRedirectHome: false,
      shouldShowNotFound: false,
    };
  }

  if (!input.isSignedIn) {
    return {
      requestedTarget,
      resolvedView: 'hub',
      shouldRedirectHome: true,
      shouldShowNotFound: false,
    };
  }

  if (!input.isVerifiedOrPrivileged) {
    return {
      requestedTarget,
      resolvedView: 'not_found',
      shouldRedirectHome: false,
      shouldShowNotFound: true,
    };
  }

  return {
    requestedTarget,
    resolvedView: requestedTarget,
    shouldRedirectHome: false,
    shouldShowNotFound: false,
  };
}

/**
 * Deterministic check for user queries explicitly asking about gated student modules
 * (Student Dashboard / Campus Community / student portal unlock demo) when the visitor
 * is not verified or privileged.
 */
export function isGatedStudentServicesQuery(query: string): boolean {
  const lower = query.toLowerCase();
  if (!lower.trim()) return false;

  const patterns: RegExp[] = [
    /\bstudent\s+dashboard\b/i,
    /\bcampus\s+community\b/i,
    /\bpeer\s+community\b/i,
    /\bcommunity\s+guidelines\b/i,
    /\bstudent_dashboard\b/i,
    /\bcampus_community\b/i,
    /\bunlock\s+(?:student\s+)?(?:portal|dashboard|community|services)\b/i,
    /\bhow\s+(?:do\s+i|to)\s+(?:access|open|view|unlock)\s+(?:my\s+)?(?:student\s+)?(?:dashboard|community|portal)\b/i,
    /\bdemo-00[1-3]\b/i,
    /छात्र\s*डैशबोर्ड/,
    /कैंपस\s*कम्युनिटी/,
  ];

  return patterns.some((re) => re.test(lower));
}

export const LOCKED_STUDENT_SERVICES_REPLY =
  'Student services are available to admitted students after admission is confirmed. Enter your roll or admission number if you have received one.';
