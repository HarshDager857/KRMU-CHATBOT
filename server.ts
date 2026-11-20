import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  AI_CONFIG,
  HELPLINE_NUMBER,
  buildSystemInstruction,
} from './src/config/helpdeskConfig.ts';
import type { CsvRosterRowInput } from './src/types/student.ts';
import { APTITUDE_ANSWER_KEY } from './src/assessment/aptitudeAnswerKey.server.ts';
import {
  DISPLAY_OPTION_LETTERS,
  ServerAssessmentAttemptStore,
  getAttemptScope,
  normalizeAssessmentType,
  serializeClientAssessmentAttempt,
  type CarriedAttemptSeed,
} from './src/assessment/attemptAssembler.server.ts';
import { validateNarrativeJson } from './src/assessment/narrativeValidation.ts';
import { APTITUDE_QUESTIONS } from './src/assessment/questions.ts';
import {
  scoreCareerFitAssessment,
  type AssessmentSubmissionInput,
} from './src/assessment/scoring.ts';
import type { AptitudeReviewExplanation, AssessmentType } from './src/types/platform.ts';
import { PROGRAMME_CATALOG } from './src/utils/programmeCatalog.ts';
import { CAMPUS_OVERVIEW } from './src/data/campusLocations.ts';
import {
  formatGlossaryChatReply,
  matchGlossaryTermForQuery,
} from './src/data/terminologyGlossary.ts';
import type { StudentProfile } from './src/types/chat.ts';
import type { TimetableExplainResponse } from './src/types/timetable.ts';
import { formatStudentProfileForSystemPrompt } from './src/utils/admissionCounsellor.ts';
import {
  buildApplicationStatusReply,
  isApplicationStatusQuery,
} from './src/utils/applicationStatusQuery.ts';
import {
  DOCUMENT_CHECK_SLOTS,
  compareDocumentConsistency,
  type DocumentCheckStatus,
  type DocumentSlotDefinition,
  type DocumentSlotId,
  type DocumentVisibleFields,
  type FieldVisibility,
  type SingleDocumentCheckFinding,
} from './src/utils/documentConsistency.ts';
import {
  evaluateMultipleProgrammes,
  formatDeterministicEligibilityReply,
  parseFreeTextEligibilityQuery,
} from './src/utils/eligibilityEngine.ts';
import { retrieveKnowledgeForQuery } from './src/utils/knowledgeRetrieval.ts';
import {
  LOCKED_STUDENT_SERVICES_REPLY,
  isGatedStudentServicesQuery,
} from './src/utils/routeAccess.ts';
import {
  getGroundedMatchmakerDetails,
  type MatchmakerDetailRequestItem,
} from './src/utils/matchmakerGrounding.ts';
import {
  getPdfKnowledgeHealth,
  initPdfKnowledgeIndex,
  retrievePdfChunksForQuery,
} from './src/utils/pdfKnowledge.ts';
import { classifyQueryTopic } from './src/utils/analytics.ts';
import {
  dailyStatsStore,
  getStatsDateKey,
  recordDailyStat,
  sanitizeAnalyticsPayload,
} from './src/utils/dailyStats.server.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ChatHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface EscalationEntry {
  id: string;
  name: string;
  phone: string;
  email: string;
  programme: string;
  query: string;
  situation?: string;
  category?: string;
  assessmentType?: AssessmentType;
  assessmentStatus?: 'Indicative' | 'Detailed';
  createdAt: string;
  status: 'Pending' | 'Contacted' | 'Resolved';
  webhookSent: boolean;
}

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<FirebaseAppletConfig>;
  return {
    projectId: parsed.projectId || '',
    apiKey: parsed.apiKey || '',
    firestoreDatabaseId: parsed.firestoreDatabaseId?.trim() || '(default)',
  };
}

const FIREBASE_CFG = loadFirebaseConfig();
const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'harshdager857@gmail.com',
  'harshdagar857@gmail.com',
  'deadgamer4311@gmail.com',
]);
const FIRESTORE_BASE_URL = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents`;

let cachedGoogleCerts: Record<string, string> = {};
let cachedGoogleCertsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedGoogleCertsExpiresAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error(`Unable to load Google public certs (${resp.status})`);
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Number.parseInt(maxAgeMatch[1], 10) : 3600;
  cachedGoogleCerts = (await resp.json()) as Record<string, string>;
  cachedGoogleCertsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return cachedGoogleCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyFirebaseIdToken(
  authHeader: string | undefined,
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  try {
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigValid = verifier.verify(cert, decodeBase64Url(sigB64));
    if (!sigValid) return null;

    const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      name?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_CFG.projectId ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_CFG.projectId}` ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300 ||
      payload.email_verified !== true
    ) {
      return null;
    }

    const email = typeof payload.email === 'string' ? payload.email : '';
    const displayName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : email || 'KRMU Student';

    return {
      uid: payload.sub,
      email,
      displayName,
      emailVerified: true,
      idToken,
    };
  } catch {
    return null;
  }
}

async function resolveServerPortalAccess(req: Request): Promise<boolean> {
  const user = await verifyFirebaseIdToken(req.headers.authorization);
  if (!user) return false;

  if (BOOTSTRAPPED_ADMIN_EMAILS.has(user.email.trim().toLowerCase())) {
    return true;
  }

  try {
    const authHeaders = { Authorization: `Bearer ${user.idToken}` };
    const keyParam = `key=${encodeURIComponent(FIREBASE_CFG.apiKey)}`;
    const [userResp, linkResp, enrollmentResp] = await Promise.all([
      fetch(`${FIRESTORE_BASE_URL}/users/${encodeURIComponent(user.uid)}?${keyParam}`, {
        headers: authHeaders,
      }),
      fetch(`${FIRESTORE_BASE_URL}/student_links/${encodeURIComponent(user.uid)}?${keyParam}`, {
        headers: authHeaders,
      }),
      fetch(`${FIRESTORE_BASE_URL}/enrollments/${encodeURIComponent(user.uid)}?${keyParam}`, {
        headers: authHeaders,
      }),
    ]);

    if (!userResp.ok) return false;
    const userJson = (await userResp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        portalUnlocked?: { booleanValue?: boolean };
        enrolledRollNumber?: { stringValue?: string };
      };
    };

    const role = userJson.fields?.role?.stringValue;
    if (role === 'admin' || role === 'staff' || role === 'moderator') {
      return true;
    }

    if (
      userJson.fields?.portalUnlocked?.booleanValue !== true ||
      !linkResp.ok ||
      !enrollmentResp.ok
    ) {
      return false;
    }

    const [linkJson, enrollmentJson] = (await Promise.all([
      linkResp.json(),
      enrollmentResp.json(),
    ])) as [
      { fields?: { rollNumber?: { stringValue?: string } } },
      { fields?: { verified?: { booleanValue?: boolean } } },
    ];

    const userRoll = userJson.fields?.enrolledRollNumber?.stringValue || '';
    const linkRoll = linkJson.fields?.rollNumber?.stringValue || '';
    const isVerifiedEnrollment = enrollmentJson.fields?.verified?.booleanValue === true;

    return (
      isVerifiedEnrollment &&
      /^\d{6,12}$/.test(userRoll) &&
      userRoll === linkRoll
    );
  } catch {
    return false;
  }
}

async function requireStaffOrAdmin(
  req: Request,
  res: Response,
): Promise<VerifiedFirebaseUser | null> {
  const user = await verifyFirebaseIdToken(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'Verified Google Sign-In required.' });
    return null;
  }

  if (BOOTSTRAPPED_ADMIN_EMAILS.has(user.email.trim().toLowerCase())) {
    return user;
  }

  try {
    const userDocResp = await fetch(
      `${FIRESTORE_BASE_URL}/users/${encodeURIComponent(user.uid)}?key=${encodeURIComponent(FIREBASE_CFG.apiKey)}`,
      {
        headers: { Authorization: `Bearer ${user.idToken}` },
      },
    );
    if (!userDocResp.ok) {
      res.status(403).json({ error: 'Staff or admin role required.' });
      return null;
    }
    const docJson = (await userDocResp.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    const role = docJson.fields?.role?.stringValue;
    if (role !== 'staff' && role !== 'admin') {
      res.status(403).json({ error: 'Staff or admin role required.' });
      return null;
    }
    return user;
  } catch {
    res.status(403).json({ error: 'Unable to verify staff permissions.' });
    return null;
  }
}

