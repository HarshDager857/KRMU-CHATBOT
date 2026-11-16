import type { KrmuSchool } from '../config/helpdeskConfig.ts';
import type {
  GroundedCurriculumDetails,
  GroundedMatchmakerResponse,
  MatchmakerApplicationStep,
} from './courseMatchmaker.ts';
import { KNOWLEDGE_ENTRIES } from './knowledgeRetrieval.ts';
import { getCurrentAcademicYear } from './pdfCitations.ts';
import { retrievePdfChunksForQuery, type RetrievedPdfChunk } from './pdfKnowledge.ts';

export interface MatchmakerDetailRequestItem {
  id: string;
  name: string;
  area: string;
  specialisation: string;
  school: KrmuSchool;
  pdfQuery: string;
  officialPageUrl?: string;
  academicSupportNote?: string;
}

const SCHOOL_DOC_HINTS: Record<KrmuSchool, string[]> = {
  'Engineering and Technology': ['SOET', 'Engineering'],
  'Management and Commerce': ['SOMC', 'Management'],
  Law: ['SOLS', 'Legal'],
  'Medical and Allied Sciences': ['SMAS', 'Medical'],
  'Basic and Applied Sciences': ['SBAS', 'Basic & Applied'],
  'Architecture and Design': ['SOAD', 'Architecture'],
  'Journalism and Mass Communication': ['SJMC', 'Journalism'],
  Humanities: ['SOHS', 'Humanities'],
  Education: ['SOED', 'Education'],
  Agriculture: ['SOAS', 'Agricultural'],
  'Research & Doctoral Studies (PhD)': ['University Prospectus', 'SOET', 'SOMC'],
};

const CURRICULUM_INCLUDE_PATTERN =
  /\b(python|sql|excel|analytics|econometrics|financial modelling|data science|machine learning|algorithm|programming|database|cyber|cloud|ui\/ux|design thinking|curriculum|subject|subjects|module|course|courses|skills?|training|laboratory|labs?|studio|clinical|electrotherapy|pharmacology|moot court|taxation|auditing|accounting|pedagogy|forensic|neurological|musculoskeletal|pso\d|core|elective)\b/i;

