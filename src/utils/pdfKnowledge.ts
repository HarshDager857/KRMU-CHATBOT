import fs from 'fs';
import path from 'path';
import { tokenize } from './knowledgeRetrieval.ts';
import {
  getCurrentAcademicYear,
  isAcademicYearOlder,
  parseAcademicStartYear,
  type PdfCitation,
  type PdfDocumentHealth,
  type PdfDocumentStatus,
  type PdfKnowledgeHealthSummary,
} from './pdfCitations.ts';

export interface PdfManifestEntry {
  file: string;
  title: string;
  publisher: string;
  academicYear: string;
  officialUrl: string;
  dateAdded: string;
}

export interface PdfChunk {
  id: string;
  file: string;
  title: string;
  publisher: string;
  academicYear: string;
  officialUrl: string;
  dateAdded: string;
  page: number;
  chunkIndex: number;
  text: string;
  isOfficial: boolean;
}

interface CachedPdfFileRecord {
  mtimeMs: number;
  size: number;
  numPages: number;
  totalChars: number;
  status: PdfDocumentStatus;
  unreadableReason?: string;
  chunks: Array<{ page: number; chunkIndex: number; text: string }>;
}

interface PdfIndexCacheFile {
  cacheVersion: number;
  updatedAt: string;
  files: Record<string, CachedPdfFileRecord>;
}

interface IndexedPdfChunk {
  chunk: PdfChunk;
  titleFreq: Map<string, number>;
  bodyFreq: Map<string, number>;
  titleLen: number;
  bodyLen: number;
  startYear: number;
}

export interface RetrievedPdfChunk extends PdfCitation {
  text: string;
  score: number;
}

export interface PdfRetrievalOutcome {
  chunks: RetrievedPdfChunk[];
  bestScore: number;
  belowThreshold: boolean;
  currentAcademicYear: string;
  formattedContext: string;
}

const CACHE_VERSION = 2;
const CACHE_FILENAME = '.pdf-index-cache.json';
const MANIFEST_FILENAME = 'docs_manifest.json';
const TARGET_CHUNK_WORDS = 300;
const CHUNK_OVERLAP_WORDS = 40;
const MIN_READABLE_CHARS = 50;
export const PDF_RETRIEVAL_SCORE_THRESHOLD = 4.2;

function splitPageIntoChunks(pageText: string): string[] {
  const words = pageText.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  if (words.length <= TARGET_CHUNK_WORDS + 40) {
    return [words.join(' ')];
  }

  const chunks: string[] = [];
  const step = Math.max(100, TARGET_CHUNK_WORDS - CHUNK_OVERLAP_WORDS);
  let start = 0;

  while (start < words.length) {
    const remaining = words.length - start;
    if (remaining <= TARGET_CHUNK_WORDS + 40) {
      chunks.push(words.slice(start).join(' '));
      break;
    }
    chunks.push(words.slice(start, start + TARGET_CHUNK_WORDS).join(' '));
    start += step;
  }

  return chunks;
}

async function extractPdfChunksFromFile(filePath: string): Promise<{
  numPages: number;
  totalChars: number;
  status: PdfDocumentStatus;
  unreadableReason?: string;
  chunks: Array<{ page: number; chunkIndex: number; text: string }>;
}> {
  try {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const fileBuffer = fs.readFileSync(filePath);
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(fileBuffer),
      verbosity: 0,
      useSystemFonts: true,
    });
    const doc = await loadingTask.promise;
    const numPages = doc.numPages || 0;
    let totalChars = 0;
    const chunks: Array<{ page: number; chunkIndex: number; text: string }> = [];

    for (let pageNum = 1; pageNum <= numPages; pageNum += 1) {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      totalChars += pageText.replace(/\s+/g, '').length;
      if (pageText.length < 15) continue;

      const pageChunks = splitPageIntoChunks(pageText);
      pageChunks.forEach((chunkText, idx) => {
        chunks.push({
          page: pageNum,
          chunkIndex: idx,
          text: chunkText,
        });
      });
    }

    if (typeof (doc as { cleanup?: () => Promise<void> }).cleanup === 'function') {
      await (doc as { cleanup: () => Promise<void> }).cleanup().catch(() => {});
    }
    if (typeof loadingTask.destroy === 'function') {
      await loadingTask.destroy().catch(() => {});
    }

    if (totalChars < MIN_READABLE_CHARS || chunks.length === 0) {
      return {
        numPages,
        totalChars,
        status: 'unreadable',
        unreadableReason: 'No extractable text found (likely a scanned image PDF)',
        chunks: [],
      };
    }

    return {
      numPages,
      totalChars,
      status: 'indexed',
      chunks,
    };
  } catch (err) {
    return {
      numPages: 0,
      totalChars: 0,
      status: 'unreadable',
      unreadableReason:
        err instanceof Error ? `Failed to parse PDF: ${err.message}` : 'Failed to parse PDF',
      chunks: [],
    };
  }
}

