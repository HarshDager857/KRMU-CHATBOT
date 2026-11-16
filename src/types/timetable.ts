export interface TimetableDaySession {
  timeSlot: string;
  subject: string;
  details: string;
  isFreePeriod: boolean;
}

export interface TimetableDaySchedule {
  day: string;
  sessions: TimetableDaySession[];
}

export interface TimetableAbbreviationItem {
  code: string;
  meaning: string;
}

export interface TimetableExplainResponse {
  isReadable: boolean;
  readabilityNote: string;
  summary: string;
  classTimingsOverview: string;
  dailySchedule: TimetableDaySchedule[];
  subjectAbbreviations: TimetableAbbreviationItem[];
  freePeriods: string[];
  illegibleItems: string[];
  notes: string;
}
