import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applicationDefault, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

export const DAILY_STAT_EVENTS = [
  'chat_started',
  'message_sent',
  'mode_used',
  'language_used',
  'thumbs_up',
  'thumbs_down',
  'answer_not_available',
  'escalation_created',
  'voice_callback_requested',
  'voice_callback_result',
  'eligibility_check_run',
  'matchmaker_completed',
  'resolver_situation_chosen',
  'resolver_resolved',
  'resolver_escalated',
  'document_check_started',
  'document_check_completed',
  'checklist_tracker_created',
  'assessment_started',
  'assessment_section_reached',
  'assessment_completed',
  'assessment_abandoned',
  'programmes_recommended',
  'report_downloaded',
  'report_shared',
  'student_login_attempt',
  'student_login_failure',
  'community_joined',
  'community_post_created',
  'community_report_submitted',
  'community_moderation_action',
  'delete_my_data_requested',
] as const;

export type DailyStatEventName = (typeof DAILY_STAT_EVENTS)[number];

export interface DailyStatDimensions {
  mode?: string;
  language?: string;
  topic?: string;
  category?: string;
  result?: string;
  programme?: string;
  programmes?: string[];
  outcome?: string;
  situation?: string;
  trackerType?: string;
  section?: string;
  stage?: string;
  level?: string;
  action?: string;
  postType?: string;
  reason?: string;
  scope?: string;
}

export interface DailyStatsTotals {
  chat_started: number;
  message_sent: number;
  mode_used: number;
  language_used: number;
  thumbs_up: number;
  thumbs_down: number;
  answer_not_available: number;
  escalation_created: number;
  voice_callback_requested: number;
  voice_callback_result: number;
  eligibility_check_run: number;
  matchmaker_completed: number;
  resolver_situation_chosen: number;
  resolver_resolved: number;
  resolver_escalated: number;
  document_check_started: number;
  document_check_completed: number;
  checklist_tracker_created: number;
  assessment_started: number;
  assessment_section_reached: number;
  assessment_completed: number;
  assessment_abandoned: number;
  programmes_recommended: number;
  report_downloaded: number;
  report_shared: number;
  student_login_attempts: number;
  student_login_failures: number;
  community_joined: number;
  community_posts: number;
  community_reports: number;
  community_moderation_actions: number;
  delete_my_data_requests: number;
}

export interface DailyStatsDocument {
  date: string;
  updatedAtIso: string;
  totals: DailyStatsTotals;
  byMode: Record<string, number>;
  byLanguage: Record<string, number>;
  byUnansweredTopic: Record<string, number>;
  byEscalationCategory: Record<string, number>;
  byCallbackResult: Record<string, number>;
  byEligibilityProgramme: Record<string, number>;
  byEligibilityOutcome: Record<string, number>;
  byEligibilityProgrammeOutcome: Record<string, number>;
  byMatchmakerStream: Record<string, number>;
  byResolverSituation: Record<string, number>;
  byResolverOutcome: Record<string, number>;
  byDocumentCheckOutcome: Record<string, number>;
  byTrackerType: Record<string, number>;
  byAssessmentSection: Record<string, number>;
  byAssessmentLevel: Record<string, number>;
  byAssessmentAbandonedStage: Record<string, number>;
  byRecommendedProgramme: Record<string, number>;
  byReportAction: Record<string, number>;
  byStudentLoginStage: Record<string, number>;
  byStudentLoginFailure: Record<string, number>;
  byCommunityAction: Record<string, number>;
  byCommunityPostType: Record<string, number>;
  byCommunityReportReason: Record<string, number>;
  byModerationAction: Record<string, number>;
  byDeleteDataScope: Record<string, number>;
}

const VALID_EVENT_SET = new Set<string>(DAILY_STAT_EVENTS);

const ALLOWED_UNANSWERED_TOPICS = new Set<string>([
  'fees',
  'admissions',
  'courses_programmes',
  'eligibility',
  'scholarships',
  'hostel_campus',
  'placements',
  'contact_counsellor',
  'general_enquiry',
]);

const DEFAULT_STATS_FILE_PATH = path.join(os.tmpdir(), 'krmu-stats-daily', 'stats_daily.json');