class PdfBm25Retriever {
  private readonly docs: IndexedPdfChunk[] = [];
  private readonly idf = new Map<string, number>();
  private readonly avgTitleLen: number;
  private readonly avgBodyLen: number;

  constructor(chunks: PdfChunk[]) {
    const df = new Map<string, number>();
    let totalTitle = 0;
    let totalBody = 0;

    for (const chunk of chunks) {
      const titleTokens = tokenize(`${chunk.title} ${chunk.publisher} ${chunk.academicYear}`);
      const bodyTokens = tokenize(chunk.text);

      const titleFreq = new Map<string, number>();
      const bodyFreq = new Map<string, number>();
      const seen = new Set<string>();

      for (const t of titleTokens) {
        titleFreq.set(t, (titleFreq.get(t) ?? 0) + 1);
        seen.add(t);
      }
      for (const t of bodyTokens) {
        bodyFreq.set(t, (bodyFreq.get(t) ?? 0) + 1);
        seen.add(t);
      }
      for (const t of seen) {
        df.set(t, (df.get(t) ?? 0) + 1);
      }

      totalTitle += titleTokens.length;
      totalBody += bodyTokens.length;

      this.docs.push({
        chunk,
        titleFreq,
        bodyFreq,
        titleLen: Math.max(1, titleTokens.length),
        bodyLen: Math.max(1, bodyTokens.length),
        startYear: parseAcademicStartYear(chunk.academicYear) ?? 0,
      });
    }

    const N = Math.max(1, this.docs.length);
    this.avgTitleLen = Math.max(1, totalTitle / N);
    this.avgBodyLen = Math.max(1, totalBody / N);

    for (const [term, docFreq] of df.entries()) {
      const score = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      this.idf.set(term, score);
    }
  }

  public search(
    query: string,
    topK = 4,
  ): { results: Array<{ chunk: PdfChunk; score: number }>; bestScore: number } {
    if (this.docs.length === 0) {
      return { results: [], bestScore: 0 };
    }

    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) {
      return { results: [], bestScore: 0 };
    }

    const uniqueQueryTokens = Array.from(new Set(queryTokens));
    const k1 = 1.5;
    const b = 0.75;
    const scored: Array<{ chunk: PdfChunk; score: number; startYear: number }> = [];

    for (const doc of this.docs) {
      let rawScore = 0;
      let matchedTerms = 0;

      for (const term of uniqueQueryTokens) {
        const termIdf = this.idf.get(term);
        if (!termIdf) continue;

        const tTf = doc.titleFreq.get(term) ?? 0;
        const bTf = doc.bodyFreq.get(term) ?? 0;
        if (tTf === 0 && bTf === 0) continue;

        matchedTerms += 1;

        const tNorm =
          tTf > 0
            ? (tTf * (k1 + 1)) / (tTf + k1 * (1 - b + b * (doc.titleLen / this.avgTitleLen)))
            : 0;
        const bNorm =
          bTf > 0
            ? (bTf * (k1 + 1)) / (bTf + k1 * (1 - b + b * (doc.bodyLen / this.avgBodyLen)))
            : 0;

        rawScore += termIdf * (tNorm * 1.6 + bNorm);
      }

      if (rawScore > 0) {
        const coverage = matchedTerms / uniqueQueryTokens.length;
        const normalizedScore =
          (rawScore / Math.sqrt(uniqueQueryTokens.length)) * (0.4 + 0.6 * coverage);
        scored.push({ chunk: doc.chunk, score: normalizedScore, startYear: doc.startYear });
      }
    }

    scored.sort((a, bItem) => {
      const diff = bItem.score - a.score;
      if (Math.abs(diff) > 0.05) return diff;
      return bItem.startYear - a.startYear;
    });

    const results = scored.slice(0, topK).map(({ chunk, score }) => ({ chunk, score }));
    return {
      results,
      bestScore: results[0]?.score ?? 0,
    };
  }
}

let activeRetriever = new PdfBm25Retriever([]);
let activeHealthDocs: PdfDocumentHealth[] = [];
let activeTotalChunks = 0;
let initializedDir: string | null = null;

