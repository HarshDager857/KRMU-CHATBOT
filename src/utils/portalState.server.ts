import crypto from 'crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import os from 'os';
import path from 'path';
import { getApp, getApps, initializeApp, applicationDefault } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { buildEnrolledStudentRecord } from '../data/demoStudents.ts';
import type {
  EnrollmentStatusSummary,
  PlatformRole,
  UserAccountRecord,
} from '../types/platform.ts';
import type {
  EnrollmentRecordDoc,
  StudentLinkDoc,
  StudentRecordDoc,
} from '../types/student.ts';
import { PROGRAMME_CATALOG, type ProgrammeCatalogItem } from './programmeCatalog.ts';

export const PORTAL_CODE_EXPIRY_MS = 24 * 60 * 60 * 1000;
export const PORTAL_RESEND_COOLDOWN_MS = 60 * 1000;
export const PORTAL_RESEND_WINDOW_MS = 60 * 60 * 1000;
export const PORTAL_MAX_RESENDS_PER_HOUR = 3;
export const PORTAL_MAX_ATTEMPTS = 5;
export const PORTAL_LOCKOUT_MS = 10 * 60 * 1000;

const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'harshdager857@gmail.com',
  'harshdagar857@gmail.com',
  'deadgamer4311@gmail.com',
]);

export class PortalHttpError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface VerifiedPortalUser {
  uid: string;
  email: string;
  displayName: string;
  idToken: string;
}

interface StoredUserUnlockState {
  portalUnlocked: boolean;
  enrolledRollNumber: string | null;
  portalUnlockedAtIso: string | null;
  role?: PlatformRole;
}

interface PersistedPortalState {
  enrollments: Record<string, EnrollmentRecordDoc>;
  links: Record<string, StudentLinkDoc>;
  records: Record<string, StudentRecordDoc>;
  users: Record<string, StoredUserUnlockState>;
}

function getDefaultState(): PersistedPortalState {
  return {
    enrollments: {},
    links: {},
    records: {},
    users: {},
  };
}

function resolveFirebaseCfg(): {
  projectId: string;
  apiKey: string;
  databaseId: string;
} | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!existsSync(cfgPath)) return null;
    const raw = JSON.parse(readFileSync(cfgPath, 'utf8')) as {
      projectId?: string;
      apiKey?: string;
      firestoreDatabaseId?: string;
    };
    if (!raw.projectId) return null;
    return {
      projectId: raw.projectId,
      apiKey: raw.apiKey || '',
      databaseId: raw.firestoreDatabaseId?.trim() || '(default)',
    };
  } catch {
    return null;
  }
}

export function maskEmailAddress(email: string): string {
  const clean = email.trim();
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0 || atIndex === clean.length - 1) {
    return 'your Google email';
  }
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  return `${local[0]}***@${domain}`;
}

export function isPrivilegedPortalRole(role?: PlatformRole | null): boolean {
  return role === 'admin' || role === 'staff' || role === 'moderator';
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function generateServerNumericRollNumber(): string {
  const sixDigits = crypto.randomInt(100000, 999999);
  return `2026${sixDigits}`;
}

function generateSaltHex(): string {
  return crypto.randomBytes(16).toString('hex');
}

function hashRollNumberWithSalt(uid: string, salt: string, rollNumber: string): string {
  return crypto
    .createHash('sha256')
    .update(`${uid}:${salt}:${rollNumber}`)
    .digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function findProgrammeById(courseId: string): ProgrammeCatalogItem | null {
  const clean = courseId.trim().toLowerCase();
  return PROGRAMME_CATALOG.find((p) => p.id.toLowerCase() === clean) ?? null;
}

function findProgrammeByNameOrId(courseIdOrName: string): ProgrammeCatalogItem | null {
  const clean = courseIdOrName.trim().toLowerCase();
  return (
    PROGRAMME_CATALOG.find(
      (p) => p.id.toLowerCase() === clean || p.name.toLowerCase() === clean,
    ) ?? null
  );
}

async function sendRollNumberEmailViaGmailApi(params: {
  accessToken: string;
  toEmail: string;
  studentName: string;
  programmeName: string;
  annualFeeInr: number;
  receiptRef: string;
  numericRollNumber: string;
  isResend?: boolean;
}): Promise<{ messageId: string }> {
  const cleanToken = params.accessToken.trim();
  if (!cleanToken) {
    throw new PortalHttpError(
      401,
      'GMAIL_PERMISSION_REQUIRED',
      'Gmail sending permission is required so we can email your roll number to your Google inbox.',
    );
  }

  const toEmail = sanitizeHeaderValue(params.toEmail);
  if (!toEmail || !toEmail.includes('@')) {
    throw new PortalHttpError(
      400,
      'INVALID_VERIFIED_EMAIL',
      'Your signed-in Google account does not have a verified email address.',
    );
  }

  const formattedFee = `Rs. ${Math.max(0, Math.round(params.annualFeeInr || 0)).toLocaleString('en-IN')}`;
  const cleanName = sanitizeHeaderValue(params.studentName || 'Student');
  const cleanProgramme = sanitizeHeaderValue(params.programmeName);
  const cleanRoll = sanitizeHeaderValue(params.numericRollNumber);
  const cleanRef = sanitizeHeaderValue(params.receiptRef);

  const subject = `${params.isResend ? '[Resent] ' : ''}KRMU Roll Number & Portal Unlock Code: ${cleanRoll}`;

  const bodyLines = [
    `Hello ${cleanName},`,
    '',
    params.isResend
      ? 'Here is your freshly generated KRMU numeric roll number & portal unlock code (valid for 24 hours):'
      : 'Your course selection and demo fee confirmation at K.R. Mangalam University (KRMU Campus Platform) are complete.',
    '',
    '====================================================',
    `NUMERIC ROLL NUMBER / UNLOCK CODE: ${cleanRoll}`,
    '====================================================',
    '',
    'Demo Fee Summary (Demo fee. No real payment.):',
    `- Selected Programme: ${cleanProgramme}`,
    `- Reference Annual Fee: ${formattedFee}`,
    `- Demo Reference ID: ${cleanRef}`,
    `- Verified Account Email: ${toEmail}`,
    '',
    'How to unlock Student Dashboard & Campus Community:',
    '1. Return to the KRMU Campus Platform Hub.',
    '2. Click Student Dashboard or Campus Community.',
    `3. Enter your roll number (${cleanRoll}) in the unlock popup.`,
    '',
    'This code expires in 24 hours. Please confirm official admission details with the KRMU admissions office.',
    '',
    'Warm regards,',
    'Kavya · KRMU Campus Platform Helpdesk',
  ];

  const mimeMessage = [
    `From: ${toEmail}`,
    `To: ${toEmail}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    bodyLines.join('\r\n'),
  ].join('\r\n');

  const raw = Buffer.from(mimeMessage, 'utf8').toString('base64url');
  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    if (response.status === 401 || response.status === 403) {
      throw new PortalHttpError(
        401,
        'GMAIL_PERMISSION_REQUIRED',
        'Please grant Gmail sending permission when prompted by Google so we can email your roll number.',
      );
    }
    throw new PortalHttpError(
      502,
      'EMAIL_DELIVERY_FAILED',
      `Gmail API returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 160)}` : ''}`,
    );
  }

  const json = (await response.json().catch(() => ({}))) as { id?: string };
  return { messageId: json.id || 'sent' };
}