export function isValidDailyStatEvent(value: unknown): value is DailyStatEventName {
  return typeof value === 'string' && VALID_EVENT_SET.has(value);
}

export function getStatsDateKey(date: Date = new Date()): string {
  try {
    // Format as YYYY-MM-DD in IST for consistent university daily boundaries
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback to UTC ISO slice
  }
  return date.toISOString().slice(0, 10);
}

export function sanitizeMetricKey(raw: unknown, fallback = 'unknown'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Never persist email addresses or phone/roll-number-like digit runs
  if (trimmed.includes('@') || /\d{6,}/.test(trimmed)) {
    return 'redacted_identifier';
  }
  const normalized = trimmed
    .toLowerCase()
    .replace(/&/g, '_')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return normalized || fallback;
}

export function normalizeModeKey(raw: unknown): 'admission' | 'new_student' {
  const key = sanitizeMetricKey(raw, 'admission');
  return key === 'new_student' ? 'new_student' : 'admission';
}

export function normalizeLanguageKey(raw: unknown): 'EN' | 'HI' {
  if (typeof raw !== 'string') return 'EN';
  const upper = raw.trim().toUpperCase();
  if (upper === 'HI' || upper === 'HI_IN' || upper === 'HI-IN' || upper === 'HINDI') {
    return 'HI';
  }
  return 'EN';
}

export function normalizeTopicKey(raw: unknown): string {
  const key = sanitizeMetricKey(raw, 'general_enquiry');
  return ALLOWED_UNANSWERED_TOPICS.has(key) ? key : 'general_enquiry';
}

export function sanitizeAnalyticsPayload(
  rawBody: unknown,
): { ok: true; event: DailyStatEventName; dimensions: DailyStatDimensions } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }
  const body = rawBody as Record<string, unknown>;
  if (!isValidDailyStatEvent(body.event)) {
    return { ok: false, error: 'Unsupported analytics event.' };
  }

  const dimensions: DailyStatDimensions = {};
  if (body.mode !== undefined) dimensions.mode = normalizeModeKey(body.mode);
  if (body.language !== undefined) dimensions.language = normalizeLanguageKey(body.language);
  if (body.topic !== undefined) dimensions.topic = normalizeTopicKey(body.topic);
  if (body.category !== undefined) dimensions.category = sanitizeMetricKey(body.category, 'general');
  if (body.result !== undefined) dimensions.result = sanitizeMetricKey(body.result, 'unknown');
  if (body.programme !== undefined) dimensions.programme = sanitizeMetricKey(body.programme, 'general');
  if (Array.isArray(body.programmes)) {
    dimensions.programmes = body.programmes
      .slice(0, 3)
      .map((item) => sanitizeMetricKey(item, 'unknown'))
      .filter(Boolean);
  }
  if (body.outcome !== undefined) dimensions.outcome = sanitizeMetricKey(body.outcome, 'unknown');
  if (body.situation !== undefined) dimensions.situation = sanitizeMetricKey(body.situation, 'general');
  if (body.trackerType !== undefined) dimensions.trackerType = sanitizeMetricKey(body.trackerType, 'admission_checklist_tracker');
  if (body.section !== undefined) dimensions.section = sanitizeMetricKey(body.section, 'unknown');
  if (body.stage !== undefined) dimensions.stage = sanitizeMetricKey(body.stage, 'unknown');
  if (body.level !== undefined) dimensions.level = sanitizeMetricKey(body.level, 'high_school');
  if (body.action !== undefined) dimensions.action = sanitizeMetricKey(body.action, 'other');
  if (body.postType !== undefined) dimensions.postType = sanitizeMetricKey(body.postType, 'post');
  if (body.reason !== undefined) dimensions.reason = sanitizeMetricKey(body.reason, 'other');
  if (body.scope !== undefined) dimensions.scope = sanitizeMetricKey(body.scope, 'authenticated');

  return { ok: true, event: body.event, dimensions };
}

