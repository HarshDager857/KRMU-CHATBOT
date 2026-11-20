import { doc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { AnalyticsEventType, AssessmentType } from '../types/platform';
import {
  getStatsDateKey,
  normalizeLanguageKey,
  normalizeModeKey,
  sanitizeAnalyticsPayload,
  sanitizeMetricKey,
  type DailyStatDimensions,
  type DailyStatEventName,
} from './dailyStatsSanitizer';
import { fsSetDoc, isPermissionDeniedError } from './firestoreWrapper';

export type { DailyStatDimensions, DailyStatEventName };

export type PrivacySafeAnalyticsEventName = AnalyticsEventType | DailyStatEventName;

// Single-attempt circuit breaker per signed-in UID so denied writes never retry repeatedly.
let analyticsDeniedForUid: string | null = null;

function makeAnalyticsDocId(prefix = 'evt'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function sanitizeOptionalField(raw: unknown, maxLen: number): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes('@') || /\d{6,}/.test(trimmed)) {
    return 'redacted';
  }
  return trimmed.replace(/[\r\n]+/g, ' ').slice(0, maxLen) || undefined;
}

export interface PrivacySafeAnalyticsInput {
  eventType: PrivacySafeAnalyticsEventName;
  module?: string;
  label?: string;
  assessmentType?: AssessmentType;
  mode?: string;
  language?: string;
  stage?: string;
  outcome?: string;
  action?: string;
  upgradedFromQuick?: boolean;
  durationSeconds?: number;
}

/**
 * Best-effort, silent, privacy-safe analytics writer (Starter Tier).
 * - Writes ONLY to `analytics_events` and ONLY for signed-in email-verified users.
 * - Attaches `userId == auth.currentUser.uid` and `createdAt == serverTimestamp()`.
 * - Never blocks user actions, never shows errors/toasts, and stops retrying after 1 denial.
 */
export async function writePrivacySafeAnalyticsEvent(
  input: PrivacySafeAnalyticsInput,
): Promise<void> {
  if (typeof window === 'undefined') return;
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;
  if (analyticsDeniedForUid === fbUser.uid) return;

  const id = makeAnalyticsDocId('evt');
  const payload: Record<string, unknown> = {
    eventType: input.eventType,
    userId: fbUser.uid,
    dateKey: getStatsDateKey(),
    createdAt: serverTimestamp(),
  };

  const cleanModule = sanitizeOptionalField(input.module, 64);
  if (cleanModule) payload.module = cleanModule;

  const cleanLabel = sanitizeOptionalField(input.label, 80);
  if (cleanLabel) payload.label = cleanLabel;

  if (input.assessmentType === 'quick' || input.assessmentType === 'detailed') {
    payload.assessmentType = input.assessmentType;
  }

  if (input.mode !== undefined) {
    payload.mode = normalizeModeKey(input.mode);
  }

  if (input.language !== undefined) {
    payload.language = normalizeLanguageKey(input.language);
  }

  const cleanStage = sanitizeOptionalField(input.stage, 48);
  if (cleanStage) payload.stage = cleanStage;

  const cleanOutcome = sanitizeOptionalField(input.outcome, 48);
  if (cleanOutcome) payload.outcome = cleanOutcome;

  const cleanAction = sanitizeOptionalField(input.action, 48);
  if (cleanAction) payload.action = cleanAction;

  if (typeof input.upgradedFromQuick === 'boolean') {
    payload.upgradedFromQuick = input.upgradedFromQuick;
  }

  if (
    typeof input.durationSeconds === 'number' &&
    Number.isFinite(input.durationSeconds)
  ) {
    const clamped = Math.max(0, Math.min(7200, Math.round(input.durationSeconds)));
    if (clamped > 0) payload.durationSeconds = clamped;
  }

  try {
    await fsSetDoc(
      doc(db, 'analytics_events', id),
      payload,
      undefined,
      `analytics_events/${id}`,
    );
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      analyticsDeniedForUid = fbUser.uid;
    }
    // Best-effort silent telemetry: never throw, toast, or warn in console
  }
}

// Events already written by logAnalyticsEvent at the same interaction point
const DEDUPED_DAILY_EVENTS = new Set<DailyStatEventName>([
  'thumbs_up',
  'thumbs_down',
  'escalation_created',
]);

/**
 * Starter Tier privacy-safe usage counter event.
 * Never writes directly to `stats_daily` from non-staff clients (Staff Dashboard aggregates
 * `analytics_events` on the staff side when opened with pagination and a read limit).
 * Never sends chat text, file content, or personal identifiers (zero PII).
 */
export function trackDailyStat(
  event: DailyStatEventName,
  dimensions: DailyStatDimensions = {},
  _options?: { beacon?: boolean },
): void {
  if (typeof window === 'undefined') return;
  if (DEDUPED_DAILY_EVENTS.has(event)) return;

  try {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) return;

    const sanitized = sanitizeAnalyticsPayload({
      event,
      ...dimensions,
    });
    if (!sanitized.ok) return;

    const dims = sanitized.dimensions;
    const labelSource =
      dims.topic ??
      dims.category ??
      dims.programme ??
      dims.situation ??
      dims.trackerType ??
      dims.postType ??
      dims.level ??
      dims.programmes?.[0];

    void writePrivacySafeAnalyticsEvent({
      eventType: sanitized.event,
      ...(labelSource ? { label: sanitizeMetricKey(labelSource, 'general').slice(0, 80) } : {}),
      ...(dims.assessmentType
        ? { assessmentType: dims.assessmentType as AssessmentType }
        : {}),
      ...(dims.mode ? { mode: dims.mode } : {}),
      ...(dims.language ? { language: dims.language } : {}),
      ...(dims.stage || dims.section
        ? { stage: sanitizeMetricKey(dims.stage ?? dims.section, 'unknown').slice(0, 48) }
        : {}),
      ...(dims.outcome || dims.result
        ? { outcome: sanitizeMetricKey(dims.outcome ?? dims.result, 'unknown').slice(0, 48) }
        : {}),
      ...(dims.action || dims.reason || dims.scope
        ? {
            action: sanitizeMetricKey(
              dims.action ?? dims.reason ?? dims.scope,
              'other',
            ).slice(0, 48),
          }
        : {}),
      ...(typeof dims.upgradedFromQuick === 'boolean'
        ? { upgradedFromQuick: dims.upgradedFromQuick }
        : {}),
      ...(typeof dims.durationSeconds === 'number'
        ? { durationSeconds: dims.durationSeconds }
        : {}),
    });
  } catch {
    // Non-blocking silent telemetry
  }
}
