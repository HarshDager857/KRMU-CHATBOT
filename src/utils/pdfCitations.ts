export type PdfDocumentStatus = 'indexed' | 'unreadable' | 'missing';

export interface PdfCitation {
  file: string;
  title: string;
  publisher: string;
  academicYear: string;
  officialUrl: string;
  page: number;
  isOfficial: boolean;
  isOlderAcademicYear: boolean;
}

export interface PdfDocumentHealth {
  file: string;
  title: string;
  publisher: string;
  academicYear: string;
  officialUrl: string;
  dateAdded: string;
  isOfficial: boolean;
  isOlderAcademicYear: boolean;
  status: PdfDocumentStatus;
  numPages: number;
  chunkCount: number;
  unreadableReason?: string;
  listedInManifest: boolean;
}

export interface PdfKnowledgeHealthSummary {
  currentAcademicYear: string;
  totalDocuments: number;
  indexedCount: number;
  unreadableCount: number;
  missingCount: number;
  olderYearCount: number;
  totalChunks: number;
  documents: PdfDocumentHealth[];
}

export interface ParsedDocCite {
  title: string;
  page: number | null;
}

/**
 * Computes the current Indian academic year label (e.g. "2026-27") using an April–March cycle.
 */
export function getCurrentAcademicYear(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

/**
 * Extracts the starting 4-digit year from an academic year string such as "2024-25" or "2025 - 26".
 */
export function parseAcademicStartYear(academicYear: string | undefined | null): number | null {
  if (!academicYear) return null;
  const match = /\b(20\d{2})\b/.exec(academicYear);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Returns true if `academicYear` is strictly older than `currentAcademicYear`.
 */
export function isAcademicYearOlder(
  academicYear: string | undefined | null,
  currentAcademicYear: string = getCurrentAcademicYear(),
): boolean {
  const docStart = parseAcademicStartYear(academicYear);
  const currentStart = parseAcademicStartYear(currentAcademicYear);
  if (docStart === null || currentStart === null) return false;
  return docStart < currentStart;
}

function normalizeTitleKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Resolves model-cited PDF documents (from [[DOC_CITES: ...]] and prose references)
 * against the candidate chunks retrieved for the current turn.
 */
export function resolveCitedPdfDocs(
  docCites: ParsedDocCite[],
  displayText: string,
  candidates: PdfCitation[],
): PdfCitation[] {
  if (!candidates || candidates.length === 0) return [];

  const selected: PdfCitation[] = [];
  const seenKeys = new Set<string>();

  const addCandidate = (c: PdfCitation) => {
    const key = `${c.file}::${c.page}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      selected.push(c);
    }
  };

  // 1. Match explicit [[DOC_CITES: Title | page]] tags
  for (const cite of docCites) {
    const citeKey = normalizeTitleKey(cite.title);
    if (!citeKey) continue;

    // Prefer exact page + title match first
    const exactMatch = candidates.find((c) => {
      const candTitleKey = normalizeTitleKey(c.title);
      const candFileKey = normalizeTitleKey(c.file);
      const titleMatches =
        candTitleKey === citeKey ||
        candFileKey === citeKey ||
        candTitleKey.includes(citeKey) ||
        citeKey.includes(candTitleKey);
      return titleMatches && (cite.page === null || c.page === cite.page);
    });

    if (exactMatch) {
      addCandidate(exactMatch);
      continue;
    }

    // Fallback: match candidate by title alone if page differs slightly
    const titleOnlyMatch = candidates.find((c) => {
      const candTitleKey = normalizeTitleKey(c.title);
      const candFileKey = normalizeTitleKey(c.file);
      return (
        candTitleKey === citeKey ||
        candFileKey === citeKey ||
        candTitleKey.includes(citeKey) ||
        citeKey.includes(candTitleKey)
      );
    });
    if (titleOnlyMatch) {
      addCandidate(titleOnlyMatch);
    }
  }

  // 2. Fallback: scan displayText for explicit "Title ... page N" mentions
  if (displayText) {
    const lowerText = displayText.toLowerCase();
    for (const c of candidates) {
      const titleLower = c.title.toLowerCase();
      const shortFileLower = c.file.replace(/\.pdf$/i, '').toLowerCase();
      const pagePattern = new RegExp(`\\bpage\\s*#?\\s*${c.page}\\b`, 'i');
      if (
        (lowerText.includes(titleLower) || lowerText.includes(shortFileLower)) &&
        pagePattern.test(displayText)
      ) {
        addCandidate(c);
      }
    }
  }

  return selected;
}