function createEmptyTotals(): DailyStatsTotals {
  return {
    chat_started: 0,
    message_sent: 0,
    mode_used: 0,
    language_used: 0,
    thumbs_up: 0,
    thumbs_down: 0,
    answer_not_available: 0,
    escalation_created: 0,
    voice_callback_requested: 0,
    voice_callback_result: 0,
    eligibility_check_run: 0,
    matchmaker_completed: 0,
    resolver_situation_chosen: 0,
    resolver_resolved: 0,
    resolver_escalated: 0,
    document_check_started: 0,
    document_check_completed: 0,
    checklist_tracker_created: 0,
    assessment_started: 0,
    assessment_section_reached: 0,
    assessment_completed: 0,
    assessment_abandoned: 0,
    programmes_recommended: 0,
    report_downloaded: 0,
    report_shared: 0,
    student_login_attempts: 0,
    student_login_failures: 0,
    community_joined: 0,
    community_posts: 0,
    community_reports: 0,
    community_moderation_actions: 0,
    delete_my_data_requests: 0,
  };
}

export function createEmptyDailyStatsDocument(dateKey: string): DailyStatsDocument {
  return {
    date: dateKey,
    updatedAtIso: new Date().toISOString(),
    totals: createEmptyTotals(),
    byMode: {},
    byLanguage: {},
    byUnansweredTopic: {},
    byEscalationCategory: {},
    byCallbackResult: {},
    byEligibilityProgramme: {},
    byEligibilityOutcome: {},
    byEligibilityProgrammeOutcome: {},
    byMatchmakerStream: {},
    byResolverSituation: {},
    byResolverOutcome: {},
    byDocumentCheckOutcome: {},
    byTrackerType: {},
    byAssessmentSection: {},
    byAssessmentLevel: {},
    byAssessmentAbandonedStage: {},
    byRecommendedProgramme: {},
    byReportAction: {},
    byStudentLoginStage: {},
    byStudentLoginFailure: {},
    byCommunityAction: {},
    byCommunityPostType: {},
    byCommunityReportReason: {},
    byModerationAction: {},
    byDeleteDataScope: {},
  };
}

interface CounterDelta {
  totals: Partial<Record<keyof DailyStatsTotals, number>>;
  maps: Partial<{
    byMode: Record<string, number>;
    byLanguage: Record<string, number>;
    byUnansweredTopic: Record<string, number>;
    byEscalationCategory: Record<string, number>;
    byCallbackResult: Record<string, number>;
    byEligibilityProgramme: Record<string, number>;
    byEligibilityOutcome: Record<string, number>;
    byEligibilityProgrammeOutcome: Record<string, number>;
    byMatchmakerStream: Record<string, number>;
    byResolverSituation: Record<string, number>;
    byResolverOutcome: Record<string, number>;
    byDocumentCheckOutcome: Record<string, number>;
    byTrackerType: Record<string, number>;
    byAssessmentSection: Record<string, number>;
    byAssessmentLevel: Record<string, number>;
    byAssessmentAbandonedStage: Record<string, number>;
    byRecommendedProgramme: Record<string, number>;
    byReportAction: Record<string, number>;
    byStudentLoginStage: Record<string, number>;
    byStudentLoginFailure: Record<string, number>;
    byCommunityAction: Record<string, number>;
    byCommunityPostType: Record<string, number>;
    byCommunityReportReason: Record<string, number>;
    byModerationAction: Record<string, number>;
    byDeleteDataScope: Record<string, number>;
  }>;
}

