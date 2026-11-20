import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AssessmentType,
  ClientAptitudeQuestion,
  ClientAssessmentAttempt,
  ClientInterestQuestion,
  ClientPreferenceQuestion,
  ClientSjtQuestion,
} from '../types/platform.ts';
import { APTITUDE_AREAS } from './programmeProfiles.ts';
import { INTEREST_OPTION_MAPPINGS } from './aptitudeAnswerKey.server.ts';
import {
  APTITUDE_QUESTIONS,
  INTEREST_FORCED_CHOICE_QUESTIONS,
  PREFERENCE_QUESTIONS,
  SJT_QUESTIONS,
  type AptitudeQuestion,
  type DifficultyLevel,
  type InterestForcedChoiceItem,
  type OptionLetter,
  type PreferenceQuestionItem,
  type SituationalJudgementItem,
} from './questions.ts';
import type { AssessmentAttemptScope } from './scoring.ts';

/**
 * SERVER-ONLY Career-Fit Assessment Attempt Assembler & Persistence Store
 * ---------------------------------------------------------------------------
 * NEVER import this file from React components or browser-bundled modules.
 *
 * Attempt draw sizes:
 *  - Quick Assessment (15 questions):
 *    -  8 Aptitude questions (2 per area: 1 easy, 1 medium)
 *    -  3 Work-style (SJT) scenarios (distinct categories)
 *    -  4 Interest forced-choice items (covering People/Data/Things/Ideas)
 *    -  0 Preference items
 *  - Detailed Assessment (51 questions):
 *    - 20 Aptitude questions (5 per area: 2 easy, 2 medium, 1 hard)
 *    - 12 Work-style (SJT) scenarios (stratified across categories)
 *    - 15 Interest forced-choice items (balanced across People/Data/Things/Ideas)
 *    -  4 Preference items (2 Creative vs Structured + 2 Leader vs Specialist)
 *
 * Shuffles both question order within every section AND option order per question,
 * preserving each option's canonical `id` ('A'|'B'|'C'|'D') so scoring works by id.
 */

export const QUICK_ATTEMPT_SECTION_SIZES = {
  aptitudePerArea: 2,
  aptitudeTotal: 8,
  sjtTotal: 3,
  interestTotal: 4,
  preferencePerDimension: 0,
  preferenceTotal: 0,
} as const;

export const DETAILED_ATTEMPT_SECTION_SIZES = {
  aptitudePerArea: 5,
  aptitudeTotal: 20,
  sjtTotal: 12,
  interestTotal: 15,
  preferencePerDimension: 2,
  preferenceTotal: 4,
} as const;

export const ATTEMPT_SECTION_SIZES = DETAILED_ATTEMPT_SECTION_SIZES;

export const DISPLAY_OPTION_LETTERS: readonly OptionLetter[] = ['A', 'B', 'C', 'D'];

export interface CarriedAttemptSeed {
  attemptId?: string;
  aptitudeQuestionIds?: readonly string[];
  sjtQuestionIds?: readonly string[];
  interestQuestionIds?: readonly string[];
  preferenceQuestionIds?: readonly string[];
  optionOrderByQuestionId?: Record<string, OptionLetter[]>;
}

export interface ServerAssessmentAttemptRecord {
  attemptId: string;
  assessmentType: AssessmentType;
  upgradedFromAttemptId?: string | null;
  carriedQuestionIds?: string[];
  seed: number;
  userKey: string | null;
  createdAtIso: string;
  completed: boolean;
  aptitudeQuestionIds: string[];
  sjtQuestionIds: string[];
  interestQuestionIds: string[];
  preferenceQuestionIds: string[];
  optionOrderByQuestionId: Record<string, OptionLetter[]>;
}

