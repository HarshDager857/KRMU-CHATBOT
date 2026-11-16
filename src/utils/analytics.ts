import type {
  ChatMessage,
  EscalationRecord,
  StudentProfile,
  UnansweredQuestionEntry,
} from '../types/chat';

const MESSAGES_STORAGE_KEY = 'krmu_helpdesk_messages_v1';
const ESCALATIONS_STORAGE_KEY = 'krmu_helpdesk_escalations_v1';
const CHAT_COUNT_STORAGE_KEY = 'krmu_helpdesk_total_chats_v1';

export function saveMessagesToStorage(messages: ChatMessage[]): void {
  try {
    const serializable = messages.map((m) => ({
      ...m,
      isStreaming: false,
    }));
    window.localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMessagesFromStorage(): ChatMessage[] | null {
  try {
    const raw = window.localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((m: ChatMessage) => ({
      ...m,
      isStreaming: false,
    }));
  } catch {
    return null;
  }
}

export function saveEscalationsToStorage(escalations: EscalationRecord[]): void {
  try {
    window.localStorage.setItem(ESCALATIONS_STORAGE_KEY, JSON.stringify(escalations));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadEscalationsFromStorage(): EscalationRecord[] {
  try {
    const raw = window.localStorage.getItem(ESCALATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const DISMISSED_ESCALATIONS_KEY = 'krmu_helpdesk_dismissed_escalations_v1';

export interface DismissedEscalationsState {
  clearedBeforeMs: number;
  deletedIds: string[];
}

export function loadDismissedEscalations(): DismissedEscalationsState {
  try {
    const raw = window.localStorage.getItem(DISMISSED_ESCALATIONS_KEY);
    if (!raw) return { clearedBeforeMs: 0, deletedIds: [] };
    const parsed = JSON.parse(raw) as Partial<DismissedEscalationsState>;
    return {
      clearedBeforeMs:
        typeof parsed.clearedBeforeMs === 'number' && Number.isFinite(parsed.clearedBeforeMs)
          ? parsed.clearedBeforeMs
          : 0,
      deletedIds: Array.isArray(parsed.deletedIds)
        ? parsed.deletedIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return { clearedBeforeMs: 0, deletedIds: [] };
  }
}

export function saveDismissedEscalations(state: DismissedEscalationsState): void {
  try {
    window.localStorage.setItem(DISMISSED_ESCALATIONS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCompletedChatsCount(): number {
  try {
    const raw = window.localStorage.getItem(CHAT_COUNT_STORAGE_KEY);
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function saveCompletedChatsCount(count: number): void {
  try {
    window.localStorage.setItem(CHAT_COUNT_STORAGE_KEY, String(count));
  } catch {
    // Ignore
  }
}

const ARCHIVED_ANALYTICS_KEY = 'krmu_helpdesk_archived_analytics_v1';
const LANG_STORAGE_KEY = 'krmu_helpdesk_lang_v1';
const JOURNEY_MODE_STORAGE_KEY = 'krmu_helpdesk_journey_mode_v1';
const STUDENT_PROFILE_STORAGE_KEY = 'krmu_student_profile_v1';

export interface ArchivedAnalytics {
  thumbsUp: number;
  thumbsDown: number;
  topicCounts: Record<string, number>;
}

export function loadSavedLanguage(): 'en-IN' | 'hi-IN' {
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    return raw === 'hi-IN' ? 'hi-IN' : 'en-IN';
  } catch {
    return 'en-IN';
  }
}

export function saveLanguage(lang: 'en-IN' | 'hi-IN'): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore
  }
}

export function loadSavedJourneyMode(): 'admission' | 'new_student' {
  try {
    const raw = window.localStorage.getItem(JOURNEY_MODE_STORAGE_KEY);
    return raw === 'new_student' ? 'new_student' : 'admission';
  } catch {
    return 'admission';
  }
}

export function saveJourneyMode(mode: 'admission' | 'new_student'): void {
  try {
    window.localStorage.setItem(JOURNEY_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore
  }
}

export function loadStudentProfile(): StudentProfile {
  try {
    const raw = window.localStorage.getItem(STUDENT_PROFILE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as StudentProfile;
  } catch {
    return {};
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    const payload: StudentProfile = {
      ...profile,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STUDENT_PROFILE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStudentProfile(): void {
  try {
    window.localStorage.removeItem(STUDENT_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function hasSavedStudentProfile(profile: StudentProfile | null | undefined): boolean {
  if (!profile) return false;
  return Boolean(
    (typeof profile.class10Percent === 'number' && Number.isFinite(profile.class10Percent)) ||
      profile.class10Board?.trim() ||
      (typeof profile.class12Percent === 'number' && Number.isFinite(profile.class12Percent)) ||
      profile.class12Stream ||
      (Array.isArray(profile.subjects) && profile.subjects.length > 0) ||
      profile.class12Status ||
      (typeof profile.graduationPercent === 'number' && Number.isFinite(profile.graduationPercent)) ||
      (profile.graduationQualification && profile.graduationQualification !== 'none') ||
      profile.graduationMaths ||
      (Array.isArray(profile.entranceExams) && profile.entranceExams.length > 0) ||
      profile.interests ||
      profile.preferredCourse ||
      profile.budget ||
      profile.hostelNeeded,
  );
}

export function loadArchivedAnalytics(): ArchivedAnalytics {
  try {
    const raw = window.localStorage.getItem(ARCHIVED_ANALYTICS_KEY);
    if (!raw) return { thumbsUp: 0, thumbsDown: 0, topicCounts: {} };
    const parsed = JSON.parse(raw) as Partial<ArchivedAnalytics>;
    return {
      thumbsUp: typeof parsed.thumbsUp === 'number' ? parsed.thumbsUp : 0,
      thumbsDown: typeof parsed.thumbsDown === 'number' ? parsed.thumbsDown : 0,
      topicCounts:
        parsed.topicCounts && typeof parsed.topicCounts === 'object'
          ? parsed.topicCounts
          : {},
    };
  } catch {
    return { thumbsUp: 0, thumbsDown: 0, topicCounts: {} };
  }
}

export function archiveChatAnalytics(
  current: ArchivedAnalytics,
  messages: ChatMessage[],
): ArchivedAnalytics {
  const nextTopics: Record<string, number> = { ...current.topicCounts };
  let up = current.thumbsUp;
  let down = current.thumbsDown;

  for (const msg of messages) {
    if (msg.role === 'user' && msg.displayText.trim()) {
      const topic = classifyQueryTopic(msg.displayText);
      nextTopics[topic] = (nextTopics[topic] ?? 0) + 1;
    } else if (msg.role === 'model' && !msg.isWelcome) {
      if (msg.feedback === 'up') up += 1;
      if (msg.feedback === 'down') down += 1;
    }
  }

  const updated: ArchivedAnalytics = {
    thumbsUp: up,
    thumbsDown: down,
    topicCounts: nextTopics,
  };
  try {
    window.localStorage.setItem(ARCHIVED_ANALYTICS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

const TOPIC_KEYWORDS: Array<{ topic: string; regex: RegExp }> = [
  {
    topic: 'Fees',
    regex: /\b(fee|fees|tuition|cost|semester|charge|refund|instalment|installment|फीस|शुल्क)\b/i,
  },
  {
    topic: 'Admissions',
    regex: /\b(admission|apply|application|kree|portal|offer letter|deadline|last date|प्रवेश|आवेदन)\b/i,
  },
  {
    topic: 'Courses & Programmes',
    regex: /\b(course|courses|programme|program|b\.?tech|bba|bca|mba|mca|ll\.?b|b\.?pharm|b\.?des|b\.?arch|specialisation|कोर्स)\b/i,
  },
  {
    topic: 'Eligibility',
    regex: /\b(eligib|criteria|marks|percentage|stream|entrance|jee|cuet|clat|nata|cat|gate|पात्रता)\b/i,
  },
  {
    topic: 'Scholarships',
    regex: /\b(scholarship|scholarships|waiver|merit|shero|defence|sibling|छात्रवृत्ति)\b/i,
  },
  {
    topic: 'Hostel & Campus',
    regex: /\b(hostel|room|mess|transport|campus|facility|facilities|library|sports|हॉस्टल)\b/i,
  },
  {
    topic: 'Placements',
    regex: /\b(placement|placements|package|lpa|internship|recruiter|career|प्लेसमेंट)\b/i,
  },
  {
    topic: 'Contact & Counsellor',
    regex: /\b(contact|helpline|phone|email|address|human|counsellor|counselor|callback|संपर्क|हेल्पलाइन)\b/i,
  },
];

export function classifyQueryTopic(text: string): string {
  for (const rule of TOPIC_KEYWORDS) {
    if (rule.regex.test(text)) {
      return rule.topic;
    }
  }
  return 'General Enquiry';
}

export interface TopicMetric {
  topic: string;
  count: number;
}

export function computeTopTopics(
  messages: ChatMessage[],
  escalations: EscalationRecord[],
  archivedTopics: Record<string, number> = {},
  limit = 5,
): TopicMetric[] {
  const counts = new Map<string, number>();

  for (const [topic, count] of Object.entries(archivedTopics)) {
    if (count > 0) counts.set(topic, count);
  }

  for (const msg of messages) {
    if (msg.role === 'user' && msg.displayText.trim()) {
      const topic = classifyQueryTopic(msg.displayText);
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }

  for (const esc of escalations) {
    if (esc.query.trim()) {
      const topic = classifyQueryTopic(esc.query);
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

const UNANSWERED_QUESTIONS_KEY = 'krmu_helpdesk_unanswered_questions_v1';

function normalizeUnansweredKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function loadUnansweredQuestions(): UnansweredQuestionEntry[] {
  try {
    const raw = window.localStorage.getItem(UNANSWERED_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is UnansweredQuestionEntry =>
          Boolean(item) &&
          typeof item.query === 'string' &&
          typeof item.count === 'number' &&
          typeof item.lastAskedAt === 'string',
      )
      .sort(
        (a, b) =>
          b.count - a.count ||
          new Date(b.lastAskedAt).getTime() - new Date(a.lastAskedAt).getTime(),
      );
  } catch {
    return [];
  }
}

export function saveUnansweredQuestions(entries: UnansweredQuestionEntry[]): void {
  try {
    window.localStorage.setItem(UNANSWERED_QUESTIONS_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordUnansweredQuestion(
  query: string,
  timestamp: string = new Date().toISOString(),
): UnansweredQuestionEntry[] {
  const cleaned = query.trim();
  if (!cleaned) return loadUnansweredQuestions();

  const key = normalizeUnansweredKey(cleaned);
  const current = loadUnansweredQuestions();
  const idx = current.findIndex((item) => normalizeUnansweredKey(item.query) === key);

  let updated: UnansweredQuestionEntry[];
  if (idx >= 0) {
    updated = current.map((item, i) =>
      i === idx
        ? {
            query: cleaned,
            count: item.count + 1,
            lastAskedAt: timestamp,
          }
        : item,
    );
  } else {
    updated = [
      ...current,
      {
        query: cleaned,
        count: 1,
        lastAskedAt: timestamp,
      },
    ];
  }

  updated.sort(
    (a, b) =>
      b.count - a.count ||
      new Date(b.lastAskedAt).getTime() - new Date(a.lastAskedAt).getTime(),
  );

  saveUnansweredQuestions(updated);
  return updated;
}

export function mergeUnansweredQuestions(
  localList: UnansweredQuestionEntry[],
  serverList: UnansweredQuestionEntry[],
  limit = 10,
): UnansweredQuestionEntry[] {
  const merged = new Map<string, UnansweredQuestionEntry>();

  for (const item of [...localList, ...serverList]) {
    if (!item?.query?.trim()) continue;
    const key = normalizeUnansweredKey(item.query);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...item });
    } else {
      const existingTs = new Date(existing.lastAskedAt).getTime() || 0;
      const itemTs = new Date(item.lastAskedAt).getTime() || 0;
      merged.set(key, {
        query: itemTs >= existingTs ? item.query : existing.query,
        count: Math.max(existing.count, item.count),
        lastAskedAt: itemTs >= existingTs ? item.lastAskedAt : existing.lastAskedAt,
      });
    }
  }

  return Array.from(merged.values())
    .sort(
      (a, b) =>
        b.count - a.count ||
        new Date(b.lastAskedAt).getTime() - new Date(a.lastAskedAt).getTime(),
    )
    .slice(0, limit);
}