function buildCounterDelta(event: DailyStatEventName, dimensions: DailyStatDimensions = {}): CounterDelta {
  const delta: CounterDelta = { totals: {}, maps: {} };

  const addTotal = (field: keyof DailyStatsTotals, amount = 1) => {
    delta.totals[field] = (delta.totals[field] ?? 0) + amount;
  };
  const addMapKey = (mapName: keyof CounterDelta['maps'], key: string, amount = 1) => {
    const existing = delta.maps[mapName] ?? {};
    existing[key] = (existing[key] ?? 0) + amount;
    delta.maps[mapName] = existing;
  };

  switch (event) {
    case 'chat_started':
      addTotal('chat_started');
      break;
    case 'message_sent':
      addTotal('message_sent');
      break;
    case 'mode_used':
      addTotal('mode_used');
      addMapKey('byMode', normalizeModeKey(dimensions.mode));
      break;
    case 'language_used':
      addTotal('language_used');
      addMapKey('byLanguage', normalizeLanguageKey(dimensions.language));
      break;
    case 'thumbs_up':
      addTotal('thumbs_up');
      break;
    case 'thumbs_down':
      addTotal('thumbs_down');
      break;
    case 'answer_not_available':
      addTotal('answer_not_available');
      addMapKey('byUnansweredTopic', normalizeTopicKey(dimensions.topic));
      break;
    case 'escalation_created':
      addTotal('escalation_created');
      addMapKey('byEscalationCategory', sanitizeMetricKey(dimensions.category, 'general'));
      break;
    case 'voice_callback_requested':
      addTotal('voice_callback_requested');
      break;
    case 'voice_callback_result':
      addTotal('voice_callback_result');
      addMapKey('byCallbackResult', sanitizeMetricKey(dimensions.result, 'unknown'));
      break;
    case 'eligibility_check_run': {
      addTotal('eligibility_check_run');
      const prog = sanitizeMetricKey(dimensions.programme, 'general');
      const outcome = sanitizeMetricKey(dimensions.outcome, 'unknown');
      addMapKey('byEligibilityProgramme', prog);
      addMapKey('byEligibilityOutcome', outcome);
      addMapKey('byEligibilityProgrammeOutcome', `${prog}__${outcome}`.slice(0, 64));
      break;
    }
    case 'matchmaker_completed':
      addTotal('matchmaker_completed');
      addMapKey('byMatchmakerStream', sanitizeMetricKey(dimensions.mode ?? dimensions.category, 'all'));
      break;
    case 'resolver_situation_chosen':
      addTotal('resolver_situation_chosen');
      addMapKey('byResolverSituation', sanitizeMetricKey(dimensions.situation, 'general'));
      break;
    case 'resolver_resolved':
      addTotal('resolver_resolved');
      addMapKey('byResolverSituation', sanitizeMetricKey(dimensions.situation, 'general'));
      addMapKey('byResolverOutcome', 'resolved');
      break;
    case 'resolver_escalated':
      addTotal('resolver_escalated');
      addMapKey('byResolverSituation', sanitizeMetricKey(dimensions.situation, 'general'));
      addMapKey('byResolverOutcome', 'escalated');
      break;
    case 'document_check_started':
      addTotal('document_check_started');
      break;
    case 'document_check_completed':
      addTotal('document_check_completed');
      addMapKey('byDocumentCheckOutcome', sanitizeMetricKey(dimensions.outcome, 'success'));
      break;
    case 'checklist_tracker_created':
      addTotal('checklist_tracker_created');
      addMapKey('byTrackerType', sanitizeMetricKey(dimensions.trackerType, 'admission_checklist_tracker'));
      break;
    case 'assessment_started':
      addTotal('assessment_started');
      if (dimensions.level) {
        addMapKey('byAssessmentLevel', sanitizeMetricKey(dimensions.level, 'high_school'));
      }
      break;
    case 'assessment_section_reached':
      addTotal('assessment_section_reached');
      addMapKey('byAssessmentSection', sanitizeMetricKey(dimensions.section ?? dimensions.stage, 'unknown'));
      break;
    case 'assessment_completed':
      addTotal('assessment_completed');
      if (dimensions.level) {
        addMapKey('byAssessmentLevel', sanitizeMetricKey(dimensions.level, 'high_school'));
      }
      break;
    case 'assessment_abandoned':
      addTotal('assessment_abandoned');
      addMapKey('byAssessmentAbandonedStage', sanitizeMetricKey(dimensions.stage ?? dimensions.section, 'unknown'));
      break;
    case 'programmes_recommended': {
      addTotal('programmes_recommended');
      const progs = Array.isArray(dimensions.programmes) ? dimensions.programmes.slice(0, 3) : [];
      for (const prog of progs) {
        addMapKey('byRecommendedProgramme', sanitizeMetricKey(prog, 'unknown'));
      }
      break;
    }
    case 'report_downloaded':
      addTotal('report_downloaded');
      addMapKey('byReportAction', sanitizeMetricKey(dimensions.action, 'pdf'));
      break;
    case 'report_shared':
      addTotal('report_shared');
      addMapKey('byReportAction', sanitizeMetricKey(dimensions.action, 'parent_share'));
      break;
    case 'student_login_attempt':
      addTotal('student_login_attempts');
      addMapKey('byStudentLoginStage', sanitizeMetricKey(dimensions.stage, 'request_otp'));
      break;
    case 'student_login_failure':
      addTotal('student_login_failures');
      addMapKey('byStudentLoginFailure', sanitizeMetricKey(dimensions.reason, 'unknown'));
      break;
    case 'community_joined':
      addTotal('community_joined');
      addMapKey('byCommunityAction', sanitizeMetricKey(dimensions.action, 'profile_created'));
      break;
    case 'community_post_created':
      addTotal('community_posts');
      addMapKey('byCommunityPostType', sanitizeMetricKey(dimensions.postType, 'post'));
      break;
    case 'community_report_submitted':
      addTotal('community_reports');
      addMapKey('byCommunityReportReason', sanitizeMetricKey(dimensions.reason, 'other'));
      break;
    case 'community_moderation_action':
      addTotal('community_moderation_actions');
      addMapKey('byModerationAction', sanitizeMetricKey(dimensions.action, 'resolve_report'));
      break;
    case 'delete_my_data_requested':
      addTotal('delete_my_data_requests');
      addMapKey('byDeleteDataScope', sanitizeMetricKey(dimensions.scope ?? dimensions.action, 'authenticated'));
      break;
  }

  return delta;
}

