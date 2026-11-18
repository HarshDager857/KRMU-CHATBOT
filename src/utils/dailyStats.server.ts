import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildCounterDelta,
  createEmptyDailyStatsDocument,
  DAILY_STAT_EVENTS,
  getStatsDateKey,
  isValidDailyStatEvent,
  normalizeLanguageKey,
  normalizeModeKey,
  normalizeTopicKey,
  sanitizeAnalyticsPayload,
  sanitizeMetricKey,
  type DailyCounterDelta,
  type DailyStatDimensions,
  type DailyStatEventName,
  type DailyStatsDocument,
  type DailyStatsTotals,
} from './dailyStatsSanitizer.ts';

export {
  DAILY_STAT_EVENTS,
  createEmptyDailyStatsDocument,
  getStatsDateKey,
  isValidDailyStatEvent,
  normalizeLanguageKey,
  normalizeModeKey,
  normalizeTopicKey,
  sanitizeAnalyticsPayload,
  sanitizeMetricKey,
};
export type {
  DailyStatDimensions,
  DailyStatEventName,
  DailyStatsDocument,
  DailyStatsTotals,
};

const DEFAULT_STATS_FILE_PATH = path.join(os.tmpdir(), 'krmu-stats-daily', 'stats_daily.json');

export interface DailyStatsStoreOptions {
  filePath?: string;
  enableFirestoreSync?: boolean;
}

/**
 * Ephemeral local cache used only for non-Firestore server stats endpoints / unit tests.
 * On Google-hosted Starter Tier projects, authoritative stats_daily counters are written
 * directly by the client SDK under Firestore security rules (no firebase-admin).
 */
export class DailyStatsStore {
  private readonly filePath: string;
  private readonly docs = new Map<string, DailyStatsDocument>();
  private loaded = false;

  constructor(options: DailyStatsStoreOptions = {}) {
    this.filePath = options.filePath ?? DEFAULT_STATS_FILE_PATH;
    void options.enableFirestoreSync;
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
      [keyof DailyCounterDelta['maps'], Record<string, number>]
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
