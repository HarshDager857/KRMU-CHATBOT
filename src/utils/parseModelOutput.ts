import { VALID_SOURCE_TOPICS, type SourceTopic } from '../config/helpdeskConfig';
import type { DetectedJourney } from '../types/chat';
import type { ParsedDocCite } from './pdfCitations';

export interface ParsedModelOutput {
  displayText: string;
  needsEscalation: boolean;
  sourceTopic?: SourceTopic;
  docCites: ParsedDocCite[];
  journey?: DetectedJourney;
  followUps: string[];
}

const VALID_TOPIC_SET = new Set<string>(VALID_SOURCE_TOPICS);
const VALID_JOURNEY_SET = new Set<string>(['admission', 'new_student', 'general']);

function parseDocCiteList(rawList: string): ParsedDocCite[] {
  return rawList
    .split(';')
    .map((segment) => segment.replace(/\]+$/, '').trim())
    .filter(Boolean)
    .map((segment) => {
      const [rawTitle, rawPage] = segment.split('|').map((s) => s.trim());
      const pageMatch = rawPage ? /\d+/.exec(rawPage) : null;
      return {
        title: rawTitle || '',
        page: pageMatch ? Number.parseInt(pageMatch[0], 10) : null,
      };
    })
    .filter((item) => item.title.length > 0);
}

/**
 * Parses model replies containing [[ESCALATE]], [[SOURCE: topic]], [[DOC_CITES: ...]],
 * [[JOURNEY: admission | new_student | general]], and [[FOLLOWUPS: q1 | q2 | q3]].
 * When `isStreaming` is true, holds back any trailing incomplete `[[...` bracket
 * sequence so control tags never flicker into the visible chat bubble.
 */
export function parseModelOutput(rawText: string, isStreaming = false): ParsedModelOutput {
  let working = rawText;

  // Detect complete escalation tag
  const needsEscalation = /\[\[ESCALATE\]\]/i.test(working);
  working = working.replace(/\[\[ESCALATE\]\]/gi, '');

  // Extract complete [[SOURCE: topic]] tag
  let sourceTopic: SourceTopic | undefined;
  const sourceMatch = /\[\[SOURCE:\s*([a-zA-Z_-]+)\s*\]\]/i.exec(working);
  if (sourceMatch) {
    const candidate = sourceMatch[1].toLowerCase().trim();
    if (VALID_TOPIC_SET.has(candidate)) {
      sourceTopic = candidate as SourceTopic;
    }
    working = working.replace(/\[\[SOURCE:\s*[\s\S]*?\]\]/gi, '');
  } else if (!isStreaming) {
    // Handle edge case where model hits max tokens mid-SOURCE tag
    const openSourceMatch = /\[\[SOURCE:\s*([a-zA-Z_-]*)$/i.exec(working);
    if (openSourceMatch) {
      const candidate = openSourceMatch[1].toLowerCase().trim();
      if (VALID_TOPIC_SET.has(candidate)) {
        sourceTopic = candidate as SourceTopic;
      }
      working = working.slice(0, openSourceMatch.index);
    }
  }

  // Extract complete [[DOC_CITES: ...]] tag
  let docCites: ParsedDocCite[] = [];
  const docCitesMatch = /\[\[DOC_CITES:\s*([\s\S]*?)\]\]/i.exec(working);
  if (docCitesMatch) {
    docCites = parseDocCiteList(docCitesMatch[1]);
    working = working.replace(/\[\[DOC_CITES:\s*[\s\S]*?\]\]/gi, '');
  } else if (!isStreaming) {
    const openDocCitesMatch = /\[\[DOC_CITES:\s*([\s\S]*)$/i.exec(working);
    if (openDocCitesMatch) {
      docCites = parseDocCiteList(openDocCitesMatch[1]);
      working = working.slice(0, openDocCitesMatch.index);
    }
  }

  // Extract complete [[JOURNEY: admission | new_student | general]] tag
  let journey: DetectedJourney | undefined;
  const journeyMatch = /\[\[JOURNEY:\s*([a-zA-Z_-]+)\s*\]\]/i.exec(working);
  if (journeyMatch) {
    const candidate = journeyMatch[1].toLowerCase().trim();
    if (VALID_JOURNEY_SET.has(candidate)) {
      journey = candidate as DetectedJourney;
    }
    working = working.replace(/\[\[JOURNEY:\s*[\s\S]*?\]\]/gi, '');
  } else if (!isStreaming) {
    const openJourneyMatch = /\[\[JOURNEY:\s*([a-zA-Z_-]*)$/i.exec(working);
    if (openJourneyMatch) {
      const candidate = openJourneyMatch[1].toLowerCase().trim();
      if (VALID_JOURNEY_SET.has(candidate)) {
        journey = candidate as DetectedJourney;
      }
      working = working.slice(0, openJourneyMatch.index);
    }
  }

  // Extract complete follow-up suggestions tag
  let followUps: string[] = [];
  const followUpMatch = /\[\[FOLLOWUPS:\s*([\s\S]*?)\]\]/i.exec(working);
  if (followUpMatch) {
    followUps = followUpMatch[1]
      .split('|')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .slice(0, 3);
    working = working.replace(/\[\[FOLLOWUPS:\s*[\s\S]*?\]\]/gi, '');
  } else if (!isStreaming) {
    // Handle edge case where model hits max tokens mid-FOLLOWUPS tag
    const openFollowUpMatch = /\[\[FOLLOWUPS:\s*([\s\S]*)$/i.exec(working);
    if (openFollowUpMatch) {
      followUps = openFollowUpMatch[1]
        .split('|')
        .map((item) => item.replace(/\]+$/, '').trim())
        .filter((item) => item.length > 2)
        .slice(0, 3);
      working = working.slice(0, openFollowUpMatch.index);
    }
  }

  // Defensively strip any [[OPEN...]] module trigger tags so they never reach visible chat
  working = working.replace(/\[\[OPEN[a-zA-Z0-9_:-]*(?:\s*:\s*[^\]]*)?\]\]/gi, '');
  if (!isStreaming) {
    working = working.replace(/\[\[OPEN[^\]]*$/gi, '');
  }

  // While streaming, strip any partial trailing `[[...` that hasn't closed yet
  if (isStreaming) {
    const partialTagIdx = working.lastIndexOf('[[');
    if (partialTagIdx !== -1 && !working.slice(partialTagIdx).includes(']]')) {
      working = working.slice(0, partialTagIdx);
    } else if (working.endsWith('[')) {
      working = working.slice(0, -1);
    }
  }

  return {
    displayText: working.trim(),
    needsEscalation,
    sourceTopic,
    docCites,
    journey,
    followUps,
  };
}