function readManifestEntries(docsDir: string): Array<PdfManifestEntry & { listedInManifest: boolean }> {
  const manifestPath = path.join(docsDir, MANIFEST_FILENAME);
  const entries: Array<PdfManifestEntry & { listedInManifest: boolean }> = [];
  const listedFiles = new Set<string>();

  if (fs.existsSync(manifestPath)) {
    try {
      const raw = fs.readFileSync(manifestPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === 'object' &&
            Array.isArray((parsed as { documents?: unknown }).documents)
          ? (parsed as { documents: unknown[] }).documents
          : [];

      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const obj = item as Record<string, unknown>;
        const file = typeof obj.file === 'string' ? obj.file.trim() : '';
        if (!file) continue;
        const officialUrl =
          typeof obj.officialUrl === 'string' ? obj.officialUrl.trim() : '';
        listedFiles.add(file);
        entries.push({
          file,
          title:
            typeof obj.title === 'string' && obj.title.trim()
              ? obj.title.trim()
              : file.replace(/\.pdf$/i, ''),
          publisher:
            typeof obj.publisher === 'string' && obj.publisher.trim()
              ? obj.publisher.trim()
              : 'K.R. Mangalam University',
          academicYear:
            typeof obj.academicYear === 'string' ? obj.academicYear.trim() : '',
          officialUrl,
          dateAdded:
            typeof obj.dateAdded === 'string' ? obj.dateAdded.trim() : '',
          listedInManifest: true,
        });
      }
    } catch (err) {
      console.error('[KRMU Helpdesk] Failed to parse docs_manifest.json:', err);
    }
  }

  // Also discover any PDF dropped directly into /knowledge_docs without a manifest entry
  if (fs.existsSync(docsDir)) {
    const dirFiles = fs
      .readdirSync(docsDir)
      .filter((name) => name.toLowerCase().endsWith('.pdf'))
      .sort();
    for (const file of dirFiles) {
      if (listedFiles.has(file)) continue;
      entries.push({
        file,
        title: file.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
        publisher: 'K.R. Mangalam University',
        academicYear: '',
        officialUrl: '', // Not listed with officialUrl in manifest -> not Official
        dateAdded: '',
        listedInManifest: false,
      });
    }
  }

  return entries;
}

function loadIndexCache(cachePath: string): PdfIndexCacheFile {
  if (!fs.existsSync(cachePath)) {
    return { cacheVersion: CACHE_VERSION, updatedAt: '', files: {} };
  }
  try {
    const raw = fs.readFileSync(cachePath, 'utf8');
    const parsed = JSON.parse(raw) as PdfIndexCacheFile;
    if (parsed && parsed.cacheVersion === CACHE_VERSION && parsed.files) {
      return parsed;
    }
  } catch {
    // Ignore corrupt cache and rebuild
  }
  return { cacheVersion: CACHE_VERSION, updatedAt: '', files: {} };
}

/**
 * Extracts text page-by-page from PDFs in /knowledge_docs, chunks into ~300-word segments,
 * caches extracted chunks on disk, and builds a local BM25 index (no Gemini calls).
 */
export async function initPdfKnowledgeIndex(
  docsDir: string = path.resolve(process.cwd(), 'knowledge_docs'),
): Promise<PdfKnowledgeHealthSummary> {
  const startMs = performance.now();
  initializedDir = docsDir;

  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  const manifestEntries = readManifestEntries(docsDir);
  const cachePath = path.join(docsDir, CACHE_FILENAME);
  const cache = loadIndexCache(cachePath);
  let cacheDirty = false;

  const currentYear = getCurrentAcademicYear();
  const nextCacheFiles: Record<string, CachedPdfFileRecord> = {};
  const allChunks: PdfChunk[] = [];
  const docHealthList: PdfDocumentHealth[] = [];

  for (const entry of manifestEntries) {
    const safeName = path.basename(entry.file);
    const fullPath = path.join(docsDir, safeName);
    const isOfficial = Boolean(entry.officialUrl && entry.officialUrl.trim().length > 0);
    const olderYear = isAcademicYearOlder(entry.academicYear, currentYear);

    if (!fs.existsSync(fullPath)) {
      docHealthList.push({
        ...entry,
        isOfficial,
        isOlderAcademicYear: olderYear,
        status: 'missing',
        numPages: 0,
        chunkCount: 0,
        unreadableReason: 'File not found in /knowledge_docs',
      });
      continue;
    }

    const stat = fs.statSync(fullPath);
    const cached = cache.files[safeName];
    let record: CachedPdfFileRecord;

    if (
      cached &&
      cached.size === stat.size &&
      Math.abs(cached.mtimeMs - stat.mtimeMs) < 1
    ) {
      record = cached;
    } else {
      const extracted = await extractPdfChunksFromFile(fullPath);
      record = {
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        numPages: extracted.numPages,
        totalChars: extracted.totalChars,
        status: extracted.status,
        unreadableReason: extracted.unreadableReason,
        chunks: extracted.chunks,
      };
      cacheDirty = true;
    }

    nextCacheFiles[safeName] = record;

    if (record.status === 'indexed') {
      for (const c of record.chunks) {
        allChunks.push({
          id: `${safeName}#p${c.page}#c${c.chunkIndex}`,
          file: safeName,
          title: entry.title,
          publisher: entry.publisher,
          academicYear: entry.academicYear || 'Unknown',
          officialUrl: entry.officialUrl,
          dateAdded: entry.dateAdded,
          page: c.page,
          chunkIndex: c.chunkIndex,
          text: c.text,
          isOfficial,
        });
      }
    }

    docHealthList.push({
      ...entry,
      file: safeName,
      isOfficial,
      isOlderAcademicYear: olderYear,
      status: record.status,
      numPages: record.numPages,
      chunkCount: record.chunks.length,
      unreadableReason: record.unreadableReason,
    });
  }

  // Detect if stale files were removed from cache
  if (Object.keys(cache.files).length !== Object.keys(nextCacheFiles).length) {
    cacheDirty = true;
  }

  if (cacheDirty) {
    try {
      const payload: PdfIndexCacheFile = {
        cacheVersion: CACHE_VERSION,
        updatedAt: new Date().toISOString(),
        files: nextCacheFiles,
      };
      fs.writeFileSync(cachePath, JSON.stringify(payload), 'utf8');
    } catch (err) {
      console.warn('[KRMU Helpdesk] Could not write PDF index cache:', err);
    }
  }

  activeRetriever = new PdfBm25Retriever(allChunks);
  activeHealthDocs = docHealthList;
  activeTotalChunks = allChunks.length;

  const summary = getPdfKnowledgeHealth();
  const elapsedMs = Math.round(performance.now() - startMs);
  console.log(
    `[KRMU Helpdesk] PDF index ready in ${elapsedMs}ms: ${summary.indexedCount}/${summary.totalDocuments} indexed, ${summary.unreadableCount} unreadable, ${summary.totalChunks} chunks (cache ${cacheDirty ? 'updated' : 'hit'})`,
  );
  return summary;
}