async function firestoreCommitWrite(
  writes: unknown[],
  idToken?: string,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const resp = await fetch(
    `https://firestore.googleapis.com/v1/projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents:commit?key=${encodeURIComponent(FIREBASE_CFG.apiKey)}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ writes }),
    },
  );
  const raw = await resp.text();
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = raw;
  }
  return { ok: resp.ok, status: resp.status, body: parsed };
}

function mapFirestoreEscalationDoc(docObj: {
  name?: string;
  fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
}): EscalationEntry | null {
  const fields = docObj.fields;
  if (!fields) return null;
  const rawStatus = fields.status?.stringValue;
  const status: 'Pending' | 'Contacted' | 'Resolved' =
    rawStatus === 'Contacted' || rawStatus === 'Resolved' ? rawStatus : 'Pending';
  const docIdFromName = docObj.name ? docObj.name.split('/').pop() || '' : '';
  return {
    id: fields.id?.stringValue || docIdFromName,
    name: fields.name?.stringValue || '',
    phone: fields.phone?.stringValue || '',
    email: fields.email?.stringValue || '',
    programme: fields.programme?.stringValue || 'General Enquiry',
    query: fields.query?.stringValue || '',
    ...(fields.situation?.stringValue ? { situation: fields.situation.stringValue } : {}),
    ...(fields.category?.stringValue ? { category: fields.category.stringValue } : {}),
    ...(fields.assessmentType?.stringValue === 'quick' ||
    fields.assessmentType?.stringValue === 'detailed'
      ? { assessmentType: fields.assessmentType.stringValue }
      : {}),
    ...(fields.assessmentStatus?.stringValue === 'Indicative' ||
    fields.assessmentStatus?.stringValue === 'Detailed'
      ? { assessmentStatus: fields.assessmentStatus.stringValue }
      : {}),
    createdAt: fields.createdAtIso?.stringValue || new Date().toISOString(),
    status,
    webhookSent: Boolean(fields.webhookSent?.booleanValue),
  };
}

// In-memory store for anonymous unanswered questions (no personal data)
const unansweredQuestionsStore = new Map<
  string,
  { query: string; count: number; lastAskedAt: string }
>();

function recordUnansweredOnServer(query: string, timestamp?: string): void {
  const cleaned = query.trim();
  if (!cleaned) return;
  const key = cleaned.toLowerCase().replace(/\s+/g, ' ');
  const ts =
    typeof timestamp === 'string' && !Number.isNaN(Date.parse(timestamp))
      ? timestamp
      : new Date().toISOString();
  const existing = unansweredQuestionsStore.get(key);
  if (existing) {
    existing.query = cleaned;
    existing.count += 1;
    existing.lastAskedAt = ts;
  } else {
    unansweredQuestionsStore.set(key, { query: cleaned, count: 1, lastAskedAt: ts });
  }
}

// Rate-limiting stores for Bolna outbound call & web-call session requests
const CALL_VISITOR_COOLDOWN_MS = 30_000;
const CALL_PHONE_WINDOW_MS = 60 * 60 * 1000;
const CALL_PHONE_MAX_PER_HOUR = 3;
const visitorLastCallAt = new Map<string, number>();
const phoneCallTimestamps = new Map<string, number[]>();

const SESSION_WINDOW_MS = 10 * 60 * 1000;
const SESSION_MAX_PER_WINDOW = 5;
const SESSION_LAST_MINUTE_MS = 60_000;
const visitorSessionTimestamps = new Map<string, number[]>();
let sessionCallsLastMinute: number[] = [];

const DOC_CHECK_WINDOW_MS = 60 * 60 * 1000;
const DOC_CHECK_MAX_PER_HOUR = 10;
const DOC_CHECK_MAX_BYTES = 5 * 1024 * 1024;
const DOC_CHECK_TIMEOUT_MS = 60_000;
const DOC_CHECK_MODEL = AI_CONFIG.model;
const DOC_CHECK_ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const docCheckVisitorTimestamps = new Map<string, number[]>();
const timetableVisitorTimestamps = new Map<string, number[]>();

const staffUploadedRosterMap = new Map<string, CsvRosterRowInput>();
const assessmentAttemptStore = new ServerAssessmentAttemptStore();

function pruneWindowHits(
  store: Map<string, number[]>,
  key: string,
  windowMs: number,
  now: number,
): number[] {
  if (store.size > 500) {
    for (const [k, hits] of store.entries()) {
      const fresh = hits.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) store.delete(k);
      else store.set(k, fresh);
    }
  }
  const fresh = (store.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (fresh.length === 0) store.delete(key);
  else store.set(key, fresh);
  return fresh;
}

function normalizeRollNumber(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().slice(0, 64);
}

function isValidRollNumberFormat(roll: string): boolean {
  return /^[a-zA-Z0-9_-]{2,64}$/.test(roll);
}

function recordSessionCallLastMinute(now: number): number {
  sessionCallsLastMinute = sessionCallsLastMinute.filter(
    (ts) => now - ts < SESSION_LAST_MINUTE_MS,
  );
  sessionCallsLastMinute.push(now);
  return sessionCallsLastMinute.length;
}

function getSessionCallsLastMinute(now = Date.now()): number {
  sessionCallsLastMinute = sessionCallsLastMinute.filter(
    (ts) => now - ts < SESSION_LAST_MINUTE_MS,
  );
  return sessionCallsLastMinute.length;
}

function cleanEnvSecret(val: string | undefined): string {
  const trimmed = val?.trim() || '';
  return trimmed.toUpperCase() === 'NOT_SET' ? '' : trimmed;
}

function getBolnaConfig() {
  return {
    apiKey: cleanEnvSecret(process.env.BOLNA_API_KEY),
    agentId: cleanEnvSecret(process.env.BOLNA_AGENT_ID),
    fromNumber: cleanEnvSecret(process.env.BOLNA_FROM_NUMBER),
  };
}

function getClientIp(req: Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  return (
    (typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0]?.trim()
      : Array.isArray(forwardedFor)
        ? forwardedFor[0]?.trim()
        : '') ||
    req.ip ||
    'unknown'
  );
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = cleanEnvSecret(process.env.GEMINI_API_KEY);
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Create singleton Gemini client
const geminiClient = createGeminiClient();

function resolveThinkingLevel(): ThinkingLevel {
  switch (AI_CONFIG.thinkingLevel) {
    case 'MINIMAL':
      return ThinkingLevel.MINIMAL;
    case 'LOW':
      return ThinkingLevel.LOW;
    default:
      return ThinkingLevel.LOW;
  }
}

function isTransientOverloadError(err: unknown): boolean {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const upper = rawMessage.toUpperCase();
  const status = (err as { status?: number })?.status;
  return (
    status === 429 ||
    status === 503 ||
    upper.includes('429') ||
    upper.includes('503') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('OVERLOADED') ||
    upper.includes('HIGH DEMAND')
  );
}

function classifyGeminiError(
  err: unknown,
  timedOut = false,
): {
  status: number;
  code: string;
  message: string;
} {
  if (timedOut) {
    return {
      status: 504,
      code: 'TIMEOUT',
      message: 'Kavya took longer than 30 seconds to respond. Please tap Retry.',
    };
  }

  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Unknown error';
  const upper = rawMessage.toUpperCase();
  const errStatus = (err as { status?: number })?.status;

  if (
    errStatus === 429 ||
    errStatus === 503 ||
    upper.includes('429') ||
    upper.includes('503') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('QUOTA') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('OVERLOADED')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message:
        'Our AI helpdesk is currently busy or rate-limited. Please wait a few seconds and tap Retry.',
    };
  }
  if (
    errStatus === 403 ||
    errStatus === 401 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('403') ||
    upper.includes('401')
  ) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message:
        'Unable to authenticate with the AI service. Please verify the Gemini API key in Settings > Secrets.',
    };
  }
  if (errStatus === 404 || upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The configured AI model is unavailable. Please contact the administrator.',
    };
  }
  return {
    status: 500,
    code: 'SERVER_ERROR',
    message: 'Something went wrong while generating a reply. Please tap Retry.',
  };
}

const GEMINI_TIMEOUT_MS = 30_000;

const DOCUMENT_CHECK_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    documentType: { type: Type.STRING },
    isReadable: { type: Type.BOOLEAN },
    readabilityReason: { type: Type.STRING },
    visibleFields: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, enum: ['present', 'not visible'] },
        dateOfBirth: { type: Type.STRING, enum: ['present', 'not visible'] },
        rollNumber: { type: Type.STRING, enum: ['present', 'not visible'] },
        boardOrIssuingAuthority: { type: Type.STRING, enum: ['present', 'not visible'] },
        marksOrPercentage: { type: Type.STRING, enum: ['present', 'not visible'] },
        date: { type: Type.STRING, enum: ['present', 'not visible'] },
        signatureOrStamp: { type: Type.STRING, enum: ['present', 'not visible'] },
      },
      required: [
        'name',
        'dateOfBirth',
        'rollNumber',
        'boardOrIssuingAuthority',
        'marksOrPercentage',
        'date',
        'signatureOrStamp',
      ],
    },
    extractedName: { type: Type.STRING },
    extractedDob: { type: Type.STRING },
    notes: { type: Type.STRING },
  },
  required: [
    'documentType',
    'isReadable',
    'readabilityReason',
    'visibleFields',
    'extractedName',
    'extractedDob',
    'notes',
  ],
};

function hasExpectedMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (mimeType === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'application/pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function normalizeVisibility(val: unknown): FieldVisibility {
  return val === 'present' ? 'present' : 'not visible';
}

function createEmptyVisibleFields(): DocumentVisibleFields {
  return {
    name: 'not visible',
    dateOfBirth: 'not visible',
    rollNumber: 'not visible',
    boardOrIssuingAuthority: 'not visible',
    marksOrPercentage: 'not visible',
    date: 'not visible',
    signatureOrStamp: 'not visible',
  };
}

function createMissingFinding(slot: DocumentSlotDefinition): SingleDocumentCheckFinding {
  return {
    slotId: slot.id,
    slotLabel: slot.label,
    uploaded: false,
    status: 'Missing',
    documentType: 'Not uploaded',
    isReadable: false,
    readabilityReason: 'No file uploaded for this item.',
    visibleFields: createEmptyVisibleFields(),
    extractedName: 'not visible',
    extractedDob: 'not visible',
    notes: 'Upload a clear JPG, PNG, or PDF (up to 5 MB) for a preliminary check.',
  };
}

async function analyzeSingleDocumentWithGemini(
  ai: GoogleGenAI,
  slot: DocumentSlotDefinition,
  mimeType: string,
  base64Data: string,
  signal: AbortSignal,
): Promise<SingleDocumentCheckFinding> {
  const prompt = [
    `You are performing a ONE-TIME PRELIMINARY visual inspection of an uploaded file for the slot "${slot.label}" (${slot.helperText}).`,
    'Strict rules:',
    '1. NEVER judge, claim, or comment on whether the document is genuine, authentic, valid, or fake.',
    '2. NEVER guess or infer any missing or partially obscured text.',
    '3. If any field or detail is blurry, cut off, masked, or uncertain, mark it as "not visible".',
    '4. For extractedName and extractedDob, return the exact text ONLY if clearly visible on the document; otherwise return "not visible".',
    '5. For visibleFields, set each key strictly to "present" or "not visible".',
    '6. Keep notes brief, polite, and practical (e.g. readability tip or remind the user official verification happens in person/university portal).',
  ].join('\n');

  const requestParams = {
    model: DOC_CHECK_MODEL,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      responseSchema: DOCUMENT_CHECK_RESPONSE_SCHEMA,
      thinkingConfig: { thinkingLevel: resolveThinkingLevel() },
      abortSignal: signal,
    },
  };

  let response;
  try {
    response = await ai.models.generateContent(requestParams);
  } catch (firstErr) {
    if (!signal.aborted && isTransientOverloadError(firstErr)) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (!signal.aborted) {
        response = await ai.models.generateContent(requestParams);
      }
    } else {
      throw firstErr;
    }
  }

  const rawJson = response?.text?.trim() || '';
  if (!rawJson) {
    throw new Error('Empty response from Gemini during document check.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    throw new Error('Invalid JSON response from Gemini during document check.');
  }

  const isReadable = parsed.isReadable === true;
  const rawReason =
    typeof parsed.readabilityReason === 'string' ? parsed.readabilityReason.trim() : '';
  const readabilityReason = isReadable
    ? rawReason || 'Clear and readable'
    : rawReason || 'blurry or difficult to read';

  const rawFields =
    parsed.visibleFields && typeof parsed.visibleFields === 'object'
      ? (parsed.visibleFields as Record<string, unknown>)
      : {};

  const visibleFields: DocumentVisibleFields = {
    name: normalizeVisibility(rawFields.name),
    dateOfBirth: normalizeVisibility(rawFields.dateOfBirth),
    rollNumber: normalizeVisibility(rawFields.rollNumber),
    boardOrIssuingAuthority: normalizeVisibility(rawFields.boardOrIssuingAuthority),
    marksOrPercentage: normalizeVisibility(rawFields.marksOrPercentage),
    date: normalizeVisibility(rawFields.date),
    signatureOrStamp: normalizeVisibility(rawFields.signatureOrStamp),
  };

  const rawExtractedName =
    typeof parsed.extractedName === 'string' && parsed.extractedName.trim()
      ? parsed.extractedName.trim().slice(0, 120)
      : 'not visible';
  const rawExtractedDob =
    typeof parsed.extractedDob === 'string' && parsed.extractedDob.trim()
      ? parsed.extractedDob.trim().slice(0, 60)
      : 'not visible';

  const documentType =
    typeof parsed.documentType === 'string' && parsed.documentType.trim()
      ? parsed.documentType.trim().slice(0, 120)
      : slot.label;

  const notes =
    typeof parsed.notes === 'string' && parsed.notes.trim()
      ? parsed.notes.trim().slice(0, 320)
      : 'Preliminary scan complete. Official verification is carried out by authorised university staff.';

  let status: DocumentCheckStatus;
  if (!isReadable) {
    status = 'Unreadable';
  } else if (slot.id === 'photograph') {
    status = 'Uploaded';
  } else if (
    visibleFields.name === 'not visible' ||
    (slot.expectsAcademicFields &&
      visibleFields.marksOrPercentage === 'not visible' &&
      visibleFields.boardOrIssuingAuthority === 'not visible')
  ) {
    status = 'Pending verification';
  } else {
    status = 'Uploaded';
  }

  return {
    slotId: slot.id,
    slotLabel: slot.label,
    uploaded: true,
    status,
    documentType,
    isReadable,
    readabilityReason,
    visibleFields,
    extractedName: isReadable ? rawExtractedName : 'not visible',
    extractedDob: isReadable ? rawExtractedDob : 'not visible',
    notes,
  };
}

async function startServer() {
  const app = express();

  // Route-scoped 55 MB parser for in-memory preliminary document check (never persisted or logged)
  app.post(
    '/api/document-check',
    express.json({ limit: '55mb' }),
    (
      err: unknown,
      _req: Request,
      res: Response,
      next: express.NextFunction,
    ) => {
      if (err) {
        const errType = (err as { type?: string; status?: number })?.type;
        const status = (err as { status?: number })?.status;
        if (errType === 'entity.too.large' || status === 413) {
          res.status(413).json({
            error: 'Uploaded files together are too large. Keep each file under 5 MB.',
            code: 'PAYLOAD_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({
          error: 'Could not read the uploaded request. Please try again.',
          code: 'INVALID_REQUEST',
        });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      const reqStartMs = performance.now();
      const body = (req.body ?? {}) as {
        consent?: unknown;
        visitorId?: unknown;
        files?: unknown;
      };

      const rawVisitorId =
        typeof body.visitorId === 'string' ? body.visitorId.trim().slice(0, 64) : '';
      const clientIp = getClientIp(req);
      const visitorKey = rawVisitorId ? `${clientIp}:${rawVisitorId}` : clientIp;

      // In-memory containers cleared explicitly in finally
      const preparedFiles: Array<{
        slot: DocumentSlotDefinition;
        mimeType: string;
        base64Data: string;
        buffer: Buffer;
      }> = [];

      const docAbort = new AbortController();
      let timedOut = false;
      const timeoutHandle = setTimeout(() => {
        timedOut = true;
        docAbort.abort();
      }, DOC_CHECK_TIMEOUT_MS);

      try {
        if (body.consent !== true) {
          res.status(400).json({
            error:
              'Please tick the consent checkbox before running the preliminary AI document check.',
            code: 'CONSENT_REQUIRED',
          });
          return;
        }

        const ai = geminiClient;
        if (!ai) {
          res.status(500).json({
            error: 'Gemini API key is not configured. Please check Settings > Secrets.',
            code: 'MISSING_API_KEY',
          });
          return;
        }

        const rawFiles = Array.isArray(body.files) ? body.files : [];
        if (rawFiles.length === 0) {
          res.status(400).json({
            error: 'Please select at least one document before starting the check.',
            code: 'NO_FILES',
          });
          return;
        }
        if (rawFiles.length > DOCUMENT_CHECK_SLOTS.length) {
          res.status(400).json({
            error: 'You can check at most 7 documents at once.',
            code: 'TOO_MANY_FILES',
          });
          return;
        }

        const slotMap = new Map<DocumentSlotId, DocumentSlotDefinition>(
          DOCUMENT_CHECK_SLOTS.map((slot) => [slot.id, slot]),
        );
        const seenSlots = new Set<DocumentSlotId>();

        for (const item of rawFiles) {
          if (!item || typeof item !== 'object') {
            res.status(400).json({
              error: 'Unsupported file entry received. Please select your files again.',
              code: 'INVALID_FILE',
            });
            return;
          }
          const rawSlotId = (item as { slotId?: unknown }).slotId;
          const rawMimeType = (item as { mimeType?: unknown }).mimeType;
          const rawData = (item as { dataBase64?: unknown }).dataBase64;

          if (typeof rawSlotId !== 'string' || !slotMap.has(rawSlotId as DocumentSlotId)) {
            res.status(400).json({
              error: 'Unknown document category selected. Please refresh and try again.',
              code: 'INVALID_SLOT',
            });
            return;
          }
          const slotId = rawSlotId as DocumentSlotId;
          if (seenSlots.has(slotId)) {
            res.status(400).json({
              error: 'Duplicate file for the same document slot.',
              code: 'DUPLICATE_SLOT',
            });
            return;
          }
          seenSlots.add(slotId);

          if (typeof rawMimeType !== 'string' || !DOC_CHECK_ALLOWED_MIME.has(rawMimeType)) {
            res.status(400).json({
              error: 'Unsupported file type. Please upload JPG, PNG, or PDF files only.',
              code: 'UNSUPPORTED_FILE',
            });
            return;
          }

          if (typeof rawData !== 'string' || !rawData.trim()) {
            res.status(400).json({
              error: `The file for ${slotMap.get(slotId)!.label} appears empty.`,
              code: 'EMPTY_FILE',
            });
            return;
          }

          const cleanBase64 = rawData.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
          const decodedBuffer = Buffer.from(cleanBase64, 'base64');

          if (decodedBuffer.length === 0) {
            res.status(400).json({
              error: `The file for ${slotMap.get(slotId)!.label} could not be read.`,
              code: 'EMPTY_FILE',
            });
            return;
          }
          if (decodedBuffer.length > DOC_CHECK_MAX_BYTES) {
            decodedBuffer.fill(0);
            res.status(400).json({
              error: `${slotMap.get(slotId)!.label} exceeds the 5 MB limit. Please upload a smaller file.`,
              code: 'FILE_TOO_LARGE',
            });
            return;
          }
          if (!hasExpectedMagicBytes(decodedBuffer, rawMimeType)) {
            decodedBuffer.fill(0);
            res.status(400).json({
              error: `${slotMap.get(slotId)!.label} does not match a valid JPG, PNG, or PDF file.`,
              code: 'UNSUPPORTED_FILE',
            });
            return;
          }

          preparedFiles.push({
            slot: slotMap.get(slotId)!,
            mimeType: rawMimeType,
            base64Data: cleanBase64,
            buffer: decodedBuffer,
          });
        }

        // Enforce 10 checks per visitor per hour
        const now = Date.now();
        if (docCheckVisitorTimestamps.size > 500) {
          for (const [k, hits] of docCheckVisitorTimestamps.entries()) {
            const fresh = hits.filter((ts) => now - ts < DOC_CHECK_WINDOW_MS);
            if (fresh.length === 0) docCheckVisitorTimestamps.delete(k);
            else docCheckVisitorTimestamps.set(k, fresh);
          }
        }

        const recentChecks = (docCheckVisitorTimestamps.get(visitorKey) ?? []).filter(
          (ts) => now - ts < DOC_CHECK_WINDOW_MS,
        );
        if (recentChecks.length >= DOC_CHECK_MAX_PER_HOUR) {
          const oldest = recentChecks[0];
          const waitMin = Math.max(
            1,
            Math.ceil((DOC_CHECK_WINDOW_MS - (now - oldest)) / 60_000),
          );
          res.status(429).json({
            error: `You have reached the limit of 10 preliminary document checks per hour. Please try again in about ${waitMin} minute(s).`,
            code: 'DOC_CHECK_RATE_LIMIT',
          });
          return;
        }
        docCheckVisitorTimestamps.set(visitorKey, [...recentChecks, now]);

        // Record aggregated count only (never filenames or document contents)
        recordDailyStat('document_check_started');

        // Send each uploaded document once to Gemini (in parallel within the batch)
        const findingsBySlot = new Map<DocumentSlotId, SingleDocumentCheckFinding>();
        const analyzedResults = await Promise.all(
          preparedFiles.map((file) =>
            analyzeSingleDocumentWithGemini(
              ai,
              file.slot,
              file.mimeType,
              file.base64Data,
              docAbort.signal,
            ),
          ),
        );

        for (const item of analyzedResults) {
          findingsBySlot.set(item.slotId, item);
        }

        const findings: SingleDocumentCheckFinding[] = DOCUMENT_CHECK_SLOTS.map(
          (slot) => findingsBySlot.get(slot.id) ?? createMissingFinding(slot),
        );

        // Compare names and dates across uploaded documents deterministically in code
        const consistency = compareDocumentConsistency(findings);
        const flaggedSlots = new Set<DocumentSlotId>();
        for (const flag of consistency.consistencyFlags) {
          for (const detail of flag.details) {
            flaggedSlots.add(detail.slotId);
          }
        }
        for (const item of findings) {
          if (flaggedSlots.has(item.slotId) && item.status === 'Uploaded') {
            item.status = 'Pending verification';
          }
        }

        const totalMs = Math.round(performance.now() - reqStartMs);
        console.log(
          `[KRMU Helpdesk] /api/document-check uploaded=${preparedFiles.length} flags=${consistency.consistencyFlags.length} total=${totalMs}ms`,
        );
        recordDailyStat('document_check_completed', { outcome: 'success' });

        res.json({
          findings,
          consistencyFlags: consistency.consistencyFlags,
          namesComparedCount: consistency.namesComparedCount,
          dobsComparedCount: consistency.dobsComparedCount,
        });
      } catch (err) {
        if (docCheckVisitorTimestamps.has(visitorKey)) {
          recordDailyStat('document_check_completed', { outcome: 'failed' });
        }
        const classified = classifyGeminiError(err, timedOut);
        const message =
          classified.code === 'TIMEOUT'
            ? 'The document check took longer than 60 seconds. Please tap Retry.'
            : classified.code === 'SERVER_ERROR'
              ? 'Something went wrong while running the preliminary check. Please tap Retry.'
              : classified.message;
        console.error(
          `[KRMU Helpdesk] /api/document-check error status=${classified.status} code=${classified.code}`,
        );
        if (!res.headersSent) {
          res.status(classified.status).json({
            error: message,
            code: classified.code,
          });
        }
      } finally {
        clearTimeout(timeoutHandle);
        // Zero out and release all in-memory file data immediately when the check finishes
        for (const file of preparedFiles) {
          file.buffer.fill(0);
          file.base64Data = '';
        }
        preparedFiles.length = 0;
        if (body && Array.isArray(body.files)) {
          body.files.length = 0;
        }
      }
    },
  );

  // Route-scoped 10 MB parser for in-memory timetable explanation (never stored or logged)
  const TIMETABLE_RESPONSE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      isReadable: { type: Type.BOOLEAN },
      readabilityNote: { type: Type.STRING },
      summary: { type: Type.STRING },
      classTimingsOverview: { type: Type.STRING },
      dailySchedule: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            day: { type: Type.STRING },
            sessions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  timeSlot: { type: Type.STRING },
                  subject: { type: Type.STRING },
                  details: { type: Type.STRING },
                  isFreePeriod: { type: Type.BOOLEAN },
                },
                required: ['timeSlot', 'subject', 'details', 'isFreePeriod'],
              },
            },
          },
          required: ['day', 'sessions'],
        },
      },
      subjectAbbreviations: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            code: { type: Type.STRING },
            meaning: { type: Type.STRING },
          },
          required: ['code', 'meaning'],
        },
      },
      freePeriods: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      illegibleItems: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      notes: { type: Type.STRING },
    },
    required: [
      'isReadable',
      'readabilityNote',
      'summary',
      'classTimingsOverview',
      'dailySchedule',
      'subjectAbbreviations',
      'freePeriods',
      'illegibleItems',
      'notes',
    ],
  };

  app.post(
    '/api/timetable-explain',
    express.json({ limit: '10mb' }),
    (
      err: unknown,
      _req: Request,
      res: Response,
      next: express.NextFunction,
    ) => {
      if (err) {
        const errType = (err as { type?: string; status?: number })?.type;
        const status = (err as { status?: number })?.status;
        if (errType === 'entity.too.large' || status === 413) {
          res.status(413).json({
            error: 'Uploaded timetable file exceeds the 5 MB limit. Please upload a smaller file.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        res.status(400).json({
          error: 'Could not read the uploaded timetable request. Please try again.',
          code: 'INVALID_REQUEST',
        });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      const reqStartMs = performance.now();
      const body = (req.body ?? {}) as {
        consent?: unknown;
        visitorId?: unknown;
        mimeType?: unknown;
        dataBase64?: unknown;
      };

      const rawVisitorId =
        typeof body.visitorId === 'string' ? body.visitorId.trim().slice(0, 64) : '';
      const clientIp = getClientIp(req);
      const visitorKey = rawVisitorId ? `${clientIp}:${rawVisitorId}` : clientIp;

      let decodedBuffer: Buffer | null = null;
      let cleanBase64 = '';
      const ttAbort = new AbortController();
      let timedOut = false;
      const timeoutHandle = setTimeout(() => {
        timedOut = true;
        ttAbort.abort();
      }, DOC_CHECK_TIMEOUT_MS);

      try {
        if (body.consent !== true) {
          res.status(400).json({
            error: 'Please tick the consent checkbox before explaining your timetable.',
            code: 'CONSENT_REQUIRED',
          });
          return;
        }

        const ai = geminiClient;
        if (!ai) {
          res.status(500).json({
            error: 'Gemini API key is not configured. Please check Settings > Secrets.',
            code: 'MISSING_API_KEY',
          });
          return;
        }

        const rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
        if (!DOC_CHECK_ALLOWED_MIME.has(rawMime)) {
          res.status(400).json({
            error: 'Unsupported file type. Please upload a JPG, PNG, or PDF timetable.',
            code: 'UNSUPPORTED_FILE',
          });
          return;
        }

        const rawData = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
        if (!rawData.trim()) {
          res.status(400).json({
            error: 'The uploaded timetable file appears to be empty.',
            code: 'EMPTY_FILE',
          });
          return;
        }

        cleanBase64 = rawData.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
        decodedBuffer = Buffer.from(cleanBase64, 'base64');

        if (decodedBuffer.length === 0) {
          res.status(400).json({
            error: 'The uploaded timetable file could not be read.',
            code: 'EMPTY_FILE',
          });
          return;
        }
        if (decodedBuffer.length > DOC_CHECK_MAX_BYTES) {
          res.status(400).json({
            error: 'Timetable file exceeds the 5 MB limit. Please upload a smaller file.',
            code: 'FILE_TOO_LARGE',
          });
          return;
        }
        if (!hasExpectedMagicBytes(decodedBuffer, rawMime)) {
          res.status(400).json({
            error: 'The uploaded file does not match a valid JPG, PNG, or PDF format.',
            code: 'UNSUPPORTED_FILE',
          });
          return;
        }

        const now = Date.now();
        if (timetableVisitorTimestamps.size > 500) {
          for (const [k, hits] of timetableVisitorTimestamps.entries()) {
            const fresh = hits.filter((ts) => now - ts < DOC_CHECK_WINDOW_MS);
            if (fresh.length === 0) timetableVisitorTimestamps.delete(k);
            else timetableVisitorTimestamps.set(k, fresh);
          }
        }
        const recentHits = (timetableVisitorTimestamps.get(visitorKey) ?? []).filter(
          (ts) => now - ts < DOC_CHECK_WINDOW_MS,
        );
        if (recentHits.length >= DOC_CHECK_MAX_PER_HOUR) {
          const oldest = recentHits[0];
          const waitMin = Math.max(
            1,
            Math.ceil((DOC_CHECK_WINDOW_MS - (now - oldest)) / 60_000),
          );
          res.status(429).json({
            error: `You have reached the limit of 10 timetable checks per hour. Please try again in about ${waitMin} minute(s).`,
            code: 'TIMETABLE_RATE_LIMIT',
          });
          return;
        }
        timetableVisitorTimestamps.set(visitorKey, [...recentHits, now]);

        const prompt = [
          'You are helping a newly admitted K.R. Mangalam University student understand their uploaded class timetable.',
          'Extract and explain ONLY what is visible in the timetable file:',
          '1. Class timings overview (first class, last class, lunch/break slots if visible).',
          '2. Daily schedule grouped by day (Monday to Saturday or whatever days appear), including free periods/gaps.',
          '3. Subject abbreviations / course codes shown: give the exact expansion ONLY if printed in a legend/header on the file; otherwise say "Abbreviation only — confirm full course name with your department".',
          '4. Free periods or open slots visible between scheduled classes.',
          '5. STRICT LEGIBILITY RULE: NEVER guess, invent, or hallucinate blurred/cut-off/tiny text. If any cell, timing, room number, faculty initial, or the whole timetable is unreadable or blurry, set isReadable appropriately, write "not legible" where unclear, and list each unclear section in illegibleItems.',
        ].join('\n');

        const requestParams = {
          model: DOC_CHECK_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: rawMime,
                  data: cleanBase64,
                },
              },
              { text: prompt },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: TIMETABLE_RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: resolveThinkingLevel() },
            abortSignal: ttAbort.signal,
          },
        };

        let response;
        try {
          response = await ai.models.generateContent(requestParams);
        } catch (firstErr) {
          if (!ttAbort.signal.aborted && isTransientOverloadError(firstErr)) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (!ttAbort.signal.aborted) {
              response = await ai.models.generateContent(requestParams);
            }
          } else {
            throw firstErr;
          }
        }

        const rawJson = response?.text?.trim() || '';
        if (!rawJson) {
          throw new Error('Empty response from Gemini while explaining timetable.');
        }

        let parsed: Partial<TimetableExplainResponse>;
        try {
          parsed = JSON.parse(rawJson) as Partial<TimetableExplainResponse>;
        } catch {
          throw new Error('Invalid JSON returned while explaining timetable.');
        }

        const safeResult: TimetableExplainResponse = {
          isReadable: parsed.isReadable === true,
          readabilityNote:
            typeof parsed.readabilityNote === 'string' && parsed.readabilityNote.trim()
              ? parsed.readabilityNote.trim().slice(0, 260)
              : parsed.isReadable === true
                ? 'Timetable appears legible.'
                : 'Parts of this timetable could not be read clearly.',
          summary:
            typeof parsed.summary === 'string' && parsed.summary.trim()
              ? parsed.summary.trim().slice(0, 500)
              : 'Preliminary timetable breakdown complete.',
          classTimingsOverview:
            typeof parsed.classTimingsOverview === 'string' && parsed.classTimingsOverview.trim()
              ? parsed.classTimingsOverview.trim().slice(0, 320)
              : 'Class timings could not be confirmed clearly from this file.',
          dailySchedule: Array.isArray(parsed.dailySchedule)
            ? parsed.dailySchedule
                .filter((d) => d && typeof d.day === 'string')
                .slice(0, 7)
                .map((d) => ({
                  day: d.day.trim().slice(0, 40),
                  sessions: Array.isArray(d.sessions)
                    ? d.sessions.slice(0, 20).map((s) => ({
                        timeSlot:
                          typeof s?.timeSlot === 'string' && s.timeSlot.trim()
                            ? s.timeSlot.trim().slice(0, 60)
                            : 'not legible',
                        subject:
                          typeof s?.subject === 'string' && s.subject.trim()
                            ? s.subject.trim().slice(0, 140)
                            : 'not legible',
                        details:
                          typeof s?.details === 'string' && s.details.trim()
                            ? s.details.trim().slice(0, 180)
                            : '',
                        isFreePeriod: s?.isFreePeriod === true,
                      }))
                    : [],
                }))
            : [],
          subjectAbbreviations: Array.isArray(parsed.subjectAbbreviations)
            ? parsed.subjectAbbreviations
                .filter((a) => a && typeof a.code === 'string')
                .slice(0, 30)
                .map((a) => ({
                  code: a.code.trim().slice(0, 40),
                  meaning:
                    typeof a.meaning === 'string' && a.meaning.trim()
                      ? a.meaning.trim().slice(0, 160)
                      : 'Abbreviation only — confirm full course name with your department.',
                }))
            : [],
          freePeriods: Array.isArray(parsed.freePeriods)
            ? parsed.freePeriods
                .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                .slice(0, 20)
                .map((item) => item.trim().slice(0, 180))
            : [],
          illegibleItems: Array.isArray(parsed.illegibleItems)
            ? parsed.illegibleItems
                .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                .slice(0, 20)
                .map((item) => item.trim().slice(0, 180))
            : [],
          notes:
            typeof parsed.notes === 'string' && parsed.notes.trim()
              ? parsed.notes.trim().slice(0, 360)
              : 'Always confirm room numbers and section updates on your official ERP/department noticeboard.',
        };

        const totalMs = Math.round(performance.now() - reqStartMs);
        console.log(
          `[KRMU Helpdesk] /api/timetable-explain readable=${safeResult.isReadable} days=${safeResult.dailySchedule.length} total=${totalMs}ms`,
        );

        res.json(safeResult);
      } catch (err) {
        const classified = classifyGeminiError(err, timedOut);
        const message =
          classified.code === 'TIMEOUT'
            ? 'Explaining the timetable took longer than 60 seconds. Please tap Retry.'
            : classified.code === 'SERVER_ERROR'
              ? 'Something went wrong while reading the timetable. Please tap Retry.'
              : classified.message;
        console.error(
          `[KRMU Helpdesk] /api/timetable-explain error status=${classified.status} code=${classified.code}`,
        );
        if (!res.headersSent) {
          res.status(classified.status).json({
            error: message,
            code: classified.code,
          });
        }
      } finally {
        clearTimeout(timeoutHandle);
        if (decodedBuffer) {
          decodedBuffer.fill(0);
          decodedBuffer = null;
        }
        cleanBase64 = '';
        if (body && typeof body === 'object') {
          body.dataBase64 = '';
        }
      }
    },
  );

  app.use(express.json({ limit: '1mb' }));

  // Extract & index PDFs from /knowledge_docs locally at server start (uses disk cache, no Gemini calls)
  const pdfIndexPromise = initPdfKnowledgeIndex().catch((err) => {
    console.error('[KRMU Helpdesk] Failed to initialize PDF knowledge index:', err);
  });

  // Health endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: AI_CONFIG.model, thinkingLevel: AI_CONFIG.thinkingLevel });
  });

  // Streaming Gemini chat endpoint (SSE)
  app.post('/api/chat', async (req: Request, res: Response) => {
    const reqStartMs = performance.now();
    const body = req.body as {
      message?: unknown;
      history?: unknown;
      journeyMode?: unknown;
      studentProfile?: unknown;
      language?: unknown;
      isRetry?: unknown;
    };

    const userMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    const journeyMode: 'admission' | 'new_student' =
      body?.journeyMode === 'new_student' ? 'new_student' : 'admission';
    const studentProfile: StudentProfile | undefined =
      body?.studentProfile && typeof body.studentProfile === 'object'
        ? (body.studentProfile as StudentProfile)
        : undefined;
    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const isRetry = body?.isRetry === true;
    const chatLanguage: 'EN' | 'HI' =
      body?.language === 'HI' || /[\u0900-\u097F]/.test(userMessage) ? 'HI' : 'EN';

    if (!userMessage) {
      res.status(400).json({ error: 'Please enter a message before sending.', code: 'EMPTY_INPUT' });
      return;
    }

    if (!isRetry) {
      if (rawHistory.length === 0) {
        recordDailyStat('chat_started');
      }
      recordDailyStat('message_sent');
      recordDailyStat('mode_used', { mode: journeyMode });
      recordDailyStat('language_used', { language: chatLanguage });
    }

    const unlocked = await resolveServerPortalAccess(req);

    // Gate questions about hidden student modules for unverified/signed-out visitors
    if (!unlocked && isGatedStudentServicesQuery(userMessage)) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      const replyPayload = `${LOCKED_STUDENT_SERVICES_REPLY}\n[[SOURCE: admissions]]\n[[JOURNEY: admission]]`;
      const firstTokenMs = Math.round(performance.now() - reqStartMs);
      res.write(`data: ${JSON.stringify({ text: replyPayload })}\n\n`);
      const totalMs = Math.round(performance.now() - reqStartMs);
      res.write(
        `data: ${JSON.stringify({
          done: true,
          ttftMs: firstTokenMs,
          totalMs,
          hasExpiredEntries: false,
          lastVerified: '2026-11-15',
          pdfCandidates: [],
          qaBelowThreshold: false,
        })}\n\n`,
      );
      res.end();
      return;
    }

    // Deterministic eligibility check runs in code before/without invoking the AI model
    const parsedEligibility = parseFreeTextEligibilityQuery(userMessage, studentProfile);
    if (parsedEligibility.isEligibilityCheck) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      const evaluations = evaluateMultipleProgrammes(
        parsedEligibility.programmeIds,
        parsedEligibility.input,
      );
      for (const evaluation of evaluations) {
        recordDailyStat('eligibility_check_run', {
          programme: evaluation.programmeId,
          outcome: evaluation.outcome,
        });
      }
      const replyPayload = formatDeterministicEligibilityReply(evaluations);
      const firstTokenMs = Math.round(performance.now() - reqStartMs);
      res.write(`data: ${JSON.stringify({ text: replyPayload })}\n\n`);
      const totalMs = Math.round(performance.now() - reqStartMs);
      console.log(
        `[KRMU Helpdesk] /api/chat deterministic_eligibility=[${parsedEligibility.programmeIds.join(',')}] outcomes=[${evaluations.map((e) => e.outcome).join('|')}] total=${totalMs}ms`,
      );
      res.write(
        `data: ${JSON.stringify({
          done: true,
          ttftMs: firstTokenMs,
          totalMs,
          hasExpiredEntries: false,
          lastVerified: '2026-11-15',
          pdfCandidates: [],
          qaBelowThreshold: false,
        })}\n\n`,
      );
      res.end();
      return;
    }

    // Deterministic guard for personal application status queries (never invent status)
    if (isApplicationStatusQuery(userMessage)) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      const replyPayload = buildApplicationStatusReply(userMessage);
      const firstTokenMs = Math.round(performance.now() - reqStartMs);
      res.write(`data: ${JSON.stringify({ text: replyPayload })}\n\n`);
      const totalMs = Math.round(performance.now() - reqStartMs);
      res.write(
        `data: ${JSON.stringify({
          done: true,
          ttftMs: firstTokenMs,
          totalMs,
          hasExpiredEntries: false,
          lastVerified: '2026-11-15',
          pdfCandidates: [],
          qaBelowThreshold: false,
        })}\n\n`,
      );
      res.end();
      return;
    }

    // Check University Terminology Translator glossary first for definitional queries (e.g. "What is CGPA?")
    const glossaryMatch = matchGlossaryTermForQuery(userMessage);
    if (glossaryMatch) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      const replyPayload = formatGlossaryChatReply(glossaryMatch);
      const firstTokenMs = Math.round(performance.now() - reqStartMs);
      res.write(`data: ${JSON.stringify({ text: replyPayload })}\n\n`);
      const totalMs = Math.round(performance.now() - reqStartMs);
      console.log(
        `[KRMU Helpdesk] /api/chat glossary_hit=${glossaryMatch.id} total=${totalMs}ms`,
      );
      res.write(
        `data: ${JSON.stringify({
          done: true,
          ttftMs: firstTokenMs,
          totalMs,
          hasExpiredEntries: false,
          lastVerified: '2026-11-15',
          pdfCandidates: [],
          qaBelowThreshold: false,
        })}\n\n`,
      );
      res.end();
      return;
    }

    const ai = geminiClient;
    if (!ai) {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
      return;
    }

    const contents = rawHistory
      .filter(
        (turn): turn is ChatHistoryTurn =>
          Boolean(turn) &&
          (turn.role === 'user' || turn.role === 'model') &&
          typeof turn.text === 'string' &&
          turn.text.trim().length > 0,
      )
      .slice(-20) // Keep recent 20 turns for clean context window
      .map((turn) => ({
        role: turn.role,
        parts: [{ text: turn.text }],
      }));

    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    const recentUserMessages = contents
      .filter((turn) => turn.role === 'user')
      .slice(0, -1)
      .map((turn) => turn.parts[0]?.text ?? '')
      .filter(Boolean);

    await pdfIndexPromise;
    const retrieval = retrieveKnowledgeForQuery(
      userMessage,
      recentUserMessages,
      8,
      undefined,
      { unlocked },
    );
    const pdfRetrieval = retrievePdfChunksForQuery(userMessage, recentUserMessages, 4);
    const retrievedIds = retrieval.entries.map((entry) => entry.id);
    const retrievedPdfLabels = pdfRetrieval.chunks.map((c) => `${c.file}#p${c.page}`);
    const pdfCandidates = pdfRetrieval.chunks.map((c) => ({
      file: c.file,
      title: c.title,
      publisher: c.publisher,
      academicYear: c.academicYear,
      officialUrl: c.officialUrl,
      page: c.page,
      isOfficial: c.isOfficial,
      isOlderAcademicYear: c.isOlderAcademicYear,
    }));

    const geminiAbort = new AbortController();
    let clientDisconnected = false;
    let timedOut = false;

    // Note: listen on `res` (not `req`), since `req.on('close')` fires as soon as the POST body is read in Node 22.
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        geminiAbort.abort();
      }
    });

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      geminiAbort.abort();
    }, GEMINI_TIMEOUT_MS);

    try {
      // Flush SSE headers immediately so reverse proxies do not buffer or time out waiting for first token
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
      res.write(': stream-open\n\n');

      // If neither Q&A entries nor PDF chunks cross threshold, skip Gemini guessing and trigger "not available" + escalation
      if (retrieval.belowThreshold && pdfRetrieval.belowThreshold) {
        recordDailyStat('answer_not_available', {
          topic: classifyQueryTopic(userMessage),
        });
        const fallbackPayload =
          "I don't have confirmed information on this yet, so let me connect you with our admissions team.\n[[ESCALATE]]\n[[SOURCE: unavailable]]\n[[JOURNEY: general]]";
        const firstTokenMs = Math.round(performance.now() - reqStartMs);
        res.write(`data: ${JSON.stringify({ text: fallbackPayload })}\n\n`);
        const totalMs = Math.round(performance.now() - reqStartMs);
        console.log(
          `[KRMU Helpdesk] /api/chat retrieved_ids=[${retrievedIds.join(',')}] pdf_chunks=[${retrievedPdfLabels.join(',')}] detected_level=${retrieval.detectedLevel ?? 'none'} best_score=${retrieval.bestScore} pdf_best=${pdfRetrieval.bestScore} threshold_skipped=true ttft=${firstTokenMs}ms total=${totalMs}ms`,
        );
        res.write(
          `data: ${JSON.stringify({
            done: true,
            ttftMs: firstTokenMs,
            totalMs,
            hasExpiredEntries: false,
            lastVerified: retrieval.latestVerifiedDate,
            currentAcademicYear: pdfRetrieval.currentAcademicYear,
            pdfCandidates: [],
            qaBelowThreshold: true,
          })}\n\n`,
        );
        return;
      }

      const thinkingLevel = resolveThinkingLevel();
      const studentProfileSummary = formatStudentProfileForSystemPrompt(studentProfile);
      const dynamicSystemInstruction = buildSystemInstruction(
        retrieval.formattedContext,
        pdfRetrieval.formattedContext,
        pdfRetrieval.currentAcademicYear,
        journeyMode,
        studentProfileSummary,
        unlocked,
      );

      const requestParams = {
        model: AI_CONFIG.model,
        contents,
        config: {
          systemInstruction: dynamicSystemInstruction,
          temperature: AI_CONFIG.temperature,
          maxOutputTokens: AI_CONFIG.maxOutputTokens,
          thinkingConfig: { thinkingLevel },
          abortSignal: geminiAbort.signal,
        },
      };

      // Automatically retry once on transient overload or rate-limit errors
      let stream;
      try {
        stream = await ai.models.generateContentStream(requestParams);
      } catch (firstErr) {
        if (!clientDisconnected && !timedOut && isTransientOverloadError(firstErr)) {
          console.warn('[KRMU Helpdesk] Transient overload/rate-limit, retrying once:', firstErr);
          await new Promise((resolve) => setTimeout(resolve, 1200));
          if (!clientDisconnected && !timedOut) {
            stream = await ai.models.generateContentStream(requestParams);
          }
        } else {
          throw firstErr;
        }
      }

      if (!stream || clientDisconnected || timedOut) {
        if (timedOut) {
          throw new Error('Gemini request timed out after 30 seconds');
        }
        return;
      }

      const streamOpenedMs = Math.round(performance.now() - reqStartMs);
      let firstTokenMs: number | null = null;
      let totalChars = 0;
      let streamedText = '';
      let lockedBuffer = '';

      const sanitizeLockedSegment = (segment: string): string =>
        segment
          .replace(/\[\[OPEN[a-zA-Z0-9_:-]*(?:\s*:\s*[^\]]*)?\]\]/gi, '')
          .replace(/\bstudent\s+dashboard\b/gi, 'student services for admitted students')
          .replace(/\bcampus\s+community\b/gi, 'student services for admitted students')
          .replace(/छात्र\s*डैशबोर्ड/g, 'प्रवेशित छात्रों की सेवाएं')
          .replace(/कैंपस\s*कम्युनिटी/g, 'प्रवेशित छात्रों की सेवाएं');

      for await (const chunk of stream) {
        if (clientDisconnected || timedOut) break;
        const text = chunk.text;
        if (text) {
          if (firstTokenMs === null) {
            firstTokenMs = Math.round(performance.now() - reqStartMs);
          }
          totalChars += text.length;
          if (!unlocked) {
            lockedBuffer = sanitizeLockedSegment(`${lockedBuffer}${text}`);
            const holdback = 36;
            if (lockedBuffer.length > holdback) {
              const safeOut = lockedBuffer.slice(0, lockedBuffer.length - holdback);
              lockedBuffer = lockedBuffer.slice(lockedBuffer.length - holdback);
              streamedText += safeOut;
              res.write(`data: ${JSON.stringify({ text: safeOut })}\n\n`);
            }
          } else {
            const cleaned = text.replace(
              /\[\[OPEN[a-zA-Z0-9_:-]*(?:\s*:\s*[^\]]*)?\]\]/gi,
              '',
            );
            streamedText += cleaned;
            res.write(`data: ${JSON.stringify({ text: cleaned })}\n\n`);
          }
        }
      }

      if (!unlocked && lockedBuffer.length > 0 && !clientDisconnected && !timedOut) {
        const tailOut = sanitizeLockedSegment(lockedBuffer);
        streamedText += tailOut;
        res.write(`data: ${JSON.stringify({ text: tailOut })}\n\n`);
      }

      const totalMs = Math.round(performance.now() - reqStartMs);
      console.log(
        `[KRMU Helpdesk] /api/chat model=${AI_CONFIG.model} thinking=${AI_CONFIG.thinkingLevel} retrieved_ids=[${retrievedIds.join(',')}] pdf_chunks=[${retrievedPdfLabels.join(',')}] detected_level=${retrieval.detectedLevel ?? 'none'} expired=${retrieval.hasExpiredEntries} best_score=${retrieval.bestScore} pdf_best=${pdfRetrieval.bestScore} stream_open=${streamOpenedMs}ms ttft=${firstTokenMs ?? 'none'}ms total=${totalMs}ms chars=${totalChars}`,
      );

      if (timedOut && !clientDisconnected) {
        res.write(
          `data: ${JSON.stringify({
            error: 'Kavya took longer than 30 seconds to respond. Please tap Retry.',
            code: 'TIMEOUT',
          })}\n\n`,
        );
      } else if (!clientDisconnected) {
        if (totalChars === 0) {
          res.write(
            `data: ${JSON.stringify({
              error: 'No response was received from the assistant. Please tap Retry.',
              code: 'EMPTY_RESPONSE',
            })}\n\n`,
          );
        } else {
          if (
            streamedText.includes('[[ESCALATE]]') ||
            streamedText.includes('[[SOURCE: unavailable]]') ||
            /don't have confirmed information/i.test(streamedText)
          ) {
            recordDailyStat('answer_not_available', {
              topic: classifyQueryTopic(userMessage),
            });
          }
          res.write(
            `data: ${JSON.stringify({
              done: true,
              ttftMs: firstTokenMs,
              totalMs,
              hasExpiredEntries: retrieval.hasExpiredEntries,
              lastVerified: retrieval.latestVerifiedDate,
              currentAcademicYear: pdfRetrieval.currentAcademicYear,
              pdfCandidates,
              qaBelowThreshold: retrieval.belowThreshold,
            })}\n\n`,
          );
        }
      }
    } catch (err) {
      if (clientDisconnected && !timedOut) {
        return;
      }
      const totalMs = Math.round(performance.now() - reqStartMs);
      const classified = classifyGeminiError(err, timedOut);
      console.error(`[KRMU Helpdesk] /api/chat error after ${totalMs}ms:`, err);

      if (!res.headersSent) {
        res.status(classified.status).json({
          error: classified.message,
          code: classified.code,
        });
      } else if (!res.writableEnded) {
        res.write(
          `data: ${JSON.stringify({ error: classified.message, code: classified.code })}\n\n`,
        );
      }
    } finally {
      clearTimeout(timeoutHandle);
      if (res.headersSent && !res.writableEnded && !res.destroyed) {
        res.end();
      }
    }
  });

  // Grounded curriculum, skills, academic support notes & official application steps for Matchmaker
  app.post('/api/matchmaker-details', (req: Request, res: Response) => {
    const body = req.body as { programmes?: unknown };
    const rawList = Array.isArray(body?.programmes) ? body.programmes : [];
    const safeList: MatchmakerDetailRequestItem[] = rawList
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .slice(0, 5)
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id.slice(0, 120) : '',
        name: typeof item.name === 'string' ? item.name.slice(0, 160) : '',
        area: typeof item.area === 'string' ? item.area.slice(0, 80) : '',
        specialisation:
          typeof item.specialisation === 'string' ? item.specialisation.slice(0, 160) : '',
        school: (typeof item.school === 'string'
          ? item.school
          : 'Management and Commerce') as MatchmakerDetailRequestItem['school'],
        pdfQuery: typeof item.pdfQuery === 'string' ? item.pdfQuery.slice(0, 260) : '',
        officialPageUrl:
          typeof item.officialPageUrl === 'string' ? item.officialPageUrl.slice(0, 200) : undefined,
        academicSupportNote:
          typeof item.academicSupportNote === 'string'
            ? item.academicSupportNote.slice(0, 260)
            : undefined,
      }))
      .filter((item) => item.id && item.name);

    const details = getGroundedMatchmakerDetails(safeList);
    res.json(details);
  });

  async function resolveAssessmentUserKey(
    req: Request,
    rawClientKey: unknown,
  ): Promise<string> {
    const signedIn = await verifyFirebaseIdToken(req.headers.authorization);
    if (signedIn?.uid) {
      return `uid:${signedIn.uid}`;
    }
    const cleanedKey =
      typeof rawClientKey === 'string'
        ? rawClientKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : '';
    if (cleanedKey) {
      return `client:${cleanedKey}`;
    }
    return `anon:${getClientIp(req)}`;
  }

  // Assemble a fresh random Career-Fit Assessment attempt OR resume a paused server-stored attempt
  app.post('/api/assessment/attempt', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as {
      attemptId?: unknown;
      previousAttemptId?: unknown;
      upgradeFromAttemptId?: unknown;
      carriedQuickAttempt?: unknown;
      assessmentType?: unknown;
      clientKey?: unknown;
      forceNew?: unknown;
      resumeOnly?: unknown;
      level?: unknown;
    };

    const userKey = await resolveAssessmentUserKey(req, body.clientKey);
    const assessmentType = normalizeAssessmentType(body.assessmentType);
    const requestedAttemptId =
      typeof body.attemptId === 'string' ? body.attemptId.trim().slice(0, 80) : '';
    const forceNew = body.forceNew === true;
    const resumeOnly = body.resumeOnly === true;

    if (!forceNew && requestedAttemptId) {
      const existing = assessmentAttemptStore.getAttempt(requestedAttemptId);
      if (
        existing &&
        !existing.completed &&
        normalizeAssessmentType(existing.assessmentType) === assessmentType
      ) {
        res.json(serializeClientAssessmentAttempt(existing));
        return;
      }
    }

    if (resumeOnly) {
      const activeExisting = assessmentAttemptStore.getActiveUncompletedAttempt(
        userKey,
        body.assessmentType ? assessmentType : undefined,
      );
      if (!activeExisting) {
        res.status(404).json({ error: 'No paused assessment attempt found.' });
        return;
      }
      res.json(serializeClientAssessmentAttempt(activeExisting));
      return;
    }

    const previousAttemptId =
      typeof body.previousAttemptId === 'string'
        ? body.previousAttemptId.trim().slice(0, 80)
        : null;
    const upgradeFromAttemptId =
      typeof body.upgradeFromAttemptId === 'string'
        ? body.upgradeFromAttemptId.trim().slice(0, 80)
        : null;

    let carriedQuickAttempt: CarriedAttemptSeed | null = null;
    if (
      assessmentType === 'detailed' &&
      body.carriedQuickAttempt &&
      typeof body.carriedQuickAttempt === 'object'
    ) {
      const rawCarried = body.carriedQuickAttempt as Record<string, unknown>;
      const toStrList = (val: unknown, maxLen: number): string[] =>
        Array.isArray(val)
          ? val.filter((x): x is string => typeof x === 'string').slice(0, maxLen)
          : [];
      carriedQuickAttempt = {
        attemptId:
          typeof rawCarried.attemptId === 'string'
            ? rawCarried.attemptId.trim().slice(0, 80)
            : upgradeFromAttemptId ?? undefined,
        aptitudeQuestionIds: toStrList(rawCarried.aptitudeQuestionIds, 20),
        sjtQuestionIds: toStrList(rawCarried.sjtQuestionIds, 12),
        interestQuestionIds: toStrList(rawCarried.interestQuestionIds, 15),
        preferenceQuestionIds: toStrList(rawCarried.preferenceQuestionIds, 4),
      };
    }

    const record = assessmentAttemptStore.createNewAttempt({
      userKey,
      assessmentType,
      previousAttemptId,
      upgradeFromAttemptId,
      carriedQuickAttempt,
    });
    recordDailyStat('assessment_started', {
      level: body.level === 'PG' ? 'PG' : 'UG',
      assessmentType,
      upgradedFromQuick: Boolean(upgradeFromAttemptId || carriedQuickAttempt),
    });
    res.status(201).json(serializeClientAssessmentAttempt(record));
  });

  // Retrieve an exact paused/stored Career-Fit Assessment attempt (same questions + option order)
  app.get('/api/assessment/attempt/:attemptId', (req: Request, res: Response) => {
    const { attemptId } = req.params;
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(attemptId)) {
      res.status(400).json({ error: 'Invalid attempt ID.' });
      return;
    }
    const existing = assessmentAttemptStore.getAttempt(attemptId);
    if (!existing) {
      res.status(404).json({ error: 'Assessment attempt not found.' });
      return;
    }
    res.json(serializeClientAssessmentAttempt(existing));
  });

  // Deterministic Career-Fit Assessment scoring endpoint (answers stay server-side; zero AI calls)
  app.post('/api/assessment/score', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Partial<AssessmentSubmissionInput> & {
      durationSeconds?: unknown;
    };
    const level: 'UG' | 'PG' = body.level === 'PG' ? 'PG' : 'UG';
    const attemptId =
      typeof body.attemptId === 'string' ? body.attemptId.trim().slice(0, 80) : '';

    const attemptRecord = attemptId ? assessmentAttemptStore.getAttempt(attemptId) : null;
    if (attemptId && !attemptRecord) {
      res.status(404).json({ error: 'Assessment attempt not found or expired. Please start a new attempt.' });
      return;
    }

    const assessmentType = attemptRecord
      ? normalizeAssessmentType(attemptRecord.assessmentType)
      : normalizeAssessmentType(body.assessmentType);

    const sanitizeOptionLetterMap = (
      raw: unknown,
      allowed: ReadonlySet<string>,
    ): Record<string, 'A' | 'B' | 'C' | 'D' | undefined> => {
      const out: Record<string, 'A' | 'B' | 'C' | 'D' | undefined> = {};
      if (!raw || typeof raw !== 'object') return out;
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof k === 'string' && typeof v === 'string' && allowed.has(v)) {
          out[k] = v as 'A' | 'B' | 'C' | 'D';
        }
      }
      return out;
    };

    const sanitizeBinaryMap = (
      raw: unknown,
    ): Record<string, 'A' | 'B' | undefined> => {
      const out: Record<string, 'A' | 'B' | undefined> = {};
      if (!raw || typeof raw !== 'object') return out;
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof k === 'string' && (v === 'A' || v === 'B')) {
          out[k] = v;
        }
      }
      return out;
    };

    const VALID_GOALS = new Set([
      'open',
      'engineering_computing',
      'data_business_analytics',
      'management_commerce',
      'law',
      'design_architecture',
      'media_liberal_arts',
      'health_pharmacy',
      'education',
      'agriculture_basic_sciences',
    ]);
    const rawGoal = typeof body.careerGoal === 'string' ? body.careerGoal : 'open';
    const careerGoal = (
      VALID_GOALS.has(rawGoal) ? rawGoal : 'open'
    ) as AssessmentSubmissionInput['careerGoal'];

    const allowedLetters = new Set(['A', 'B', 'C', 'D']);
    const submission: AssessmentSubmissionInput = {
      ...(attemptId ? { attemptId } : {}),
      assessmentType,
      level,
      eligibilityInput:
        body.eligibilityInput && typeof body.eligibilityInput === 'object'
          ? body.eligibilityInput
          : {},
      careerGoal,
      aptitudeAnswers: sanitizeOptionLetterMap(body.aptitudeAnswers, allowedLetters),
      sjtAnswers: sanitizeOptionLetterMap(body.sjtAnswers, allowedLetters),
      interestAnswers: sanitizeBinaryMap(body.interestAnswers),
      preferenceAnswers: sanitizeBinaryMap(body.preferenceAnswers),
    };

    const attemptScope = attemptRecord ? getAttemptScope(attemptRecord) : undefined;
    const result = scoreCareerFitAssessment(submission, APTITUDE_ANSWER_KEY, attemptScope);

    const aptById = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q]));
    const aptReviewQuestions = attemptRecord
      ? attemptRecord.aptitudeQuestionIds
          .map((id) => aptById.get(id))
          .filter((q): q is (typeof APTITUDE_QUESTIONS)[number] => Boolean(q))
      : APTITUDE_QUESTIONS;

    const toDisplayLetter = (
      questionId: string,
      canonicalId: 'A' | 'B' | 'C' | 'D' | null,
    ): 'A' | 'B' | 'C' | 'D' | null => {
      if (!canonicalId) return null;
      const order = attemptRecord?.optionOrderByQuestionId[questionId];
      if (!order) return canonicalId;
      const idx = order.indexOf(canonicalId);
      return idx >= 0 && idx < DISPLAY_OPTION_LETTERS.length
        ? DISPLAY_OPTION_LETTERS[idx]
        : canonicalId;
    };

    const aptitudeExplanations: AptitudeReviewExplanation[] = aptReviewQuestions.map((q) => {
      const keyEntry = APTITUDE_ANSWER_KEY[q.id];
      const selectedCanonical = submission.aptitudeAnswers[q.id] ?? null;
      const displayedCorrect = toDisplayLetter(q.id, keyEntry.correctOption) ?? keyEntry.correctOption;
      const displayedSelected = toDisplayLetter(q.id, selectedCanonical);
      return {
        questionId: q.id,
        category: q.category,
        difficulty: q.difficulty,
        prompt: q.prompt,
        selectedOption: displayedSelected,
        correctOption: displayedCorrect,
        isCorrect: selectedCanonical === keyEntry.correctOption,
        explanation: keyEntry.explanation,
      };
    });

    if (attemptRecord) {
      assessmentAttemptStore.markCompleted(attemptRecord.attemptId);
    }

    const durationSeconds =
      typeof body.durationSeconds === 'number' && Number.isFinite(body.durationSeconds)
        ? Math.max(0, Math.min(7200, Math.round(body.durationSeconds)))
        : undefined;

    recordDailyStat('assessment_completed', {
      level,
      assessmentType,
      ...(durationSeconds && durationSeconds > 0 ? { durationSeconds } : {}),
    });
    recordDailyStat('programmes_recommended', {
      assessmentType,
      programmes: result.topRecommendations.slice(0, 3).map((rec) => rec.programmeId),
    });

    res.json({
      ...result,
      ...(assessmentType === 'detailed' ? { aptitudeExplanations } : {}),
    });
  });

  const ASSESSMENT_NARRATIVE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
      strengths: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      programmeNarratives: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            programmeId: { type: Type.STRING },
            whyItFits: { type: Type.STRING },
            whatToWorkOn: { type: Type.STRING },
          },
          required: ['programmeId', 'whyItFits', 'whatToWorkOn'],
        },
      },
      nextSteps: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: ['strengths', 'programmeNarratives', 'nextSteps'],
  };

  // Personalised Career-Fit report narrative (JSON only, strictly grounded, validated with rule-based fallback)
  app.post('/api/assessment/narrative', async (req: Request, res: Response) => {
    const ai = geminiClient;
    if (!ai) {
      res.json({ fallback: true, narrative: null, reason: 'AI unavailable' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const assessmentType = normalizeAssessmentType(body.assessmentType);
    if (assessmentType === 'quick') {
      res.json({ fallback: true, narrative: null, reason: 'Quick assessment uses one-page summary' });
      return;
    }
    const firstName =
      typeof body.firstName === 'string' && body.firstName.trim()
        ? body.firstName.trim().slice(0, 60)
        : 'Student';
    const level = body.level === 'PG' ? 'PG' : 'UG';

    const rawTopRecs = Array.isArray(body.topRecommendations)
      ? body.topRecommendations.slice(0, 3)
      : [];

    if (rawTopRecs.length === 0) {
      res.json({ fallback: true, narrative: null, reason: 'No programmes provided' });
      return;
    }

    const catalogById = new Map(PROGRAMME_CATALOG.map((p) => [p.id, p]));
    const groundedProgrammes = rawTopRecs
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const r = item as Record<string, unknown>;
        const programmeId = typeof r.programmeId === 'string' ? r.programmeId.trim() : '';
        if (!programmeId) return null;
        const cat = catalogById.get(programmeId);
        return {
          programmeId,
          programmeName:
            cat?.name ??
            (typeof r.programmeName === 'string' ? r.programmeName.slice(0, 140) : programmeId),
          school:
            cat?.school ?? (typeof r.school === 'string' ? r.school.slice(0, 100) : ''),
          degreeLevel:
            cat?.degreeLevel ??
            (typeof r.degreeLevel === 'string' ? r.degreeLevel.slice(0, 40) : level),
          duration:
            cat?.duration ?? (typeof r.duration === 'string' ? r.duration.slice(0, 80) : ''),
          feePerYearDisplay:
            cat?.feePerYearDisplay ??
            (typeof r.feePerYearDisplay === 'string'
              ? r.feePerYearDisplay.slice(0, 80)
              : 'Confirm with admissions'),
          catalogEligibility: cat?.eligibility ?? 'Confirm with admissions',
          eligibilityStatus:
            typeof r.eligibilityStatus === 'string'
              ? r.eligibilityStatus.slice(0, 120)
              : 'More information required',
          eligibilityReasons: Array.isArray(r.eligibilityReasons)
            ? r.eligibilityReasons.filter((x): x is string => typeof x === 'string').slice(0, 4)
            : [],
          matchPercentage:
            typeof r.matchPercentage === 'number' ? Math.round(r.matchPercentage) : 0,
          contributingFactors: Array.isArray(
            (r.breakdown as { contributingFactors?: unknown } | undefined)?.contributingFactors,
          )
            ? ((r.breakdown as { contributingFactors: unknown[] }).contributingFactors)
                .filter((x): x is string => typeof x === 'string')
                .slice(0, 5)
            : [],
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (groundedProgrammes.length === 0) {
      res.json({ fallback: true, narrative: null, reason: 'Invalid programme payload' });
      return;
    }

    const expectedProgrammeIds = groundedProgrammes.map((p) => p.programmeId);

    const factsPayload = {
      firstName,
      level,
      aptitudeByArea: Array.isArray(body.aptitudeByArea) ? body.aptitudeByArea.slice(0, 4) : [],
      workStyleIndicators: Array.isArray(body.workStyleIndicators)
        ? body.workStyleIndicators.slice(0, 4)
        : [],
      interestProfile: Array.isArray(body.interestProfile)
        ? body.interestProfile.slice(0, 4)
        : [],
      preferenceProfile:
        body.preferenceProfile && typeof body.preferenceProfile === 'object'
          ? body.preferenceProfile
          : {},
      futurePlan:
        body.futurePlan && typeof body.futurePlan === 'object' ? body.futurePlan : {},
      academicSummary:
        body.academicSummary && typeof body.academicSummary === 'object'
          ? body.academicSummary
          : {},
      topRecommendations: groundedProgrammes,
    };

    const systemInstruction = [
      'You are preparing a warm, objective, student-friendly summary for a K.R. Mangalam University (KRMU) Career-Fit Assessment guidance report.',
      'STRICT RULES — VIOLATION FAILS VALIDATION:',
      '1. Use ONLY the computed scores, preferences, future plan, and catalog programme facts provided in the JSON input.',
      '2. Return JSON matching the exact schema with keys: strengths (2-4 items), programmeNarratives (exact entries for each provided programmeId), and nextSteps (2-4 items).',
      '3. When mentioning possible career paths in "whyItFits", explicitly frame them as general guidance examples and NOT guaranteed outcomes or official KRMU statements.',
      '4. NEVER invent fees, scholarship percentages, NIRF rankings, package/LPA salary numbers, placement percentages, cut-offs, or seat counts.',
      '5. NEVER mention "IQ", "EQ score", "personality type", "diagnosis", "clinical", MBTI/Enneagram/Big-Five labels, or psychological/medical labels.',
      '6. In "whatToWorkOn", constructively highlight lower-scoring aptitude areas from the data or any pending eligibility/entrance exam step.',
      '7. Keep language simple, warm, and encouraging, without hype or promises.',
    ].join('\n');

    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => abortController.abort(), 20_000);

    try {
      const response = await ai.models.generateContent({
        model: AI_CONFIG.model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Generate the strictly grounded JSON narrative for this Career-Fit Assessment profile:\n${JSON.stringify(factsPayload)}`,
              },
            ],
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: ASSESSMENT_NARRATIVE_SCHEMA,
          thinkingConfig: { thinkingLevel: resolveThinkingLevel() },
          abortSignal: abortController.signal,
        },
      });

      const rawText = response?.text?.trim() || '';
      if (!rawText) {
        res.json({ fallback: true, narrative: null, reason: 'Empty model output' });
        return;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        res.json({ fallback: true, narrative: null, reason: 'Malformed JSON' });
        return;
      }

      const validation = validateNarrativeJson(parsedJson, expectedProgrammeIds);
      if (!validation.valid || !validation.narrative) {
        console.warn(
          `[KRMU Helpdesk] /api/assessment/narrative failed validation: ${validation.reason}`,
        );
        res.json({ fallback: true, narrative: null, reason: validation.reason });
        return;
      }

      res.json({ fallback: false, narrative: validation.narrative });
    } catch (err) {
      console.warn(
        '[KRMU Helpdesk] /api/assessment/narrative fallback:',
        err instanceof Error ? err.message : String(err),
      );
      res.json({ fallback: true, narrative: null });
    } finally {
      clearTimeout(timeoutHandle);
    }
  });

  // Staff PIN endpoint retired in favour of Google Sign-In + Firestore role verification
  app.post('/api/staff-login', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'Staff PIN login is disabled. Sign in with an authorised Google account.',
    });
  });

  // Portal unlock (Demo-grade verification), course selection, and enrollment state
  // are handled client-side via Firebase Firestore security rules (Starter Tier compatible).

  // Legacy demo OTP endpoints retired in favour of Demo-grade client verification
  app.post('/api/student-auth/request-otp', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'Legacy demo OTP login is retired. Choose your course in Admission Helpdesk to receive your roll or admission number.',
      code: 'ENDPOINT_RETIRED',
    });
  });

  app.post('/api/student-auth/verify-otp', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'Legacy demo OTP verification is retired.',
      code: 'ENDPOINT_RETIRED',
    });
  });

  // Staff CSV roster registration sync (authenticated Staff/Admin)
  app.post('/api/student-auth/roster-sync', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    const body = (req.body ?? {}) as { rows?: unknown };
    const rawRows = Array.isArray(body.rows) ? body.rows : [];
    const accepted: CsvRosterRowInput[] = [];

    for (const raw of rawRows.slice(0, 500)) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const rollNumber = normalizeRollNumber(r.rollNumber);
      const name = typeof r.name === 'string' ? r.name.trim().slice(0, 120) : '';
      const programme =
        typeof r.programme === 'string' ? r.programme.trim().slice(0, 160) : '';
      const batch = typeof r.batch === 'string' ? r.batch.trim().slice(0, 60) : '';
      if (!isValidRollNumberFormat(rollNumber) || !name || !programme || !batch) {
        continue;
      }
      const cleanRow: CsvRosterRowInput = { rollNumber, name, programme, batch };
      staffUploadedRosterMap.set(rollNumber, cleanRow);
      accepted.push(cleanRow);
    }

    res.json({ ok: true, syncedCount: accepted.length });
  });

  app.get('/api/student-auth/verified-record/:rollNumber', (_req: Request, res: Response) => {
    res.status(410).json({
      error: 'Legacy verified-record endpoint is retired.',
      code: 'ENDPOINT_RETIRED',
    });
  });

  // Escalations list for authenticated Staff / Admin users (backed by Firestore)
  app.get('/api/escalations', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    try {
      const resp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents:runQuery?key=${encodeURIComponent(FIREBASE_CFG.apiKey)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${staffUser.idToken}`,
          },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'escalations' }],
              orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
              limit: 200,
            },
          }),
        },
      );

      if (!resp.ok) {
        res.status(502).json({ error: 'Unable to load escalations from Firestore.' });
        return;
      }

      const rows = (await resp.json()) as Array<{
        document?: {
          name?: string;
          fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
        };
      }>;

      const escalations = rows
        .map((r) => (r.document ? mapFirestoreEscalationDoc(r.document) : null))
        .filter((item): item is EscalationEntry => item !== null && Boolean(item.id));

      res.json({ escalations });
    } catch {
      res.status(500).json({ error: 'Error querying escalations.' });
    }
  });

  // Create new escalation in Firestore (Google Sheet webhook is also sent from browser via no-cors)
  app.post('/api/escalations', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 16) : '';
    const email = typeof body?.email === 'string' ? body.email.trim().slice(0, 254) : '';
    const programme =
      (typeof body?.programme === 'string' ? body.programme.trim() : '') ||
      'General Enquiry';
    const queryText = typeof body?.query === 'string' ? body.query.trim().slice(0, 1000) : '';
    const situation =
      typeof body?.situation === 'string' ? body.situation.trim().slice(0, 260) : '';
    const category =
      typeof body?.category === 'string' ? body.category.trim().slice(0, 80) : '';
    const rawAssessType = body?.assessmentType;
    const assessmentType: AssessmentType | undefined =
      rawAssessType === 'quick' || rawAssessType === 'detailed' ? rawAssessType : undefined;
    const rawAssessStatus = body?.assessmentStatus;
    const assessmentStatus: 'Indicative' | 'Detailed' | undefined =
      rawAssessStatus === 'Indicative' || rawAssessStatus === 'Detailed'
        ? rawAssessStatus
        : undefined;
    const webhookSent = Boolean(body?.webhookSent);

    if (!name || phone.length < 10 || !queryText) {
      res.status(400).json({
        error: 'Valid name, 10-digit phone number, and query are required.',
      });
      return;
    }

    const signedIn = await verifyFirebaseIdToken(req.headers.authorization);
    const id = `ESC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createdAtIso = new Date().toISOString();

    const fields: Record<string, unknown> = {
      id: { stringValue: id },
      userId: signedIn ? { stringValue: signedIn.uid } : { nullValue: null },
      name: { stringValue: name },
      phone: { stringValue: phone },
      email: { stringValue: email },
      programme: { stringValue: programme.slice(0, 160) },
      query: { stringValue: queryText },
      status: { stringValue: 'Pending' },
      webhookSent: { booleanValue: webhookSent },
      createdAtIso: { stringValue: createdAtIso },
    };
    if (situation) fields.situation = { stringValue: situation };
    if (category) fields.category = { stringValue: category };
    if (assessmentType) fields.assessmentType = { stringValue: assessmentType };
    if (assessmentStatus) fields.assessmentStatus = { stringValue: assessmentStatus };

    const docPath = `projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents/escalations/${id}`;
    const result = await firestoreCommitWrite(
      [
        {
          update: {
            name: docPath,
            fields,
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        },
      ],
      signedIn?.idToken,
    );

    if (!result.ok) {
      res.status(502).json({ error: 'Unable to save escalation to database.' });
      return;
    }

    const entry: EscalationEntry = {
      id,
      name,
      phone,
      email,
      programme: programme.slice(0, 160),
      query: queryText,
      ...(situation ? { situation } : {}),
      ...(category ? { category } : {}),
      ...(assessmentType ? { assessmentType } : {}),
      ...(assessmentStatus ? { assessmentStatus } : {}),
      createdAt: createdAtIso,
      status: 'Pending',
      webhookSent,
    };

    recordDailyStat('escalation_created', {
      category: category || 'general',
    });

    res.status(201).json({ escalation: entry });
  });

  // Update escalation status from authenticated Staff / Admin view (persisted in Firestore)
  app.patch('/api/escalations/:id', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid escalation ID.' });
      return;
    }

    const status = (req.body as { status?: unknown })?.status;
    if (status !== 'Pending' && status !== 'Contacted' && status !== 'Resolved') {
      res.status(400).json({ error: 'Invalid status value.' });
      return;
    }

    const docPath = `projects/${FIREBASE_CFG.projectId}/databases/${FIREBASE_CFG.firestoreDatabaseId}/documents/escalations/${id}`;
    const result = await firestoreCommitWrite(
      [
        {
          update: {
            name: docPath,
            fields: {
              status: { stringValue: status },
            },
          },
          updateMask: { fieldPaths: ['status'] },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: true },
        },
      ],
      staffUser.idToken,
    );

    if (!result.ok) {
      res.status(result.status === 404 ? 404 : 403).json({
        error: 'Could not update escalation status.',
      });
      return;
    }

    res.json({ ok: true, id, status });
  });

  // Delete escalation from authenticated Staff / Admin view
  app.delete('/api/escalations/:id', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    const { id } = req.params;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Invalid escalation ID.' });
      return;
    }

    const delResp = await fetch(
      `${FIRESTORE_BASE_URL}/escalations/${encodeURIComponent(id)}?key=${encodeURIComponent(FIREBASE_CFG.apiKey)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${staffUser.idToken}` },
      },
    );

    if (!delResp.ok) {
      res.status(delResp.status === 404 ? 404 : 403).json({
        error: 'Could not delete escalation.',
      });
      return;
    }

    res.json({ ok: true });
  });

  // Record anonymous unanswered question (no personal data) for Staff Knowledge Gaps
  app.post('/api/unanswered-questions', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 300) : '';
    const timestamp = typeof body?.timestamp === 'string' ? body.timestamp : undefined;
    if (!query) {
      res.status(400).json({ error: 'Query is required.' });
      return;
    }
    recordUnansweredOnServer(query, timestamp);
    res.status(201).json({ ok: true });
  });

  // Top 10 most frequent unanswered questions for authenticated Staff view
  app.get('/api/unanswered-questions', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    const top10 = Array.from(unansweredQuestionsStore.values())
      .sort(
        (a, b) =>
          b.count - a.count ||
          new Date(b.lastAskedAt).getTime() - new Date(a.lastAskedAt).getTime(),
      )
      .slice(0, 10);
    res.json({ questions: top10 });
  });

  // PDF document index health for authenticated Staff view
  app.get('/api/knowledge-health', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    await pdfIndexPromise;
    res.json({ pdfHealth: getPdfKnowledgeHealth() });
  });

  // Server-only writer for privacy-safe daily counters (zero chat text, file content, or PII)
  app.post('/api/analytics/event', (req: Request, res: Response) => {
    const parsed = sanitizeAnalyticsPayload(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    recordDailyStat(parsed.event, parsed.dimensions);
    res.status(201).json({ ok: true, date: getStatsDateKey() });
  });

  // Staff/Admin-only aggregated daily analytics reader
  app.get('/api/stats/daily', async (req: Request, res: Response) => {
    const staffUser = await requireStaffOrAdmin(req, res);
    if (!staffUser) return;

    const requestedDate =
      typeof req.query?.date === 'string' ? req.query.date.trim() : '';
    if (requestedDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        res.status(400).json({ error: 'Invalid date format. Use yyyy-mm-dd.' });
        return;
      }
      res.json({ stat: dailyStatsStore.getDate(requestedDate) });
      return;
    }

    res.json({ stats: dailyStatsStore.listDates(30) });
  });

  // Expose only whether Bolna outbound call env vars are configured (never expose keys)
  app.get('/api/request-call/status', (_req: Request, res: Response) => {
    const { apiKey, agentId } = getBolnaConfig();
    res.json({ enabled: Boolean(apiKey && agentId) });
  });

  // Trigger an outbound voice call from Kavya via Bolna POST /call
  app.post('/api/request-call', async (req: Request, res: Response) => {
    const { apiKey, agentId, fromNumber } = getBolnaConfig();
    if (!apiKey || !agentId) {
      if ((req.body as { consent?: unknown })?.consent === true) {
        recordDailyStat('voice_callback_requested');
        recordDailyStat('voice_callback_result', { result: 'not_configured' });
      }
      res.status(503).json({
        error: 'Voice callback is not available right now',
        code: 'NOT_CONFIGURED',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const consent = body?.consent === true;
    const rawVisitorId =
      typeof body?.visitorId === 'string' ? body.visitorId.trim().slice(0, 64) : '';

    if (!rawName || rawName.length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }

    const normalizedPhone = rawPhone.replace(/[\s-]/g, '');
    const indianMobileMatch = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(normalizedPhone);
    if (!indianMobileMatch) {
      res.status(400).json({
        error: 'Please enter a valid 10-digit Indian mobile number (starting with 6–9).',
      });
      return;
    }

    if (!consent) {
      res.status(400).json({
        error: "Please agree to receive a call from KRMU's AI assistant.",
      });
      return;
    }

    const digits10 = indianMobileMatch[1];
    const e164Phone = `+91${digits10}`;
    const safeName = rawName.slice(0, 100);

    recordDailyStat('voice_callback_requested');

    // Rate limit 1: 1 request per 30 seconds per visitor
    const now = Date.now();
    const clientIp = getClientIp(req);
    const visitorKey = rawVisitorId ? `${clientIp}:${rawVisitorId}` : clientIp;

    const lastVisitorAt = visitorLastCallAt.get(visitorKey);
    if (lastVisitorAt && now - lastVisitorAt < CALL_VISITOR_COOLDOWN_MS) {
      const waitSec = Math.max(
        1,
        Math.ceil((CALL_VISITOR_COOLDOWN_MS - (now - lastVisitorAt)) / 1000),
      );
      recordDailyStat('voice_callback_result', { result: 'visitor_rate_limit' });
      res.status(429).json({
        error: `Please wait ${waitSec} seconds before requesting another call.`,
        code: 'VISITOR_RATE_LIMIT',
        retryAfterSeconds: waitSec,
      });
      return;
    }

    // Rate limit 2: 3 requests per phone number per hour
    const existingPhoneHits = (phoneCallTimestamps.get(digits10) ?? []).filter(
      (ts) => now - ts < CALL_PHONE_WINDOW_MS,
    );
    if (existingPhoneHits.length >= CALL_PHONE_MAX_PER_HOUR) {
      const oldestHit = existingPhoneHits[0];
      const waitMin = Math.max(
        1,
        Math.ceil((CALL_PHONE_WINDOW_MS - (now - oldestHit)) / 60_000),
      );
      recordDailyStat('voice_callback_result', { result: 'phone_rate_limit' });
      res.status(429).json({
        error: `This number has reached the limit of 3 call requests per hour. Please try again in about ${waitMin} minute(s).`,
        code: 'PHONE_RATE_LIMIT',
      });
      return;
    }

    // Prune stale visitor entries periodically
    if (visitorLastCallAt.size > 500) {
      for (const [key, ts] of visitorLastCallAt.entries()) {
        if (now - ts > CALL_VISITOR_COOLDOWN_MS * 4) {
          visitorLastCallAt.delete(key);
        }
      }
    }

    // Reserve rate-limit slots before dispatching external request
    visitorLastCallAt.set(visitorKey, now);
    phoneCallTimestamps.set(digits10, [...existingPhoneHits, now]);

    const bolnaPayload: {
      agent_id: string;
      recipient_phone_number: string;
      from_phone_number?: string;
    } = {
      agent_id: agentId,
      recipient_phone_number: e164Phone,
    };
    if (fromNumber) {
      bolnaPayload.from_phone_number = fromNumber;
    }

    const bolnaAbort = new AbortController();
    const bolnaTimeout = setTimeout(() => bolnaAbort.abort(), 15_000);

    try {
      const bolnaResponse = await fetch('https://api.bolna.ai/call', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bolnaPayload),
        signal: bolnaAbort.signal,
      });

      const rawText = await bolnaResponse.text();
      let parsedBody: Record<string, unknown> | null = null;
      try {
        parsedBody = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
      } catch {
        parsedBody = null;
      }

      if (!bolnaResponse.ok) {
        console.error(
          `[KRMU Helpdesk] Bolna /call failed status=${bolnaResponse.status}`,
        );
        recordDailyStat('voice_callback_result', {
          result: `bolna_error_${bolnaResponse.status}`,
        });
        const friendlyMsg =
          bolnaResponse.status === 400 || bolnaResponse.status === 422
            ? 'Could not place the call with this number. Please check your 10-digit Indian mobile number.'
            : bolnaResponse.status === 401 || bolnaResponse.status === 403
              ? 'Voice assistant service could not be authorized. Please contact the admissions office.'
              : bolnaResponse.status === 404
                ? 'Voice assistant agent is currently unavailable. Please contact the admissions office.'
                : bolnaResponse.status === 429
                  ? 'Voice assistant lines are currently busy. Please try again in a minute.'
                  : 'Could not place the call right now. Please try again shortly.';

        res.status(bolnaResponse.status >= 500 ? 502 : bolnaResponse.status).json({
          error: friendlyMsg,
          code: 'BOLNA_ERROR',
        });
        return;
      }

      const executionId =
        typeof parsedBody?.execution_id === 'string' ? parsedBody.execution_id : null;
      const callStatus =
        typeof parsedBody?.status === 'string' ? parsedBody.status : 'queued';

      console.log(
        `[KRMU Helpdesk] Bolna call queued status=${callStatus} execution_id=${executionId ?? 'none'} to=+91${digits10.slice(0, 2)}******${digits10.slice(-2)}`,
      );
      recordDailyStat('voice_callback_result', { result: callStatus });

      res.json({
        ok: true,
        status: callStatus,
        execution_id: executionId,
        phone: e164Phone,
      });
    } catch (err) {
      const isTimeout = (err as Error)?.name === 'AbortError';
      console.error('[KRMU Helpdesk] Bolna /call network error:', err);
      recordDailyStat('voice_callback_result', {
        result: isTimeout ? 'timeout' : 'network_error',
      });
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'The call request timed out. Please try again.'
          : 'Unable to reach the voice calling service right now. Please try again.',
        code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      });
    } finally {
      clearTimeout(bolnaTimeout);
    }
  });

  // Return count of /api/bolna-session calls in the last minute
  app.get('/api/bolna-session/stats', (_req: Request, res: Response) => {
    res.json({ callsLastMinute: getSessionCallsLastMinute() });
  });

  // Return campus Google Maps Embed URL when provisioned API key is present in env
  app.get('/api/campus-map-config', (_req: Request, res: Response) => {
    const mapsKey =
      cleanEnvSecret(process.env.VITE_GOOGLE_MAPS_API_KEY) ||
      cleanEnvSecret(process.env.GOOGLE_MAPS_API_KEY);
    if (!mapsKey) {
      res.json({ embedUrl: null });
      return;
    }
    const { lat, lng } = CAMPUS_OVERVIEW.coordinates;
    const params = new URLSearchParams({
      key: mapsKey,
      q: CAMPUS_OVERVIEW.address,
      center: `${lat},${lng}`,
      zoom: '15',
      solution_id: 'gmp_mcp_codeassist_v1_aistudio',
    });
    res.json({
      embedUrl: `https://www.google.com/maps/embed/v1/place?${params.toString()}`,
    });
  });

  // Mint an ephemeral Bolna Web Call session (never expose API key or agent ID)
  app.post('/api/bolna-session', async (req: Request, res: Response) => {
    const now = Date.now();
    const callsInLastMinute = recordSessionCallLastMinute(now);
    res.setHeader('X-Session-Calls-Last-Minute', String(callsInLastMinute));

    const { apiKey, agentId } = getBolnaConfig();
    if (!apiKey || !agentId) {
      console.warn(
        `[KRMU Helpdesk] /api/bolna-session HTTP 503 calls_last_1m=${callsInLastMinute} body={"error":"Talk to Kavya is currently unavailable."}`,
      );
      res.status(503).json({
        error: 'Talk to Kavya is currently unavailable.',
      });
      return;
    }

    const clientIp = getClientIp(req);

    // Prune stale entries occasionally
    if (visitorSessionTimestamps.size > 500) {
      for (const [ip, hits] of visitorSessionTimestamps.entries()) {
        const fresh = hits.filter((ts) => now - ts < SESSION_WINDOW_MS);
        if (fresh.length === 0) visitorSessionTimestamps.delete(ip);
        else visitorSessionTimestamps.set(ip, fresh);
      }
    }

    const recentHits = (visitorSessionTimestamps.get(clientIp) ?? []).filter(
      (ts) => now - ts < SESSION_WINDOW_MS,
    );
    if (recentHits.length >= SESSION_MAX_PER_WINDOW) {
      const limitBody = {
        error: 'Too many voice session requests. Please try again in a few minutes.',
        scope: 'local_visitor_limit',
      };
      console.warn(
        `[KRMU Helpdesk] /api/bolna-session local rate-limit HTTP 429 scope=${limitBody.scope} calls_last_1m=${callsInLastMinute} body=${JSON.stringify(limitBody)}`,
      );
      res.status(429).json(limitBody);
      return;
    }
    visitorSessionTimestamps.set(clientIp, [...recentHits, now]);

    const body = (req.body ?? {}) as { user_data?: unknown };
    const bolnaAbort = new AbortController();
    const bolnaTimeout = setTimeout(() => bolnaAbort.abort(), 15_000);

    try {
      const bolnaResponse = await fetch('https://api.bolna.ai/web-call/session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          agent_id: agentId,
          user_data: body.user_data,
        }),
        signal: bolnaAbort.signal,
      });

      const rawText = await bolnaResponse.text();
      let parsedBody: unknown = null;
      try {
        parsedBody = rawText ? JSON.parse(rawText) : {};
      } catch {
        parsedBody = null;
      }

      const scopeField =
        parsedBody &&
        typeof parsedBody === 'object' &&
        parsedBody !== null &&
        'scope' in parsedBody
          ? (parsedBody as { scope?: unknown }).scope
          : undefined;

      // Never log API keys, auth headers, or live SIP/TURN passwords
      const bodyForLog = bolnaResponse.ok
        ? rawText
            .replace(/"sip_password"\s*:\s*"[^"]*"/g, '"sip_password":"[REDACTED]"')
            .replace(/"credential"\s*:\s*"[^"]*"/g, '"credential":"[REDACTED]"')
        : rawText.slice(0, 1500);

      console.log(
        `[KRMU Helpdesk] Bolna /web-call/session HTTP ${bolnaResponse.status}${scopeField !== undefined ? ` scope=${String(scopeField)}` : ''} calls_last_1m=${callsInLastMinute} body=${bodyForLog}`,
      );

      if (parsedBody !== null) {
        res.status(bolnaResponse.status).json(parsedBody);
      } else {
        res.status(bolnaResponse.status).send(rawText);
      }
    } catch (err) {
      const isTimeout = (err as Error)?.name === 'AbortError';
      console.error(
        `[KRMU Helpdesk] Bolna /web-call/session network error calls_last_1m=${callsInLastMinute}:`,
        err instanceof Error ? err.message : String(err),
      );
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? 'Voice session setup timed out. Please try again.'
          : 'Unable to reach voice session service right now.',
      });
    } finally {
      clearTimeout(bolnaTimeout);
    }
  });

  // Mount Vite middleware in development or serve production dist
  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: false, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KRMU Helpdesk server running at http://localhost:${PORT}`);
  });
}

startServer();