function resolveFirebaseConfig(): { projectId: string; databaseId?: string } | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (existsSync(configPath)) {
      const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      if (parsed.projectId) {
        return {
          projectId: parsed.projectId,
          databaseId: parsed.firestoreDatabaseId,
        };
      }
    }
  } catch {
    // Ignore config parse failure
  }
  const envProjectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
  if (envProjectId) {
    return { projectId: envProjectId };
  }
  return null;
}

export interface DailyStatsStoreOptions {
  filePath?: string;
  enableFirestoreSync?: boolean;
}

export class DailyStatsStore {
  private readonly filePath: string;
  private readonly enableFirestoreSync: boolean;
  private readonly docs = new Map<string, DailyStatsDocument>();
  private loaded = false;
  private adminFirestore: Firestore | null | undefined = undefined;
  private firestorePermissionWarned = false;

  constructor(options: DailyStatsStoreOptions = {}) {
    this.filePath = options.filePath ?? DEFAULT_STATS_FILE_PATH;
    this.enableFirestoreSync = options.enableFirestoreSync ?? process.env.NODE_ENV !== 'test';
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (!existsSync(this.filePath)) return;
      const raw = readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, DailyStatsDocument>;
      if (!parsed || typeof parsed !== 'object') return;
      for (const [dateKey, doc] of Object.entries(parsed)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && doc && typeof doc === 'object') {
          const base = createEmptyDailyStatsDocument(dateKey);
          this.docs.set(dateKey, {
            ...base,
            ...doc,
            totals: { ...base.totals, ...(doc.totals ?? {}) },
          });
        }
      }
    } catch (err) {
      console.warn('[DailyStats] Failed to load persisted stats cache:', (err as Error)?.message || err);
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      const snapshot: Record<string, DailyStatsDocument> = {};
      for (const [dateKey, doc] of this.docs.entries()) {
        snapshot[dateKey] = doc;
      }
      const tempPath = `${this.filePath}.${process.pid}.tmp`;
      writeFileSync(tempPath, JSON.stringify(snapshot, null, 2), 'utf8');
      renameSync(tempPath, this.filePath);
    } catch (err) {
      console.warn('[DailyStats] Failed to write stats file:', (err as Error)?.message || err);
    }
  }

  private getAdminFirestore(): Firestore | null {
    if (!this.enableFirestoreSync) return null;
    if (this.adminFirestore !== undefined) return this.adminFirestore;
    try {
      const cfg = resolveFirebaseConfig();
      if (!cfg?.projectId) {
        this.adminFirestore = null;
        return null;
      }
      const app =
        getApps().length > 0
          ? getApp()
          : initializeApp({
              credential: applicationDefault(),
              projectId: cfg.projectId,
            });
      this.adminFirestore = cfg.databaseId
        ? getFirestore(app, cfg.databaseId)
        : getFirestore(app);
      return this.adminFirestore;
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn('[DailyStats] Admin Firestore unavailable, keeping server file store:', (err as Error)?.message || err);
      }
      this.adminFirestore = null;
      return null;
    }
  }

  private async syncDeltaToFirestore(dateKey: string, delta: CounterDelta): Promise<void> {
    const firestore = this.getAdminFirestore();
    if (!firestore) return;

    const payload: Record<string, unknown> = {
      date: dateKey,
      updatedAt: FieldValue.serverTimestamp(),
      updatedAtIso: new Date().toISOString(),
    };

    const totalUpdates: Record<string, unknown> = {};
    for (const [field, count] of Object.entries(delta.totals)) {
      if (typeof count === 'number' && count > 0) {
        totalUpdates[field] = FieldValue.increment(count);
      }
    }
    if (Object.keys(totalUpdates).length > 0) {
      payload.totals = totalUpdates;
    }

    for (const [mapName, entries] of Object.entries(delta.maps)) {
      if (!entries) continue;
      const mapUpdates: Record<string, unknown> = {};
      for (const [key, count] of Object.entries(entries)) {
        if (typeof count === 'number' && count > 0) {
          mapUpdates[key] = FieldValue.increment(count);
        }
      }
      if (Object.keys(mapUpdates).length > 0) {
        payload[mapName] = mapUpdates;
      }
    }

    try {
      await firestore.collection('stats_daily').doc(dateKey).set(payload, { merge: true });
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn('[DailyStats] Firestore stats_daily sync skipped (continuing with server store):', (err as Error)?.message || err);
      }
    }
  }

  record(
    event: DailyStatEventName,
    dimensions: DailyStatDimensions = {},
    dateKey: string = getStatsDateKey(),
  ): DailyStatsDocument {
    this.ensureLoaded();
    const safeDateKey = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : getStatsDateKey();
    const doc = this.docs.get(safeDateKey) ?? createEmptyDailyStatsDocument(safeDateKey);
    const delta = buildCounterDelta(event, dimensions);

    for (const [field, amount] of Object.entries(delta.totals) as Array<[keyof DailyStatsTotals, number]>) {
      if (amount > 0) {
        doc.totals[field] = (doc.totals[field] ?? 0) + amount;
      }
    }

    for (const [mapName, entries] of Object.entries(delta.maps) as Array<
      [keyof CounterDelta['maps'], Record<string, number>]
    >) {
      if (!entries) continue;
      const targetMap = doc[mapName];
      for (const [key, amount] of Object.entries(entries)) {
        if (amount > 0) {
          targetMap[key] = (targetMap[key] ?? 0) + amount;
        }
      }
    }

    doc.updatedAtIso = new Date().toISOString();
    this.docs.set(safeDateKey, doc);
    this.persistToDisk();

    if (this.enableFirestoreSync) {
      void this.syncDeltaToFirestore(safeDateKey, delta);
    }

    return structuredClone(doc);
  }

  getDate(dateKey: string = getStatsDateKey()): DailyStatsDocument {
    this.ensureLoaded();
    const existing = this.docs.get(dateKey);
    return existing ? structuredClone(existing) : createEmptyDailyStatsDocument(dateKey);
  }

  listDates(limitDays = 30): DailyStatsDocument[] {
    this.ensureLoaded();
    const bounded = Math.max(1, Math.min(90, limitDays));
    return Array.from(this.docs.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, bounded)
      .map((doc) => structuredClone(doc));
  }
}

export const dailyStatsStore = new DailyStatsStore();

export function recordDailyStat(
  event: DailyStatEventName,
  dimensions: DailyStatDimensions = {},
  dateKey?: string,
): void {
  try {
    dailyStatsStore.record(event, dimensions, dateKey);
  } catch (err) {
    console.warn('[DailyStats] recordDailyStat failed:', (err as Error)?.message || err);
  }
}
