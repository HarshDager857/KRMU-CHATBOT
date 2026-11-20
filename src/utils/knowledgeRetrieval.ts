import {
  KNOWLEDGE_ENTRIES,
  type KnowledgeEntry,
  type KnowledgeLevel,
} from '../knowledge/entries';

export { KNOWLEDGE_ENTRIES, type KnowledgeEntry, type KnowledgeLevel };

const STOP_WORDS = new Set<string>([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'am', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'shall',
  'should', 'may', 'might', 'must', 'can', 'could', 'to', 'of', 'in', 'on',
  'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through',
  'from', 'up', 'down', 'out', 'off', 'over', 'under', 'again', 'further',
  'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'any',
  'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor',
  'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'or',
  'and', 'but', 'if', 'as', 'what', 'which', 'whom', 'this', 'that', 'these',
  'those', 'i', 'me', 'my', 'myself', 'we', 'our', 'you', 'your', 'he', 'she',
  'it', 'its', 'they', 'them', 'their', 'please', 'tell', 'give', 'know',
  'get', 'want', 'need', 'offer', 'available', 'details', 'detail', 'info',
  'information', 'list', 'code', 'write', 'make', 'sure', 'vs',
  'krmu', 'mangalam', 'university', 'kr', 'k', 'r',
  // Common Hindi/Hinglish glue words
  'kya', 'hai', 'hain', 'ho', 'ka', 'ki', 'ke', 'ko', 'me', 'mein', 'se',
  'par', 'pe', 'aur', 'ya', 'bhi', 'nahi', 'haan', 'ji', 'aap', 'main',
  'mujhe', 'kar', 'sakte', 'sakta', 'sakti', 'batao', 'batayein', 'chahiye',
  'kitni', 'kitna', 'kab', 'kahan', 'kaise',
]);

function normalizeTextForTokens(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/₹/g, ' rupee ')
    .replace(/\bb\.?\s*tech\b/g, ' btech ')
    .replace(/\bm\.?\s*tech\b/g, ' mtech ')
    .replace(/\bb\.?\s*com\b/g, ' bcom ')
    .replace(/\bm\.?\s*com\b/g, ' mcom ')
    .replace(/\bb\.?\s*sc\b/g, ' bsc ')
    .replace(/\bm\.?\s*sc\b/g, ' msc ')
    .replace(/\bb\.?\s*arch\b/g, ' barch ')
    .replace(/\bb\.?\s*des\b/g, ' bdes ')
    .replace(/\bb\.?\s*pharm\b/g, ' bpharm ')
    .replace(/\bd\.?\s*pharm\b/g, ' dpharm ')
    .replace(/\bm\.?\s*pharm\b/g, ' mpharm ')
    .replace(/\bb\.?\s*el\.?\s*ed\b/g, ' beled ')
    .replace(/\bb\.?\s*ed\b/g, ' bed ')
    .replace(/\bba\s*ll\.?\s*b\b/g, ' ballb ')
    .replace(/\bbba\s*ll\.?\s*b\b/g, ' bballb ')
    .replace(/\bll\.?\s*b\b/g, ' llb ')
    .replace(/\bll\.?\s*m\b/g, ' llm ')
    .replace(/\bph\.?\s*d\b/g, ' phd ')
    .replace(/\bai\s*(?:&|and)\s*ml\b/g, ' aiml ai ml ')
    .replace(/\bux\s*\/\s*ui\b/g, ' ux ui uxui ')
    .replace(/\bundergraduate\b/g, ' undergraduate ug ')
    .replace(/\bpostgraduate\b|\bpost\s+graduate\b/g, ' postgraduate pg ')
    .replace(/[^a-z0-9\s]/g, ' ');
}

function stemToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('ies') && token.length > 4) return token.slice(0, -3) + 'y';
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenize(raw: string): string[] {
  const normalized = normalizeTextForTokens(raw);
  const parts = normalized.split(/\s+/).filter(Boolean);
  const tokens: string[] = [];
  for (const part of parts) {
    if (STOP_WORDS.has(part)) continue;
    const stemmed = stemToken(part);
    if (stemmed && !STOP_WORDS.has(stemmed)) {
      tokens.push(stemmed);
    }
  }
  return tokens;
}

/**
 * Detects the target degree level in a user question when unambiguous.
 * Returns null if mixed (e.g. "MBA vs BBA") or no level indicator is present.
 */
