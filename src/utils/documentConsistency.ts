export type DocumentSlotId =
  | 'class10_marksheet'
  | 'class12_marksheet'
  | 'transfer_certificate'
  | 'migration_certificate'
  | 'character_certificate'
  | 'identity_proof'
  | 'photograph';

export interface DocumentSlotDefinition {
  id: DocumentSlotId;
  label: string;
  helperText: string;
  expectsAcademicFields: boolean;
  expectsNameAndDob: boolean;
}

export const DOCUMENT_CHECK_SLOTS: DocumentSlotDefinition[] = [
  {
    id: 'class10_marksheet',
    label: 'Class 10 marksheet',
    helperText: 'Board marksheet or passing certificate',
    expectsAcademicFields: true,
    expectsNameAndDob: true,
  },
  {
    id: 'class12_marksheet',
    label: 'Class 12 marksheet',
    helperText: 'Senior secondary marksheet',
    expectsAcademicFields: true,
    expectsNameAndDob: false,
  },
  {
    id: 'transfer_certificate',
    label: 'Transfer certificate',
    helperText: 'School / college TC',
    expectsAcademicFields: false,
    expectsNameAndDob: false,
  },
  {
    id: 'migration_certificate',
    label: 'Migration certificate',
    helperText: 'Board / university migration certificate',
    expectsAcademicFields: false,
    expectsNameAndDob: false,
  },
  {
    id: 'character_certificate',
    label: 'Character certificate',
    helperText: 'Conduct / character certificate',
    expectsAcademicFields: false,
    expectsNameAndDob: false,
  },
  {
    id: 'identity_proof',
    label: 'Identity proof',
    helperText: 'Mask ID number except the last 4 digits',
    expectsAcademicFields: false,
    expectsNameAndDob: true,
  },
  {
    id: 'photograph',
    label: 'Photograph',
    helperText: 'Recent passport-size photograph',
    expectsAcademicFields: false,
    expectsNameAndDob: false,
  },
];

export type FieldVisibility = 'present' | 'not visible';

export interface DocumentVisibleFields {
  name: FieldVisibility;
  dateOfBirth: FieldVisibility;
  rollNumber: FieldVisibility;
  boardOrIssuingAuthority: FieldVisibility;
  marksOrPercentage: FieldVisibility;
  date: FieldVisibility;
  signatureOrStamp: FieldVisibility;
}

export type DocumentCheckStatus =
  | 'Uploaded'
  | 'Missing'
  | 'Unreadable'
  | 'Pending verification';

export interface SingleDocumentCheckFinding {
  slotId: DocumentSlotId;
  slotLabel: string;
  uploaded: boolean;
  status: DocumentCheckStatus;
  documentType: string;
  isReadable: boolean;
  readabilityReason: string;
  visibleFields: DocumentVisibleFields;
  extractedName: string;
  extractedDob: string;
  notes: string;
}

export interface ConsistencyFlag {
  field: 'name' | 'dateOfBirth';
  message: string;
  details: Array<{
    slotId: DocumentSlotId;
    slotLabel: string;
    value: string;
  }>;
}

export interface DocumentCheckApiResponse {
  findings: SingleDocumentCheckFinding[];
  consistencyFlags: ConsistencyFlag[];
  namesComparedCount: number;
  dobsComparedCount: number;
}

export const MISMATCH_FLAG_MESSAGE =
  'Possible mismatch, please have this reviewed by the university';

function isUnavailableValue(raw: string): boolean {
  const cleaned = raw.trim().toLowerCase();
  return (
    !cleaned ||
    cleaned === 'not visible' ||
    cleaned === 'none' ||
    cleaned === 'n/a' ||
    cleaned === 'na' ||
    cleaned === 'unknown' ||
    cleaned === 'unclear' ||
    cleaned === 'not applicable'
  );
}

export function normalizePersonName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

export function normalizeDob(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, ' ');

  // YYYY-MM-DD or YYYY/MM/DD
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(cleaned);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(cleaned);
  if (m) {
    const first = Number.parseInt(m[1], 10);
    const second = Number.parseInt(m[2], 10);
    if (second <= 12) {
      return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    if (first <= 12) {
      return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    }
  }

  // DD Month YYYY (e.g. 15 Aug 2006 or 15th August, 2006)
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s,-]+([a-z]+)[\s,-]+(\d{4})$/.exec(cleaned);
  if (m && MONTH_MAP[m[2]]) {
    return `${m[3]}-${MONTH_MAP[m[2]]}-${m[1].padStart(2, '0')}`;
  }

  // Month DD, YYYY (e.g. August 15, 2006)
  m = /^([a-z]+)[\s]+(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{4})$/.exec(cleaned);
  if (m && MONTH_MAP[m[1]]) {
    return `${m[3]}-${MONTH_MAP[m[1]]}-${m[2].padStart(2, '0')}`;
  }

  return cleaned;
}

export function compareDocumentConsistency(
  findings: SingleDocumentCheckFinding[],
): {
  consistencyFlags: ConsistencyFlag[];
  namesComparedCount: number;
  dobsComparedCount: number;
} {
  const nameEntries: Array<{
    slotId: DocumentSlotId;
    slotLabel: string;
    value: string;
    normalized: string;
  }> = [];

  const dobEntries: Array<{
    slotId: DocumentSlotId;
    slotLabel: string;
    value: string;
    normalized: string;
  }> = [];

  for (const item of findings) {
    if (!item.uploaded || !item.isReadable) continue;

    if (!isUnavailableValue(item.extractedName)) {
      const normalized = normalizePersonName(item.extractedName);
      if (normalized) {
        nameEntries.push({
          slotId: item.slotId,
          slotLabel: item.slotLabel,
          value: item.extractedName.trim(),
          normalized,
        });
      }
    }

    if (!isUnavailableValue(item.extractedDob)) {
      const normalized = normalizeDob(item.extractedDob);
      if (normalized) {
        dobEntries.push({
          slotId: item.slotId,
          slotLabel: item.slotLabel,
          value: item.extractedDob.trim(),
          normalized,
        });
      }
    }
  }

  const consistencyFlags: ConsistencyFlag[] = [];

  if (nameEntries.length >= 2) {
    const distinctNames = new Set(nameEntries.map((entry) => entry.normalized));
    if (distinctNames.size > 1) {
      consistencyFlags.push({
        field: 'name',
        message: MISMATCH_FLAG_MESSAGE,
        details: nameEntries.map(({ slotId, slotLabel, value }) => ({
          slotId,
          slotLabel,
          value,
        })),
      });
    }
  }

  if (dobEntries.length >= 2) {
    const distinctDobs = new Set(dobEntries.map((entry) => entry.normalized));
    if (distinctDobs.size > 1) {
      consistencyFlags.push({
        field: 'dateOfBirth',
        message: MISMATCH_FLAG_MESSAGE,
        details: dobEntries.map(({ slotId, slotLabel, value }) => ({
          slotId,
          slotLabel,
          value,
        })),
      });
    }
  }

  return {
    consistencyFlags,
    namesComparedCount: nameEntries.length,
    dobsComparedCount: dobEntries.length,
  };
}