export function getPdfKnowledgeHealth(): PdfKnowledgeHealthSummary {
  const currentAcademicYear = getCurrentAcademicYear();
  let indexedCount = 0;
  let unreadableCount = 0;
  let missingCount = 0;
  let olderYearCount = 0;

  for (const doc of activeHealthDocs) {
    if (doc.status === 'indexed') indexedCount += 1;
    else if (doc.status === 'unreadable') unreadableCount += 1;
    else if (doc.status === 'missing') missingCount += 1;
    if (doc.isOlderAcademicYear) olderYearCount += 1;
  }

  return {
    currentAcademicYear,
    totalDocuments: activeHealthDocs.length,
    indexedCount,
    unreadableCount,
    missingCount,
    olderYearCount,
    totalChunks: activeTotalChunks,
    documents: activeHealthDocs,
  };
}

export function getInitializedDocsDir(): string | null {
  return initializedDir;
}

/**
 * Retrieves top K PDF chunks using BM25 and formats each chunk as:
 * [DOC: title, page N, academicYear]
 */
export function retrievePdfChunksForQuery(
  userMessage: string,
  recentUserMessages: string[] = [],
  topK = 4,
): PdfRetrievalOutcome {
  const currentAcademicYear = getCurrentAcademicYear();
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

  const { results, bestScore } = activeRetriever.search(effectiveQuery, topK);
  const belowThreshold = results.length === 0 || bestScore < PDF_RETRIEVAL_SCORE_THRESHOLD;

  const chunks: RetrievedPdfChunk[] = results.map(({ chunk, score }) => ({
    file: chunk.file,
    title: chunk.title,
    publisher: chunk.publisher,
    academicYear: chunk.academicYear,
    officialUrl: chunk.officialUrl,
    page: chunk.page,
    isOfficial: chunk.isOfficial,
    isOlderAcademicYear: isAcademicYearOlder(chunk.academicYear, currentAcademicYear),
    text: chunk.text,
    score: Math.round(score * 100) / 100,
  }));

  const formattedContext = chunks
    .map((c) => {
      const yearStatus = c.isOlderAcademicYear
        ? `OLDER than current academic year ${currentAcademicYear} (UI displays the older-year banner automatically; do not add a warning sentence in reply text)`
        : `Current (${currentAcademicYear})`;
      const officialNote = c.isOfficial ? 'Official (manifest has officialUrl)' : 'Not marked Official (no officialUrl in manifest)';
      return [
        `[DOC: ${c.title}, page ${c.page}, ${c.academicYear}]`,
        `(File: ${c.file} | Publisher: ${c.publisher} | Status: ${officialNote} | Academic Year Check: ${yearStatus})`,
        c.text,
      ].join('\n');
    })
    .join('\n\n');

  return {
    chunks,
    bestScore: Math.round(bestScore * 100) / 100,
    belowThreshold,
    currentAcademicYear,
    formattedContext,
  };
}
