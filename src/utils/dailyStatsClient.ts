import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  buildCounterDelta,
  getStatsDateKey,
  sanitizeAnalyticsPayload,
  type DailyStatDimensions,
  type DailyStatEventName,
} from './dailyStatsSanitizer';

export type { DailyStatDimensions, DailyStatEventName };

/**
 * Starter Tier client-side privacy-safe daily counter incrementor.
 * Never sends chat text, file content, or personal identifiers (zero PII).
 * Writes directly to Firestore `stats_daily/{yyyy-mm-dd}` using atomic increments
 * validated by strict `firestore.rules` schema checks.
 */
export function trackDailyStat(
  event: DailyStatEventName,
  dimensions: DailyStatDimensions = {},
  _options?: { beacon?: boolean },
): void {
  if (typeof window === 'undefined') return;

  try {
    const sanitized = sanitizeAnalyticsPayload({
      event,
      ...dimensions,
    });
    if (!sanitized.ok) return;

    const dateKey = getStatsDateKey();
    const delta = buildCounterDelta(sanitized.event, sanitized.dimensions);

    const totalUpdates: Record<string, unknown> = {};
    for (const [field, count] of Object.entries(delta.totals)) {
      if (typeof count === 'number' && count > 0) {
        totalUpdates[field] = increment(count);
      }
    }
    if (Object.keys(totalUpdates).length === 0) return;

    const payload: Record<string, unknown> = {
      date: dateKey,
      updatedAt: serverTimestamp(),
      updatedAtIso: new Date().toISOString(),
      totals: totalUpdates,
    };

    for (const [mapName, entries] of Object.entries(delta.maps)) {
      if (!entries) continue;
      const mapUpdates: Record<string, unknown> = {};
      for (const [key, count] of Object.entries(entries)) {
        if (typeof count === 'number' && count > 0) {
          mapUpdates[key] = increment(count);
        }
      }
      if (Object.keys(mapUpdates).length > 0) {
        payload[mapName] = mapUpdates;
      }
    }

    void setDoc(doc(db, 'stats_daily', dateKey), payload, { merge: true }).catch(() => {
      // Analytics counters must never block or interrupt user flows
    });
  } catch {
    // Non-blocking telemetry
  }
}