export function normalizeAssessmentType(raw?: unknown): AssessmentType {
  return raw === 'quick' ? 'quick' : 'detailed';
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawUniquePrioritizingFresh<T extends { id: string }>(
  pool: readonly T[],
  count: number,
  previousIds: ReadonlySet<string>,
  alreadySelectedIds: Set<string>,
  rng: () => number,
): T[] {
  if (count <= 0) return [];
  const available = pool.filter((q) => !alreadySelectedIds.has(q.id));
  const fresh = shuffleWithRng(
    available.filter((q) => !previousIds.has(q.id)),
    rng,
  );
  const repeatedFallback = shuffleWithRng(
    available.filter((q) => previousIds.has(q.id)),
    rng,
  );

  const selected: T[] = [];
  for (const item of [...fresh, ...repeatedFallback]) {
    if (selected.length >= count) break;
    alreadySelectedIds.add(item.id);
    selected.push(item);
  }
  return selected;
}

function drawAptitudeQuestions(
  assessmentType: AssessmentType,
  previousIds: ReadonlySet<string>,
  rng: () => number,
  carriedAptitudeIds: readonly string[] = [],
): AptitudeQuestion[] {
  const perArea =
    assessmentType === 'quick'
      ? QUICK_ATTEMPT_SECTION_SIZES.aptitudePerArea
      : DETAILED_ATTEMPT_SECTION_SIZES.aptitudePerArea;

  const targetDifficulties: Array<{ difficulty: DifficultyLevel; count: number }> =
    assessmentType === 'quick'
      ? [
          { difficulty: 'easy', count: 1 },
          { difficulty: 'medium', count: 1 },
        ]
      : [
          { difficulty: 'easy', count: 2 },
          { difficulty: 'medium', count: 2 },
          { difficulty: 'hard', count: 1 },
        ];

  const aptById = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q]));
  const chosenIds = new Set<string>();
  const carriedQuestions: AptitudeQuestion[] = [];
  for (const id of carriedAptitudeIds) {
    const q = aptById.get(id);
    if (q && !chosenIds.has(q.id)) {
      chosenIds.add(q.id);
      carriedQuestions.push(q);
    }
  }

  const newlyPicked: AptitudeQuestion[] = [];

  for (const area of APTITUDE_AREAS) {
    const carriedInArea = carriedQuestions.filter((q) => q.area === area);
    const neededInArea = Math.max(0, perArea - carriedInArea.length);
    if (neededInArea === 0) continue;

    const areaPool = APTITUDE_QUESTIONS.filter((q) => q.area === area);
    const areaPicked: AptitudeQuestion[] = [];

    for (const bucket of targetDifficulties) {
      const alreadyInBucket = carriedInArea.filter(
        (q) => q.difficulty === bucket.difficulty,
      ).length;
      const bucketNeed = Math.min(
        Math.max(0, bucket.count - alreadyInBucket),
        neededInArea - areaPicked.length,
      );
      if (bucketNeed <= 0) continue;
      const bucketPool = areaPool.filter((q) => q.difficulty === bucket.difficulty);
      areaPicked.push(
        ...drawUniquePrioritizingFresh(
          bucketPool,
          bucketNeed,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }

    if (areaPicked.length < neededInArea) {
      areaPicked.push(
        ...drawUniquePrioritizingFresh(
          areaPool,
          neededInArea - areaPicked.length,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }

    newlyPicked.push(...areaPicked.slice(0, neededInArea));
  }

  if (carriedQuestions.length > 0) {
    return [...carriedQuestions, ...shuffleWithRng(newlyPicked, rng)];
  }
  return shuffleWithRng(newlyPicked, rng);
}

function drawSjtScenarios(
  assessmentType: AssessmentType,
  previousIds: ReadonlySet<string>,
  rng: () => number,
  carriedSjtIds: readonly string[] = [],
): SituationalJudgementItem[] {
  const targetTotal =
    assessmentType === 'quick'
      ? QUICK_ATTEMPT_SECTION_SIZES.sjtTotal
      : DETAILED_ATTEMPT_SECTION_SIZES.sjtTotal;

  const sjtById = new Map(SJT_QUESTIONS.map((q) => [q.id, q]));
  const chosenIds = new Set<string>();
  const carriedQuestions: SituationalJudgementItem[] = [];
  for (const id of carriedSjtIds) {
    const q = sjtById.get(id);
    if (q && !chosenIds.has(q.id)) {
      chosenIds.add(q.id);
      carriedQuestions.push(q);
    }
  }

  if (carriedQuestions.length >= targetTotal) {
    return carriedQuestions.slice(0, targetTotal);
  }

  const byCategory = new Map<string, SituationalJudgementItem[]>();
  for (const item of SJT_QUESTIONS) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }

  const categories = shuffleWithRng(Array.from(byCategory.keys()), rng);
  const newlyPicked: SituationalJudgementItem[] = [];

  if (assessmentType === 'quick' && carriedQuestions.length === 0) {
    for (const cat of categories) {
      if (newlyPicked.length >= targetTotal) break;
      newlyPicked.push(
        ...drawUniquePrioritizingFresh(
          byCategory.get(cat) ?? [],
          1,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }
  } else {
    const targetPerCategory = Math.floor(targetTotal / Math.max(1, categories.length));
    for (const cat of categories) {
      const remainingTotal = targetTotal - carriedQuestions.length - newlyPicked.length;
      if (remainingTotal <= 0) break;
      const alreadyInCat = carriedQuestions.filter((q) => q.category === cat).length;
      const needInCat = Math.min(Math.max(0, targetPerCategory - alreadyInCat), remainingTotal);
      if (needInCat <= 0) continue;
      newlyPicked.push(
        ...drawUniquePrioritizingFresh(
          byCategory.get(cat) ?? [],
          needInCat,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }
  }

  const remainingNeeded = targetTotal - carriedQuestions.length - newlyPicked.length;
  if (remainingNeeded > 0) {
    newlyPicked.push(
      ...drawUniquePrioritizingFresh(
        SJT_QUESTIONS,
        remainingNeeded,
        previousIds,
        chosenIds,
        rng,
      ),
    );
  }

  if (carriedQuestions.length > 0) {
    return [...carriedQuestions, ...shuffleWithRng(newlyPicked, rng)].slice(0, targetTotal);
  }
  return shuffleWithRng(newlyPicked.slice(0, targetTotal), rng);
}

function drawInterestItems(
  assessmentType: AssessmentType,
  previousIds: ReadonlySet<string>,
  rng: () => number,
  carriedInterestIds: readonly string[] = [],
): InterestForcedChoiceItem[] {
  const targetTotal =
    assessmentType === 'quick'
      ? QUICK_ATTEMPT_SECTION_SIZES.interestTotal
      : DETAILED_ATTEMPT_SECTION_SIZES.interestTotal;

  const intById = new Map(INTEREST_FORCED_CHOICE_QUESTIONS.map((q) => [q.id, q]));
  const chosenIds = new Set<string>();
  const carriedQuestions: InterestForcedChoiceItem[] = [];
  for (const id of carriedInterestIds) {
    const q = intById.get(id);
    if (q && !chosenIds.has(q.id)) {
      chosenIds.add(q.id);
      carriedQuestions.push(q);
    }
  }

  if (carriedQuestions.length >= targetTotal) {
    return carriedQuestions.slice(0, targetTotal);
  }

  const byPair = new Map<string, InterestForcedChoiceItem[]>();
  const pairCountSelected = new Map<string, number>();

  for (const item of INTEREST_FORCED_CHOICE_QUESTIONS) {
    const mapping = INTEREST_OPTION_MAPPINGS[item.id];
    const key = mapping ? [mapping.A, mapping.B].sort().join('|') : 'unknown';
    const list = byPair.get(key) ?? [];
    list.push(item);
    byPair.set(key, list);
  }

  for (const item of carriedQuestions) {
    const mapping = INTEREST_OPTION_MAPPINGS[item.id];
    const key = mapping ? [mapping.A, mapping.B].sort().join('|') : 'unknown';
    pairCountSelected.set(key, (pairCountSelected.get(key) ?? 0) + 1);
  }

  const newlyPicked: InterestForcedChoiceItem[] = [];

  if (assessmentType === 'quick' && carriedQuestions.length === 0) {
    // Cover all 4 People/Data/Things/Ideas dimensions cleanly across 4 items
    const seedPairs = rng() < 0.5 ? ['Data|People', 'Ideas|Things'] : ['Ideas|People', 'Data|Things'];
    for (const pairKey of seedPairs) {
      newlyPicked.push(
        ...drawUniquePrioritizingFresh(
          byPair.get(pairKey) ?? [],
          1,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }
    const extraPairs = shuffleWithRng(
      Array.from(byPair.keys()).filter((k) => !seedPairs.includes(k)),
      rng,
    );
    for (const pairKey of extraPairs) {
      if (newlyPicked.length >= targetTotal) break;
      newlyPicked.push(
        ...drawUniquePrioritizingFresh(
          byPair.get(pairKey) ?? [],
          1,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }
    const deficit = targetTotal - newlyPicked.length;
    if (deficit > 0) {
      newlyPicked.push(
        ...drawUniquePrioritizingFresh(
          INTEREST_FORCED_CHOICE_QUESTIONS,
          deficit,
          previousIds,
          chosenIds,
          rng,
        ),
      );
    }
    return shuffleWithRng(newlyPicked.slice(0, targetTotal), rng);
  }

  const pairKeys = shuffleWithRng(Array.from(byPair.keys()), rng);

  // Target 2 per each of the 6 dimension pairs = 12 balanced items
  for (const key of pairKeys) {
    const remainingCapacity = targetTotal - carriedQuestions.length - newlyPicked.length;
    if (remainingCapacity <= 0) break;
    const alreadyForPair = pairCountSelected.get(key) ?? 0;
    const pairNeed = Math.min(Math.max(0, 2 - alreadyForPair), remainingCapacity);
    if (pairNeed <= 0) continue;
    newlyPicked.push(
      ...drawUniquePrioritizingFresh(
        byPair.get(key) ?? [],
        pairNeed,
        previousIds,
        chosenIds,
        rng,
      ),
    );
  }

  const extraCount = targetTotal - carriedQuestions.length - newlyPicked.length;
  if (extraCount > 0) {
    const dimensionCounts: Record<string, number> = {
      People: 0,
      Data: 0,
      Things: 0,
      Ideas: 0,
    };
    for (const item of [...carriedQuestions, ...newlyPicked]) {
      const mapping = INTEREST_OPTION_MAPPINGS[item.id];
      if (mapping) {
        dimensionCounts[mapping.A] += 1;
        dimensionCounts[mapping.B] += 1;
      }
    }

    const usedExtraPairs = new Set<string>();

    for (let i = 0; i < extraCount; i += 1) {
      const remaining = INTEREST_FORCED_CHOICE_QUESTIONS.filter(
        (q) => !chosenIds.has(q.id),
      );
      if (remaining.length === 0) break;

      const scored = shuffleWithRng(remaining, rng).sort((a, b) => {
        const prevA = previousIds.has(a.id) ? 1 : 0;
        const prevB = previousIds.has(b.id) ? 1 : 0;
        if (prevA !== prevB) return prevA - prevB;

        const mapA = INTEREST_OPTION_MAPPINGS[a.id];
        const mapB = INTEREST_OPTION_MAPPINGS[b.id];
        const pairA = mapA ? [mapA.A, mapA.B].sort().join('|') : '';
        const pairB = mapB ? [mapB.A, mapB.B].sort().join('|') : '';
        const dupPairA = usedExtraPairs.has(pairA) ? 1 : 0;
        const dupPairB = usedExtraPairs.has(pairB) ? 1 : 0;
        if (dupPairA !== dupPairB) return dupPairA - dupPairB;

        const weightA = mapA
          ? dimensionCounts[mapA.A] + dimensionCounts[mapA.B]
          : 999;
        const weightB = mapB
          ? dimensionCounts[mapB.A] + dimensionCounts[mapB.B]
          : 999;
        return weightA - weightB;
      });

      const nextItem = scored[0];
      chosenIds.add(nextItem.id);
      newlyPicked.push(nextItem);
      const mapping = INTEREST_OPTION_MAPPINGS[nextItem.id];
      if (mapping) {
        usedExtraPairs.add([mapping.A, mapping.B].sort().join('|'));
        dimensionCounts[mapping.A] += 1;
        dimensionCounts[mapping.B] += 1;
      }
    }
  }

  if (carriedQuestions.length > 0) {
    return [...carriedQuestions, ...shuffleWithRng(newlyPicked, rng)].slice(0, targetTotal);
  }
  return shuffleWithRng(newlyPicked.slice(0, targetTotal), rng);
}

function drawPreferenceItems(
  assessmentType: AssessmentType,
  previousIds: ReadonlySet<string>,
  rng: () => number,
  carriedPreferenceIds: readonly string[] = [],
): PreferenceQuestionItem[] {
  if (assessmentType === 'quick') {
    return [];
  }

  const targetTotal = DETAILED_ATTEMPT_SECTION_SIZES.preferenceTotal;
  const prefById = new Map(PREFERENCE_QUESTIONS.map((q) => [q.id, q]));
  const chosenIds = new Set<string>();
  const carriedQuestions: PreferenceQuestionItem[] = [];
  for (const id of carriedPreferenceIds) {
    const q = prefById.get(id);
    if (q && !chosenIds.has(q.id)) {
      chosenIds.add(q.id);
      carriedQuestions.push(q);
    }
  }

  if (carriedQuestions.length >= targetTotal) {
    return carriedQuestions.slice(0, targetTotal);
  }

  const creativePool = PREFERENCE_QUESTIONS.filter(
    (q) => q.dimensionLabel === 'Creative vs Structured',
  );
  const leaderPool = PREFERENCE_QUESTIONS.filter(
    (q) => q.dimensionLabel === 'Leader vs Specialist',
  );

  const carriedCreative = carriedQuestions.filter(
    (q) => q.dimensionLabel === 'Creative vs Structured',
  ).length;
  const carriedLeader = carriedQuestions.filter(
    (q) => q.dimensionLabel === 'Leader vs Specialist',
  ).length;

  const newlyPicked = [
    ...drawUniquePrioritizingFresh(
      creativePool,
      Math.max(0, DETAILED_ATTEMPT_SECTION_SIZES.preferencePerDimension - carriedCreative),
      previousIds,
      chosenIds,
      rng,
    ),
    ...drawUniquePrioritizingFresh(
      leaderPool,
      Math.max(0, DETAILED_ATTEMPT_SECTION_SIZES.preferencePerDimension - carriedLeader),
      previousIds,
      chosenIds,
      rng,
    ),
  ];

  const remaining = targetTotal - carriedQuestions.length - newlyPicked.length;
  if (remaining > 0) {
    newlyPicked.push(
      ...drawUniquePrioritizingFresh(
        PREFERENCE_QUESTIONS,
        remaining,
        previousIds,
        chosenIds,
        rng,
      ),
    );
  }

  if (carriedQuestions.length > 0) {
    return [...carriedQuestions, ...shuffleWithRng(newlyPicked, rng)].slice(0, targetTotal);
  }
  return shuffleWithRng(newlyPicked.slice(0, targetTotal), rng);
}

function sanitizeOptionOrder(
  validOptionIds: readonly OptionLetter[],
  candidate?: readonly OptionLetter[],
): OptionLetter[] | null {
  if (!Array.isArray(candidate) || candidate.length !== validOptionIds.length) {
    return null;
  }
  const expected = new Set(validOptionIds);
  const seen = new Set<OptionLetter>();
  for (const id of candidate) {
    if (!expected.has(id) || seen.has(id)) return null;
    seen.add(id);
  }
  return [...candidate];
}

export function createAssessmentAttempt(options?: {
  assessmentType?: AssessmentType;
  seed?: number;
  userKey?: string | null;
  previousQuestionIds?: Iterable<string>;
  attemptId?: string;
  upgradeFromAttempt?: CarriedAttemptSeed | null;
}): ServerAssessmentAttemptRecord {
  const assessmentType = normalizeAssessmentType(options?.assessmentType);
  const seed =
    typeof options?.seed === 'number' && Number.isFinite(options.seed)
      ? (Math.floor(options.seed) >>> 0) || 1
      : crypto.randomInt(1, 0xffffffff);
  const rng = createSeededRng(seed);
  const previousSet = new Set<string>(options?.previousQuestionIds ?? []);

  const carried = assessmentType === 'detailed' ? options?.upgradeFromAttempt : null;
  const carriedAptIds = carried?.aptitudeQuestionIds ?? [];
  const carriedSjtIds = carried?.sjtQuestionIds ?? [];
  const carriedIntIds = carried?.interestQuestionIds ?? [];
  const carriedPrefIds = carried?.preferenceQuestionIds ?? [];
  const carriedOptionOrder = carried?.optionOrderByQuestionId ?? {};

  const aptitude = drawAptitudeQuestions(assessmentType, previousSet, rng, carriedAptIds);
  const sjt = drawSjtScenarios(assessmentType, previousSet, rng, carriedSjtIds);
  const interest = drawInterestItems(assessmentType, previousSet, rng, carriedIntIds);
  const preference = drawPreferenceItems(assessmentType, previousSet, rng, carriedPrefIds);

  const optionOrderByQuestionId: Record<string, OptionLetter[]> = {};

  for (const q of aptitude) {
    const validIds = q.options.map((o) => o.id);
    optionOrderByQuestionId[q.id] =
      (carriedAptIds.includes(q.id) &&
        sanitizeOptionOrder(validIds, carriedOptionOrder[q.id])) ||
      shuffleWithRng(validIds, rng);
  }
  for (const q of sjt) {
    const validIds = q.options.map((o) => o.id);
    optionOrderByQuestionId[q.id] =
      (carriedSjtIds.includes(q.id) &&
        sanitizeOptionOrder(validIds, carriedOptionOrder[q.id])) ||
      shuffleWithRng(validIds, rng);
  }
  for (const q of interest) {
    const validIds = q.options.map((o) => o.id);
    optionOrderByQuestionId[q.id] =
      (carriedIntIds.includes(q.id) &&
        sanitizeOptionOrder(validIds, carriedOptionOrder[q.id])) ||
      shuffleWithRng(validIds, rng);
  }
  for (const q of preference) {
    const validIds = q.options.map((o) => o.id);
    optionOrderByQuestionId[q.id] =
      (carriedPrefIds.includes(q.id) &&
        sanitizeOptionOrder(validIds, carriedOptionOrder[q.id])) ||
      shuffleWithRng(validIds, rng);
  }

  const carriedQuestionIds = carried
    ? Array.from(
        new Set([
          ...aptitude.filter((q) => carriedAptIds.includes(q.id)).map((q) => q.id),
          ...sjt.filter((q) => carriedSjtIds.includes(q.id)).map((q) => q.id),
          ...interest.filter((q) => carriedIntIds.includes(q.id)).map((q) => q.id),
          ...preference.filter((q) => carriedPrefIds.includes(q.id)).map((q) => q.id),
        ]),
      )
    : undefined;

  const attemptId =
    options?.attemptId?.trim() ||
    `ATT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  return {
    attemptId,
    assessmentType,
    ...(carried?.attemptId ? { upgradedFromAttemptId: carried.attemptId } : {}),
    ...(carriedQuestionIds && carriedQuestionIds.length > 0 ? { carriedQuestionIds } : {}),
    seed,
    userKey: options?.userKey ?? null,
    createdAtIso: new Date().toISOString(),
    completed: false,
    aptitudeQuestionIds: aptitude.map((q) => q.id),
    sjtQuestionIds: sjt.map((q) => q.id),
    interestQuestionIds: interest.map((q) => q.id),
    preferenceQuestionIds: preference.map((q) => q.id),
    optionOrderByQuestionId,
  };
}

export function getAttemptScope(
  record: ServerAssessmentAttemptRecord,
): AssessmentAttemptScope {
  return {
    aptitudeQuestionIds: record.aptitudeQuestionIds,
    sjtQuestionIds: record.sjtQuestionIds,
    interestQuestionIds: record.interestQuestionIds,
    preferenceQuestionIds: record.preferenceQuestionIds,
  };
}

export function getAllQuestionIdsInAttempt(
  record: ServerAssessmentAttemptRecord,
): string[] {
  return [
    ...record.aptitudeQuestionIds,
    ...record.sjtQuestionIds,
    ...record.interestQuestionIds,
    ...record.preferenceQuestionIds,
  ];
}

function reorderOptions<T extends { id: string; text: string }>(
  options: readonly T[],
  order: readonly OptionLetter[] | undefined,
): Array<{ id: T['id']; text: string }> {
  const byId = new Map(options.map((o) => [o.id, o]));
  const orderedIds =
    order && order.length === options.length
      ? order
      : options.map((o) => o.id as OptionLetter);

  const result: Array<{ id: T['id']; text: string }> = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (found) {
      result.push({ id: found.id, text: found.text });
    }
  }
  return result;
}

export function serializeClientAssessmentAttempt(
  record: ServerAssessmentAttemptRecord,
): ClientAssessmentAttempt {
  const aptMap = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q]));
  const sjtMap = new Map(SJT_QUESTIONS.map((q) => [q.id, q]));
  const intMap = new Map(INTEREST_FORCED_CHOICE_QUESTIONS.map((q) => [q.id, q]));
  const prefMap = new Map(PREFERENCE_QUESTIONS.map((q) => [q.id, q]));

  const aptitude: ClientAptitudeQuestion[] = record.aptitudeQuestionIds
    .map((id) => aptMap.get(id))
    .filter((q): q is AptitudeQuestion => Boolean(q))
    .map((q) => ({
      id: q.id,
      area: q.area,
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      timeLimitSeconds: q.timeLimitSeconds,
      prompt: q.prompt,
      options: reorderOptions(
        q.options,
        record.optionOrderByQuestionId[q.id],
      ) as ClientAptitudeQuestion['options'],
    }));

  const sjt: ClientSjtQuestion[] = record.sjtQuestionIds
    .map((id) => sjtMap.get(id))
    .filter((q): q is SituationalJudgementItem => Boolean(q))
    .map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      scenario: q.scenario,
      options: reorderOptions(
        q.options,
        record.optionOrderByQuestionId[q.id],
      ) as ClientSjtQuestion['options'],
    }));

  const interest: ClientInterestQuestion[] = record.interestQuestionIds
    .map((id) => intMap.get(id))
    .filter((q): q is InterestForcedChoiceItem => Boolean(q))
    .map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      prompt: q.prompt,
      options: reorderOptions(
        q.options,
        record.optionOrderByQuestionId[q.id],
      ) as ClientInterestQuestion['options'],
    }));

  const preference: ClientPreferenceQuestion[] = record.preferenceQuestionIds
    .map((id) => prefMap.get(id))
    .filter((q): q is PreferenceQuestionItem => Boolean(q))
    .map((q) => ({
      id: q.id,
      category: q.category,
      difficulty: q.difficulty,
      status: q.status,
      dimensionLabel: q.dimensionLabel,
      prompt: q.prompt,
      options: reorderOptions(
        q.options,
        record.optionOrderByQuestionId[q.id],
      ) as ClientPreferenceQuestion['options'],
    }));

  return {
    attemptId: record.attemptId,
    assessmentType: normalizeAssessmentType(record.assessmentType),
    ...(record.upgradedFromAttemptId
      ? { upgradedFromAttemptId: record.upgradedFromAttemptId }
      : {}),
    ...(record.carriedQuestionIds
      ? { carriedQuestionIds: record.carriedQuestionIds }
      : {}),
    createdAtIso: record.createdAtIso,
    sections: {
      aptitude,
      sjt,
      interest,
      preference,
    },
  };
}

// ---------------------------------------------------------------------------
// Server-Side Attempt Store (In-memory + temp-dir JSON persistence across restarts)
// ---------------------------------------------------------------------------

interface PersistedAttemptStore {
  attempts: Record<string, ServerAssessmentAttemptRecord>;
  activeAttemptByUserKey: Record<string, string>;
  lastQuestionIdsByUserKey: Record<string, string[]>;
}

const DEFAULT_STORE_FILE = path.join(os.tmpdir(), 'krmu-assessment-attempts-v1.json');

export class ServerAssessmentAttemptStore {
  private readonly storePath: string;
  private attempts = new Map<string, ServerAssessmentAttemptRecord>();
  private activeAttemptByUserKey = new Map<string, string>();
  private lastQuestionIdsByUserKey = new Map<string, string[]>();

  constructor(storePath = DEFAULT_STORE_FILE) {
    this.storePath = storePath;
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.storePath)) return;
      const raw = fs.readFileSync(this.storePath, 'utf8');
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<PersistedAttemptStore>;
      if (parsed.attempts && typeof parsed.attempts === 'object') {
        for (const [id, rec] of Object.entries(parsed.attempts)) {
          if (rec && typeof rec === 'object' && typeof rec.attemptId === 'string') {
            this.attempts.set(id, {
              ...rec,
              assessmentType: normalizeAssessmentType(rec.assessmentType),
            });
          }
        }
      }
      if (parsed.activeAttemptByUserKey && typeof parsed.activeAttemptByUserKey === 'object') {
        for (const [k, v] of Object.entries(parsed.activeAttemptByUserKey)) {
          if (typeof v === 'string') this.activeAttemptByUserKey.set(k, v);
        }
      }
      if (parsed.lastQuestionIdsByUserKey && typeof parsed.lastQuestionIdsByUserKey === 'object') {
        for (const [k, v] of Object.entries(parsed.lastQuestionIdsByUserKey)) {
          if (Array.isArray(v)) {
            this.lastQuestionIdsByUserKey.set(
              k,
              v.filter((x): x is string => typeof x === 'string'),
            );
          }
        }
      }
    } catch {
      // Ignore corrupt/missing tmp store
    }
  }

  private persistToDisk(): void {
    try {
      // Bound store size conservatively
      if (this.attempts.size > 2000) {
        const sorted = Array.from(this.attempts.values()).sort(
          (a, b) => Date.parse(a.createdAtIso) - Date.parse(b.createdAtIso),
        );
        for (const old of sorted.slice(0, sorted.length - 1500)) {
          this.attempts.delete(old.attemptId);
        }
      }

      const payload: PersistedAttemptStore = {
        attempts: Object.fromEntries(this.attempts.entries()),
        activeAttemptByUserKey: Object.fromEntries(this.activeAttemptByUserKey.entries()),
        lastQuestionIdsByUserKey: Object.fromEntries(this.lastQuestionIdsByUserKey.entries()),
      };
      fs.writeFileSync(this.storePath, JSON.stringify(payload), 'utf8');
    } catch {
      // Ignore disk write failure in read-only environments
    }
  }

  getAttempt(attemptId: string): ServerAssessmentAttemptRecord | null {
    return this.attempts.get(attemptId) ?? null;
  }

  getActiveUncompletedAttempt(
    userKey: string,
    assessmentType?: AssessmentType,
  ): ServerAssessmentAttemptRecord | null {
    const activeId = this.activeAttemptByUserKey.get(userKey);
    if (!activeId) return null;
    const record = this.attempts.get(activeId);
    if (!record || record.completed) return null;
    if (assessmentType && normalizeAssessmentType(record.assessmentType) !== assessmentType) {
      return null;
    }
    return record;
  }

  createNewAttempt(params: {
    userKey: string | null;
    assessmentType?: AssessmentType;
    previousAttemptId?: string | null;
    upgradeFromAttemptId?: string | null;
    carriedQuickAttempt?: CarriedAttemptSeed | null;
  }): ServerAssessmentAttemptRecord {
    const assessmentType = normalizeAssessmentType(params.assessmentType);
    const previousIds = new Set<string>();

    if (params.userKey) {
      const activeId = this.activeAttemptByUserKey.get(params.userKey);
      const activeRecord = activeId ? this.attempts.get(activeId) : null;
      if (activeRecord) {
        for (const id of getAllQuestionIdsInAttempt(activeRecord)) {
          previousIds.add(id);
        }
      }
      const lastRecorded = this.lastQuestionIdsByUserKey.get(params.userKey) ?? [];
      for (const id of lastRecorded) {
        previousIds.add(id);
      }
    }

    if (params.previousAttemptId) {
      const prev = this.attempts.get(params.previousAttemptId);
      if (prev) {
        for (const id of getAllQuestionIdsInAttempt(prev)) {
          previousIds.add(id);
        }
      }
    }

    let upgradeFromAttempt: CarriedAttemptSeed | null = null;
    if (assessmentType === 'detailed') {
      const storedQuick = params.upgradeFromAttemptId
        ? this.attempts.get(params.upgradeFromAttemptId) ?? null
        : null;
      if (storedQuick) {
        upgradeFromAttempt = {
          attemptId: storedQuick.attemptId,
          aptitudeQuestionIds: storedQuick.aptitudeQuestionIds,
          sjtQuestionIds: storedQuick.sjtQuestionIds,
          interestQuestionIds: storedQuick.interestQuestionIds,
          preferenceQuestionIds: storedQuick.preferenceQuestionIds,
          optionOrderByQuestionId: storedQuick.optionOrderByQuestionId,
        };
      } else if (params.carriedQuickAttempt) {
        upgradeFromAttempt = {
          attemptId: params.upgradeFromAttemptId ?? params.carriedQuickAttempt.attemptId,
          aptitudeQuestionIds: params.carriedQuickAttempt.aptitudeQuestionIds,
          sjtQuestionIds: params.carriedQuickAttempt.sjtQuestionIds,
          interestQuestionIds: params.carriedQuickAttempt.interestQuestionIds,
          preferenceQuestionIds: params.carriedQuickAttempt.preferenceQuestionIds,
          optionOrderByQuestionId: params.carriedQuickAttempt.optionOrderByQuestionId,
        };
      }
    }

    const record = createAssessmentAttempt({
      assessmentType,
      userKey: params.userKey,
      previousQuestionIds: previousIds,
      upgradeFromAttempt,
    });

    this.attempts.set(record.attemptId, record);
    if (params.userKey) {
      this.activeAttemptByUserKey.set(params.userKey, record.attemptId);
      this.lastQuestionIdsByUserKey.set(
        params.userKey,
        getAllQuestionIdsInAttempt(record),
      );
    }
    this.persistToDisk();
    return record;
  }

  markCompleted(attemptId: string): void {
    const rec = this.attempts.get(attemptId);
    if (!rec) return;
    rec.completed = true;
    if (rec.userKey) {
      this.lastQuestionIdsByUserKey.set(
        rec.userKey,
        getAllQuestionIdsInAttempt(rec),
      );
      if (this.activeAttemptByUserKey.get(rec.userKey) === attemptId) {
        this.activeAttemptByUserKey.delete(rec.userKey);
      }
    }
    this.persistToDisk();
  }
}