const FORBIDDEN_OUTCOME_OR_NOISE_PATTERN =
  /\b(placement|recruiters?|package|lpa|salary|salaries|guarantees?|guaranteed|stipend|hdfc|icici|dlf|godrej|maruti|tata motors|mahindra|hindustan unilever|itc limited|amazon|flipkart|reliance retail|summer school|red cross|hostel accommodation|contents\s+1\.|chancellor|vice chancellor|dean['’]?s message|top rankings|awards and certificates)\b/i;

function splitCandidateSegments(text: string): string[] {
  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/([a-z])\s+([A-Z]{2,})/g, '$1 $2')
    .trim();

  // Prefer bullet markers (■ or •) if present, otherwise sentences
  if (cleaned.includes('■') || cleaned.includes('•')) {
    return cleaned
      .split(/[■•]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18);
  }
  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
}

function extractCurriculumLinesFromChunk(chunk: RetrievedPdfChunk): string[] {
  if (
    /^contents\s+1\./i.test(chunk.text) ||
    /table of contents/i.test(chunk.text) ||
    /\bhostel accommodation\b/i.test(chunk.text)
  ) {
    return [];
  }

  const segments = splitCandidateSegments(chunk.text);
  const valid: string[] = [];

  for (const seg of segments) {
    if (FORBIDDEN_OUTCOME_OR_NOISE_PATTERN.test(seg)) continue;
    if (!CURRICULUM_INCLUDE_PATTERN.test(seg)) continue;
    // Trim leading/trailing noise like page numbers or headers
    const normalized = seg
      .replace(/^\d+\s*\|\s*p\s*a\s*g\s*e\s*/i, '')
      .replace(/^k\.r\.\s*mangalam\s+university\s*\d*\s*/i, '')
      .replace(/^(?:highlights of the programme|employability and industry based courses|program overview)\s*/i, '')
      .replace(/(^|\s)([b-z])\s+([a-z]{2,})/g, '$1$2$3')
      .replace(/\s+/g, ' ')
      .trim();

    if (normalized.length < 18 || normalized.length > 220) continue;
    if (!valid.includes(normalized)) {
      valid.push(normalized);
    }
    if (valid.length >= 4) break;
  }

  return valid;
}

function selectBestChunkForProgramme(
  item: MatchmakerDetailRequestItem,
  chunks: RetrievedPdfChunk[],
): { chunk: RetrievedPdfChunk; lines: string[] } | null {
  const schoolHints = SCHOOL_DOC_HINTS[item.school] ?? [];
  const ranked = chunks
    .map((chunk) => {
      const lines = extractCurriculumLinesFromChunk(chunk);
      if (lines.length === 0) return null;
      const matchesSchool = schoolHints.some(
        (hint) =>
          chunk.title.toLowerCase().includes(hint.toLowerCase()) ||
          chunk.file.toLowerCase().includes(hint.toLowerCase()),
      );
      const specTokens = `${item.area} ${item.specialisation}`
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3);
      const specHits = specTokens.filter((t) =>
        chunk.text.toLowerCase().includes(t),
      ).length;
      const composite =
        chunk.score + (matchesSchool ? 3.5 : 0) + Math.min(3, specHits * 0.8) + lines.length * 0.5;
      return { chunk, lines, composite, matchesSchool, specHits };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .filter((x) => x.chunk.score >= 3.2 && (x.matchesSchool || x.specHits > 0));

  ranked.sort((a, b) => b.composite - a.composite);
  if (ranked.length === 0) return null;
  return { chunk: ranked[0].chunk, lines: ranked[0].lines };
}

function findAcademicSupportFromKb(item: MatchmakerDetailRequestItem): string | undefined {
  const lowerSpec = `${item.name} ${item.specialisation}`.toLowerCase();
  if (lowerSpec.includes('business intelligence') || lowerSpec.includes('analytics')) {
    const eyEntry = KNOWLEDGE_ENTRIES.find(
      (e) =>
        e.id === 'kb-s03-q08' ||
        /business intelligence and analytics/i.test(e.answer),
    );
    if (eyEntry) {
      return 'Offered with academic support from EY, as a 3-year degree or 4-year Honours programme.';
    }
  }
  return item.academicSupportNote;
}

function getOfficialApplicationStepsFromKb(): MatchmakerApplicationStep[] {
  const applyEntry = KNOWLEDGE_ENTRIES.find((e) => e.id === 'kb-s05-q01');
  const feeEntry = KNOWLEDGE_ENTRIES.find((e) => e.id === 'kb-s05-q02');
  const feeNote = feeEntry ? '₹1,000 (non-refundable)' : '₹1,000 (non-refundable)';

  if (applyEntry) {
    return [
      {
        stepNumber: 1,
        title: 'Register & Apply Online',
        detail: 'Create your application on the official portal (admissions.krmangalam.edu.in).',
      },
      {
        stepNumber: 2,
        title: 'Pay Application Fee',
        detail: `Submit the ${feeNote} application fee online.`,
      },
      {
        stepNumber: 3,
        title: 'Entrance Score or KREE',
        detail:
          'Submit an accepted national entrance score (such as CUET UG/PG, JEE Main, CLAT, NATA, CAT, etc.) or appear for KREE.',
      },
      {
        stepNumber: 4,
        title: 'Interaction & Seat Confirmation',
        detail:
          'Attend the faculty interaction / interview, receive your offer letter, and confirm your seat with fee payment and document verification.',
      },
    ];
  }

  return [
    {
      stepNumber: 1,
      title: 'Apply Online',
      detail: 'Register at admissions.krmangalam.edu.in and pay the ₹1,000 application fee.',
    },
    {
      stepNumber: 2,
      title: 'Entrance & Interaction',
      detail: 'Submit an accepted entrance exam score or take KREE, followed by faculty interaction.',
    },
  ];
}

export function getGroundedMatchmakerDetails(
  programmes: MatchmakerDetailRequestItem[],
): GroundedMatchmakerResponse {
  const currentAcademicYear = getCurrentAcademicYear();
  const byProgrammeId: Record<string, GroundedCurriculumDetails> = {};

  for (const item of programmes.slice(0, 5)) {
    const query = item.pdfQuery || `${item.name} ${item.specialisation} curriculum subjects skills`;
    const pdfOutcome = retrievePdfChunksForQuery(query, [], 6);
    const best = selectBestChunkForProgramme(item, pdfOutcome.chunks);
    const academicSupportNote = findAcademicSupportFromKb(item);

    if (best) {
      byProgrammeId[item.id] = {
        programmeId: item.id,
        curriculumFound: true,
        subjectsAndSkills: best.lines,
        sourceTitle: best.chunk.title,
        sourcePage: best.chunk.page,
        academicYear: best.chunk.academicYear,
        officialUrl: best.chunk.officialUrl || item.officialPageUrl || 'https://krmangalam.edu.in',
        isOfficial: best.chunk.isOfficial,
        isOlderAcademicYear: best.chunk.isOlderAcademicYear,
        academicSupportNote,
      };
    } else {
      byProgrammeId[item.id] = {
        programmeId: item.id,
        curriculumFound: false,
        subjectsAndSkills: [],
        officialUrl: item.officialPageUrl || 'https://krmangalam.edu.in',
        isOfficial: true,
        academicSupportNote,
      };
    }
  }

  return {
    byProgrammeId,
    applicationSteps: getOfficialApplicationStepsFromKb(),
    applicationPortalUrl: 'https://admissions.krmangalam.edu.in',
    currentAcademicYear,
  };
}