export function detectQueryLevel(query: string): KnowledgeLevel | null {
  const q = query.trim();
  if (!q) return null;

  const hasPhd = /\b(ph\.?\s*d|doctorate|doctoral)\b/i.test(q);
  const hasIntegrated =
    /\b(integrated|dual\s+degree|bba\s*\+\s*mba|bba\s+mba|b\.?\s*sc[\s-]+m\.?\s*sc|ba\s+ll\.?b|bba\s+ll\.?b)\b/i.test(
      q,
    );
  const hasDiploma = /\b(diploma|d\.?\s*pharm|dpharm)\b/i.test(q);
  const hasPg =
    /\b(pg|postgraduate|post\s+graduate|master|masters|mba|mca|m\.?\s*tech|mtech|m\.?\s*pharm|mpharm|m\.?\s*sc|msc|m\.?\s*com|mcom|ll\.?\s*m|llm|cuet\s*pg|gate|cat|mat|xat|cmat|nmat)\b/i.test(
      q,
    ) || /\bma\s+(?:fee|fees|course|courses|program|programme|eligibility)\b/i.test(q);
  const hasUg =
    /\b(ug|undergraduate|under\s+graduate|bachelor|bachelors|b\.?\s*tech|btech|bba|bca|b\.?\s*com|bcom|b\.?\s*sc|bsc|ll\.?\s*b|llb|b\.?\s*arch|barch|b\.?\s*des|bdes|bfa|bpt|b\.?\s*pharm|bpharm|b\.?\s*ed|bed|b\.?\s*el\.?\s*ed|beled|cuet\s*ug|jee|nata|clat|class\s*12|12th)\b/i.test(
      q,
    ) ||
    (/\bba\b/i.test(q) &&
      !/\bba\s+ll\.?\s*b\b/i.test(q) &&
      /\b(hons|honours|journalism|psychology|english|economics|political|fee|fees|eligibility|programme|course)\b/i.test(
        q,
      ));

  const detected: KnowledgeLevel[] = [];
  if (hasUg) detected.push('UG');
  if (hasPg) detected.push('PG');
  if (hasIntegrated) detected.push('Integrated');
  if (hasPhd) detected.push('PhD');
  if (hasDiploma) detected.push('Diploma');

  if (detected.length === 1) {
    return detected[0];
  }
  return null;
}

interface IndexedEntry {
  entry: KnowledgeEntry;
  qFreq: Map<string, number>;
  aFreq: Map<string, number>;
  qLen: number;
  aLen: number;
}

class KnowledgeRetriever {
  private readonly docs: IndexedEntry[];
  private readonly idf: Map<string, number>;
  private readonly avgQLen: number;
  private readonly avgALen: number;

  constructor(entries: KnowledgeEntry[]) {
    this.docs = [];
    const df = new Map<string, number>();
    let totalQ = 0;
    let totalA = 0;

    for (const entry of entries) {
      const levelContext = entry.level !== 'General' ? `${entry.level} ${entry.school}` : '';
      const qTokens = tokenize(`${entry.section} ${levelContext} ${entry.question}`);
      const aTokens = tokenize(entry.answer);

      const qFreq = new Map<string, number>();
      const aFreq = new Map<string, number>();
      const seen = new Set<string>();

      for (const t of qTokens) {
        qFreq.set(t, (qFreq.get(t) ?? 0) + 1);
        seen.add(t);
      }
      for (const t of aTokens) {
        aFreq.set(t, (aFreq.get(t) ?? 0) + 1);
        seen.add(t);
      }
      for (const t of seen) {
        df.set(t, (df.get(t) ?? 0) + 1);
      }

      totalQ += qTokens.length;
      totalA += aTokens.length;

      this.docs.push({
        entry,
        qFreq,
        aFreq,
        qLen: Math.max(1, qTokens.length),
        aLen: Math.max(1, aTokens.length),
      });
    }

    const N = Math.max(1, this.docs.length);
    this.avgQLen = Math.max(1, totalQ / N);
    this.avgALen = Math.max(1, totalA / N);
    this.idf = new Map<string, number>();

    for (const [term, docFreq] of df.entries()) {
      const score = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      this.idf.set(term, score);
    }
  }

  public search(
    query: string,
    topK = 8,
    targetLevel: KnowledgeLevel | null = null,
  ): {
    results: Array<{ entry: KnowledgeEntry; score: number }>;
    bestScore: number;
  } {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) {
      return { results: [], bestScore: 0 };
    }

    const uniqueQueryTokens = Array.from(new Set(queryTokens));
    const k1 = 1.5;
    const b = 0.75;

    const scored: Array<{ entry: KnowledgeEntry; score: number }> = [];

    for (const doc of this.docs) {
      let rawScore = 0;
      let matchedTerms = 0;

      for (const term of uniqueQueryTokens) {
        const termIdf = this.idf.get(term);
        if (!termIdf) continue;

        const qTf = doc.qFreq.get(term) ?? 0;
        const aTf = doc.aFreq.get(term) ?? 0;
        if (qTf === 0 && aTf === 0) continue;

        matchedTerms += 1;

        const qNorm =
          qTf > 0
            ? (qTf * (k1 + 1)) / (qTf + k1 * (1 - b + b * (doc.qLen / this.avgQLen)))
            : 0;
        const aNorm =
          aTf > 0
            ? (aTf * (k1 + 1)) / (aTf + k1 * (1 - b + b * (doc.aLen / this.avgALen)))
            : 0;

        rawScore += termIdf * (qNorm * 2.2 + aNorm);
      }

      if (rawScore > 0) {
        const coverage = matchedTerms / uniqueQueryTokens.length;
        let normalizedScore =
          (rawScore / Math.sqrt(uniqueQueryTokens.length)) * (0.4 + 0.6 * coverage);

        // Apply level boost only when the entry actually matched query terms
        if (targetLevel) {
          if (doc.entry.level === targetLevel) {
            normalizedScore *= 1.35;
          } else if (
            doc.entry.level === 'Integrated' &&
            (targetLevel === 'UG' || targetLevel === 'PG')
          ) {
            normalizedScore *= 1.05;
          } else if (doc.entry.level !== 'General') {
            normalizedScore *= 0.78;
          }
        }

        scored.push({ entry: doc.entry, score: normalizedScore });
      }
    }