class PortalStateService {
  private readonly filePath: string;
  private state: PersistedPortalState = getDefaultState();
  private loaded = false;
  private adminFirestore: Firestore | null | undefined = undefined;
  private firestorePermissionWarned = false;

  constructor(
    filePath: string = path.join(os.tmpdir(), 'krmu-portal-state', 'portal_state.json'),
  ) {
    this.filePath = filePath;
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (!existsSync(this.filePath)) return;
      const raw = readFileSync(this.filePath, 'utf8');
      if (!raw.trim()) return;
      const parsed = JSON.parse(raw) as Partial<PersistedPortalState>;
      this.state = {
        enrollments: parsed.enrollments && typeof parsed.enrollments === 'object' ? parsed.enrollments : {},
        links: parsed.links && typeof parsed.links === 'object' ? parsed.links : {},
        records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      };
    } catch (err) {
      console.warn('[PortalState] Failed to load cached state:', (err as Error)?.message || err);
    }
  }

  private persistToDisk(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      const tempPath = `${this.filePath}.${process.pid}.tmp`;
      writeFileSync(tempPath, JSON.stringify(this.state, null, 2), 'utf8');
      renameSync(tempPath, this.filePath);
    } catch (err) {
      console.warn('[PortalState] Failed to write state file:', (err as Error)?.message || err);
    }
  }

  private getAdminFirestore(): Firestore | null {
    if (this.adminFirestore !== undefined) return this.adminFirestore;
    try {
      const cfg = resolveFirebaseCfg();
      if (!cfg?.projectId) {
        this.adminFirestore = null;
        return null;
      }
      const app =
        getApps().length > 0
          ? getApp()
          : initializeApp({
              credential: applicationDefault(),
              projectId: cfg.projectId,
            });
      this.adminFirestore =
        cfg.databaseId && cfg.databaseId !== '(default)'
          ? getFirestore(app, cfg.databaseId)
          : getFirestore(app);
      return this.adminFirestore;
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn(
          '[PortalState] Admin Firestore unavailable, using server state store:',
          (err as Error)?.message || err,
        );
      }
      this.adminFirestore = null;
      return null;
    }
  }

  private async tryAdminDocGet<T>(collectionName: string, docId: string): Promise<T | null> {
    const db = this.getAdminFirestore();
    if (!db) return null;
    try {
      const snap = await db.collection(collectionName).doc(docId).get();
      return snap.exists ? (snap.data() as T) : null;
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn(
          `[PortalState] Admin Firestore read (${collectionName}/${docId}) skipped:`,
          (err as Error)?.message || err,
        );
      }
      return null;
    }
  }

  private async tryAdminDocSet(
    collectionName: string,
    docId: string,
    data: Record<string, unknown>,
    merge = true,
  ): Promise<void> {
    const db = this.getAdminFirestore();
    if (!db) return;
    try {
      await db.collection(collectionName).doc(docId).set(data, { merge });
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn(
          `[PortalState] Admin Firestore write (${collectionName}/${docId}) skipped:`,
          (err as Error)?.message || err,
        );
      }
    }
  }

  private async tryAdminDocDelete(collectionName: string, docId: string): Promise<void> {
    const db = this.getAdminFirestore();
    if (!db) return;
    try {
      await db.collection(collectionName).doc(docId).delete();
    } catch (err) {
      if (!this.firestorePermissionWarned) {
        this.firestorePermissionWarned = true;
        console.warn(
          `[PortalState] Admin Firestore delete (${collectionName}/${docId}) skipped:`,
          (err as Error)?.message || err,
        );
      }
    }
  }

  private async fetchFirestoreUserRest(
    uid: string,
    idToken: string,
  ): Promise<Partial<UserAccountRecord> | null> {
    const cfg = resolveFirebaseCfg();
    if (!cfg || !idToken) return null;
    try {
      const resp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.databaseId}/documents/users/${encodeURIComponent(uid)}?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {
        fields?: {
          role?: { stringValue?: string };
          portalUnlocked?: { booleanValue?: boolean };
          enrolledRollNumber?: { stringValue?: string };
          portalUnlockedAtIso?: { stringValue?: string };
        };
      };
      const f = json.fields;
      if (!f) return null;
      const rawRole = f.role?.stringValue as PlatformRole | undefined;
      return {
        role: rawRole,
        portalUnlocked: Boolean(f.portalUnlocked?.booleanValue),
        enrolledRollNumber: f.enrolledRollNumber?.stringValue ?? null,
        portalUnlockedAtIso: f.portalUnlockedAtIso?.stringValue ?? null,
      };
    } catch {
      return null;
    }
  }

  private async fetchFirestoreStudentLinkRest(
    uid: string,
    idToken: string,
  ): Promise<StudentLinkDoc | null> {
    const cfg = resolveFirebaseCfg();
    if (!cfg || !idToken) return null;
    try {
      const resp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.databaseId}/documents/student_links/${encodeURIComponent(uid)}?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {
        fields?: {
          userId?: { stringValue?: string };
          rollNumber?: { stringValue?: string };
          isDemo?: { booleanValue?: boolean };
          verifiedAtIso?: { stringValue?: string };
        };
      };
      const f = json.fields;
      if (!f?.rollNumber?.stringValue) return null;
      return {
        userId: f.userId?.stringValue || uid,
        rollNumber: f.rollNumber.stringValue,
        isDemo: Boolean(f.isDemo?.booleanValue),
        verifiedAtIso: f.verifiedAtIso?.stringValue || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  private async fetchFirestoreEnrollmentRest(
    uid: string,
    idToken: string,
  ): Promise<EnrollmentRecordDoc | null> {
    const cfg = resolveFirebaseCfg();
    if (!cfg || !idToken) return null;
    try {
      const resp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.databaseId}/documents/enrollments/${encodeURIComponent(uid)}?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        },
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {
        fields?: Record<
          string,
          {
            stringValue?: string;
            integerValue?: string;
            booleanValue?: boolean;
            arrayValue?: { values?: Array<{ stringValue?: string }> };
          }
        >;
      };
      const f = json.fields;
      if (!f?.rollNumberHash?.stringValue) return null;
      return {
        userId: f.userId?.stringValue || uid,
        email: f.email?.stringValue || '',
        displayName: f.displayName?.stringValue || '',
        selectedCourseId: f.selectedCourseId?.stringValue || '',
        selectedProgrammeName: f.selectedProgrammeName?.stringValue || '',
        annualFeeInr: Number.parseInt(f.annualFeeInr?.integerValue || '0', 10) || 0,
        paymentMode: f.paymentMode?.stringValue || 'Demo fee (No real payment)',
        paymentRef: f.paymentRef?.stringValue || '',
        rollNumberHash: f.rollNumberHash.stringValue,
        codeSalt: f.codeSalt?.stringValue || '',
        feeStatus: 'simulated_paid',
        issuedAtIso: f.issuedAtIso?.stringValue || '',
        expiresAtIso: f.expiresAtIso?.stringValue || '',
        lastSentAtIso: f.lastSentAtIso?.stringValue || '',
        attemptsUsed: Number.parseInt(f.attemptsUsed?.integerValue || '0', 10) || 0,
        lockedUntilIso: f.lockedUntilIso?.stringValue || '',
        resendTimestampsIso: (f.resendTimestampsIso?.arrayValue?.values ?? [])
          .map((v) => v.stringValue || '')
          .filter(Boolean),
        verified: Boolean(f.verified?.booleanValue),
      };
    } catch {
      return null;
    }
  }

  private async resolveRoleAndState(user: VerifiedPortalUser): Promise<{
    role: PlatformRole;
    enrollment: EnrollmentRecordDoc | null;
    link: StudentLinkDoc | null;
    portalUnlocked: boolean;
    enrolledRollNumber: string | null;
  }> {
    this.ensureLoaded();
    const emailLower = user.email.trim().toLowerCase();

    const [restUser, restLink, restEnrollment, adminUser, adminEnrollment, adminLink] =
      await Promise.all([
        this.fetchFirestoreUserRest(user.uid, user.idToken),
        this.fetchFirestoreStudentLinkRest(user.uid, user.idToken),
        this.fetchFirestoreEnrollmentRest(user.uid, user.idToken),
        this.tryAdminDocGet<UserAccountRecord>('users', user.uid),
        this.tryAdminDocGet<EnrollmentRecordDoc>('enrollments', user.uid),
        this.tryAdminDocGet<StudentLinkDoc>('student_links', user.uid),
      ]);

    const localUser = this.state.users[user.uid];
    const localEnrollment = this.state.enrollments[user.uid] ?? null;
    const localLink = this.state.links[user.uid] ?? null;

    let role: PlatformRole = 'applicant';
    if (BOOTSTRAPPED_ADMIN_EMAILS.has(emailLower)) {
      role = 'admin';
    } else if (adminUser?.role) {
      role = adminUser.role;
    } else if (restUser?.role) {
      role = restUser.role;
    } else if (localUser?.role) {
      role = localUser.role;
    }

    const enrollment = localEnrollment ?? adminEnrollment ?? restEnrollment ?? null;
    const link = localLink ?? adminLink ?? restLink ?? null;

    const enrolledRollNumber =
      localUser?.enrolledRollNumber ??
      link?.rollNumber ??
      adminUser?.enrolledRollNumber ??
      restUser?.enrolledRollNumber ??
      null;

    const portalUnlocked = Boolean(
      (localUser?.portalUnlocked ??
        adminUser?.portalUnlocked ??
        restUser?.portalUnlocked ??
        Boolean(link?.rollNumber)) &&
        enrolledRollNumber,
    );

    // Sync local store cache cleanly if hydrated from Firestore
    if (enrollment && !this.state.enrollments[user.uid]) {
      this.state.enrollments[user.uid] = enrollment;
    }
    if (link && !this.state.links[user.uid]) {
      this.state.links[user.uid] = link;
    }
    if (portalUnlocked && enrolledRollNumber && !this.state.users[user.uid]?.portalUnlocked) {
      this.state.users[user.uid] = {
        portalUnlocked: true,
        enrolledRollNumber,
        portalUnlockedAtIso:
          adminUser?.portalUnlockedAtIso ??
          restUser?.portalUnlockedAtIso ??
          link?.verifiedAtIso ??
          new Date().toISOString(),
        role,
      };
      this.persistToDisk();
    }

    return {
      role,
      enrollment,
      link,
      portalUnlocked,
      enrolledRollNumber,
    };
  }

  private buildStatusSummary(
    email: string,
    enrollment: EnrollmentRecordDoc | null,
    portalUnlocked: boolean,
    enrolledRollNumber: string | null,
    nowMs: number = Date.now(),
  ): EnrollmentStatusSummary {
    const maskedEmail = maskEmailAddress(email);
    const codeIssued = Boolean(enrollment && enrollment.rollNumberHash);

    const lastSentMs = enrollment?.lastSentAtIso ? Date.parse(enrollment.lastSentAtIso) : 0;
    const cooldownRemainingSeconds =
      lastSentMs > 0
        ? Math.max(0, Math.ceil((lastSentMs + PORTAL_RESEND_COOLDOWN_MS - nowMs) / 1000))
        : 0;

    const freshResends = (enrollment?.resendTimestampsIso ?? []).filter((iso) => {
      const ts = Date.parse(iso);
      return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
    });
    const resendsRemainingThisHour = Math.max(
      0,
      PORTAL_MAX_RESENDS_PER_HOUR - freshResends.length,
    );

    const lockedUntilMs = enrollment?.lockedUntilIso ? Date.parse(enrollment.lockedUntilIso) : 0;
    const isLockedOut = Number.isFinite(lockedUntilMs) && lockedUntilMs > nowMs;
    const lockoutRemainingSeconds = isLockedOut
      ? Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000))
      : 0;

    const attemptsUsed = isLockedOut
      ? PORTAL_MAX_ATTEMPTS
      : lockedUntilMs > 0 && lockedUntilMs <= nowMs
        ? 0
        : Math.max(0, enrollment?.attemptsUsed ?? 0);
    const attemptsRemaining = Math.max(0, PORTAL_MAX_ATTEMPTS - attemptsUsed);

    const expiresMs = enrollment?.expiresAtIso ? Date.parse(enrollment.expiresAtIso) : 0;
    const isExpired = Boolean(codeIssued && Number.isFinite(expiresMs) && expiresMs > 0 && expiresMs <= nowMs);

    return {
      portalUnlocked,
      codeIssued,
      maskedEmail,
      selectedCourseId: enrollment?.selectedCourseId || null,
      selectedProgrammeName: enrollment?.selectedProgrammeName || null,
      annualFeeInr: enrollment?.annualFeeInr || 0,
      isExpired,
      expiresAtIso: enrollment?.expiresAtIso || null,
      cooldownRemainingSeconds,
      resendsRemainingThisHour,
      attemptsRemaining,
      isLockedOut,
      lockedUntilIso: isLockedOut && enrollment?.lockedUntilIso ? enrollment.lockedUntilIso : null,
      lockoutRemainingSeconds,
      enrolledRollNumber: portalUnlocked ? enrolledRollNumber : null,
    };
  }

  async getStatus(user: VerifiedPortalUser): Promise<{
    status: EnrollmentStatusSummary;
    isPrivilegedBypass: boolean;
    role: PlatformRole;
    link: StudentLinkDoc | null;
    record: StudentRecordDoc | null;
  }> {
    const resolved = await this.resolveRoleAndState(user);
    const isPrivilegedBypass = isPrivilegedPortalRole(resolved.role);
    const status = this.buildStatusSummary(
      user.email,
      resolved.enrollment,
      resolved.portalUnlocked,
      resolved.enrolledRollNumber,
    );

    let record: StudentRecordDoc | null = null;
    if (resolved.portalUnlocked && resolved.enrolledRollNumber && !isPrivilegedBypass) {
      record = await this.getRecordByRoll(resolved.enrolledRollNumber, resolved.enrollment, user);
    }

    return {
      status,
      isPrivilegedBypass,
      role: resolved.role,
      link: isPrivilegedBypass ? null : resolved.link,
      record,
    };
  }

  private async getRecordByRoll(
    rollNumber: string,
    enrollment: EnrollmentRecordDoc | null,
    user: VerifiedPortalUser,
  ): Promise<StudentRecordDoc | null> {
    this.ensureLoaded();
    const cached = this.state.records[rollNumber];
    if (cached) return cached;

    const fromAdmin = await this.tryAdminDocGet<StudentRecordDoc>('student_records', rollNumber);
    if (fromAdmin) {
      this.state.records[rollNumber] = fromAdmin;
      this.persistToDisk();
      return fromAdmin;
    }

    if (enrollment) {
      const built = buildEnrolledStudentRecord({
        rollNumber,
        name: user.displayName || enrollment.displayName || user.email || 'KRMU Student',
        programme: enrollment.selectedProgrammeName,
        annualFeeInr: enrollment.annualFeeInr,
        paymentMode: enrollment.paymentMode || 'Demo fee (No real payment)',
        paymentRef: enrollment.paymentRef || `DEMO-${rollNumber.slice(-6)}`,
        issuedAtIso: enrollment.issuedAtIso || new Date().toISOString(),
      }) as StudentRecordDoc;
      this.state.records[rollNumber] = built;
      this.persistToDisk();
      return built;
    }

    return null;
  }

  async enroll(params: {
    user: VerifiedPortalUser;
    selectedCourseId: string;
    gmailAccessToken: string;
  }): Promise<{
    ok: true;
    emailSent: true;
    deliveryMethod: 'gmail_oauth';
    maskedEmail: string;
    programmeName: string;
    issuedAtIso: string;
    status: EnrollmentStatusSummary;
  }> {
    const course = findProgrammeById(params.selectedCourseId);
    if (!course) {
      throw new PortalHttpError(
        400,
        'INVALID_COURSE',
        'Please select a valid KRMU programme before confirming enrollment.',
      );
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + PORTAL_CODE_EXPIRY_MS).toISOString();

    const rollNumber = generateServerNumericRollNumber();
    const codeSalt = generateSaltHex();
    const rollNumberHash = hashRollNumberWithSalt(params.user.uid, codeSalt, rollNumber);
    const paymentRef = `DEMO-${Date.now().toString(36).slice(-6).toUpperCase()}`;

    // Send email FIRST strictly to verified ID token email; fail cleanly without committing if Gmail permission missing
    await sendRollNumberEmailViaGmailApi({
      accessToken: params.gmailAccessToken,
      toEmail: params.user.email,
      studentName: params.user.displayName,
      programmeName: course.name,
      annualFeeInr: course.feePerYear,
      receiptRef: paymentRef,
      numericRollNumber: rollNumber,
      isResend: false,
    });

    const resolved = await this.resolveRoleAndState(params.user);
    const prevResends = (resolved.enrollment?.resendTimestampsIso ?? []).filter((iso) => {
      const ts = Date.parse(iso);
      return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
    });

    const enrollmentDoc: EnrollmentRecordDoc = {
      userId: params.user.uid,
      email: params.user.email.slice(0, 254),
      displayName: (params.user.displayName || params.user.email || 'KRMU Student').slice(0, 120),
      selectedCourseId: course.id.slice(0, 120),
      selectedProgrammeName: course.name.slice(0, 160),
      annualFeeInr: Math.max(0, Math.round(course.feePerYear || 0)),
      paymentMode: 'Demo fee (No real payment)',
      paymentRef,
      rollNumberHash,
      codeSalt,
      feeStatus: 'simulated_paid',
      issuedAtIso: nowIso,
      expiresAtIso,
      lastSentAtIso: nowIso,
      attemptsUsed: 0,
      lockedUntilIso: '',
      resendTimestampsIso: prevResends,
      verified: false,
    };

    this.ensureLoaded();
    this.state.enrollments[params.user.uid] = enrollmentDoc;
    // Reset any unverified or previous portal link if re-enrolling with a new code
    delete this.state.links[params.user.uid];
    this.state.users[params.user.uid] = {
      portalUnlocked: false,
      enrolledRollNumber: null,
      portalUnlockedAtIso: null,
      role: resolved.role,
    };
    this.persistToDisk();

    await Promise.all([
      this.tryAdminDocSet('enrollments', params.user.uid, {
        ...enrollmentDoc,
        createdAt: resolved.enrollment ? undefined : FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('users', params.user.uid, {
        portalUnlocked: false,
        enrolledRollNumber: null,
        portalUnlockedAtIso: null,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocDelete('student_links', params.user.uid),
    ]);

    const status = this.buildStatusSummary(
      params.user.email,
      enrollmentDoc,
      false,
      null,
      nowMs,
    );

    return {
      ok: true,
      emailSent: true,
      deliveryMethod: 'gmail_oauth',
      maskedEmail: status.maskedEmail,
      programmeName: course.name,
      issuedAtIso: nowIso,
      status,
    };
  }

  async resendCode(params: {
    user: VerifiedPortalUser;
    gmailAccessToken: string;
  }): Promise<{
    ok: true;
    emailSent: true;
    deliveryMethod: 'gmail_oauth';
    maskedEmail: string;
    status: EnrollmentStatusSummary;
  }> {
    const resolved = await this.resolveRoleAndState(params.user);
    const existing = resolved.enrollment;
    if (!existing || !existing.rollNumberHash) {
      throw new PortalHttpError(
        400,
        'NO_ENROLLMENT',
        'Please choose your course first so we can generate and email your roll number.',
      );
    }

    if (resolved.portalUnlocked) {
      throw new PortalHttpError(
        400,
        'ALREADY_UNLOCKED',
        'Your portal is already unlocked.',
      );
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Enforce 60-second cooldown
    const lastSentMs = existing.lastSentAtIso ? Date.parse(existing.lastSentAtIso) : 0;
    const cooldownLeft =
      lastSentMs > 0
        ? Math.ceil((lastSentMs + PORTAL_RESEND_COOLDOWN_MS - nowMs) / 1000)
        : 0;
    if (cooldownLeft > 0) {
      throw new PortalHttpError(
        429,
        'RESEND_COOLDOWN',
        `Please wait ${cooldownLeft}s before requesting another code.`,
        { cooldownRemainingSeconds: cooldownLeft },
      );
    }

    // Enforce max 3 resends per hour
    const recentResends = (existing.resendTimestampsIso ?? []).filter((iso) => {
      const ts = Date.parse(iso);
      return Number.isFinite(ts) && nowMs - ts < PORTAL_RESEND_WINDOW_MS;
    });
    if (recentResends.length >= PORTAL_MAX_RESENDS_PER_HOUR) {
      throw new PortalHttpError(
        429,
        'RESEND_LIMIT_REACHED',
        'Resend limit reached (3 per hour). Please try again later.',
        { resendsRemainingThisHour: 0 },
      );
    }

    // Because plaintext roll number is never stored, issue a fresh numeric roll number & hash cleanly
    const freshRollNumber = generateServerNumericRollNumber();
    const freshSalt = generateSaltHex();
    const freshHash = hashRollNumberWithSalt(params.user.uid, freshSalt, freshRollNumber);
    const expiresAtIso = new Date(nowMs + PORTAL_CODE_EXPIRY_MS).toISOString();

    await sendRollNumberEmailViaGmailApi({
      accessToken: params.gmailAccessToken,
      toEmail: params.user.email,
      studentName: params.user.displayName || existing.displayName,
      programmeName: existing.selectedProgrammeName,
      annualFeeInr: existing.annualFeeInr,
      receiptRef: existing.paymentRef || `DEMO-${freshRollNumber.slice(-6)}`,
      numericRollNumber: freshRollNumber,
      isResend: true,
    });

    const updatedResends = [...recentResends, nowIso];
    const updatedEnrollment: EnrollmentRecordDoc = {
      ...existing,
      codeSalt: freshSalt,
      rollNumberHash: freshHash,
      issuedAtIso: nowIso,
      expiresAtIso,
      lastSentAtIso: nowIso,
      resendTimestampsIso: updatedResends,
      attemptsUsed: 0,
      lockedUntilIso: '',
      verified: false,
    };

    this.ensureLoaded();
    this.state.enrollments[params.user.uid] = updatedEnrollment;
    this.persistToDisk();

    await this.tryAdminDocSet('enrollments', params.user.uid, {
      ...updatedEnrollment,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const status = this.buildStatusSummary(
      params.user.email,
      updatedEnrollment,
      false,
      null,
      nowMs,
    );

    return {
      ok: true,
      emailSent: true,
      deliveryMethod: 'gmail_oauth',
      maskedEmail: status.maskedEmail,
      status,
    };
  }

  async verifyCode(params: {
    user: VerifiedPortalUser;
    code: string;
  }): Promise<{
    verified: true;
    link: StudentLinkDoc;
    record: StudentRecordDoc;
    status: EnrollmentStatusSummary;
  }> {
    const cleanCode = params.code.replace(/\D/g, '').trim();
    if (!/^\d{6,12}$/.test(cleanCode)) {
      throw new PortalHttpError(
        400,
        'INVALID_CODE_FORMAT',
        'Please enter the numeric roll number emailed to you (digits only).',
      );
    }

    const resolved = await this.resolveRoleAndState(params.user);
    const enrollment = resolved.enrollment;
    if (!enrollment || !enrollment.rollNumberHash) {
      throw new PortalHttpError(
        400,
        'NO_ENROLLMENT',
        'No roll number has been issued yet. Choose your course first.',
      );
    }

    const nowMs = Date.now();

    // Enforce 10-minute lockout after 5 wrong attempts
    const lockedUntilMs = enrollment.lockedUntilIso ? Date.parse(enrollment.lockedUntilIso) : 0;
    if (Number.isFinite(lockedUntilMs) && lockedUntilMs > nowMs) {
      const remainingSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
      const mins = Math.max(1, Math.ceil(remainingSeconds / 60));
      throw new PortalHttpError(
        429,
        'LOCKED_OUT',
        `Too many incorrect attempts. Locked for 10 minutes — try again in ${mins} minute${mins === 1 ? '' : 's'}.`,
        {
          attemptsRemaining: 0,
          lockoutRemainingSeconds: remainingSeconds,
          lockedUntilIso: enrollment.lockedUntilIso,
        },
      );
    }

    // Reset expired lockout attempt count automatically
    let currentAttempts =
      lockedUntilMs > 0 && lockedUntilMs <= nowMs ? 0 : Math.max(0, enrollment.attemptsUsed || 0);

    // Enforce expiry
    const expiresMs = enrollment.expiresAtIso ? Date.parse(enrollment.expiresAtIso) : 0;
    if (Number.isFinite(expiresMs) && expiresMs > 0 && expiresMs <= nowMs) {
      throw new PortalHttpError(
        400,
        'CODE_EXPIRED',
        'This code has expired. Tap Resend code to receive a fresh roll number.',
      );
    }

    const expectedHash = enrollment.rollNumberHash;
    const candidateHash = enrollment.codeSalt
      ? hashRollNumberWithSalt(params.user.uid, enrollment.codeSalt, cleanCode)
      : crypto.createHash('sha256').update(`${params.user.uid}:${cleanCode}`).digest('hex');

    if (!constantTimeHexEqual(candidateHash, expectedHash)) {
      currentAttempts += 1;
      const attemptsRemaining = Math.max(0, PORTAL_MAX_ATTEMPTS - currentAttempts);
      const willLockOut = currentAttempts >= PORTAL_MAX_ATTEMPTS;
      const lockedUntilIso = willLockOut
        ? new Date(nowMs + PORTAL_LOCKOUT_MS).toISOString()
        : '';

      const updatedEnrollment: EnrollmentRecordDoc = {
        ...enrollment,
        attemptsUsed: currentAttempts,
        lockedUntilIso,
      };
      this.ensureLoaded();
      this.state.enrollments[params.user.uid] = updatedEnrollment;
      this.persistToDisk();

      await this.tryAdminDocSet('enrollments', params.user.uid, {
        attemptsUsed: currentAttempts,
        lockedUntilIso,
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (willLockOut) {
        throw new PortalHttpError(
          429,
          'LOCKED_OUT',
          'Too many incorrect attempts. Portal unlock is locked for 10 minutes.',
          {
            attemptsRemaining: 0,
            lockoutRemainingSeconds: Math.ceil(PORTAL_LOCKOUT_MS / 1000),
            lockedUntilIso,
          },
        );
      }

      throw new PortalHttpError(
        401,
        'WRONG_CODE',
        `That code isn't correct. ${attemptsRemaining} ${attemptsRemaining === 1 ? 'attempt' : 'attempts'} left`,
        { attemptsRemaining },
      );
    }

    // Verified successfully!
    const verifiedAtIso = new Date(nowMs).toISOString();
    const displayName = (
      params.user.displayName ||
      enrollment.displayName ||
      params.user.email ||
      'KRMU Student'
    ).slice(0, 120);

    const updatedEnrollment: EnrollmentRecordDoc = {
      ...enrollment,
      attemptsUsed: 0,
      lockedUntilIso: '',
      verified: true,
    };

    const linkDoc: StudentLinkDoc = {
      userId: params.user.uid,
      rollNumber: cleanCode,
      isDemo: false,
      verifiedAtIso,
    };

    const existingRecord = await this.tryAdminDocGet<StudentRecordDoc>(
      'student_records',
      cleanCode,
    );
    const recordDoc: StudentRecordDoc =
      existingRecord ??
      (buildEnrolledStudentRecord({
        rollNumber: cleanCode,
        name: displayName,
        programme: enrollment.selectedProgrammeName,
        annualFeeInr: enrollment.annualFeeInr,
        paymentMode: enrollment.paymentMode || 'Demo fee (No real payment)',
        paymentRef: enrollment.paymentRef || `DEMO-${cleanCode.slice(-6)}`,
        issuedAtIso: enrollment.issuedAtIso || verifiedAtIso,
      }) as StudentRecordDoc);

    const nextRole: PlatformRole = isPrivilegedPortalRole(resolved.role)
      ? resolved.role
      : 'student';

    this.ensureLoaded();
    this.state.enrollments[params.user.uid] = updatedEnrollment;
    this.state.links[params.user.uid] = linkDoc;
    this.state.records[cleanCode] = recordDoc;
    this.state.users[params.user.uid] = {
      portalUnlocked: true,
      enrolledRollNumber: cleanCode,
      portalUnlockedAtIso: verifiedAtIso,
      role: nextRole,
    };
    this.persistToDisk();

    await Promise.all([
      this.tryAdminDocSet('enrollments', params.user.uid, {
        ...updatedEnrollment,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('users', params.user.uid, {
        portalUnlocked: true,
        enrolledRollNumber: cleanCode,
        portalUnlockedAtIso: verifiedAtIso,
        role: nextRole,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('student_links', params.user.uid, {
        ...linkDoc,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('roster_lookup', cleanCode, {
        rollNumber: cleanCode,
        isDemo: false,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('roster', cleanCode, {
        rollNumber: cleanCode,
        name: displayName,
        programme: enrollment.selectedProgrammeName,
        batch: '2026–2030',
        isDemo: false,
        linkedUid: params.user.uid,
        linkedEmail: params.user.email.slice(0, 254),
        linkedAtIso: verifiedAtIso,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      existingRecord
        ? Promise.resolve()
        : this.tryAdminDocSet('student_records', cleanCode, {
            ...recordDoc,
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          }),
    ]);

    const status = this.buildStatusSummary(
      params.user.email,
      updatedEnrollment,
      true,
      cleanCode,
      nowMs,
    );

    return {
      verified: true,
      link: linkDoc,
      record: recordDoc,
      status,
    };
  }

  async changeCourse(params: {
    user: VerifiedPortalUser;
    selectedCourseId: string;
    issueNewRollNumber: boolean;
    gmailAccessToken?: string;
  }): Promise<
    | {
        ok: true;
        rollNumberChanged: false;
        record: StudentRecordDoc;
        status: EnrollmentStatusSummary;
      }
    | {
        ok: true;
        rollNumberChanged: true;
        maskedEmail: string;
        status: EnrollmentStatusSummary;
      }
  > {
    const course =
      findProgrammeById(params.selectedCourseId) ??
      findProgrammeByNameOrId(params.selectedCourseId);
    if (!course) {
      throw new PortalHttpError(
        400,
        'INVALID_COURSE',
        'Please choose a valid KRMU programme.',
      );
    }

    const resolved = await this.resolveRoleAndState(params.user);
    if (!resolved.portalUnlocked || !resolved.enrolledRollNumber) {
      throw new PortalHttpError(
        403,
        'PORTAL_NOT_UNLOCKED',
        'Please unlock your student portal first before changing your course.',
      );
    }

    if (params.issueNewRollNumber) {
      const enrolled = await this.enroll({
        user: params.user,
        selectedCourseId: course.id,
        gmailAccessToken: params.gmailAccessToken || '',
      });
      return {
        ok: true,
        rollNumberChanged: true,
        maskedEmail: enrolled.maskedEmail,
        status: enrolled.status,
      };
    }

    const rollNumber = resolved.enrolledRollNumber;
    const existingRecord = await this.getRecordByRoll(
      rollNumber,
      resolved.enrollment,
      params.user,
    );
    if (!existingRecord) {
      throw new PortalHttpError(
        404,
        'RECORD_NOT_FOUND',
        'Student record not found for your roll number.',
      );
    }

    const updatedProgramme = course.name.slice(0, 160);
    const feeAmount = Math.max(0, Math.round(course.feePerYear || 0));

    const updatedCourses =
      existingRecord.courses.length > 0
        ? [
            {
              ...existingRecord.courses[0],
              title: `${updatedProgramme} — Core Foundation`,
            },
            ...existingRecord.courses.slice(1),
          ]
        : [
            {
              courseCode: 'KRMU-101',
              title: `${updatedProgramme} — Core Foundation`,
              credits: 4,
              faculty: 'School Programme Coordinator',
              syllabusUrl: 'https://www.krmangalam.edu.in/',
              category: 'Programme Core',
            },
          ];

    const updatedFees = {
      ...existingRecord.fees,
      totalAnnualFeeInr: feeAmount > 0 ? feeAmount : existingRecord.fees.totalAnnualFeeInr,
      paidInr: feeAmount > 0 ? feeAmount : existingRecord.fees.paidInr,
      pendingDueInr: 0,
      schedule: [
        {
          installment: `${updatedProgramme} — Annual Fee (Demo fee. No real payment.)`,
          dueDate:
            existingRecord.fees.schedule[0]?.dueDate ||
            new Date().toISOString().slice(0, 10),
          amountInr: feeAmount,
          status: 'Paid' as const,
        },
      ],
    };

    const nextRecord: StudentRecordDoc = {
      ...existingRecord,
      programme: updatedProgramme,
      courses: updatedCourses,
      fees: updatedFees,
    };

    const updatedEnrollment: EnrollmentRecordDoc | null = resolved.enrollment
      ? {
          ...resolved.enrollment,
          selectedCourseId: course.id.slice(0, 120),
          selectedProgrammeName: updatedProgramme,
          annualFeeInr: feeAmount,
        }
      : null;

    this.ensureLoaded();
    this.state.records[rollNumber] = nextRecord;
    if (updatedEnrollment) {
      this.state.enrollments[params.user.uid] = updatedEnrollment;
    }
    this.persistToDisk();

    await Promise.all([
      this.tryAdminDocSet('student_records', rollNumber, {
        programme: updatedProgramme,
        courses: updatedCourses,
        fees: updatedFees,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      this.tryAdminDocSet('roster', rollNumber, {
        programme: updatedProgramme,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      updatedEnrollment
        ? this.tryAdminDocSet('enrollments', params.user.uid, {
            selectedCourseId: course.id.slice(0, 120),
            selectedProgrammeName: updatedProgramme,
            annualFeeInr: feeAmount,
            updatedAt: FieldValue.serverTimestamp(),
          })
        : Promise.resolve(),
    ]);

    const status = this.buildStatusSummary(
      params.user.email,
      updatedEnrollment,
      true,
      rollNumber,
    );

    return {
      ok: true,
      rollNumberChanged: false,
      record: nextRecord,
      status,
    };
  }

  async getOwnRecord(user: VerifiedPortalUser): Promise<StudentRecordDoc> {
    const resolved = await this.resolveRoleAndState(user);
    if (!resolved.portalUnlocked || !resolved.enrolledRollNumber) {
      throw new PortalHttpError(
        403,
        'PORTAL_NOT_UNLOCKED',
        'Please unlock your student portal with your roll number first.',
      );
    }
    const record = await this.getRecordByRoll(
      resolved.enrolledRollNumber,
      resolved.enrollment,
      user,
    );
    if (!record) {
      throw new PortalHttpError(404, 'RECORD_NOT_FOUND', 'Student record not found.');
    }
    return record;
  }

  async unlinkUser(user: VerifiedPortalUser): Promise<void> {
    const resolved = await this.resolveRoleAndState(user);
    this.ensureLoaded();
    if (resolved.enrolledRollNumber) {
      await this.tryAdminDocSet('roster', resolved.enrolledRollNumber, {
        linkedUid: null,
        linkedEmail: null,
        linkedAtIso: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    delete this.state.links[user.uid];
    if (this.state.enrollments[user.uid]) {
      this.state.enrollments[user.uid] = {
        ...this.state.enrollments[user.uid],
        verified: false,
      };
    }
    this.state.users[user.uid] = {
      portalUnlocked: false,
      enrolledRollNumber: null,
      portalUnlockedAtIso: null,
      role: resolved.role,
    };
    this.persistToDisk();

    await Promise.all([
      this.tryAdminDocDelete('student_links', user.uid),
      this.tryAdminDocSet('users', user.uid, {
        portalUnlocked: false,
        enrolledRollNumber: null,
        portalUnlockedAtIso: null,
        updatedAt: FieldValue.serverTimestamp(),
      }),
      resolved.enrollment
        ? this.tryAdminDocSet('enrollments', user.uid, {
            verified: false,
            updatedAt: FieldValue.serverTimestamp(),
          })
        : Promise.resolve(),
    ]);
  }
}

export const portalStateService = new PortalStateService();
