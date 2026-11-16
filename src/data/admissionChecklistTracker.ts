import type { StudentProfile } from '../types/chat';

export type ChecklistProgrammeLevel = 'UG' | 'PG';

export type ChecklistItemStatus =
  | 'Missing'
  | 'Uploaded to the official portal'
  | 'Pending verification';

export const CHECKLIST_STATUS_OPTIONS: ChecklistItemStatus[] = [
  'Missing',
  'Uploaded to the official portal',
  'Pending verification',
];

export interface AdmissionChecklistItem {
  id: string;
  label: string;
  note?: string;
  levels: ChecklistProgrammeLevel[];
}

export const ADMISSION_CHECKLIST_ITEMS: AdmissionChecklistItem[] = [
  {
    id: 'class-10-marksheet',
    label: 'Class 10 marksheet',
    levels: ['UG', 'PG'],
  },
  {
    id: 'class-12-marksheet',
    label: 'Class 12 marksheet',
    note: 'If appearing, confirm provisional submission rules with admissions.',
    levels: ['UG', 'PG'],
  },
  {
    id: 'graduation-marksheets',
    label: 'Graduation marksheets',
    note: 'Required for postgraduate (PG) programmes.',
    levels: ['PG'],
  },
  {
    id: 'entrance-scorecard-kree',
    label: 'Entrance scorecard or KREE',
    note: 'Accepted entrance scorecard (if applicable) or KREE details.',
    levels: ['UG', 'PG'],
  },
  {
    id: 'photo-id',
    label: 'Photo ID',
    note: 'Valid government-issued photo ID (e.g., Aadhaar Card or Passport).',
    levels: ['UG', 'PG'],
  },
  {
    id: 'passport-photographs',
    label: 'Passport-size photographs',
    levels: ['UG', 'PG'],
  },
  {
    id: 'transfer-certificate',
    label: 'Transfer certificate',
    levels: ['UG', 'PG'],
  },
  {
    id: 'migration-certificate',
    label: 'Migration certificate',
    levels: ['UG', 'PG'],
  },
  {
    id: 'character-certificate',
    label: 'Character certificate',
    levels: ['UG', 'PG'],
  },
  {
    id: 'category-certificate',
    label: 'Category certificate (if applicable)',
    levels: ['UG', 'PG'],
  },
];

export interface TrackerStageItem {
  id: string;
  label: string;
  nextGuidance: string;
}

export const TRACKER_STAGES: TrackerStageItem[] = [
  {
    id: 'application-submitted',
    label: 'Application submitted',
    nextGuidance:
      'Complete and submit your online application on admissions.krmangalam.edu.in (application fee ₹1,000, non-refundable) and upload your initial documents.',
  },
  {
    id: 'document-verification',
    label: 'Document verification',
    nextGuidance:
      'Keep clear scans and originals of your marksheets, entrance scorecard or KREE details, photo ID, and certificates ready for verification.',
  },
  {
    id: 'admission-interaction',
    label: 'Admission interaction or interview',
    nextGuidance:
      'Appear for KREE (if applicable) and attend the faculty interaction or personal interview scheduled by the university.',
  },
  {
    id: 'offer-letter',
    label: 'Offer letter',
    nextGuidance:
      'Check admissions.krmangalam.edu.in for your official offer letter update, or contact the admissions helpline (011 4888 4888).',
  },
  {
    id: 'fee-payment',
    label: 'Fee payment',
    nextGuidance:
      'Once you receive an official offer letter, review the fee payment timeline on the offer and complete the required payment through official university channels.',
  },
  {
    id: 'admission-confirmation',
    label: 'Admission confirmation',
    nextGuidance:
      'Complete final original-document verification and enrolment confirmation with KRMU admissions.',
  },
];

export interface AdmissionChecklistTrackerState {
  programmeLevel: ChecklistProgrammeLevel;
  programmeName: string;
  checklistStatuses: Record<string, ChecklistItemStatus>;
  completedStages: Record<string, boolean>;
  updatedAt?: string;
}

export const ADMISSION_TRACKER_STORAGE_KEY = 'krmu_admission_checklist_tracker_v1';

export const OFFICIAL_PORTAL_URL = 'https://admissions.krmangalam.edu.in';