    scored.sort((aItem, bItem) => bItem.score - aItem.score);
    const results = scored.slice(0, topK);
    return {
      results,
      bestScore: results[0]?.score ?? 0,
    };
  }
}

const GATED_STUDENT_MODULE_PATTERN = /\b(student\s+dashboard|campus\s+community|community\s+feed|campus\s+groups?)\b/i;

export function isGatedStudentModuleEntry(entry: KnowledgeEntry): boolean {
  const combined = `${entry.section} ${entry.topic} ${entry.question} ${entry.answer}`;
  return GATED_STUDENT_MODULE_PATTERN.test(combined);
}

const retriever = new KnowledgeRetriever(KNOWLEDGE_ENTRIES);
const unverifiedRetriever = new KnowledgeRetriever(
  KNOWLEDGE_ENTRIES.filter((entry) => !isGatedStudentModuleEntry(entry)),
);

/**
 * Minimum normalized BM25 score required before calling Gemini.
 * Queries below this threshold have no relevant knowledge-base match and
 * immediately trigger the "not available" card + escalation option.
 */
export const RETRIEVAL_SCORE_THRESHOLD = 4.2;

export interface RetrievedEntryWithFreshness {
  entry: KnowledgeEntry;
  isExpired: boolean;
}

export interface RetrievalOutcome {
  entries: KnowledgeEntry[];
  entriesWithFreshness: RetrievedEntryWithFreshness[];
  bestScore: number;
  belowThreshold: boolean;
  detectedLevel: KnowledgeLevel | null;
  hasExpiredEntries: boolean;
  latestVerifiedDate: string;
  formattedContext: string;
}

function formatEntryForPrompt(entry: KnowledgeEntry, isExpired: boolean): string {
  const freshnessLine = isExpired
    ? `OUTDATED (past reviewBy ${entry.reviewBy} — tell user: "This may be outdated; please confirm with admissions.")`
    : `Current (reviewBy ${entry.reviewBy})`;

  return [
    `[${entry.id}] (Level: ${entry.level} | School: ${entry.school} | Topic: ${entry.topic} | Academic Year: ${entry.academicYear} | Status: ${entry.status} | Last Verified: ${entry.lastVerified} | Freshness: ${freshnessLine})`,
    `Q: ${entry.question}`,
    `A: ${entry.answer}`,
  ].join('\n');
}

export function retrieveKnowledgeForQuery(
  userMessage: string,
  recentUserMessages: string[] = [],
  topK = 8,
  todayIso: string = new Date().toISOString().slice(0, 10),
  options: { unlocked?: boolean } = {},
): RetrievalOutcome {
  const unlocked = Boolean(options?.unlocked);
  const baseTokens = tokenize(userMessage);
  const isClarifyingReply =
    /^(undergraduate|postgraduate|not\s+sure|ug|pg|both|integrated|phd|diploma)$/i.test(
      userMessage.trim(),
    );
  const needsContextExpansion =
    recentUserMessages.length > 0 &&
    (isClarifyingReply ||
      baseTokens.length <= 1 ||
      /\b(it|its|that|this|same|these|those)\b/i.test(userMessage));

  const effectiveQuery = needsContextExpansion
    ? `${userMessage} ${recentUserMessages[recentUserMessages.length - 1]}`
    : userMessage;

  const detectedLevel = detectQueryLevel(effectiveQuery);
  const activeRetriever = unlocked ? retriever : unverifiedRetriever;
  const { results, bestScore } = activeRetriever.search(effectiveQuery, topK, detectedLevel);
  const belowThreshold = results.length === 0 || bestScore < RETRIEVAL_SCORE_THRESHOLD;

  const entries = results.map((r) => r.entry);
  const entriesWithFreshness: RetrievedEntryWithFreshness[] = entries.map((entry) => ({
    entry,
    isExpired: Boolean(entry.reviewBy && todayIso > entry.reviewBy),
  }));

  const hasExpiredEntries = entriesWithFreshness.some((item) => item.isExpired);
  const latestVerifiedDate =
    entries[0]?.lastVerified || '2026-11-15';

  const formattedContext = entriesWithFreshness
    .map((item) => formatEntryForPrompt(item.entry, item.isExpired))
    .join('\n\n');

  return {
    entries,
    entriesWithFreshness,
    bestScore: Math.round(bestScore * 100) / 100,
    belowThreshold,
    detectedLevel,
    hasExpiredEntries,
    latestVerifiedDate,
    formattedContext,
  };
}
