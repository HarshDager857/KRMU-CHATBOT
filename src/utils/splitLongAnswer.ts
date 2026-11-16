export interface LongAnswerParts {
  isLong: boolean;
  summary: string;
  details: string;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function countBulletLines(text: string): number {
  const lines = text.split(/\r?\n/);
  let count = 0;
  for (const line of lines) {
    if (/^\s*(?:[-*•]|\d+[.)])\s+/.test(line)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Splits a single long paragraph into 1-2 lead sentences (avoiding splits on
 * decimals like 1.5 or abbreviations like K.R.) and the remainder.
 */
function splitFirstSentences(paragraph: string, targetWords = 45): [string, string] {
  const trimmed = paragraph.trim();
  // Match sentence-ending punctuation followed by whitespace and a likely sentence start (capital, ₹, digit, or Devanagari)
  const boundaryRegex = /(?<!\bK)(?<!\bR)(?<!\bDr)(?<!\bMr)(?<!\bMs)(?<!\bRs)(?<!\d)[.!?।](?=\s+[A-Z₹0-9\u0900-\u097F*])/g;
  const matches = Array.from(trimmed.matchAll(boundaryRegex));

  if (matches.length === 0) {
    return [trimmed, ''];
  }

  let splitIdx = (matches[0].index ?? 0) + 1;
  // Include a second sentence if the first is very short (< 18 words) and combining stays <= targetWords
  if (matches.length > 1) {
    const firstPart = trimmed.slice(0, splitIdx);
    const secondSplitIdx = (matches[1].index ?? 0) + 1;
    const secondPart = trimmed.slice(0, secondSplitIdx);
    if (countWords(firstPart) < 18 && countWords(secondPart) <= targetWords + 15) {
      splitIdx = secondSplitIdx;
    }
  }

  const head = trimmed.slice(0, splitIdx).trim();
  const tail = trimmed.slice(splitIdx).trim();
  return [head, tail];
}

/**
 * If a completed model reply has > 90 words or > 5 bullets, extracts a crisp
 * summary (direct answer + key figure) and puts the rest in `details`.
 */
export function splitLongAnswer(text: string): LongAnswerParts {
  const trimmed = text.trim();
  if (!trimmed) {
    return { isLong: false, summary: trimmed, details: '' };
  }

  const wordCount = countWords(trimmed);
  const bulletCount = countBulletLines(trimmed);

  if (wordCount <= 90 && bulletCount <= 5) {
    return { isLong: false, summary: trimmed, details: '' };
  }

  // Split into blank-line-separated blocks
  const blocks = trimmed
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return { isLong: false, summary: trimmed, details: '' };
  }

  const firstBlock = blocks[0];
  const isFirstBlockList = /^\s*(?:[-*•]|\d+[.)])\s+/m.test(firstBlock);

  let summary = '';
  let details = '';

  if (isFirstBlockList) {
    const firstLines = firstBlock.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (firstLines.length > 2) {
      summary = firstLines.slice(0, 2).join('\n');
      const restFirst = firstLines.slice(2).join('\n');
      const remainingBlocks = blocks.slice(1);
      details = [restFirst, ...remainingBlocks].filter(Boolean).join('\n\n');
    } else if (blocks.length > 1) {
      summary = firstBlock;
      details = blocks.slice(1).join('\n\n');
    }
  } else {
    const firstWords = countWords(firstBlock);
    if (firstWords > 60) {
      const [head, tail] = splitFirstSentences(firstBlock, 48);
      if (tail) {
        summary = head;
        details = [tail, ...blocks.slice(1)].filter(Boolean).join('\n\n');
      } else if (blocks.length > 1) {
        summary = firstBlock;
        details = blocks.slice(1).join('\n\n');
      }
    } else if (blocks.length > 1) {
      summary = firstBlock;
      details = blocks.slice(1).join('\n\n');
    }
  }

  // Ensure details has meaningful content before collapsing
  if (!summary || !details || countWords(details) < 8) {
    return { isLong: false, summary: trimmed, details: '' };
  }

  return {
    isLong: true,
    summary,
    details,
  };
}