export function inferProgrammeLevelFromProfile(
  profile?: StudentProfile | null,
): ChecklistProgrammeLevel {
  if (!profile) return 'UG';
  const course = (profile.preferredCourse || '').trim();
  if (
    /\b(mba|mca|m\.?\s*tech|m\.?\s*sc|m\.?\s*pharm|ll\.?\s*m|m\.?\s*a\b|m\.?\s*com|pg|post\s*graduate|master)/i.test(
      course,
    )
  ) {
    return 'PG';
  }
  if (
    profile.graduationQualification &&
    profile.graduationQualification !== 'none'
  ) {
    return 'PG';
  }
  if (
    typeof profile.graduationPercent === 'number' &&
    Number.isFinite(profile.graduationPercent)
  ) {
    return 'PG';
  }
  return 'UG';
}

export function createEmptyTrackerState(
  level: ChecklistProgrammeLevel = 'UG',
  programmeName = '',
): AdmissionChecklistTrackerState {
  return {
    programmeLevel: level,
    programmeName,
    checklistStatuses: {},
    completedStages: {},
  };
}

export function getChecklistItemsForLevel(
  level: ChecklistProgrammeLevel,
): AdmissionChecklistItem[] {
  return ADMISSION_CHECKLIST_ITEMS.filter((item) => item.levels.includes(level));
}

export function getItemStatus(
  state: AdmissionChecklistTrackerState,
  itemId: string,
): ChecklistItemStatus {
  const status = state.checklistStatuses[itemId];
  if (
    status === 'Missing' ||
    status === 'Uploaded to the official portal' ||
    status === 'Pending verification'
  ) {
    return status;
  }
  return 'Missing';
}

export function getWhatComesNext(completedStages: Record<string, boolean>): {
  allDone: boolean;
  nextStage: TrackerStageItem | null;
  completedCount: number;
  totalCount: number;
  percent: number;
} {
  const totalCount = TRACKER_STAGES.length;
  const completedCount = TRACKER_STAGES.filter((s) => Boolean(completedStages[s.id])).length;
  const nextStage = TRACKER_STAGES.find((s) => !completedStages[s.id]) ?? null;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return {
    allDone: nextStage === null,
    nextStage,
    completedCount,
    totalCount,
    percent,
  };
}

export function loadAdmissionTrackerState(
  profile?: StudentProfile | null,
): AdmissionChecklistTrackerState {
  const fallbackLevel = inferProgrammeLevelFromProfile(profile);
  const fallbackName = (profile?.preferredCourse || '').trim();
  if (typeof window === 'undefined') {
    return createEmptyTrackerState(fallbackLevel, fallbackName);
  }
  try {
    const raw = window.localStorage.getItem(ADMISSION_TRACKER_STORAGE_KEY);
    if (!raw) {
      return createEmptyTrackerState(fallbackLevel, fallbackName);
    }
    const parsed = JSON.parse(raw) as Partial<AdmissionChecklistTrackerState>;
    const programmeLevel: ChecklistProgrammeLevel =
      parsed.programmeLevel === 'PG' ? 'PG' : 'UG';
    const programmeName =
      typeof parsed.programmeName === 'string' ? parsed.programmeName : fallbackName;

    const checklistStatuses: Record<string, ChecklistItemStatus> = {};
    if (parsed.checklistStatuses && typeof parsed.checklistStatuses === 'object') {
      for (const [key, val] of Object.entries(parsed.checklistStatuses)) {
        if (
          val === 'Missing' ||
          val === 'Uploaded to the official portal' ||
          val === 'Pending verification'
        ) {
          checklistStatuses[key] = val;
        }
      }
    }

    const completedStages: Record<string, boolean> = {};
    if (parsed.completedStages && typeof parsed.completedStages === 'object') {
      for (const [key, val] of Object.entries(parsed.completedStages)) {
        if (typeof val === 'boolean') {
          completedStages[key] = val;
        }
      }
    }

    return {
      programmeLevel,
      programmeName,
      checklistStatuses,
      completedStages,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return createEmptyTrackerState(fallbackLevel, fallbackName);
  }
}

export function saveAdmissionTrackerState(state: AdmissionChecklistTrackerState): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: AdmissionChecklistTrackerState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(ADMISSION_TRACKER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAdmissionTrackerState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ADMISSION_TRACKER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
