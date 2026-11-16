/**
 * KRMU Campus Locations Content Sheet (Verified Data Only)
 * ---------------------------------------------------------
 * Only verified official campus details belong here.
 * Any location whose `verifiedBy` and `lastVerified` fields are blank will
 * automatically display "Details pending: ask your department" in the UI
 * and trigger the escalation/virtual tour guidance instead of guessing.
 *
 * Coming later: photo-based location recognition (not built yet).
 */

export const PENDING_LOCATION_TEXT = 'Details pending: ask your department';
export const UNVERIFIED_LOCATION_SEARCH_MESSAGE =
  "I don't have verified location details for this yet";

export const CAMPUS_OVERVIEW = {
  campusName: 'K.R. Mangalam University',
  address: 'K.R. Mangalam University, Sohna Road, Gurugram, Haryana 122103',
  coordinates: {
    lat: 28.2712,
    lng: 77.0679,
  },
  virtualTourUrl: 'https://www.krmangalam.edu.in/campus-life/virtual-tour',
  campusTourUrl: 'https://www.krmangalam.edu.in/campus-tour',
  transportRoutesPdfUrl: 'https://www.krmangalam.edu.in/pdfs/transport-bus-routes.pdf',
  helpline: '011 4888 4888',
} as const;

export type CampusLocationCategory =
  | 'departments'
  | 'library'
  | 'accounts'
  | 'admission office'
  | 'classrooms'
  | 'hostels';

export interface CampusLocationEntry {
  id: string;
  category: CampusLocationCategory;
  categoryLabel: string;
  searchKeywords: string[];
  name: string;
  building: string;
  floor: string;
  hours: string;
  directions: string;
  verifiedBy: string;
  lastVerified: string;
}

/**
 * Editable content sheet for campus buildings, rooms, and offices.
 * Fill in fields only after official confirmation from KRMU staff.
 * Leave fields empty ('') when unverified — never invent building names,
 * floors, hours, or indoor directions.
 */
export const CAMPUS_LOCATIONS: CampusLocationEntry[] = [
  {
    id: 'departments',
    category: 'departments',
    categoryLabel: 'Departments & Schools',
    searchKeywords: [
      'department',
      'departments',
      'school',
      'faculty',
      'dean',
      'hod',
      'soet',
      'somc',
      'sbas',
      'sols',
      'soed',
      'soad',
      'sohs',
      'sohm',
      'sjmc',
      'soas',
      'smas',
    ],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
  {
    id: 'library',
    category: 'library',
    categoryLabel: 'Library',
    searchKeywords: ['library', 'central library', 'reading room', 'books', 'center of wisdom'],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
  {
    id: 'accounts',
    category: 'accounts',
    categoryLabel: 'Accounts Office',
    searchKeywords: ['accounts', 'account', 'fee counter', 'finance', 'billing', 'receipt'],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
  {
    id: 'admission-office',
    category: 'admission office',
    categoryLabel: 'Admission Office',
    searchKeywords: ['admission office', 'admissions', 'counselling desk', 'document verification'],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
  {
    id: 'classrooms',
    category: 'classrooms',
    categoryLabel: 'Classrooms & Labs',
    searchKeywords: ['classroom', 'classrooms', 'lecture hall', 'lab', 'labs', 'auditorium'],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
  {
    id: 'hostels',
    category: 'hostels',
    categoryLabel: 'Hostels',
    searchKeywords: ['hostel', 'hostels', 'boys hostel', 'girls hostel', 'warden', 'mess', 'dorm'],
    name: '',
    building: '',
    floor: '',
    hours: '',
    directions: '',
    verifiedBy: '',
    lastVerified: '',
  },
];

export function isCampusLocationVerified(entry: CampusLocationEntry): boolean {
  const hasVerifier =
    entry.verifiedBy.trim().length > 0 && entry.lastVerified.trim().length > 0;
  const hasLocationDetail =
    entry.name.trim().length > 0 &&
    (entry.building.trim().length > 0 ||
      entry.floor.trim().length > 0 ||
      entry.hours.trim().length > 0 ||
      entry.directions.trim().length > 0);
  return hasVerifier && hasLocationDetail;
}

export function formatLocationField(value: string): string {
  const trimmed = value.trim();
  return trimmed || PENDING_LOCATION_TEXT;
}

export function searchCampusLocations(query: string): CampusLocationEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return CAMPUS_LOCATIONS;

  return CAMPUS_LOCATIONS.filter((entry) => {
    const haystack = [
      entry.category,
      entry.categoryLabel,
      entry.name,
      entry.building,
      entry.floor,
      entry.directions,
      ...entry.searchKeywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });
}

// Coming later: photo-based location recognition.
